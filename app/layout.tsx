import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";

export const metadata: Metadata = {
  title: "Treasury Vault — US Cash Operations & Governance",
  description: "Institutional USD Liquidity Management, ACH/Fedwire Settlement, and Risk Controls",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ClerkProvider>
      <html lang="en">
        <body className="bg-slate-950 text-slate-100 antialiased">{children}</body>
      </html>
    </ClerkProvider>
  );
}
