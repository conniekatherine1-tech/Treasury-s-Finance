"use client";

import React, { useState, useEffect, useCallback } from "react";
import { UserButton } from "@clerk/nextjs";
import {
Vault,
ArrowDownLeft,
ArrowUpRight,
ShieldCheck,
Lock,
CheckCircle,
AlertOctagon,
FileText,
RefreshCw,
} from "lucide-react";

type WithdrawalItem = {
id: string;
amount: number | string;
rail: "ACH" | "SAME_DAY_ACH" | "FEDWIRE" | "RTP";
destinationBank: string;
routingNumber: string;
accountNumber: string;
status: "PENDING_APPROVAL" | "APPROVED" | "SETTLED" | "REJECTED";
initiatedBy: string;
};

type AuditItem = {
id: string;
createdAt: string;
actorId: string;
actorRole: string;
action: string;
targetId: string;
metadata?: Record<string, unknown>;
};

export default function TreasuryVaultUSDashboard() {
const [activeTab, setActiveTab] = useState<"OPERATIONS" | "GOVERNANCE">("OPERATIONS");
const [availableBalance, setAvailableBalance] = useState<number>(425000);
const [lockedBalance, setLockedBalance] = useState<number>(75000);
const [kycStatus, setKycStatus] = useState<string>("VERIFIED");
const [ofacStatus, setOfacStatus] = useState<string>("CLEAR");

const [loading, setLoading] = useState<boolean>(false);
const [alertMsg, setAlertMsg] = useState<string | null>(null);
const [successMsg, setSuccessMsg] = useState<string | null>(null);

const [amountInput, setAmountInput] = useState("25000");
const [railInput, setRailInput] = useState<"ACH" | "SAME_DAY_ACH" | "FEDWIRE">("ACH");
const [bankInput, setBankInput] = useState("JPMorgan Chase");
const [routingInput, setRoutingInput] = useState("021000021");
const [acctInput, setAcctInput] = useState("9876543210");

const [withdrawals, setWithdrawals] = useState<WithdrawalItem[]>([]);
const [auditLogs, setAuditLogs] = useState<AuditItem[]>([]);

const syncVaultState = useCallback(async () => {
try {
const res = await fetch("/api/treasury?accountId=acct_default");
if (!res.ok) return;
const json = await res.json();
if (json.account) {
setAvailableBalance(Number(json.account.availableBalance));
setLockedBalance(Number(json.account.lockedBalance));
if (json.account.user) {
setKycStatus(json.account.user.kycStatus);
setOfacStatus(json.account.user.ofacStatus);
}
}
if (json.withdrawals) setWithdrawals(json.withdrawals);
if (json.auditLogs) setAuditLogs(json.auditLogs);
} catch {
// Fallback gracefully if database is still initializing
}
}, []);

useEffect(() => {
syncVaultState();
}, [syncVaultState]);

const postTreasuryAction = async (payload: Record<string, unknown>) => {
setLoading(true);
setAlertMsg(null);
setSuccessMsg(null);
try {
const res = await fetch("/api/treasury", {
method: "POST",
headers: { "Content-Type": "application/json" },
body: JSON.stringify({ accountId: "acct_default", ...payload }),
});
const json = await res.json();
if (!res.ok) {
setAlertMsg(json.error || "Transaction blocked by treasury controls.");
} else {
setSuccessMsg(json.message || "Ledger updated and committed to PostgreSQL.");
await syncVaultState();
}
} catch {
setAlertMsg("Network error communicating with /api/treasury.");
} finally {
setLoading(false);
}
};

const handleDeposit = () => {
const amt = Number(amountInput);
if (!amt || amt <= 0) return;
postTreasuryAction({ action: "DEPOSIT", amount: amt, rail: railInput });
};

const handleWithdrawal = () => {
const amt = Number(amountInput);
if (!amt || amt <= 0) return;
if (!/^\d{9}$/.test(routingInput)) {
setAlertMsg("Validation Error: US ABA Routing Number must be exactly 9 digits.");
return;
}
postTreasuryAction({
action: "WITHDRAW",
amount: amt,
rail: railInput,
destinationBank: bankInput,
routingNumber: routingInput,
accountNumber: acctInput,
});
};

const handleApprove = (withdrawalId: string) => {
postTreasuryAction({ action: "APPROVE_WITHDRAWAL", withdrawalId });
};

const handleToggleCompliance = (field: "kycStatus" | "ofacStatus", nextValue: string) => {
postTreasuryAction({ action: "UPDATE_COMPLIANCE", field, value: nextValue });
};

return (
<div className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10">
<div className="max-w-6xl mx-auto space-y-6">
[12/28/2026 10:14 PM] My Number: <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-6">
<div className="flex items-center gap-3">
<div className="p-2.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl">
<Vault className="w-7 h-7 text-emerald-400" />
</div>
<div>
<h1 className="text-2xl font-bold tracking-tight">Treasury Vault (US)</h1>
<p className="text-xs text-slate-400">
Live Neon PostgreSQL Ledger • ACH & Fedwire • Clerk RBAC Enforced
</p>
</div>
</div>

      <div className="flex items-center gap-3">
        <button
          onClick={syncVaultState}
          disabled={loading}
          className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 px-3 py-2 rounded-xl text-xs text-slate-300"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Sync Ledger
        </button>
        <UserButton afterSignOutUrl="/" />
      </div>
    </header>

    {alertMsg && (
      <div className="flex items-center gap-3 bg-rose-950/60 border border-rose-700 text-rose-200 px-4 py-3 rounded-xl text-sm">
        <AlertOctagon className="w-5 h-5 text-rose-400 shrink-0" />
        <span>{alertMsg}</span>
      </div>
    )}

    {successMsg && (
      <div className="flex items-center gap-3 bg-emerald-950/60 border border-emerald-700 text-emerald-200 px-4 py-3 rounded-xl text-sm">
        <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
        <span>{successMsg}</span>
      </div>
    )}

    <div className="grid md:grid-cols-3 gap-4">
      <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl">
        <p className="text-xs text-slate-400 uppercase">Total USD Vault Liquidity</p>
        <p className="text-2xl font-bold font-mono mt-1">
          ${(availableBalance + lockedBalance).toLocaleString()}
        </p>
      </div>
      <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl">
        <p className="text-xs text-emerald-400 uppercase">Available Operational Cash</p>
        <p className="text-2xl font-bold font-mono mt-1 text-emerald-400">
          ${availableBalance.toLocaleString()}
        </p>
      </div>
      <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl">
        <p className="text-xs text-amber-400 uppercase flex items-center gap-1">
          <Lock className="w-3.5 h-3.5" /> Escrow / Pending Risk Sign-Off
        </p>
        <p className="text-2xl font-bold font-mono mt-1 text-amber-400">
          ${lockedBalance.toLocaleString()}
        </p>
      </div>
    </div>

    <div className="flex gap-2 border-b border-slate-800 pb-3">
      <button
        onClick={() => setActiveTab("OPERATIONS")}
        className={`px-4 py-2 rounded-lg text-sm font-medium ${
          activeTab === "OPERATIONS" ? "bg-slate-800 text-white" : "text-slate-400 hover:text-white"
        }`}
      >
        Cash &amp; Operations
      </button>
      <button
        onClick={() => setActiveTab("GOVERNANCE")}
        className={`px-4 py-2 rounded-lg text-sm font-medium ${
          activeTab === "GOVERNANCE" ? "bg-slate-800 text-white" : "text-slate-400 hover:text-white"
        }`}
      >
        Risk, KYC/OFAC &amp; Governance
      </button>
    </div>

    {activeTab === "OPERATIONS" && (
      <div className="grid md:grid-cols-2 gap-6">
        <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl space-y-4">
          <h2 className="font-semibold text-lg">USD Funding &amp; Disbursement Desk</h2>
          <p className="text-xs text-slate-400">
            Payouts ≥ $50,000 USD or any Fedwire automatically lock funds until a RISK_APPROVER authorizes them.
          </p>

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400">Amount (USD)</label>
                <input
                  type="number"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
[12/28/2026 10:14 PM] My Number: className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400">Settlement Rail</label>
                <select
                  value={railInput}
                  onChange={(e) => setRailInput(e.target.value as "ACH" | "SAME_DAY_ACH" | "FEDWIRE")}
                  className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm"
                >
                  <option value="ACH">Standard ACH</option>
                  <option value="SAME_DAY_ACH">Same-Day ACH</option>
                  <option value="FEDWIRE">Fedwire</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs text-slate-400">Beneficiary US Bank</label>
              <input
                type="text"
                value={bankInput}
                onChange={(e) => setBankInput(e.target.value)}
                className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400">9-Digit ABA Routing</label>
                <input
                  type="text"
                  maxLength={9}
                  value={routingInput}
                  onChange={(e) => setRoutingInput(e.target.value)}
                  className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400">Account Number</label>
                <input
                  type="text"
                  value={acctInput}
                  onChange={(e) => setAcctInput(e.target.value)}
                  className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 font-mono text-sm"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              onClick={handleDeposit}
              disabled={loading}
              className="flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold py-2.5 rounded-lg text-sm"
            >
              <ArrowDownLeft className="w-4 h-4" /> Record USD Deposit
            </button>
            <button
              onClick={handleWithdrawal}
              disabled={loading}
              className="flex items-center justify-center gap-2 bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold py-2.5 rounded-lg text-sm"
            >
              <ArrowUpRight className="w-4 h-4" /> Initiate Payout
            </button>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl space-y-4">
          <h2 className="font-semibold text-lg">Settlement &amp; Approval Queue</h2>
          <div className="space-y-3">
            {withdrawals.length === 0 ? (
              <p className="text-xs text-slate-500">No disbursement requests recorded yet.</p>
            ) : (
              withdrawals.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between bg-slate-950 border border-slate-800 p-3.5 rounded-lg"
                >
                  <div>
                    <p className="font-mono text-sm font-semibold">
                      ${Number(item.amount).toLocaleString()} • {item.rail} ({item.id})
                    </p>
                    <p className="text-xs text-slate-400">
                      {item.destinationBank} • ABA {item.routingNumber} • Acct {item.accountNumber}
                    </p>
                  </div>
                  {item.status === "PENDING_APPROVAL" ? (
                    <button
[12/28/2026 10:14 PM] My Number: onClick={() => handleApprove(item.id)}
                      disabled={loading}
                      className="px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-semibold rounded-lg"
                    >
                      Approve
                    </button>
                  ) : (
                    <span className="flex items-center gap-1 text-xs text-emerald-400 font-medium">
                      <CheckCircle className="w-4 h-4" /> {item.status}
                    </span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    )}

    {activeTab === "GOVERNANCE" && (
      <div className="grid md:grid-cols-2 gap-6">
        <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl space-y-4">
          <h2 className="font-semibold text-lg flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            US KYC / KYB &amp; OFAC Controls
          </h2>

          <div className="flex items-center justify-between bg-slate-950 border border-slate-800 p-4 rounded-lg">
            <div>
              <p className="text-sm font-medium">US Entity KYC/KYB (SSN / EIN)</p>
              <p className="text-xs text-slate-400">
                {kycStatus === "VERIFIED"
                  ? "Verified via Persona / Stripe Identity"
                  : "Unverified (Outflows Locked)"}
              </p>
            </div>
            <button
              onClick={() =>
                handleToggleCompliance(
                  "kycStatus",
                  kycStatus === "VERIFIED" ? "UNVERIFIED" : "VERIFIED"
                )
              }
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                kycStatus === "VERIFIED"
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                  : "bg-rose-500/20 text-rose-300 border border-rose-500/40"
              }`}
            >
              {kycStatus}
            </button>
          </div>

          <div className="flex items-center justify-between bg-slate-950 border border-slate-800 p-4 rounded-lg">
            <div>
              <p className="text-sm font-medium">OFAC &amp; FinCEN Sanctions Screening</p>
              <p className="text-xs text-slate-400">
                {ofacStatus === "CLEAR"
                  ? "Clear — Continuous AML Monitoring Active"
                  : "Sanctions Hit — Funds Frozen"}
              </p>
            </div>
            <button
              onClick={() =>
                handleToggleCompliance(
                  "ofacStatus",
                  ofacStatus === "CLEAR" ? "BLOCKED" : "CLEAR"
                )
              }
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                ofacStatus === "CLEAR"
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                  : "bg-rose-500/20 text-rose-300 border border-rose-500/40"
              }`}
            >
              {ofacStatus}
            </button>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl space-y-4">
          <h2 className="font-semibold text-lg flex items-center gap-2">
            <FileText className="w-5 h-5 text-sky-400" />
            Immutable PostgreSQL Audit Trail
          </h2>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="bg-slate-950 border border-slate-800 p-3 rounded-lg text-xs space-y-1"
              >
                <div className="flex justify-between text-slate-400">
                  <span className="font-mono text-sky-400">{log.action}</span>
                  <span>
                    {new Date(log.createdAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}{" "}
[12/28/2026 10:14 PM] My Number: • {log.actorRole}
                  </span>
                </div>
                <p className="text-slate-200">Target: {log.targetId}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    )}
  </div>
</div>
);
}
