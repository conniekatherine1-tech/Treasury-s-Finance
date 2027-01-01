import "./globals.css";
import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Treasury Vault — US Cash Operations & Governance",
  description: "Programmable USD liquidity, multi-currency FX, and maker-checker governance.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider>
      <html lang="en">
        <body className="bg-slate-950 text-slate-100 antialiased">{children}</body>
      </html>
    </ClerkProvider>
  );
}
