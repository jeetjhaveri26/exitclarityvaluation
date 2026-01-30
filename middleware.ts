import { withAuth } from "next-auth/middleware";

export default withAuth({
  callbacks: {
    authorized: ({ token, req }) => {
      // For database sessions, check if session token cookie exists
      const sessionToken = req.cookies.get("next-auth.session-token")?.value ||
                          req.cookies.get("__Secure-next-auth.session-token")?.value;

      // Allow if either JWT token or session cookie exists
      return !!token || !!sessionToken;
    },
  },
  pages: {
    signIn: "/auth/signin",
  },
});

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/intake/:path*",
    "/rationale/:path*",
    "/universe/:path*",
    "/memo/:path*",
    "/onboarding/:path*",
  ],
};
