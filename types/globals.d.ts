export type TreasuryRole = "CLIENT" | "OPS_MAKER" | "RISK_APPROVER";

declare global {
  interface CustomJwtSessionClaims {
    metadata: {
      role?: TreasuryRole;
    };
  }
}
