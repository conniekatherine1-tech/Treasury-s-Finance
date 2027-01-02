import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";

const KYC_STATES = new Set(["VERIFIED", "PENDING_REVIEW", "REJECTED"]);

export async function POST(req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const { action, targetUserId, kycStatus, requestId, note } = body ?? {};

    if (action === "REVIEW_CLIENT_KYC") {
      if (!targetUserId || !KYC_STATES.has(kycStatus)) {
        return NextResponse.json({ error: "Invalid KYC payload" }, { status: 400 });
      }
      const updated = await prisma.clientProfile.update({
        where: { userId: targetUserId },
        data: { kycStatus, reviewedBy: userId, reviewNote: note ?? null },
      });
      return NextResponse.json({ ok: true, profile: updated });
    }

    if (action === "APPROVE_WITHDRAWAL") {
      if (!requestId) return NextResponse.json({ error: "Missing requestId" }, { status: 400 });
      const result = await prisma.$transaction(async (tx) => {
        const item = await tx.ledgerEntry.findUnique({ where: { id: requestId } });
        if (!item || item.status !== "PENDING") throw new Error("INVALID_REQUEST");
        const isFunding = item.reference?.startsWith("FUNDING_REQUEST:") ?? false;
        const delta = isFunding ? Math.abs(item.amount) : -Math.abs(item.amount);
        await tx.treasuryAccount.update({
          where: { id: item.accountId },
          data: { availableBalance: { increment: delta } },
        });
        return tx.ledgerEntry.update({
          where: { id: requestId },
          data: { status: "APPROVED", approvedBy: userId, kind: isFunding ? "FUNDING" : "PAYOUT" },
        });
      });
      return NextResponse.json({ ok: true, entry: result });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Treasury error";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
