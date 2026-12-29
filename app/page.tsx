import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import {
  Vault,
  ShieldCheck,
  ArrowRight,
  Lock,
  Landmark,
  FileCheck2,
} from "lucide-react";

export default async function TreasuryVaultLandingPage() {
  const { userId } = await auth();
  if (userId) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <nav className="max-w-6xl mx-auto px-6 py-6 flex items-center justify-between border-b border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-emerald-500/10 border border-emerald-500/30 rounded-xl">
            <Vault className="w-6 h-6 text-emerald-400" />
          </div>
          <span className="text-xl font-bold tracking-tight">Treasury Vault</span>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/sign-in"
            className="px-4 py-2 text-sm text-slate-300 hover:text-white font-medium"
          >
            Sign In
          </Link>
          <Link
            href="/sign-up"
            className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-semibold rounded-lg"
          >
            Open Vault Account
          </Link>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-6 py-16 md:py-24 space-y-20">
        <section className="max-w-3xl space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-medium">
            US Institutional Cash Operations &amp; Governance
          </div>
          <h1 className="text-4xl md:text-6xl font-bold tracking-tight leading-tight">
            Programmable USD Liquidity with Built-In Treasury Controls.
          </h1>
          <p className="text-lg text-slate-400 leading-relaxed">
            Manage operational cash, settle Standard ACH, Same-Day ACH, and Fedwire
            disbursements, and enforce dual-approval governance and KYC/OFAC screening
            from a single double-entry ledger.
          </p>
          <div className="flex flex-wrap gap-4 pt-2">
            <Link
              href="/sign-up"
              className="inline-flex items-center gap-2 px-6 py-3.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl text-sm"
            >
              Start Onboarding <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/sign-in"
              className="inline-flex items-center gap-2 px-6 py-3.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold rounded-xl text-sm"
            >
              Operator Login
            </Link>
          </div>
        </section>

        <section className="grid md:grid-cols-3 gap-6">
          <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl space-y-3">
            <Landmark className="w-7 h-7 text-emerald-400" />
            <h2 className="text-lg font-semibold">USD Multi-Rail Settlement</h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              Real-time USD vault positioning with 9-digit ABA routing validation across
              Standard ACH, Same-Day ACH, and Fedwire networks.
            </p>
          </div>

          <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl space-y-3">
            <Lock className="w-7 h-7 text-amber-400" />
            <h2 className="text-lg font-semibold">Maker-Checker Governance</h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              Disbursements of $50,000+ USD or Fedwire transfers automatically lock in
              escrow until authorized by an independent Risk Approver.
            </p>
          </div>

          <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl space-y-3">
            <FileCheck2 className="w-7 h-7 text-sky-400" />
            <h2 className="text-lg font-semibold">Automated KYC/KYB &amp; OFAC</h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              Enforces SSN/EIN entity verification, continuous OFAC sanctions screening,
              and immutable audit logs on every movement of funds.
            </p>
          </div>
        </section>

        <footer className="border-t border-slate-800 pt-8 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>SOC 2 Aligned Architecture • Double-Entry Ledger • BSA/AML Ready</span>
          </div>
          <span>© {new Date().getFullYear()} Treasury Vault. All rights reserved.</span>
        </footer>
      </main>
    </div>
  );
}
