import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const FX_RATES_TO_USD: Record<string, number> = {
  USD: 1.0,
  EUR: 1.08,
  GBP: 1.27,
  NGN: 0.00065,
};

async function sendRiskApprovalEmail(details: {
  withdrawalId: string;
  amount: number;
  rail: string;
  bank: string;
  routing: string;
}) {
  const apiKey = process.env.RESEND_API_KEY;
  const approverEmail = process.env.RISK_APPROVER_EMAIL;
  if (!apiKey || !approverEmail) return;

  await fetch("https://resend.com", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: "Treasury Vault Alerts <onboarding@resend.dev>",
      to: [approverEmail],
      subject: `[Action Required] Dual Approval Needed: $${details.amount.toLocaleString()} ${details.rail}`,
      html: `
        <div style="font-family: sans-serif; padding: 20px; background: #0f172a; color: #f8fafc;">
          <h2 style="color: #fbbf24;">Treasury Vault — Risk Approval Required</h2>
          <p>An Ops Maker queued a high-value or Fedwire disbursement into escrow:</p>
          <ul>
            <li><strong>Reference ID:</strong> ${details.withdrawalId}</li>
            <li><strong>Amount:</strong> $${details.amount.toLocaleString()} USD</li>
            <li><strong>Rail:</strong> ${details.rail}</li>
            <li><strong>Beneficiary:</strong> ${details.bank} (ABA ${details.routing})</li>
          </ul>
          <p>Log in to your <strong>Risk Approver</strong> dashboard to review and release funds.</p>
        </div>
      `,
    }),
  });
}

