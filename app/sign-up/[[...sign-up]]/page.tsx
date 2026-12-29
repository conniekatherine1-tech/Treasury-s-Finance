import { SignUp } from "@clerk/nextjs";
import { Vault } from "lucide-react";

export default function SignUpPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-6">
      <div className="flex items-center gap-2.5 mb-8">
        <div className="p-2 bg-emerald-500/10 border border-emerald-500/30 rounded-xl">
          <Vault className="w-6 h-6 text-emerald-400" />
        </div>
        <span className="text-xl font-bold tracking-tight">Treasury Vault</span>
      </div>

      <SignUp
        appearance={{
          variables: {
            colorPrimary: "#10b981",
            colorBackground: "#0f172a",
            colorText: "#f8fafc",
            colorTextSecondary: "#94a3b8",
            colorInputBackground: "#020617",
            colorInputText: "#f8fafc",
          },
          elements: {
            card: "border border-slate-800 shadow-2xl",
            formButtonPrimary: "bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold",
          },
        }}
      />
    </div>
  );
}
