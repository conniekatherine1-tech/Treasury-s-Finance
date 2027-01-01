"use client";

import React, { useState, useEffect, useCallback } from "react";
import { UserButton } from "@clerk/nextjs";
import { Vault, ArrowDownLeft, ArrowUpRight, ShieldCheck, Lock, CheckCircle, AlertOctagon, Download, Clock, FileUp, FolderCheck } from "lucide-react";

type RequestItem = { id: string; amount: string; rail: string; destinationBank: string; routingNumber: string; status: "PENDING_APPROVAL" | "SETTLED"; createdAt: string };
type LedgerItem = { id: string; type: string; rail: string; amount: string; reference: string; description: string; createdAt: string };
type IntakeData = { fullName?: string; email?: string; requestType?: string; estimatedValue?: string; details?: string };

export default function ClientPortalPage() {
  const [clientName, setClientName] = useState("Client Account");
  const [kycStatus, setKycStatus] = useState("PENDING");
  const [avail, setAvail] = useState(0);
  const [locked, setLocked] = useState(0);
  const [reqs, setReqs] = useState<RequestItem[]>([]);
  const [entries, setEntries] = useState<LedgerItem[]>([]);
  const [intake, setIntake] = useState<IntakeData | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [amt, setAmt] = useState("10000");
  const [rail, setRail] = useState<"ACH" | "SAME_DAY_ACH" | "FEDWIRE">("ACH");
  const [bank, setBank] = useState("Citibank NA");
  const [aba, setAba] = useState("021000089");
  const [acct, setAcct] = useState("5501928374");
  const [legalName, setLegalName] = useState("");
  const [taxId, setTaxId] = useState("");
  const [docName, setDocName] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("tv_intake_request");
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          setIntake(parsed);
          if (parsed.fullName) setLegalName(parsed.fullName);
        } catch {}
      }
    }
  }, []);

  const sync = useCallback(async () => {
    const res = await fetch("/api/portal");
    if (!res.ok) return;
    const d = await res.json();
    if (d.user) { setClientName(d.user.fullName || d.user.email); setKycStatus(d.user.kycStatus); }
    if (d.account) { setAvail(Number(d.account.availableBalance)); setLocked(Number(d.account.lockedBalance)); }
    if (d.requests) setReqs(d.requests);
    if (d.ledgerEntries) setEntries(d.ledgerEntries);
  }, []);

  useEffect(() => { sync(); }, [sync]);

  const submit = async (payload: Record<string, unknown>, successText: string) => {
    setErr(null); setOk(null); setBusy(true);
    try {
      const res = await fetch("/api/portal", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const raw = await res.text();
      let d: { error?: string } = {};
      try { d = JSON.parse(raw); } catch { d = { error: "HTTP " + res.status }; }
      if (!res.ok) setErr(d.error || "Request failed.");
      else setOk(successText);
      await sync();
    } finally {
      setBusy(false);
    }
  };

  const downloadCsv = () => {
    const csv = ["Date,Reference,Type,Rail,Amount_USD,Description", ...entries.map((e) => [new Date(e.createdAt).toISOString(), e.reference, e.type, e.rail, Number(e.amount).toFixed(2), e.description].join(","))].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "my-treasury-statement.csv";
    a.click();
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10">
      <div className="max-w-5xl mx-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-6">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl"><Vault className="w-7 h-7 text-emerald-400" /></div>
            <div><h1 className="text-2xl font-bold">Treasury Vault — Client Portal</h1><p className="text-xs text-slate-400">Welcome, {clientName}</p></div>
          </div>
          <div className="flex items-center gap-3">
            <span className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium ${kycStatus === "VERIFIED" ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300" : "bg-amber-500/10 border-amber-500/30 text-amber-300"}`}>
              <ShieldCheck className="w-4 h-4" /> KYC: {kycStatus}
            </span>
            <button onClick={downloadCsv} className="flex items-center gap-1 bg-slate-900 border border-slate-700 px-3 py-2 rounded-xl text-xs"><Download className="w-3.5 h-3.5 text-emerald-400" /> Statement CSV</button>
            <UserButton afterSignOutUrl="/" />
          </div>
        </header>
        {intake && (
          <div className="bg-sky-950/50 border border-sky-700/60 p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <FolderCheck className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <p className="text-sm font-semibold text-sky-200">Active Case Intake: {intake.requestType} ({intake.estimatedValue})</p>
                {intake.details && <p className="text-slate-300">Summary: {intake.details}</p>}
              </div>
            </div>
            <span className="text-[11px] px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 shrink-0">Logged for Compliance Review</span>
          </div>
        )}
        {err && <div className="flex items-center gap-2 bg-rose-950/60 border border-rose-700 text-rose-200 px-4 py-3 rounded-xl text-sm"><AlertOctagon className="w-5 h-5 text-rose-400" />{err}</div>}
        {ok && <div className="flex items-center gap-2 bg-emerald-950/60 border border-emerald-700 text-emerald-200 px-4 py-3 rounded-xl text-sm"><CheckCircle className="w-5 h-5 text-emerald-400" />{ok}</div>}
        <div className="grid md:grid-cols-3 gap-4">
          <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl"><p className="text-xs text-slate-400">MY TOTAL APPROVED BALANCE</p><p className="text-2xl font-bold font-mono mt-1">${(avail + locked).toLocaleString()}</p></div>
          <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl"><p className="text-xs text-emerald-400">AVAILABLE TO SEND</p><p className="text-2xl font-bold font-mono mt-1 text-emerald-400">${avail.toLocaleString()}</p></div>
          <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl"><p className="text-xs text-amber-400 flex items-center gap-1"><Lock className="w-3.5 h-3.5" /> LOCKED IN ADMIN REVIEW</p><p className="text-2xl font-bold font-mono mt-1 text-amber-400">${locked.toLocaleString()}</p></div>
        </div>
        <div className="grid md:grid-cols-2 gap-6">
          <div className="space-y-6">
            <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl space-y-3">
              <h2 className="font-semibold text-lg">Request Funds or Submit Payout</h2>
              <p className="text-xs text-slate-400">Every funding credit and payout requires Admin (Risk Approver) sign-off before funds move.</p>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-xs text-slate-400">Amount (USD)</label><input type="number" value={amt} onChange={(e) => setAmt(e.target.value)} className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 font-mono text-sm" /></div>
                <div><label className="text-xs text-slate-400">Rail</label><select value={rail} onChange={(e) => setRail(e.target.value as "ACH" | "SAME_DAY_ACH" | "FEDWIRE")} className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm"><option value="ACH">Standard ACH</option><option value="SAME_DAY_ACH">Same-Day ACH</option><option value="FEDWIRE">Fedwire</option></select></div>
              </div>
              <div><label className="text-xs text-slate-400">Bank Name</label><input value={bank} onChange={(e) => setBank(e.target.value)} className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-xs text-slate-400">9-Digit ABA (For Payout)</label><input maxLength={9} value={aba} onChange={(e) => setAba(e.target.value)} className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 font-mono text-sm" /></div>
                <div><label className="text-xs text-slate-400">Account / Wire Ref</label><input value={acct} onChange={(e) => setAcct(e.target.value)} className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 font-mono text-sm" /></div>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-2">
                <button disabled={busy} onClick={() => submit({ action: "REQUEST_DEPOSIT", amount: Number(amt), rail, sourceBank: bank, reference: acct }, "Funding request sent to Admin for approval.")} className="flex items-center justify-center gap-1 bg-emerald-500 text-slate-950 font-semibold py-2.5 rounded-lg text-sm"><ArrowDownLeft className="w-4 h-4" /> Request Funds</button>
                <button disabled={busy} onClick={() => submit({ action: "CLIENT_PAYOUT", amount: Number(amt), rail, destinationBank: bank, routingNumber: aba, accountNumber: acct }, "Payout request sent to Admin for approval.")} className="flex items-center justify-center gap-1 bg-sky-500 text-slate-950 font-semibold py-2.5 rounded-lg text-sm"><ArrowUpRight className="w-4 h-4" /> Request Payout</button>
              </div>
            </div>
            <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl space-y-3">
              <h2 className="font-semibold text-base flex items-center gap-2"><FileUp className="w-4 h-4 text-sky-400" /> KYC / KYB Entity Verification Upload</h2>
              <input placeholder="Legal Entity / Full Name" value={legalName} onChange={(e) => setLegalName(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm" />
              <div className="grid grid-cols-2 gap-3">
                <input placeholder="US EIN or SSN" value={taxId} onChange={(e) => setTaxId(e.target.value)} className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 font-mono text-sm" />
                <input type="file" onChange={(e) => setDocName(e.target.files?.[0]?.name || "ID_Document.pdf")} className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-slate-400" />
              </div>
              <button disabled={busy || !taxId} onClick={() => submit({ action: "SUBMIT_KYC", legalName, taxId, docName: docName || "Formation_Doc.pdf" }, "KYC package submitted for Admin review.")} className="w-full bg-slate-800 hover:bg-slate-700 text-white font-semibold py-2 rounded-lg text-xs">Submit KYC for Admin Approval</button>
            </div>
          </div>
          <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl space-y-3">
            <h2 className="font-semibold text-lg">My Requests &amp; Admin Approval Status</h2>
            {reqs.length === 0 && <p className="text-xs text-slate-500">No funding or payout requests yet. Balance stays $0 until Admin approves a funding request.</p>}
            {reqs.map((r) => {
              const isFunding = r.destinationBank.startsWith("FUNDING_REQUEST:");
              return (
                <div key={r.id} className="flex items-center justify-between bg-slate-950 border border-slate-800 p-3.5 rounded-lg">
                  <div>
                    <p className="font-mono text-sm font-semibold">{isFunding ? "+ FUND REQUEST" : "- PAYOUT"}: ${Number(r.amount).toLocaleString()} • {r.rail}</p>
                    <p className="text-xs text-slate-400">{r.destinationBank.replace("FUNDING_REQUEST:", "From ")}</p>
                  </div>
                  {r.status === "PENDING_APPROVAL" ? <span className="flex items-center gap-1 text-xs text-amber-400 font-medium"><Clock className="w-3.5 h-3.5" /> Awaiting Admin</span> : <span className="flex items-center gap-1 text-xs text-emerald-400 font-medium"><CheckCircle className="w-3.5 h-3.5" /> Approved</span>}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
