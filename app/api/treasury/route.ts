import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import {
  processDeposit,
  requestWithdrawal,
  approveWithdrawal,
} from "@/lib/treasuryService";

export async function POST(req: Request) {
  try {
    const { userId, sessionClaims } = await auth();
    const role = sessionClaims?.metadata?.role;

    if (!userId || !role) {
      return NextResponse.json({ error: "Unauthorized session" }, { status: 401 });
    }

    const body = await req.json();
    const { action } = body;

    if (action === "DEPOSIT") {
      if (role !== "OPS_MAKER" && role !== "RISK_APPROVER") {
        return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
      }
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
      if (role !== "OPS_MAKER" && role !== "RISK_APPROVER") {
        return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
      }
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

    return NextResponse.json({ error: "Invalid treasury action" }, { status: 400 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Transaction failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
