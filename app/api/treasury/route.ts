import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function getLiveFxToUsd(): Promise<Record<string, number>> {
  try {
    const res = await fetch("https://er-api.com", { next: { revalidate: 3600 } });
    const data = await res.json();
    if (data?.rates) {
      return {
        USD: 1,
        EUR: 1 / Number(data.rates.EUR || 0.92),
        GBP: 1 / Number(data.rates.GBP || 0.79),
        NGN: 1 / Number(data.rates.NGN || 1550),
      };
    }
  } catch {}
  return { USD: 1, EUR: 1.08, GBP: 1.27, NGN: 0.00065 };
}

async function notifyApprover(id: string, amount: number, rail: string, bank: string, routing: string) {
  try {
    const key = process.env.RESEND_API_KEY;
    const to = process.env.RISK_APPROVER_EMAIL;
    if (!key || !to) return;
    await fetch("https://resend.com", {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: "Treasury Vault <alerts@caseintakehub.com>",
        to: [to],
        subject: "Approval Required: $" + amount.toLocaleString() + " " + rail,
        html: "<p>Item " + id + ": $" + amount.toLocaleString() + " (" + rail + ") — " + bank + " ABA " + routing + ".</p>",
      }),
    });
  } catch {}
}

export async function GET() {
  try {
    const account = await prisma.account.findFirst();
    const subAccounts = await prisma.$queryRawUnsafe<Array<{ id: string; currency: string; symbol: string; availableBalance: string; lockedBalance: string }>>('SELECT * FROM "CurrencySubAccount" ORDER BY "id" ASC');
    const user = (await prisma.user.findFirst({ where: { role: "OPS_MAKER" } })) || (await prisma.user.findFirst());
    const withdrawals = await prisma.withdrawalRequest.findMany({ orderBy: { createdAt: "desc" }, take: 30 });
    const auditLogs = await prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 30 });
    const ledgerEntries = await prisma.ledgerEntry.findMany({ orderBy: { createdAt: "desc" }, take: 50 });
    const fxRates = await getLiveFxToUsd();
    return NextResponse.json({ account, subAccounts, user, withdrawals, auditLogs, ledgerEntries, fxRates });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Load error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const account = await prisma.account.findFirst();
    const user = (await prisma.user.findFirst({ where: { role: "OPS_MAKER" } })) || (await prisma.user.findFirst());
    if (!account || !user) return NextResponse.json({ error: "Vault account missing in Neon." }, { status: 404 });

    if (body.action === "DEPOSIT") {
      const amt = Number(body.amount);
      const rail = body.rail || "ACH";
      await prisma.account.update({ where: { id: account.id }, data: { availableBalance: { increment: amt } } });
      await prisma.$executeRawUnsafe('UPDATE "CurrencySubAccount" SET "availableBalance" = "availableBalance" + $1 WHERE "currency" = \'USD\'', amt);
      await prisma.ledgerEntry.create({ data: { accountId: account.id, type: "CREDIT", rail, amount: amt, reference: "DEP-" + Date.now(), description: "USD " + rail + " Deposit" } });
      await prisma.auditLog.create({ data: { actorId: user.id, actorRole: body.role || "OPS_MAKER", action: "USD_DEPOSIT_CREDITED", targetId: account.id, metadata: { detail: "$" + amt.toLocaleString() + " USD settled via " + rail } } });
      return NextResponse.json({ success: true });
    }

    if (body.action === "FX_CONVERT") {
      const from = String(body.fromCurrency);
      const to = String(body.toCurrency);
      const amt = Number(body.amount);
      if (from === to || amt <= 0) return NextResponse.json({ error: "Invalid FX pair." }, { status: 400 });
      const rates = await getLiveFxToUsd();
      const out = (amt * rates[from]) / rates[to];
      await prisma.$executeRawUnsafe('UPDATE "CurrencySubAccount" SET "availableBalance" = "availableBalance" - $1 WHERE "currency" = $2', amt, from);
      await prisma.$executeRawUnsafe('UPDATE "CurrencySubAccount" SET "availableBalance" = "availableBalance" + $1 WHERE "currency" = $2', out, to);
      if (from === "USD") await prisma.account.update({ where: { id: account.id }, data: { availableBalance: { decrement: amt } } });
      if (to === "USD") await prisma.account.update({ where: { id: account.id }, data: { availableBalance: { increment: out } } });
      await prisma.auditLog.create({ data: { actorId: user.id, actorRole: body.role || "OPS_MAKER", action: "LIVE_FX_CONVERSION", targetId: from + "->" + to, metadata: { detail: "Converted " + amt.toLocaleString() + " " + from + " to " + out.toFixed(2) + " " + to } } });
      return NextResponse.json({ success: true });
    }

    if (body.action === "WITHDRAW") {
      const amt = Number(body.amount);
      const rail = body.rail || "ACH";
      if (user.kycStatus !== "VERIFIED" || user.ofacStatus !== "CLEAR") {
        return NextResponse.json({ error: "Compliance Block: KYC and OFAC clearance required." }, { status: 403 });
      }
      if (Number(account.availableBalance) < amt) return NextResponse.json({ error: "Insufficient available USD balance." }, { status: 400 });
      const dual = amt >= 50000 || rail === "FEDWIRE";
      await prisma.account.update({ where: { id: account.id }, data: { availableBalance: { decrement: amt }, lockedBalance: dual ? { increment: amt } : undefined } });
      await prisma.$executeRawUnsafe('UPDATE "CurrencySubAccount" SET "availableBalance" = "availableBalance" - $1, "lockedBalance" = "lockedBalance" + $2 WHERE "currency" = \'USD\'', amt, dual ? amt : 0);
      const wd = await prisma.withdrawalRequest.create({ data: { accountId: account.id, amount: amt, rail, destinationBank: body.destinationBank, routingNumber: body.routingNumber, accountNumber: body.accountNumber, status: dual ? "PENDING_APPROVAL" : "SETTLED", initiatedBy: body.role || "OPS_MAKER" } });
      if (!dual) {
        await prisma.ledgerEntry.create({ data: { accountId: account.id, type: "DEBIT", rail, amount: amt, reference: "WD-" + wd.id.slice(0, 8), description: rail + " to " + body.destinationBank } });
      } else {
        await notifyApprover(wd.id, amt, rail, body.destinationBank, body.routingNumber);
      }
      await prisma.auditLog.create({ data: { actorId: user.id, actorRole: body.role || "OPS_MAKER", action: dual ? "DUAL_APPROVAL_TRIGGERED" : "ACH_PAYOUT_SETTLED", targetId: wd.id, metadata: { detail: (dual ? "Locked $" : "Sent $") + amt.toLocaleString() + " via " + rail } } });
      return NextResponse.json({ success: true });
    }

    if (body.action === "APPROVE_WITHDRAWAL") {
      if (body.role !== "RISK_APPROVER") return NextResponse.json({ error: "Switch Role to Risk Approver first." }, { status: 403 });
      const wd = await prisma.withdrawalRequest.findUniqueOrThrow({ where: { id: body.withdrawalId } });
      const isFundingRequest = wd.destinationBank.startsWith("FUNDING_REQUEST:");

      if (isFundingRequest) {
        // Admin approves client deposit -> credits client's availableBalance
        await prisma.account.update({ where: { id: wd.accountId }, data: { availableBalance: { increment: wd.amount } } });
        await prisma.withdrawalRequest.update({ where: { id: wd.id }, data: { status: "SETTLED", approvedBy: "RISK_APPROVER" } });
        await prisma.ledgerEntry.create({ data: { accountId: wd.accountId, type: "CREDIT", rail: wd.rail, amount: wd.amount, reference: "CDEP-" + wd.id.slice(0, 8), description: "Admin Approved Client Deposit (" + wd.destinationBank.replace("FUNDING_REQUEST:", "") + ")" } });
        await prisma.auditLog.create({ data: { actorId: user.id, actorRole: "RISK_APPROVER", action: "CLIENT_DEPOSIT_APPROVED", targetId: wd.id, metadata: { detail: "Approved $" + Number(wd.amount).toLocaleString() + " client deposit" } } });
      } else {
        // Admin approves payout -> releases locked escrow
        await prisma.account.update({ where: { id: wd.accountId }, data: { lockedBalance: { decrement: wd.amount } } });
        if (wd.accountId === account.id) {
          await prisma.$executeRawUnsafe('UPDATE "CurrencySubAccount" SET "lockedBalance" = "lockedBalance" - $1 WHERE "currency" = \'USD\'', Number(wd.amount));
        }
        await prisma.withdrawalRequest.update({ where: { id: wd.id }, data: { status: "SETTLED", approvedBy: "RISK_APPROVER" } });
        await prisma.ledgerEntry.create({ data: { accountId: wd.accountId, type: "DEBIT", rail: wd.rail, amount: wd.amount, reference: "WD-" + wd.id.slice(0, 8), description: wd.rail + " Approved to " + wd.destinationBank } });
        await prisma.auditLog.create({ data: { actorId: user.id, actorRole: "RISK_APPROVER", action: "USD_PAYOUT_APPROVED", targetId: wd.id, metadata: { detail: "Released $" + Number(wd.amount).toLocaleString() + " " + wd.rail } } });
      }
      return NextResponse.json({ success: true });
    }

    if (body.action === "TOGGLE_COMPLIANCE") {
      await prisma.user.updateMany({ data: { kycStatus: body.kycVerified ? "VERIFIED" : "UNVERIFIED", ofacStatus: body.ofacClear ? "CLEAR" : "BLOCKED" } });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Operation failed" }, { status: 400 });
  }
}
import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function getLiveFxToUsd(): Promise<Record<string, number>> {
  try {
    const res = await fetch("https://er-api.com", { next: { revalidate: 3600 } });
    const data = await res.json();
    if (data?.rates) {
      return {
        USD: 1,
        EUR: 1 / Number(data.rates.EUR || 0.92),
        GBP: 1 / Number(data.rates.GBP || 0.79),
        NGN: 1 / Number(data.rates.NGN || 1550),
      };
    }
  } catch {}
  return { USD: 1, EUR: 1.08, GBP: 1.27, NGN: 0.00065 };
}

