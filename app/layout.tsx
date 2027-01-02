import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";

export const metadata: Metadata = {
  title: "Treasury Vault — Case Intake Hub",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider>
      <html lang="en" className="dark">
        <body className="min-h-screen bg-[#080E1A] text-slate-100 antialiased selection:bg-[#10D9A0]/20 selection:text-[#10D9A0]">
          {children}
        </body>
      </html>
    </ClerkProvider>
  );
}
