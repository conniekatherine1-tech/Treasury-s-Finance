"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Vault, ShieldCheck, ArrowRight, Lock, Landmark, FileCheck2, RefreshCcw, CheckCircle2 } from "lucide-react";

const REQUEST_CATEGORIES = [
  "Asset Recovery & Fund Tracing",
  "Unauthorized Wire / ACH Recall",
  "Escrow Release & Liquidity Custody",
  "Cross-Border FX & Treasury Settlement",
  "Corporate Account Onboarding (KYB)",
];

export default function TreasuryAssetRecoveryLandingPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [requestType, setRequestType] = useState(REQUEST_CATEGORIES[0]);
  const [estimatedValue, setEstimatedValue] = useState("$25,000 – $100,000");
  const [details, setDetails] = useState("");

  const handleStartCase = (e: React.FormEvent) => {
    e.preventDefault();
    if (typeof window !== "undefined") {
      localStorage.setItem("tv_intake_request", JSON.stringify({ fullName, email, requestType, estimatedValue, details }));
    }
    router.push("/sign-up");
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <nav className="max-w-6xl mx-auto px-6 py-5 flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-emerald-500/10 border border-emerald-500/30 rounded-xl">
            <Vault className="w-6 h-6 text-emerald-400" />
          </div>
          <div>
            <span className="text-xl font-bold tracking-tight block leading-none">Treasury Vault</span>
            <span className="text-[11px] text-emerald-400 font-medium">Custody, Asset Recovery &amp; Clearing</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/sign-in" className="px-4 py-2 text-sm text-slate-300 hover:text-white font-medium">
            Client Sign In
          </Link>
          <Link href="/portal" className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-semibold rounded-lg">
            Access Portal
          </Link>
        </div>
      </nav>
      <main className="max-w-6xl mx-auto px-6 py-12 md:py-20 space-y-20">
        <section className="grid lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-medium">
              Institutional Asset Recovery • Escrow Custody • US Settlement
            </div>
            <h1 className="text-4xl md:text-5xl font-bold tracking-tight leading-tight">
              Secure Asset Recovery &amp; Controlled Treasury Settlement.
            </h1>
            <p className="text-base md:text-lg text-slate-400 leading-relaxed">
              Submit a verified case intake for institutional asset recovery, wire recall tracing, or custodial liquidity management. Every account operates under dual-approval risk governance and strict KYC/OFAC compliance.
            </p>
            <div className="grid sm:grid-cols-2 gap-3 pt-2 text-sm text-slate-300">
              <div className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" /> Dedicated Client Case &amp; Escrow Vault</div>
              <div className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" /> ACH, Same-Day ACH &amp; Fedwire Clearing</div>
              <div className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" /> Maker-Checker Risk Approver Sign-Off</div>
              <div className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" /> Multi-Currency USD, EUR, GBP &amp; NGN</div>
            </div>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link href="/sign-in" className="inline-flex items-center gap-2 px-5 py-3 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold rounded-xl text-sm">
                Existing Client Sign In <ArrowRight className="w-4 h-4" />
              </Link>
              <Link href="/dashboard" className="inline-flex items-center gap-2 px-5 py-3 bg-slate-950 hover:bg-slate-900 border border-slate-800 text-slate-400 font-medium rounded-xl text-sm">
                Staff / Risk Approver Login
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 bg-slate-900 border border-slate-800 p-6 md:p-7 rounded-2xl shadow-2xl">
            <h2 className="text-xl font-bold">Client Access &amp; Case Intake</h2>
            <p className="text-xs text-slate-400 mt-1 mb-5">
              Select your request type below to open your client portal and submit documentation for review.
            </p>
            <form onSubmit={handleStartCase} className="space-y-3.5">
              <div>
                <label className="text-xs text-slate-400">Primary Request Category</label>
                <select value={requestType} onChange={(e) => setRequestType(e.target.value)} className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2.5 text-sm text-slate-100">
                  {REQUEST_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-400">Full Name / Entity</label>
                  <input required placeholder="Jane Doe / Acme LLC" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="text-xs text-slate-400">Estimated Value (USD)</label>
                  <select value={estimatedValue} onChange={(e) => setEstimatedValue(e.target.value)} className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm">
                    <option>Under $25,000</option>
                    <option>$25,000 – $100,000</option>
                    <option>$100,000 – $500,000</option>
                    <option>$500,000+</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs text-slate-400">Work or Personal Email</label>
                <input required type="email" placeholder="client@domain.com" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="text-xs text-slate-400">Brief Summary of Asset Recovery or Treasury Need</label>
                <textarea rows={3} placeholder="Include bank/institution name, transaction reference, or recovery details..." value={details} onChange={(e) => setDetails(e.target.value)} className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm" />
              </div>
              <button type="submit" className="w-full flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold py-3 rounded-xl text-sm">
                Continue to Client Account &amp; Sign Up <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        </section>

        <section className="grid md:grid-cols-3 gap-6">
          <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl space-y-3">
            <RefreshCcw className="w-7 h-7 text-emerald-400" />
            <h3 className="text-lg font-semibold">Asset Recovery &amp; Tracing</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Structured intake, ledger verification, and compliance documentation for disputed transfers, frozen accounts, and asset recovery claims.
            </p>
          </div>
          <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl space-y-3">
            <Lock className="w-7 h-7 text-amber-400" />
            <h3 className="text-lg font-semibold">Admin-Controlled Escrow</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Every client credit, recovery disbursement, and Fedwire transfer remains locked until verified and approved by an authorized Risk Approver.
            </p>
          </div>
          <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl space-y-3">
            <FileCheck2 className="w-7 h-7 text-sky-400" />
            <h3 className="text-lg font-semibold">KYC/KYB &amp; Audit Statements</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Upload SSN/EIN verification inside your client portal, monitor approval status in real time, and export CSV/PDF audit trails.
            </p>
          </div>
        </section>

        <footer className="border-t border-slate-800 pt-8 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Dual-Approval Custody • BSA/AML &amp; OFAC Screened • Double-Entry Ledger</span>
          </div>
          <span>© {new Date().getFullYear()} Treasury Vault. All rights reserved.</span>
        </footer>
      </main>
    </div>
  );
}
