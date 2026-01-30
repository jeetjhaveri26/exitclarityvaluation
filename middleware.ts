import { withAuth } from "next-auth/middleware";

export default withAuth({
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
