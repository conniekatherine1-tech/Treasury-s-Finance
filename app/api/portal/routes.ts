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
    const email = clerkUser?.emailAddresses?.[0]?.emailAddress || userId + "@https://caseintakehub.com";
    const fullName = [clerkUser?.firstName, clerkUser?.lastName].filter(Boolean).join(" ") || "Vault Client";
    user = await prisma.user.create({
      data: {
        clerkId: userId,
        email,
        fullName,
        role: "CLIENT",
        kycStatus: "VERIFIED",
        ofacStatus: "CLEAR",
      },
    });
  }

  let account = await prisma.account.findFirst({ where: { userId: user.id } });
  if (!account) {
    account = await prisma.account.create({
      data: {
        userId: user.id,
        currency: "USD",
        availableBalance: 50000,
        lockedBalance: 0,
      },
    });
  }

  return { user, account };
}

export async function GET() {
  try {
    const ctx = await getOrCreateClient();
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const withdrawals = await prisma.withdrawalRequest.findMany({
      where: { accountId: ctx.account.id },
      orderBy: { createdAt: "desc" },
      take: 25,
    });
    const ledgerEntries = await prisma.ledgerEntry.findMany({
      where: { accountId: ctx.account.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return NextResponse.json({
      user: ctx.user,
      account: ctx.account,
      withdrawals,
      ledgerEntries,
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Portal load error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await getOrCreateClient();
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const amt = Number(body.amount);
    const rail = body.rail || "ACH";

    if (body.action === "CLIENT_DEPOSIT") {
      if (!amt || amt <= 0) return NextResponse.json({ error: "Enter a valid USD amount." }, { status: 400 });
      await prisma.account.update({ where: { id: ctx.account.id }, data: { availableBalance: { increment: amt } } });
      await prisma.ledgerEntry.create({
        data: { accountId: ctx.account.id, type: "CREDIT", rail, amount: amt, reference: "CDEP-" + Date.now(), description: "Client " + rail + " Funding" },
      });
      return NextResponse.json({ success: true });
    }

    if (body.action === "CLIENT_PAYOUT") {
      if (!amt || amt <= 0) return NextResponse.json({ error: "Enter a valid USD amount." }, { status: 400 });
      if (!/^\d{9}$/.test(String(body.routingNumber || ""))) {
        return NextResponse.json({ error: "US ABA Routing Number must be 9 digits." }, { status: 400 });
      }
      if (ctx.user.kycStatus !== "VERIFIED" || ctx.user.ofacStatus !== "CLEAR") {
        return NextResponse.json({ error: "Account pending KYC/OFAC clearance." }, { status: 403 });
      }
      if (Number(ctx.account.availableBalance) < amt) {
        return NextResponse.json({ error: "Insufficient available client USD balance." }, { status: 400 });
      }

      // All external client payouts route to Escrow / Pending Risk Approver review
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
          action: "CLIENT_PAYOUT_QUEUED",
          targetId: wd.id,
          metadata: { detail: "Client " + ctx.user.email + " queued $" + amt.toLocaleString() + " (" + rail + ")" },
        },
      });

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Request failed" }, { status: 400 });
  }
}
