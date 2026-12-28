# Treasury Vault (United States Edition — Complete Starter)

Institutional USD Cash & Operations, Liquidity Management, and Risk & Governance Platform built with Next.js (App Router), TypeScript, Tailwind CSS, Prisma (PostgreSQL), and Clerk RBAC.

## Quick Start
1. Run `npm install`
2. Copy `.env.example` to `.env` and add your PostgreSQL (`DATABASE_URL`), Clerk (`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`), and Stripe Treasury / Modern Treasury keys.
3. Run `npx prisma db push` to initialize the double-entry USD ledger and governance tables.
4. Run `npm run dev` and open `http://localhost:3000`.
5. For instant browser preview without Node.js or a database, open `standalone-prototype/treasury-vault-us.html`.
