import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { PrismaClient } from "@prisma/client";
import {
processDeposit,
requestWithdrawal,
approveWithdrawal,
} from "@/lib/treasuryService";

const prisma = new PrismaClient();

export async function GET(req: Request) {
try {
const { userId } = await auth();
if (!userId) {
return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

const { searchParams } = new URL(req.url);
const accountId = searchParams.get("accountId") || "acct_default";

const account = await prisma.account.findUnique({
  where: { id: accountId },
  include: { user: true },
});

const withdrawals = await prisma.withdrawalRequest.findMany({
  where: { accountId },
  orderBy: { createdAt: "desc" },
  take: 20,
});

const auditLogs = await prisma.auditLog.findMany({
  orderBy: { createdAt: "desc" },
  take: 25,
});

return NextResponse.json({ account, withdrawals, auditLogs });
} catch (err: unknown) {
const message = err instanceof Error ? err.message : "Failed to load vault state";
return NextResponse.json({ error: message }, { status: 400 });
}
}

export async function POST(req: Request) {
try {
const { userId, sessionClaims } = await auth();
const role = sessionClaims?.metadata?.role;

if (!userId || !role) {
  return NextResponse.json(
    { error: "RBAC_BLOCK: Assign OPS_MAKER or RISK_APPROVER role in Clerk Public Metadata." },
    { status: 403 }
  );
}

const body = await req.json();
const { action } = body;

if (action === "DEPOSIT") {
  if (role !== "OPS_MAKER" && role !== "RISK_APPROVER") {
    return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
  }
  const result = await processDeposit(
    body.accountId || "acct_default",
    Number(body.amount),
    `DEP-${Date.now()}`,
    userId,
    body.rail || "ACH"
  );
  return NextResponse.json({
    success: true,
    message: $${Number(body.amount).toLocaleString()} USD credited via ${body.rail || "ACH"}.,
    data: result,
  });
}

if (action === "WITHDRAW") {
  if (role !== "OPS_MAKER" && role !== "RISK_APPROVER") {
    return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
  }
  const result = await requestWithdrawal(
    body.accountId || "acct_default",
    Number(body.amount),
    body.rail || "ACH",
    body.destinationBank,
    body.routingNumber,
    body.accountNumber,
    userId
  );
  return NextResponse.json({
    success: true,
    message:
      result.status === "PENDING_APPROVAL"
        ?default";

const account = await prisma.account.findUnique({
  wh        : ${result.id} approved for settlement.,
    data: result,
  });
}

if (action === "APPROVE_WITHDRAWAL") {
  if (role !== "RISK_APPROVER") {
    return NextResponse.json(
      { error: "GOVERNANCE_BLOCK: Only RISK_APPROVER can authorize payouts." },
      { status: 403 }
    );
  }
  const result = await approveWithdrawal(body.withdrawalId, userId, role);
  return NextResponse.json({
    success: true,
    message: ${result.id} authorized and settled.,
    data: result,
  });
}

if (action === "UPDATE_COMPLIANCE") {
  if (role !== "RISK_APPROVER") {
    return NextResponse.json(
      { error: "GOVERNANCE_BLOCK: Only RISK_APPROVER can modify KYC/OFAC status." },
      { status: 403 }
    );
  }
  const account = await prisma.account.findUniqueOrThrow({
    where: { id: body.accountId || "acct_default" },
  });
  await prisma.user.update({
    where: { id: account.userId },
    data: { [body.field]: body.value },
  });
  await prisma.auditLog.create({
    data: {
      actorId: userId,
      actorRole: role,
      action:ount.findUnique({
  where: { id: accountId },
  in
      targetId: account.userId,
      metadata: { field: body.field, value: body.value },
    },
  });
  return NextResponse.json({
    success: true,
    message: Updated ${body.field} to ${body.value}.,
  });
}

return NextResponse.json({ error: "Invalid treasury action" }, { status: 400 });
} catch (err: unknown) {
const message = err instanceof Error ? err.message : "Transaction failed";
[12/28/2026 10:08 PM] My Number: return NextResponse.json({ error: message }, { status: 400 });
}
}
