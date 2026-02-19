import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

// Admin access controlled via ADMIN_EMAILS env var (comma-separated).
// SAFE DEFAULT: If ADMIN_EMAILS is not set, NO ONE gets admin access in production.
// In development (NODE_ENV !== "production"), all authenticated users get admin access.
const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

const isDev = process.env.NODE_ENV !== "production";

export default withAuth(
  function middleware(req) {
    const { pathname } = req.nextUrl;

    // Admin route protection: check email against allowed list
    if (pathname.startsWith("/admin")) {
      // In production with no allowlist configured, block everyone
      if (!isDev && ADMIN_EMAILS.length === 0) {
        return NextResponse.redirect(new URL("/", req.url));
      }
      // In production with allowlist, check email
      if (!isDev && ADMIN_EMAILS.length > 0) {
        const email = req.nextauth.token?.email;
        if (!email || !ADMIN_EMAILS.includes(email.toLowerCase())) {
          return NextResponse.redirect(new URL("/", req.url));
        }
      }
      // In dev mode, allow all authenticated users through
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ token, req }) => {
        // For database sessions, check if session token cookie exists
        const sessionToken =
          req.cookies.get("next-auth.session-token")?.value ||
          req.cookies.get("__Secure-next-auth.session-token")?.value;

        // Allow if either JWT token or session cookie exists
        return !!token || !!sessionToken;
      },
    },
    pages: {
      signIn: "/auth/signin",
    },
  }
);

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/intake/:path*",
    "/universe/:path*",
    "/memo/:path*",
    "/onboarding/:path*",
    "/prep/:path*",
    "/deal-structure/:path*",
    "/admin/:path*",
  ],
};
