import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

// TODO: Replace with proper role-based access control system
// For now, admin access is controlled via ADMIN_EMAILS env var (comma-separated).
// If ADMIN_EMAILS is not set, all authenticated users can access admin (dev-friendly default).
const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export default withAuth(
  function middleware(req) {
    const { pathname } = req.nextUrl;

    // Admin route protection: check email against allowed list
    if (pathname.startsWith("/admin")) {
      const email = req.nextauth.token?.email;
      if (ADMIN_EMAILS.length > 0 && (!email || !ADMIN_EMAILS.includes(email.toLowerCase()))) {
        // Redirect non-admin users to dashboard
        return NextResponse.redirect(new URL("/dashboard", req.url));
      }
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
