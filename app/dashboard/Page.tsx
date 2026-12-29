"use client";

import React, { useState } from "react";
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
} from "lucide-react";

type WithdrawalItem = {
  id: string;
  amount: number;
  rail: "ACH" | "SAME_DAY_ACH" | "FEDWIRE";
  bank: string;
  routing: string;
  acctNum: string;
  status: "PENDING_APPROVAL" | "SETTLED";
  initiatedBy: string;
};

type AuditItem = {
  id: string;
  time: string;
  actor: string;
  action: string;
  detail: string;
};

export default function TreasuryVaultUSDashboard() {
  const [activeTab, setActiveTab] = useState<"OPERATIONS" | "GOVERNANCE">("OPERATIONS");
  const [availableBalance, setAvailableBalance] = useState(425000);
  const [lockedBalance, setLockedBalance] = useState(75000);
  const [kycVerified, setKycVerified] = useState(true);
  const [ofacClear, setOfacClear] = useState(true);
  const [currentRole, setCurrentRole] = useState<"OPS_MAKER" | "RISK_APPROVER">("OPS_MAKER");
  const [alertMsg, setAlertMsg] = useState<string | null>(null);

  const [amountInput, setAmountInput] = useState("25000");
  const [railInput, setRailInput] = useState<"ACH" | "SAME_DAY_ACH" | "FEDWIRE">("ACH");
  const [bankInput, setBankInput] = useState("JPMorgan Chase");
  const [routingInput, setRoutingInput] = useState("021000021");
  const [acctInput, setAcctInput] = useState("9876543210");

  const [withdrawals, setWithdrawals] = useState<WithdrawalItem[]>([
    {
      id: "WD-4821",
      amount: 75000,
      rail: "FEDWIRE",
      bank: "Bank of America",
      routing: "026009593",
      acctNum: "4410928374",
      status: "PENDING_APPROVAL",
      initiatedBy: "OPS_MAKER",
    },
  ]);

  const [auditLogs, setAuditLogs] = useState<AuditItem[]>([
    {
      id: "LOG-01",
      time: "14:15 EST",
      actor: "OPS_MAKER",
      action: "FEDWIRE_QUEUED",
      detail: "$75,000 USD locked in escrow pending Risk Approver authorization",
    },
  ]);

  const pushLog = (action: string, detail: string) => {
    setAuditLogs((prev) => [
      {
        id: `LOG-${prev.length + 1}`,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        actor: currentRole,
        action,
        detail,
      },
      ...prev,
    ]);
  };

  const handleDeposit = () => {
    const amt = Number(amountInput);
    if (!amt || amt <= 0) return;
    setAvailableBalance((b) => b + amt);
    setAlertMsg(null);
    pushLog("USD_DEPOSIT_CREDITED", `$${amt.toLocaleString()} USD settled via ${railInput}`);
  };

  const handleWithdrawal = () => {
    const amt = Number(amountInput);
    if (!amt || amt <= 0) return;

    if (!/^\d{9}$/.test(routingInput)) {
      setAlertMsg("Validation Error: US ABA Routing Number must be exactly 9 digits.");
      return;
    }

    if (!kycVerified || !ofacClear) {
      setAlertMsg("Compliance Block: Entity must pass US KYC (SSN/EIN) and OFAC screening.");
      pushLog("BLOCKED_COMPLIANCE", `Rejected $${amt.toLocaleString()} USD ${railInput} payout`);
      return;
    }

    if (amt > availableBalance) {
      setAlertMsg("Liquidity Block: Insufficient available USD vault balance.");
      return;
    }

    setAlertMsg(null);
    setAvailableBalance((b) => b - amt);

    if (amt >= 50000 || railInput === "FEDWIRE") {
      setLockedBalance((l) => l + amt);
      const id = `WD-${Math.floor(1000 + Math.random() * 9000)}`;
      setWithdrawals((prev) => [
        {
          id,
          amount: amt,
          rail: railInput,
          bank: bankInput,
          routing: routingInput,
          acctNum: acctInput,
          status: "PENDING_APPROVAL",
          initiatedBy: currentRole,
        },
        ...prev,
      ]);
      pushLog("DUAL_APPROVAL_TRIGGERED", `${id} ($${amt.toLocaleString()} via ${railInput}) locked`);
    } else {
      pushLog(
        "ACH_PAYOUT_SETTLED",
        `$${amt.toLocaleString()} USD sent to ${bankInput} (ABA ${routingInput})`
      );
    }
  };

  const handleApprove = (item: WithdrawalItem) => {
    if (currentRole !== "RISK_APPROVER") {
      setAlertMsg("RBAC Violation: Switch Active Role to Risk Approver to release USD funds.");
      return;
    }
    setAlertMsg(null);
    setLockedBalance((l) => l - item.amount);
    setWithdrawals((prev) =>
      prev.map((w) => (w.id === item.id ? { ...w, status: "SETTLED" } : w))
    );
    pushLog(
      "USD_PAYOUT_APPROVED",
      `${item.id} ($${item.amount.toLocaleString()} ${item.rail}) released to ${item.bank}`
    );
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-6">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl">
              <Vault className="w-7 h-7 text-emerald-400" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Treasury Vault (US)</h1>
              <p className="text-xs text-slate-400">
                USD Liquidity Management • ACH &amp; Fedwire Settlement • BSA/OFAC Governance
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 p-2 rounded-xl text-xs">
              <span className="text-slate-400 pl-2">Role:</span>
              <button
                onClick={() => setCurrentRole("OPS_MAKER")}
                className={`px-3 py-1.5 rounded-lg font-medium ${
                  currentRole === "OPS_MAKER"
                    ? "bg-sky-500 text-slate-950"
                    : "text-slate-300 hover:bg-slate-800"
                }`}
              >
                Ops Maker
              </button>
              <button
                onClick={() => setCurrentRole("RISK_APPROVER")}
                className={`px-3 py-1.5 rounded-lg font-medium ${
                  currentRole === "RISK_APPROVER"
                    ? "bg-amber-400 text-slate-950"
                    : "text-slate-300 hover:bg-slate-800"
                }`}
              >
                Risk Approver
              </button>
            </div>
            <UserButton afterSignOutUrl="/" />
          </div>
        </header>

        {alertMsg && (
          <div className="flex items-center gap-3 bg-rose-950/60 border border-rose-700 text-rose-200 px-4 py-3 rounded-xl text-sm">
            <AlertOctagon className="w-5 h-5 text-rose-400 shrink-0" />
            <span>{alertMsg}</span>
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
              activeTab === "OPERATIONS"
                ? "bg-slate-800 text-white"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Cash &amp; Operations
          </button>
          <button
            onClick={() => setActiveTab("GOVERNANCE")}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${
              activeTab === "GOVERNANCE"
                ? "bg-slate-800 text-white"
                : "text-slate-400 hover:text-white"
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
                Payouts &ge; $50,000 USD or any Fedwire automatically require Risk Approver sign-off.
              </p>

              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-slate-400">Amount (USD)</label>
                    <input
                      type="number"
                      value={amountInput}
                      onChange={(e) => setAmountInput(e.target.value)}
                      className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400">Settlement Rail</label>
                    <select
                      value={railInput}
                      onChange={(e) =>
                        setRailInput(e.target.value as "ACH" | "SAME_DAY_ACH" | "FEDWIRE")
                      }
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
                  className="flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold py-2.5 rounded-lg text-sm"
                >
                  <ArrowDownLeft className="w-4 h-4" /> Record USD Deposit
                </button>
                <button
                  onClick={handleWithdrawal}
                  className="flex items-center justify-center gap-2 bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold py-2.5 rounded-lg text-sm"
                >
                  <ArrowUpRight className="w-4 h-4" /> Initiate Payout
                </button>
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl space-y-4">
              <h2 className="font-semibold text-lg">Settlement &amp; Approval Queue</h2>
              <div className="space-y-3">
                {withdrawals.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between bg-slate-950 border border-slate-800 p-3.5 rounded-lg"
                  >
                    <div>
                      <p className="font-mono text-sm font-semibold">
                        ${item.amount.toLocaleString()} • {item.rail} ({item.id})
                      </p>
                      <p className="text-xs text-slate-400">
                        {item.bank} • ABA {item.routing} • Acct {item.acctNum}
                      </p>
                    </div>
                    {item.status === "PENDING_APPROVAL" ? (
                      <button
                        onClick={() => handleApprove(item)}
                        className="px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-semibold rounded-lg"
                      >
                        Approve
                      </button>
                    ) : (
                      <span className="flex items-center gap-1 text-xs text-emerald-400 font-medium">
                        <CheckCircle className="w-4 h-4" /> Settled
                      </span>
                    )}
                  </div>
                ))}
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
                    {kycVerified
                      ? "Verified via Persona / Stripe Identity"
                      : "Unverified (Outflows Locked)"}
                  </p>
                </div>
                <button
                  onClick={() => setKycVerified(!kycVerified)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    kycVerified
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                      : "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                  }`}
                >
                  {kycVerified ? "VERIFIED" : "UNVERIFIED"}
                </button>
              </div>

              <div className="flex items-center justify-between bg-slate-950 border border-slate-800 p-4 rounded-lg">
                <div>
                  <p className="text-sm font-medium">OFAC &amp; FinCEN Sanctions Screening</p>
                  <p className="text-xs text-slate-400">
                    {ofacClear
                      ? "Clear — Continuous AML Monitoring Active"
                      : "Sanctions Hit — Funds Frozen"}
                  </p>
                </div>
                <button
                  onClick={() => setOfacClear(!ofacClear)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    ofacClear
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                      : "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                  }`}
                >
                  {ofacClear ? "CLEAR" : "HOLD"}
                </button>
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl space-y-4">
              <h2 className="font-semibold text-lg flex items-center gap-2">
                <FileText className="w-5 h-5 text-sky-400" />
                Immutable Governance Audit Trail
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
                        {log.time} • {log.actor}
                      </span>
                    </div>
                    <p className="text-slate-200">{log.detail}</p>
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