async function notifyApprover(id: string, amount: number, rail: string, bank: string, routing: string) {
  try {
    const key = process.env.RESEND_API_KEY;
    const to = process.env.RISK_APPROVER_EMAIL;
    if (!key || !to) return;
    await fetch("https://resend.com", {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: "Treasury Vault <alerts@caseintakehub.com>",
        to: [to],
        subject: "Approval Required: $" + amount.toLocaleString() + " " + rail,
        html: "<p>Item " + id + ": $" + amount.toLocaleString() + " (" + rail + ") — " + bank + " ABA " + routing + ".</p>",
      }),
    });
  } catch {}
}

export async function GET() {
  try {
    const account = await prisma.account.findFirst();
    const subAccounts = await prisma.$queryRawUnsafe<Array<{ id: string; currency: string; symbol: string; availableBalance: string; lockedBalance: string }>>('SELECT * FROM "CurrencySubAccount" ORDER BY "id" ASC');
    const user = (await prisma.user.findFirst({ where: { role: "OPS_MAKER" } })) || (await prisma.user.findFirst());
    const withdrawals = await prisma.withdrawalRequest.findMany({ orderBy: { createdAt: "desc" }, take: 30 });
    const auditLogs = await prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 30 });
    const ledgerEntries = await prisma.ledgerEntry.findMany({ orderBy: { createdAt: "desc" }, take: 50 });
    const fxRates = await getLiveFxToUsd();
    return NextResponse.json({ account, subAccounts, user, withdrawals, auditLogs, ledgerEntries, fxRates });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Load error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const account = await prisma.account.findFirst();
    const user = (await prisma.user.findFirst({ where: { role: "OPS_MAKER" } })) || (await prisma.user.findFirst());
    if (!account || !user) return NextResponse.json({ error: "Vault account missing in Neon." }, { status: 404 });

    if (body.action === "DEPOSIT") {
      const amt = Number(body.amount);
      const rail = body.rail || "ACH";
      await prisma.account.update({ where: { id: account.id }, data: { availableBalance: { increment: amt } } });
      await prisma.$executeRawUnsafe('UPDATE "CurrencySubAccount" SET "availableBalance" = "availableBalance" + $1 WHERE "currency" = \'USD\'', amt);
      await prisma.ledgerEntry.create({ data: { accountId: account.id, type: "CREDIT", rail, amount: amt, reference: "DEP-" + Date.now(), description: "USD " + rail + " Deposit" } });
      await prisma.auditLog.create({ data: { actorId: user.id, actorRole: body.role || "OPS_MAKER", action: "USD_DEPOSIT_CREDITED", targetId: account.id, metadata: { detail: "$" + amt.toLocaleString() + " USD settled via " + rail } } });
      return NextResponse.json({ success: true });
    }

    if (body.action === "FX_CONVERT") {
      const from = String(body.fromCurrency);
      const to = String(body.toCurrency);
      const amt = Number(body.amount);
      if (from === to || amt <= 0) return NextResponse.json({ error: "Invalid FX pair." }, { status: 400 });
      const rates = await getLiveFxToUsd();
      const out = (amt * rates[from]) / rates[to];
      await prisma.$executeRawUnsafe('UPDATE "CurrencySubAccount" SET "availableBalance" = "availableBalance" - $1 WHERE "currency" = $2', amt, from);
      await prisma.$executeRawUnsafe('UPDATE "CurrencySubAccount" SET "availableBalance" = "availableBalance" + $1 WHERE "currency" = $2', out, to);
      if (from === "USD") await prisma.account.update({ where: { id: account.id }, data: { availableBalance: { decrement: amt } } });
      if (to === "USD") await prisma.account.update({ where: { id: account.id }, data: { availableBalance: { increment: out } } });
      await prisma.auditLog.create({ data: { actorId: user.id, actorRole: body.role || "OPS_MAKER", action: "LIVE_FX_CONVERSION", targetId: from + "->" + to, metadata: { detail: "Converted " + amt.toLocaleString() + " " + from + " to " + out.toFixed(2) + " " + to } } });
      return NextResponse.json({ success: true });
    }

    if (body.action === "WITHDRAW") {
      const amt = Number(body.amount);
      const rail = body.rail || "ACH";
      if (user.kycStatus !== "VERIFIED" || user.ofacStatus !== "CLEAR") {
        return NextResponse.json({ error: "Compliance Block: KYC and OFAC clearance required." }, { status: 403 });
      }
      if (Number(account.availableBalance) < amt) return NextResponse.json({ error: "Insufficient available USD balance." }, { status: 400 });
      const dual = amt >= 50000 || rail === "FEDWIRE";
      await prisma.account.update({ where: { id: account.id }, data: { availableBalance: { decrement: amt }, lockedBalance: dual ? { increment: amt } : undefined } });
      await prisma.$executeRawUnsafe('UPDATE "CurrencySubAccount" SET "availableBalance" = "availableBalance" - $1, "lockedBalance" = "lockedBalance" + $2 WHERE "currency" = \'USD\'', amt, dual ? amt : 0);
      const wd = await prisma.withdrawalRequest.create({ data: { accountId: account.id, amount: amt, rail, destinationBank: body.destinationBank, routingNumber: body.routingNumber, accountNumber: body.accountNumber, status: dual ? "PENDING_APPROVAL" : "SETTLED", initiatedBy: body.role || "OPS_MAKER" } });
      if (!dual) {
        await prisma.ledgerEntry.create({ data: { accountId: account.id, type: "DEBIT", rail, amount: amt, reference: "WD-" + wd.id.slice(0, 8), description: rail + " to " + body.destinationBank } });
      } else {
        await notifyApprover(wd.id, amt, rail, body.destinationBank, body.routingNumber);
      }
      await prisma.auditLog.create({ data: { actorId: user.id, actorRole: body.role || "OPS_MAKER", action: dual ? "DUAL_APPROVAL_TRIGGERED" : "ACH_PAYOUT_SETTLED", targetId: wd.id, metadata: { detail: (dual ? "Locked $" : "Sent $") + amt.toLocaleString() + " via " + rail } } });
      return NextResponse.json({ success: true });
    }

    if (body.action === "APPROVE_WITHDRAWAL") {
      if (body.role !== "RISK_APPROVER") return NextResponse.json({ error: "Switch Role to Risk Approver first." }, { status: 403 });
      const wd = await prisma.withdrawalRequest.findUniqueOrThrow({ where: { id: body.withdrawalId } });
      const isFundingRequest = wd.destinationBank.startsWith("FUNDING_REQUEST:");

      if (isFundingRequest) {
        await prisma.account.update({ where: { id: wd.accountId }, data: { availableBalance: { increment: wd.amount } } });
        await prisma.withdrawalRequest.update({ where: { id: wd.id }, data: { status: "SETTLED", approvedBy: "RISK_APPROVER" } });
        await prisma.ledgerEntry.create({ data: { accountId: wd.accountId, type: "CREDIT", rail: wd.rail, amount: wd.amount, reference: "CDEP-" + wd.id.slice(0, 8), description: "Admin Approved Client Deposit (" + wd.destinationBank.replace("FUNDING_REQUEST:", "") + ")" } });
        await prisma.auditLog.create({ data: { actorId: user.id, actorRole: "RISK_APPROVER", action: "CLIENT_DEPOSIT_APPROVED", targetId: wd.id, metadata: { detail: "Approved $" + Number(wd.amount).toLocaleString() + " client deposit" } } });
      } else {
        await prisma.account.update({ where: { id: wd.accountId }, data: { lockedBalance: { decrement: wd.amount } } });
        if (wd.accountId === account.id) {
          await prisma.$executeRawUnsafe('UPDATE "CurrencySubAccount" SET "lockedBalance" = "lockedBalance" - $1 WHERE "currency" = \'USD\'', Number(wd.amount));
        }
        await prisma.withdrawalRequest.update({ where: { id: wd.id }, data: { status: "SETTLED", approvedBy: "RISK_APPROVER" } });
        await prisma.ledgerEntry.create({ data: { accountId: wd.accountId, type: "DEBIT", rail: wd.rail, amount: wd.amount, reference: "WD-" + wd.id.slice(0, 8), description: wd.rail + " Approved to " + wd.destinationBank } });
        await prisma.auditLog.create({ data: { actorId: user.id, actorRole: "RISK_APPROVER", action: "USD_PAYOUT_APPROVED", targetId: wd.id, metadata: { detail: "Released $" + Number(wd.amount).toLocaleString() + " " + wd.rail } } });
      }
      return NextResponse.json({ success: true });
    }

    if (body.action === "TOGGLE_COMPLIANCE") {
      await prisma.user.updateMany({ data: { kycStatus: body.kycVerified ? "VERIFIED" : "UNVERIFIED", ofacStatus: body.ofacClear ? "CLEAR" : "BLOCKED" } });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Operation failed" }, { status: 400 });
  }
}
