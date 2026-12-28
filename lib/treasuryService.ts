import { PrismaClient, UserRole, PaymentRail } from "@prisma/client";

const prisma = new PrismaClient();
const DUAL_APPROVAL_THRESHOLD_USD = 50000;

export function isValidAbaRouting(routing: string): boolean {
  if (!/^\d{9}$/.test(routing)) return false;
  const d = routing.split("").map(Number);
  const checksum =
    3 * (d[0] + d[3] + d[6]) +
    7 * (d[1] + d[4] + d[7]) +
    1 * (d[2] + d[5] + d[8]);
  return checksum % 10 === 0;
}

export async function processDeposit(
  accountId: string,
  amount: number,
  reference: string,
  actorId: string,
  rail: PaymentRail = "ACH"
) {
  return await prisma.$transaction(async (tx) => {
    const account = await tx.account.update({
      where: { id: accountId },
      data: { availableBalance: { increment: amount } },
    });

    await tx.ledgerEntry.create({
      data: {
        accountId,
        type: "CREDIT",
        rail,
        amount,
        reference,
        description: `USD ${rail} Deposit Settled`,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId,
        actorRole: "OPS_MAKER",
        action: "USD_DEPOSIT_SETTLED",
        targetId: accountId,
        metadata: { amount, rail, reference },
      },
    });

    return account;
  });
}

export async function requestWithdrawal(
  accountId: string,
  amount: number,
  rail: PaymentRail,
  destinationBank: string,
  routingNumber: string,
  accountNumber: string,
  actorId: string
) {
  if (!isValidAbaRouting(routingNumber)) {
    throw new Error("INVALID_ABA_ROUTING: Provide a valid 9-digit US routing number.");
  }

  return await prisma.$transaction(async (tx) => {
    const account = await tx.account.findUniqueOrThrow({
      where: { id: accountId },
      include: { user: true },
    });

    if (account.user.kycStatus !== "VERIFIED") {
      throw new Error("KYC_BLOCK: Complete US SSN/EIN verification before withdrawing.");
    }

    if (account.user.ofacStatus !== "CLEAR") {
      throw new Error("OFAC_HOLD: Account flagged for AML/sanctions review.");
    }

    if (Number(account.availableBalance) < amount) {
      throw new Error("INSUFFICIENT_LIQUIDITY: Available USD balance is too low.");
    }

    await tx.account.update({
      where: { id: accountId },
      data: {
        availableBalance: { decrement: amount },
        lockedBalance: { increment: amount },
      },
    });

    const needsDualApproval = amount >= DUAL_APPROVAL_THRESHOLD_USD || rail === "FEDWIRE";

    const withdrawal = await tx.withdrawalRequest.create({
      data: {
        accountId,
        amount,
        rail,
        destinationBank,
        routingNumber,
        accountNumber,
        status: needsDualApproval ? "PENDING_APPROVAL" : "APPROVED",
        initiatedBy: actorId,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId,
        actorRole: "OPS_MAKER",
        action: "USD_WITHDRAWAL_INITIATED",
        targetId: withdrawal.id,
        metadata: { amount, rail, destinationBank, needsDualApproval },
      },
    });

    return withdrawal;
  });
}

export async function approveWithdrawal(
  withdrawalId: string,
  approverId: string,
  approverRole: UserRole
) {
  if (approverRole !== "RISK_APPROVER") {
    throw new Error("UNAUTHORIZED: Only Risk & Governance Approvers can authorize USD payouts.");
  }

  return await prisma.$transaction(async (tx) => {
    const request = await tx.withdrawalRequest.findUniqueOrThrow({
      where: { id: withdrawalId },
    });

    if (request.initiatedBy === approverId) {
      throw new Error("GOVERNANCE_VIOLATION: Maker cannot approve their own disbursement.");
    }

    await tx.account.update({
      where: { id: request.accountId },
      data: { lockedBalance: { decrement: request.amount } },
    });

    await tx.ledgerEntry.create({
      data: {
        accountId: request.accountId,
        type: "DEBIT",
        rail: request.rail,
        amount: request.amount,
        reference: `WD-${request.id}`,
        description: `${request.rail} Payout to ${request.destinationBank} (ABA ${request.routingNumber})`,
      },
    });

    const settled = await tx.withdrawalRequest.update({
      where: { id: withdrawalId },
      data: { status: "SETTLED", approvedBy: approverId },
    });

    await tx.auditLog.create({
      data: {
        actorId: approverId,
        actorRole: approverRole,
        action: "USD_WITHDRAWAL_APPROVED_AND_SETTLED",
        targetId: withdrawalId,
        metadata: { amount: request.amount, rail: request.rail },
      },
    });

    return settled;
  });
}
