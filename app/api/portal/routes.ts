import { NextResponse } from "next/server";
import { auth, currentUser } from "@clerk/nextjs/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function getOrCreateClient() {
  const { userId } = await auth();
  if (!userId) return null;

  let user = await prisma.user.findUnique({ where: { clerkId: userId } });
  if (!user) {
    const clerkUser = await currentUser();
    const email = clerkUser?.emailAddresses?.[0]?.emailAddress || userId + "@caseintakehub.com";
    const fullName = [clerkUser?.firstName, clerkUser?.lastName].filter(Boolean).join(" ") || "Vault Client";
    user = await prisma.user.create({
      data: { clerkId: userId, email, fullName, role: "CLIENT", kycStatus: "UNVERIFIED", ofacStatus: "CLEAR" },
    });
  }

  let account = await prisma.account.findFirst({ where: { userId: user.id } });
  if (!account) {
    account = await prisma.account.create({
      data: { userId: user.id, currency: "USD", availableBalance: 0, lockedBalance: 0 },
    });
  }
  return { user, account };
}

export async function GET() {
  try {
    const ctx = await getOrCreateClient();
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const requests = await prisma.withdrawalRequest.findMany({
      where: { accountId: ctx.account.id },
      orderBy: { createdAt: "desc" },
      take: 30,
    });
    const ledgerEntries = await prisma.ledgerEntry.findMany({
      where: { accountId: ctx.account.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return NextResponse.json({ user: ctx.user, account: ctx.account, requests, ledgerEntries });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Load error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await getOrCreateClient();
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();

    if (body.action === "SUBMIT_KYC") {
      if (!body.legalName || !body.taxId || !body.country) {
        return NextResponse.json({ error: "Complete Legal Name, Tax ID (SSN/EIN), and Jurisdiction." }, { status: 400 });
      }
      await prisma.user.update({
        where: { id: ctx.user.id },
        data: { kycStatus: "PENDING_REVIEW", fullName: String(body.legalName) },
      });
      await prisma.auditLog.create({
        data: {
          actorId: ctx.user.id,
          actorRole: "CLIENT",
          action: "CLIENT_VERIFICATION_SUBMITTED",
          targetId: ctx.user.id,
          metadata: {
            detail: "Verification dossier submitted (" + body.country + " • ID: " + body.taxId + " • Doc: " + (body.docName || "ID.pdf") + ")",
          },
        },
      });
      return NextResponse.json({ success: true });
    }

    // STRICT GATE: Block ALL operational activities unless KYC is VERIFIED and OFAC is CLEAR
    if (ctx.user.kycStatus !== "VERIFIED" || ctx.user.ofacStatus !== "CLEAR") {
      await prisma.auditLog.create({
        data: {
          actorId: ctx.user.id,
          actorRole: "CLIENT",
          action: "UNVERIFIED_ACTION_BLOCKED",
          targetId: ctx.account.id,
          metadata: { detail: "Blocked " + String(body.action) + " — KYC status is " + ctx.user.kycStatus },
        },
      });
      return NextResponse.json(
        { error: "Verification Required: Complete Identity & Entity Verification and await Admin clearance before performing any treasury activity." },
        { status: 403 }
      );
    }

    const amt = Number(body.amount);
    const rail = body.rail || "ACH";

    if (body.action === "REQUEST_DEPOSIT") {
      if (!amt || amt <= 0) return NextResponse.json({ error: "Enter a valid USD amount." }, { status: 400 });
      const wd = await prisma.withdrawalRequest.create({
        data: {
          accountId: ctx.account.id,
          amount: amt,
          rail,
          destinationBank: "FUNDING_REQUEST:" + (body.sourceBank || "Wire/ACH"),
          routingNumber: "000000000",
          accountNumber: body.reference || "CLIENT-FUND",
          status: "PENDING_APPROVAL",
          initiatedBy: "CLIENT:" + ctx.user.email,
        },
      });
      await prisma.auditLog.create({
        data: {
          actorId: ctx.user.id,
          actorRole: "CLIENT",
          action: "CLIENT_DEPOSIT_REQUESTED",
          targetId: wd.id,
          metadata: { detail: "Verified client requested $" + amt.toLocaleString() + " USD deposit (Awaiting Admin Approval)" },
        },
      });
      return NextResponse.json({ success: true });
    }

    if (body.action === "CLIENT_PAYOUT") {
      if (!amt || amt <= 0) return NextResponse.json({ error: "Enter a valid USD amount." }, { status: 400 });
      if (!/^\d{9}$/.test(String(body.routingNumber || ""))) {
        return NextResponse.json({ error: "US ABA Routing Number must be 9 digits." }, { status: 400 });
      }
      if (Number(ctx.account.availableBalance) < amt) {
        return NextResponse.json({ error: "Insufficient approved balance. Request funds and wait for Admin approval." }, { status: 400 });
      }

      await prisma.account.update({
        where: { id: ctx.account.id },
        data: { availableBalance: { decrement: amt }, lockedBalance: { increment: amt } },
      });

      const wd = await prisma.withdrawalRequest.create({
        data: {
          accountId: ctx.account.id,
          amount: amt,
          rail,
          destinationBank: body.destinationBank,
          routingNumber: body.routingNumber,
          accountNumber: body.accountNumber,
          status: "PENDING_APPROVAL",
          initiatedBy: "CLIENT:" + ctx.user.email,
        },
      });
      await prisma.auditLog.create({
        data: {
          actorId: ctx.user.id,
          actorRole: "CLIENT",
          action: "CLIENT_PAYOUT_REQUESTED",
          targetId: wd.id,
          metadata: { detail: "Verified client payout $" + amt.toLocaleString() + " (" + rail + ") locked for Admin approval" },
        },
      });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Request failed" }, { status: 400 });
  }
}