export async function GET() {
  try {
    const account = await prisma.account.findFirst();
    const subAccounts = await prisma.$queryRawUnsafe<
      Array<{
        id: string;
        currency: string;
        symbol: string;
        availableBalance: string;
        lockedBalance: string;
      }>
    >(`SELECT * FROM "CurrencySubAccount" ORDER BY "id" ASC`);

    const user = await prisma.user.findFirst();
    const withdrawals = await prisma.withdrawalRequest.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
    });
    const auditLogs = await prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
    });
    const ledgerEntries = await prisma.ledgerEntry.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return NextResponse.json({
      account,
      subAccounts,
      user,
      withdrawals,
      auditLogs,
      ledgerEntries,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load treasury state";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action } = body;

    const account = await prisma.account.findFirst();
    const user = await prisma.user.findFirst();
    if (!account || !user) {
      return NextResponse.json({ error: "Vault account not initialized in Neon." }, { status: 404 });
    }

    if (action === "DEPOSIT") {
      const amount = Number(body.amount);
      const rail = body.rail || "ACH";

      await prisma.account.update({
        where: { id: account.id },
        data: { availableBalance: { increment: amount } },
      });

      await prisma.$executeRawUnsafe(
        `UPDATE "CurrencySubAccount" SET "availableBalance" = "availableBalance" + $1 WHERE "currency" = 'USD'`,
        amount
      );

      await prisma.ledgerEntry.create({
        data: {
          accountId: account.id,
          type: "CREDIT",
          rail,
          amount,
          reference: `DEP-${Date.now()}`,
          description: `USD ${rail} Deposit Settled`,
        },
      });

      await prisma.auditLog.create({
        data: {
          actorId: user.id,
          actorRole: body.role || "OPS_MAKER",
          action: "USD_DEPOSIT_CREDITED",
          targetId: account.id,
          metadata: { detail: `$${amount.toLocaleString()} USD settled via ${rail}` },
        },
      });

      return NextResponse.json({ success: true });
    }

    if (action === "FX_CONVERT") {
      const fromCurrency = String(body.fromCurrency);
      const toCurrency = String(body.toCurrency);
      const amount = Number(body.amount);

      if (fromCurrency === toCurrency || amount <= 0) {
        return NextResponse.json({ error: "Invalid FX conversion parameters." }, { status: 400 });
      }

      const usdValue = amount * FX_RATES_TO_USD[fromCurrency];
      const convertedAmount = usdValue / FX_RATES_TO_USD[toCurrency];

      await prisma.$executeRawUnsafe(
        `UPDATE "CurrencySubAccount" SET "availableBalance" = "availableBalance" - $1 WHERE "currency" = $2`,
        amount,
        fromCurrency
      );

      await prisma.$executeRawUnsafe(
        `UPDATE "CurrencySubAccount" SET "availableBalance" = "availableBalance" + $1 WHERE "currency" = $2`,
        convertedAmount,
        toCurrency
      );

      if (fromCurrency === "USD") {
        await prisma.account.update({
          where: { id: account.id },
          data: { availableBalance: { decrement: amount } },
        });
      } else if (toCurrency === "USD") {
        await prisma.account.update({
          where: { id: account.id },
          data: { availableBalance: { increment: convertedAmount } },
        });
      }

      await prisma.auditLog.create({
        data: {
          actorId: user.id,
          actorRole: body.role || "OPS_MAKER",
          action: "FX_CONVERSION_SETTLED",
          targetId: `${fromCurrency}->${toCurrency}`,
          metadata: {
            detail: `Converted ${amount.toLocaleString()} ${fromCurrency} to ${convertedAmount.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${toCurrency}`,
          },
        },
      });

      return NextResponse.json({ success: true, convertedAmount });
    }

    if (action === "WITHDRAW") {
      const amount = Number(body.amount);
      const rail = body.rail || "ACH";

      if (user.kycStatus !== "VERIFIED" || user.ofacStatus !== "CLEAR") {
        await prisma.auditLog.create({
          data: {
            actorId: user.id,
            actorRole: body.role || "OPS_MAKER",
            action: "BLOCKED_COMPLIANCE",
            targetId: account.id,
            metadata: { detail: `Rejected $${amount.toLocaleString()} USD ${rail} payout` },
          },
        });
        return NextResponse.json(
          { error: "Compliance Block: Entity must pass US KYC (SSN/EIN) and OFAC screening." },
          { status: 403 }
        );
      }

      if (Number(account.availableBalance) < amount) {
        return NextResponse.json(
          { error: "Liquidity Block: Insufficient available USD vault balance." },
          { status: 400 }
        );
      }

      const needsDualApproval = amount >= 50000 || rail === "FEDWIRE";

      await prisma.account.update({
        where: { id: account.id },
        data: {
          availableBalance: { decrement: amount },
          lockedBalance: needsDualApproval ? { increment: amount } : undefined,
        },
      });

      await prisma.$executeRawUnsafe(
        `UPDATE "CurrencySubAccount" SET "availableBalance" = "availableBalance" - $1, "lockedBalance" = "lockedBalance" + $2 WHERE "currency" = 'USD'`,
        amount,
        needsDualApproval ? amount : 0
      );

      const withdrawal = await prisma.withdrawalRequest.create({
        data: {
          accountId: account.id,
          amount,
          rail,
          destinationBank: body.destinationBank,
          routingNumber: body.routingNumber,
          accountNumber: body.accountNumber,
          status: needsDualApproval ? "PENDING_APPROVAL" : "SETTLED",
          initiatedBy: body.role || "OPS_MAKER",
        },
      });

      if (!needsDualApproval) {
        await prisma.ledgerEntry.create({
          data: {
            accountId: account.id,
            type: "DEBIT",
            rail,
            amount,
            reference: `WD-${withdrawal.id.slice(0, 8)}`,
            description: `${rail} Payout to ${body.destinationBank} (ABA ${body.routingNumber})`,
          },
        });
      } else {
        await sendRiskApprovalEmail({
          withdrawalId: withdrawal.id,
          amount,
          rail,
          bank: body.destinationBank,
          routing: body.routingNumber,
        });
      }

      await prisma.auditLog.create({
        data: {
          actorId: user.id,
          actorRole: body.role || "OPS_MAKER",
          action: needsDualApproval ? "DUAL_APPROVAL_TRIGGERED" : "ACH_PAYOUT_SETTLED",
          targetId: withdrawal.id,
          metadata: {
            detail: needsDualApproval
              ? `${withdrawal.id} ($${amount.toLocaleString()} via ${rail}) locked in escrow & Risk Approver alerted`
              : `$${amount.toLocaleString()} USD sent to ${body.destinationBank} (ABA ${body.routingNumber})`,
          },
        },
      });

      return NextResponse.json({ success: true });
    }

    if (action === "APPROVE_WITHDRAWAL") {
      if (body.role !== "RISK_APPROVER") {
        return NextResponse.json(
          { error: "RBAC Violation: Switch Active Role to Risk Approver to release USD funds." },
          { status: 403 }
        );
      }

      const wd = await prisma.withdrawalRequest.findUniqueOrThrow({
        where: { id: body.withdrawalId },
      });

      await prisma.account.update({
        where: { id: account.id },
        data: { lockedBalance: { decrement: wd.amount } },
      });

      await prisma.$executeRawUnsafe(
        `UPDATE "CurrencySubAccount" SET "lockedBalance" = "lockedBalance" - $1 WHERE "currency" = 'USD'`,
        Number(wd.amount)
      );

      await prisma.withdrawalRequest.update({
        where: { id: wd.id },
