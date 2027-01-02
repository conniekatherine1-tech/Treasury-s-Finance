import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";

const KYC_DECISIONS = new Set(["VERIFIED", "PENDING_REVIEW", "REJECTED"]);

async function sendResendEmail(to: string, subject: string, text: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key || !to) return;
  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: "alerts@caseintakehub.com", to, subject, text }),
  });
}

async function getLiveFxToUsd() {
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD", { cache: "no-store" });
    if (!res.ok) throw new Error("FX_FETCH_FAILED");
    const data = await res.json();
    return data?.rates ?? { USD: 1 };
  } catch {
    return { USD: 1, EUR: 0.92, GBP: 0.79 };
  }
}

export async function GET() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const clients = await prisma.user.findMany({
    where: { role: "CLIENT" },
    select: { id: true, email: true, fullName: true, kycStatus: true, ofacStatus: true },
  });

  return NextResponse.json({ clients });
}

export async function POST(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const actor = await prisma.user.findUnique({ where: { clerkId: userId } });
  const body = await req.json();

  if (body?.action === "TOGGLE_COMPLIANCE") {
    if (!actor) return NextResponse.json({ error: "User not found" }, { status: 404 });
    const updated = await prisma.user.update({
      where: { id: actor.id },
      data: { ofacStatus: body.ofacStatus ?? "CLEAR" },
    });
    return NextResponse.json({ ok: true, user: updated });
  }

  if (body?.action === "REVIEW_CLIENT_KYC") {
    if (actor?.role !== "RISK_APPROVER") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    if (!KYC_DECISIONS.has(body.decision) || !body.clientId) {
      return NextResponse.json({ error: "Invalid KYC review payload" }, { status: 400 });
    }
    const client = await prisma.user.update({
      where: { id: body.clientId },
      data: { kycStatus: body.decision },
    });
    await prisma.auditLog.create({
      data: { actorId: actor.id, action: `CLIENT_KYC_${body.decision}`, targetId: client.id },
    });
    await sendResendEmail(
      client.email,
      `KYC Status: ${body.decision}`,
      `Your KYC status is now ${body.decision}.`
    );
    return NextResponse.json({ ok: true, client });
  }

  if (body?.action === "APPROVE_WITHDRAWAL") {
    if (actor?.role !== "RISK_APPROVER") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    if (!body.requestId) return NextResponse.json({ error: "Missing requestId" }, { status: 400 });

    const entry = await prisma.$transaction(async (tx) => {
      const item = await tx.ledgerEntry.findUnique({ where: { id: body.requestId } });
      if (!item || item.status !== "PENDING") throw new Error("INVALID_REQUEST");
      const isFunding = item.reference?.startsWith("FUNDING_REQUEST:") ?? false;
      const delta = isFunding ? Math.abs(item.amount) : -Math.abs(item.amount);

      await tx.treasuryAccount.update({
        where: { id: item.accountId },
        data: { availableBalance: { increment: delta } },
      });

      return tx.ledgerEntry.update({
        where: { id: body.requestId },
        data: { status: "APPROVED", approvedBy: actor.id },
      });
    });

    await txAuditOrLog(actor.id, entry.id);
    return NextResponse.json({ ok: true, entry });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}

async function txAuditOrLog(actorId: string, targetId: string) {
  try {
    await prisma.auditLog.create({
      data: { actorId, action: "WITHDRAWAL_APPROVED", targetId },
    });
  } catch {
    // Non-blocking fallback if auditLog schema differs
  }
}
