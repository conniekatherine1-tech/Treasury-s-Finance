"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSignIn } from "@clerk/nextjs";
import { DollarSign, TrendingUp, Lock, ShieldCheck, ArrowRight, Eye, EyeOff } from "lucide-react";

const REQUEST_TYPES = [
  "Asset Recovery & Fund Tracing",
  "Unauthorized Wire / ACH Recall",
  "Escrow Release & Liquidity Custody",
  "Cross-Border FX & Treasury Settlement",
  "Corporate Account Onboarding (KYB)",
];

export default function TreasuryVaultHomeDesign() {
  const router = useRouter();
  const { isLoaded, signIn, setActive } = useSignIn();
  const [mode, setMode] = useState<"SIGN_IN" | "INTAKE">("SIGN_IN");
  const [showPw, setShowPw] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authErr, setAuthErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [fullName, setFullName] = useState("");
  const [requestType, setRequestType] = useState(REQUEST_TYPES[0]);
  const [estimatedValue, setEstimatedValue] = useState("$25,000 – $100,000");
  const [details, setDetails] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoaded) return;
    setAuthErr(null);
    setLoading(true);
    try {
      const res = await signIn.create({ identifier: email, password });
      if (res.status === "complete") {
        await setActive({ session: res.createdSessionId });
        router.push("/dashboard");
      } else {
        router.push("/sign-in");
      }
    } catch (err: unknown) {
      const msg = (err as { errors?: Array<{ message?: string }> })?.errors?.[0]?.message;
      setAuthErr(msg || "Invalid email or password.");
    } finally {
      setLoading(false);
    }
  };

  const handleIntake = (e: React.FormEvent) => {
    e.preventDefault();
    if (typeof window !== "undefined") {
      localStorage.setItem("tv_intake_request", JSON.stringify({ fullName, email, requestType, estimatedValue, details }));
    }
    router.push("/sign-up");
  };

  return (
    <div className="min-h-screen bg-[#080E1A] text-white flex flex-col items-center px-5 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <div className="w-16 h-16 rounded-2xl bg-white p-1.5 shadow-lg flex flex-col items-center justify-center">
            <div className="w-9 h-9 rounded-full bg-[#0F172A] border-2 border-amber-400 flex items-center justify-center">
              <Lock className="w-4 h-4 text-[#10D9A0]" />
            </div>
            <span className="text-[9px] font-extrabold tracking-tight text-slate-900 mt-0.5">Treasury Vault</span>
          </div>
          <div className="flex gap-2 text-xs">
            <Link href="/portal" className="px-3 py-1.5 rounded-lg bg-[#0E1626] border border-slate-800 text-slate-300 hover:text-white">Client Portal</Link>
            <Link href="/dashboard" className="px-3 py-1.5 rounded-lg bg-[#0E1626] border border-slate-800 text-slate-300 hover:text-white">Staff</Link>
          </div>
        </div>

        <div className="bg-[#0E1626] border border-slate-800/90 rounded-2xl p-5 flex items-center justify-between shadow-xl">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
              <div className="w-7 h-7 rounded-full border-2 border-[#10D9A0] flex items-center justify-center">
                <DollarSign className="w-4 h-4 text-[#10D9A0]" />
              </div>
            </div>
            <div>
              <p className="text-[11px] font-semibold tracking-widest text-slate-400 uppercase">TOTAL ASSETS SECURED</p>
              <p className="text-3xl font-extrabold tracking-tight text-white mt-0.5">$2.47B</p>
            </div>
          </div>
          <div className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[#10D9A0] text-xs font-bold">
            <TrendingUp className="w-3.5 h-3.5" /> +12.4%
          </div>
        </div>
        <div className="bg-[#0E1626] border border-slate-800/90 rounded-3xl p-7 shadow-2xl space-y-6">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#080E1A] border border-slate-800 text-xs font-semibold">
            <button type="button" onClick={() => setMode("SIGN_IN")} className={`py-2 rounded-lg transition ${mode === "SIGN_IN" ? "bg-[#10D9A0] text-[#051B14]" : "text-slate-400 hover:text-white"}`}>
              Sign In
            </button>
            <button type="button" onClick={() => setMode("INTAKE")} className={`py-2 rounded-lg transition ${mode === "INTAKE" ? "bg-[#10D9A0] text-[#051B14]" : "text-slate-400 hover:text-white"}`}>
              New Case / Sign Up
            </button>
          </div>

          {mode === "SIGN_IN" ? (
            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <h1 className="text-3xl font-bold tracking-tight">Welcome back</h1>
                <p className="text-sm text-slate-400 mt-1">Sign in to your account to continue</p>
              </div>

              {authErr && <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-700 text-rose-200 text-xs">{authErr}</div>}

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-200">Email address</label>
                <input type="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full bg-[#1C2536] border border-slate-700/70 rounded-xl px-4 py-3.5 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-[#10D9A0]" />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-slate-200">Password</label>
                  <Link href="/sign-in" className="text-xs font-semibold text-[#10D9A0] hover:underline">Forgot password?</Link>
                </div>
                <div className="relative">
                  <input type={showPw ? "text" : "password"} required placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full bg-[#1C2536] border border-slate-700/70 rounded-xl px-4 py-3.5 pr-11 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-[#10D9A0]" />
                  <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3.5 top-3.5 text-slate-400 hover:text-white">
                    {showPw ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <button type="submit" disabled={loading} className="w-full bg-[#10D9A0] hover:bg-[#0ec490] text-[#051B14] font-bold py-3.5 rounded-xl text-base shadow-lg transition disabled:opacity-60">
                {loading ? "Signing In..." : "Sign In"}
              </button>

              <p className="text-center text-sm text-slate-400 pt-1">
                Don&apos;t have an account?{" "}
                <button type="button" onClick={() => setMode("INTAKE")} className="font-semibold text-[#10D9A0] hover:underline">Sign up</button>
              </p>
            </form>
          ) : (
            <form onSubmit={handleIntake} className="space-y-4">
              <div>
                <h1 className="text-2xl font-bold tracking-tight">Open Client Account</h1>
                <p className="text-xs text-slate-400 mt-1">Select your asset recovery or treasury request before creating your account</p>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-300">Request Category</label>
                <select value={requestType} onChange={(e) => setRequestType(e.target.value)} className="w-full mt-1 bg-[#1C2536] border border-slate-700/70 rounded-xl px-3.5 py-3 text-sm text-white">
                  {REQUEST_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-300">Full Name / Entity</label>
                  <input required placeholder="Jane Doe" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full mt-1 bg-[#1C2536] border border-slate-700/70 rounded-xl px-3.5 py-2.5 text-sm text-white" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-300">Est. Value (USD)</label>
                  <select value={estimatedValue} onChange={(e) => setEstimatedValue(e.target.value)} className="w-full mt-1 bg-[#1C2536] border border-slate-700/70 rounded-xl px-3.5 py-2.5 text-sm text-white">
                    <option>Under $25,000</option>
                    <option>$25,000 – $100,000</option>
                    <option>$100,000 – $500,000</option>
                    <option>$500,000+</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-300">Email address</label>
                <input required type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full mt-1 bg-[#1C2536] border border-slate-700/70 rounded-xl px-3.5 py-2.5 text-sm text-white" />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-300">Case / Recovery Details</label>
                <textarea rows={2} placeholder="Brief summary of asset recovery or wire request..." value={details} onChange={(e) => setDetails(e.target.value)} className="w-full mt-1 bg-[#1C2536] border border-slate-700/70 rounded-xl px-3.5 py-2.5 text-sm text-white" />
              </div>
              <button type="submit" className="w-full flex items-center justify-center gap-2 bg-[#10D9A0] hover:bg-[#0ec490] text-[#051B14] font-bold py-3.5 rounded-xl text-sm">
                Continue to Sign Up <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>

        <div className="flex items-center justify-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="w-4 h-4 text-[#10D9A0]" />
          <span>256-Bit Custodial Vault • Dual-Approval Governance</span>
        </div>
      </div>
    </div>
  );
}
