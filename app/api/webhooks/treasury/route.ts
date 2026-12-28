import { NextResponse } from "next/server";
import { processDeposit } from "@/lib/treasuryService";

export async function POST(req: Request) {
  try {
    const event = await req.json();

    if (event.type === "treasury.received_credit.succeeded") {
      const credit = event.data.object;
      const amountUsd = credit.amount / 100;
      const rail = credit.network === "wire" ? "FEDWIRE" : "ACH";

      await processDeposit(
        credit.financial_account_id,
        amountUsd,
        credit.id,
        "SYSTEM_WEBHOOK",
        rail
      );
    }

    return NextResponse.json({ received: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Webhook processing error";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
