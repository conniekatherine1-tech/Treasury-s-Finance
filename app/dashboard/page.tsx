"use client";

import React, { useState, useEffect, useCallback } from "react";
import { UserButton } from "@clerk/nextjs";
import { Vault, ArrowDownLeft, ArrowUpRight, ShieldCheck, Lock, CheckCircle, AlertOctagon, FileText, Download, RefreshCw, Globe, Mail } from "lucide-react";

type SubAccount = { id: string; currency: string; symbol: string; availableBalance: string; lockedBalance: string };
type WithdrawalItem = { id: string; amount: string; rail: "ACH" | "SAME_DAY_ACH" | "FEDWIRE"; destinationBank: string; routingNumber: string; accountNumber: string; status: "PENDING_APPROVAL" | "SETTLED" };
type AuditItem = { id: string; createdAt: string; actorRole: string; action: string; metadata?: { detail?: string } };
type LedgerEntryItem = { id: string; type: string; rail: string; amount: string; reference: string; description: string; createdAt: string };

export default function TreasuryVaultDashboard() {
  const [tab, setTab] = useState<"OPS" | "FX" | "GOV">("OPS");
  const [avail, setAvail] = useState(425000);
  const [locked, setLocked] = useState(75000);
  const [subs, setSubs] = useState<SubAccount[]>([]);
  const [kyc, setKyc] = useState(true);
  const [ofac, setOfac] = useState(true);
  const [role, setRole] = useState<"OPS_MAKER" | "RISK_APPROVER">("OPS_MAKER");
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [amt, setAmt] = useState("25000");
  const [rail, setRail] = useState<"ACH" | "SAME_DAY_ACH" | "FEDWIRE">("ACH");
  const [bank, setBank] = useState("JPMorgan Chase");
  const [aba, setAba] = useState("021000021");
  const [acct, setAcct] = useState("9876543210");
  const [fxFrom, setFxFrom] = useState("USD");
  const [fxTo, setFxTo] = useState("EUR");
  const [fxAmt, setFxAmt] = useState("10000");

  const [wds, setWds] = useState<WithdrawalItem[]>([]);
  const [logs, setLogs] = useState<AuditItem[]>([]);
  const [entries, setEntries] = useState<LedgerEntryItem[]>([]);

  const sync = useCallback(async () => {
    const res = await fetch("/api/treasury");
    if (!res.ok) return;
    const d = await res.json();
    if (d.account) { setAvail(Number(d.account.availableBalance)); setLocked(Number(d.account.lockedBalance)); }
    if (d.subAccounts) setSubs(d.subAccounts);
    if (d.user) { setKyc(d.user.kycStatus === "VERIFIED"); setOfac(d.user.ofacStatus === "CLEAR"); }
    if (d.withdrawals) setWds(d.withdrawals);
    if (d.auditLogs) setLogs(d.auditLogs);
    if (d.ledgerEntries) setEntries(d.ledgerEntries);
  }, []);

  useEffect(() => { sync(); }, [sync]);

  const post = async (body: Record<string, unknown>, msg?: string) => {
    setErr(null); setOk(null); setBusy(true);
    try {
      const res = await fetch("/api/treasury", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, role }) });
      const raw = await res.text();
      let d: { error?: string } = {};
      try { d = JSON.parse(raw); } catch { d = { error: "HTTP " + res.status + " from /api/treasury" }; }
      if (!res.ok) setErr(d.error || "Action blocked (" + res.status + ").");
      else if (msg) setOk(msg);
      await sync();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Network error");
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = () => {
    const csv = ["Date,Reference,Type,Rail,Amount_USD,Description", ...entries.map((e) => [new Date(e.createdAt).toISOString(), e.reference, e.type, e.rail, Number(e.amount).toFixed(2), e.description].join(","))].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "treasury-statement.csv";
    a.click();
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10 print:bg-white print:text-black">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-6">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl"><Vault className="w-7 h-7 text-emerald-400" /></div>
            <div><h1 className="text-2xl font-bold">Treasury Vault (US &amp; Global FX)</h1><p className="text-xs text-slate-400">Live Neon PostgreSQL Ledger • Multi-Currency • ACH/Fedwire</p></div>
          </div>
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button onClick={exportCsv} className="flex items-center gap-1 bg-slate-900 border border-slate-700 px-3 py-2 rounded-xl text-xs"><Download className="w-3.5 h-3.5 text-emerald-400" /> CSV</button>
            <button onClick={() => window.print()} className="flex items-center gap-1 bg-slate-900 border border-slate-700 px-3 py-2 rounded-xl text-xs"><FileText className="w-3.5 h-3.5 text-sky-400" /> PDF</button>
            <div className="flex bg-slate-900 border border-slate-800 p-1 rounded-xl text-xs">
              <button onClick={() => setRole("OPS_MAKER")} className={`px-3 py-1.5 rounded-lg ${role === "OPS_MAKER" ? "bg-sky-500 text-slate-950 font-semibold" : "text-slate-300"}`}>Ops Maker</button>
              <button onClick={() => setRole("RISK_APPROVER")} className={`px-3 py-1.5 rounded-lg ${role === "RISK_APPROVER" ? "bg-amber-400 text-slate-950 font-semibold" : "text-slate-300"}`}>Risk Approver</button>
            </div>
            <UserButton afterSignOutUrl="/" />
          </div>
        </header>
        {err && <div className="flex items-center gap-2 bg-rose-950/60 border border-rose-700 text-rose-200 px-4 py-3 rounded-xl text-sm font-semibold"><AlertOctagon className="w-5 h-5 text-rose-400" />{err}</div>}
        {ok && <div className="flex items-center gap-2 bg-emerald-950/60 border border-emerald-700 text-emerald-200 px-4 py-3 rounded-xl text-sm font-semibold"><CheckCircle className="w-5 h-5 text-emerald-400" />{ok}</div>}
        <div className="grid md:grid-cols-3 gap-4">
          <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl"><p className="text-xs text-slate-400">TOTAL USD LIQUIDITY</p><p className="text-2xl font-bold font-mono mt-1">${(avail + locked).toLocaleString()}</p></div>
          <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl"><p className="text-xs text-emerald-400">AVAILABLE CASH (USD)</p><p className="text-2xl font-bold font-mono mt-1 text-emerald-400">${avail.toLocaleString()}</p></div>
          <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl"><p className="text-xs text-amber-400 flex items-center gap-1"><Lock className="w-3.5 h-3.5" /> ESCROW LOCKED</p><p className="text-2xl font-bold font-mono mt-1 text-amber-400">${locked.toLocaleString()}</p></div>
        </div>
        <div className="flex gap-2 border-b border-slate-800 pb-3 print:hidden">
          <button onClick={() => setTab("OPS")} className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === "OPS" ? "bg-slate-800 text-white" : "text-slate-400"}`}>Cash &amp; Operations</button>
          <button onClick={() => setTab("FX")} className={`px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-1 ${tab === "FX" ? "bg-slate-800 text-white" : "text-slate-400"}`}><Globe className="w-4 h-4 text-sky-400" /> Multi-Currency FX</button>
          <button onClick={() => setTab("GOV")} className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === "GOV" ? "bg-slate-800 text-white" : "text-slate-400"}`}>KYC/OFAC &amp; Alerts</button>
        </div>
        {tab === "OPS" && (
          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl space-y-3 print:hidden">
              <h2 className="font-semibold text-lg">USD Funding &amp; Disbursement Desk</h2>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-xs text-slate-400">Amount (USD)</label><input type="number" value={amt} onChange={(e) => setAmt(e.target.value)} className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 font-mono text-sm" /></div>
                <div><label className="text-xs text-slate-400">Rail</label><select value={rail} onChange={(e) => setRail(e.target.value as "ACH" | "SAME_DAY_ACH" | "FEDWIRE")} className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm"><option value="ACH">Standard ACH</option><option value="SAME_DAY_ACH">Same-Day ACH</option><option value="FEDWIRE">Fedwire</option></select></div>
              </div>
              <div><label className="text-xs text-slate-400">Beneficiary US Bank</label><input value={bank} onChange={(e) => setBank(e.target.value)} className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-xs text-slate-400">9-Digit ABA</label><input maxLength={9} value={aba} onChange={(e) => setAba(e.target.value)} className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 font-mono text-sm" /></div>
                <div><label className="text-xs text-slate-400">Account #</label><input value={acct} onChange={(e) => setAcct(e.target.value)} className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 font-mono text-sm" /></div>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-2">
                <button disabled={busy} onClick={() => post({ action: "DEPOSIT", amount: Number(amt), rail }, "Credited $" + Number(amt).toLocaleString() + " USD.")} className="flex items-center justify-center gap-1 bg-emerald-500 text-slate-950 font-semibold py-2.5 rounded-lg text-sm disabled:opacity-50"><ArrowDownLeft className="w-4 h-4" /> Deposit</button>
                <button disabled={busy} onClick={() => /^\d{9}$/.test(aba) ? post({ action: "WITHDRAW", amount: Number(amt), rail, destinationBank: bank, routingNumber: aba, accountNumber: acct }, "Disbursement submitted.") : setErr("ABA Routing must be 9 digits.")} className="flex items-center justify-center gap-1 bg-sky-500 text-slate-950 font-semibold py-2.5 rounded-lg text-sm disabled:opacity-50"><ArrowUpRight className="w-4 h-4" /> {busy ? "Processing..." : "Payout"}</button>
              </div>
            </div>
            <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl space-y-3">
              <h2 className="font-semibold text-lg">Settlement &amp; Approval Queue</h2>
              {wds.map((w) => (
                <div key={w.id} className="flex items-center justify-between bg-slate-950 border border-slate-800 p-3 rounded-lg">
                  <div><p className="font-mono text-sm font-semibold">${Number(w.amount).toLocaleString()} • {w.rail}</p><p className="text-xs text-slate-400">{w.destinationBank} • ABA {w.routingNumber}</p></div>
                  {w.status === "PENDING_APPROVAL" ? <button disabled={busy} onClick={() => post({ action: "APPROVE_WITHDRAWAL", withdrawalId: w.id }, "Approved & settled payout.")} className="px-3 py-1.5 bg-amber-400 text-slate-950 text-xs font-semibold rounded-lg">Approve</button> : <span className="text-xs text-emerald-400 font-medium">Settled</span>}
                </div>
              ))}
            </div>
          </div>
        )}
        {tab === "FX" && (
          <div className="space-y-6">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {subs.map((s) => (
                <div key={s.id} className="bg-slate-900 border border-slate-800 p-5 rounded-xl">
                  <span className="text-xs font-semibold text-slate-400">{s.currency} VAULT</span>
                  <p className="text-2xl font-bold font-mono mt-1">{s.symbol}{Number(s.availableBalance).toLocaleString(undefined, { maximumFractionDigits: 2 })}</p>
                </div>
              ))}
            </div>
            <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl max-w-xl space-y-3">
              <h2 className="font-semibold text-lg flex items-center gap-2"><RefreshCw className="w-5 h-5 text-sky-400" /> Instant Treasury FX Desk</h2>
              <div className="grid grid-cols-3 gap-3">
                <select value={fxFrom} onChange={(e) => setFxFrom(e.target.value)} className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm"><option value="USD">USD</option><option value="EUR">EUR</option><option value="GBP">GBP</option><option value="NGN">NGN</option></select>
                <select value={fxTo} onChange={(e) => setFxTo(e.target.value)} className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm"><option value="EUR">EUR</option><option value="USD">USD</option><option value="GBP">GBP</option><option value="NGN">NGN</option></select>
                <input type="number" value={fxAmt} onChange={(e) => setFxAmt(e.target.value)} className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 font-mono text-sm" />
              </div>
              <button disabled={busy} onClick={() => post({ action: "FX_CONVERT", fromCurrency: fxFrom, toCurrency: fxTo, amount: Number(fxAmt) }, "FX conversion settled.")} className="w-full bg-sky-500 text-slate-950 font-semibold py-2.5 rounded-lg text-sm">Execute FX Conversion</button>
            </div>
          </div>
        )}
        {tab === "GOV" && (
          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl space-y-3">
              <h2 className="font-semibold text-lg flex items-center gap-2"><ShieldCheck className="w-5 h-5 text-emerald-400" /> KYC/OFAC &amp; Resend Email Alerts</h2>
              <div className="flex justify-between items-center bg-slate-950 border border-slate-800 p-4 rounded-lg"><span className="text-sm">US Entity KYC (SSN/EIN)</span><button onClick={() => post({ action: "TOGGLE_COMPLIANCE", kycVerified: !kyc, ofacClear: ofac })} className="px-3 py-1 bg-slate-800 rounded-lg text-xs font-semibold">{kyc ? "VERIFIED" : "UNVERIFIED"}</button></div>
              <div className="flex justify-between items-center bg-slate-950 border border-slate-800 p-4 rounded-lg"><span className="text-sm">OFAC Sanctions Screening</span><button onClick={() => post({ action: "TOGGLE_COMPLIANCE", kycVerified: kyc, ofacClear: !ofac })} className="px-3 py-1 bg-slate-800 rounded-lg text-xs font-semibold">{ofac ? "CLEAR" : "HOLD"}</button></div>
              <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 p-4 rounded-lg text-xs text-slate-400"><Mail className="w-4 h-4 text-amber-400 shrink-0" />Automated email alerts notify Risk Approvers whenever ≥ $50,000 USD or Fedwire payouts lock in escrow.</div>
            </div>
            <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl space-y-2">
              <h2 className="font-semibold text-lg">Immutable Audit Trail</h2>
              {logs.map((l) => (<div key={l.id} className="bg-slate-950 border border-slate-800 p-3 rounded-lg text-xs"><div className="flex justify-between text-slate-400"><span className="font-mono text-sky-400">{l.action}</span><span>{l.actorRole}</span></div><p className="mt-1">{l.metadata?.detail || l.action}</p></div>))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
