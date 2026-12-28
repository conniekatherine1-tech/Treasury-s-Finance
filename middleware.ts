import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const isPublicRoute = createRouteMatcher([
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/api/webhooks/treasury(.*)",
]);

const isTreasuryApiRoute = createRouteMatcher(["/api/treasury(.*)"]);

export default clerkMiddleware(async (auth, req) => {
  if (isPublicRoute(req)) {
    return NextResponse.next();
  }

  const { userId, sessionClaims } = await auth.protect();

  if (isTreasuryApiRoute(req)) {
    const role = sessionClaims?.metadata?.role;
    const isAuthorizedStaff = role === "OPS_MAKER" || role === "RISK_APPROVER";

    if (!userId || !isAuthorizedStaff) {
      return NextResponse.json(
        { error: "FORBIDDEN: OPS_MAKER or RISK_APPROVER role required." },
        { status: 403 }
      );
    }
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
