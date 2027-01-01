import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const isPublicRoute = createRouteMatcher([
  "/",
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/api/webhooks/treasury(.*)",
  "/api/webhooks/kyc(.*)",
]);

const isStaffRoute = createRouteMatcher(["/dashboard(.*)", "/api/treasury(.*)"]);

export default clerkMiddleware(async (auth, req) => {
  if (isPublicRoute(req)) return NextResponse.next();

  const { userId, sessionClaims } = await auth.protect();
  if (!userId) return NextResponse.redirect(new URL("/sign-in", req.url));

  const role = sessionClaims?.metadata?.role;
  const isStaff = role === "OPS_MAKER" || role === "RISK_APPROVER";

  if (isStaffRoute(req) && !isStaff) {
    if (req.nextUrl.pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "FORBIDDEN: Staff role required." }, { status: 403 });
    }
    return NextResponse.redirect(new URL("/portal", req.url));
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
