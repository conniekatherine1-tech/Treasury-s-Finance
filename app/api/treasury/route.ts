import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { PrismaClient } from "@prisma/client";
import {
  processDeposit,
  requestWithdrawal,
  approveWithdrawal,
} from "@/lib/treasuryService";

const prisma = new PrismaClient();

export async function GET() {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const account = await prisma.account.findFirst({
      include: { user: true },
    });

    const withdrawals = await prisma.withdrawalRequest.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
    });

    const auditLogs = await prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
    });

    return NextResponse.json({
      user: account?.user || null,
      account,
      withdrawals,
      auditLogs,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load ledger";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { userId, sessionClaims } = await auth();
    const role = sessionClaims?.metadata?.role || "RISK_APPROVER";

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized session" }, { status: 401 });
    }

    const body = await req.json();
    const { action } = body;

    if (action === "DEPOSIT") {
      const result = await processDeposit(
        body.accountId,
        Number(body.amount),
        `DEP-${Date.now()}`,
        userId,
        body.rail || "ACH"
      );
      return NextResponse.json({ success: true, data: result });
    }

    if (action === "WITHDRAW") {
      const result = await requestWithdrawal(
        body.accountId,
        Number(body.amount),
        body.rail || "ACH",
        body.destinationBank,
        body.routingNumber,
        body.accountNumber,
        userId
      );
      return NextResponse.json({ success: true, data: result });
    }

    if (action === "APPROVE_WITHDRAWAL") {
      if (role !== "RISK_APPROVER") {
        return NextResponse.json(
          { error: "GOVERNANCE_BLOCK: Only RISK_APPROVER can authorize payouts." },
          { status: 403 }
        );
      }
      const result = await approveWithdrawal(body.withdrawalId, userId, role);
      return NextResponse.json({ success: true, data: result });
    }

    if (action === "UPDATE_COMPLIANCE") {
      const account = await prisma.account.findFirst();
      if (!account) {
        return NextResponse.json({ error: "Account not found" }, { status: 404 });
      }
      const updatedUser = await prisma.user.update({
        where: { id: account.userId },
        data: { [body.field]: body.value },
      });
      return NextResponse.json({ success: true, data: updatedUser });
    }

    return NextResponse.json({ error: "Invalid treasury action" }, { status: 400 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Transaction failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
