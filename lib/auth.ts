import { NextAuthOptions } from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import EmailProvider from "next-auth/providers/email";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "@/lib/prisma";

const isDev = process.env.NODE_ENV === "development";

// Custom sendVerificationRequest using Resend HTTP API
async function sendVerificationRequest({
  identifier: email,
  url,
  provider: { from },
}: {
  identifier: string;
  url: string;
  provider: { from?: string };
}) {
  const resendApiKey = process.env.RESEND_API_KEY;

  if (!resendApiKey) {
    throw new Error("RESEND_API_KEY is not configured");
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${resendApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: from || "noreply@exitvelocity.me",
      to: email,
      subject: "Sign in to ExitClarity",
      html: `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; background-color: #ffffff; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #ffffff;">
    <tr>
      <td align="center" style="padding: 48px 24px;">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 480px;">
          <!-- Header -->
          <tr>
            <td style="padding-bottom: 32px; border-bottom: 1px solid #e5e5e5;">
              <span style="font-size: 18px; font-weight: 700; color: #171717; letter-spacing: -0.02em;">ExitClarity</span>
            </td>
          </tr>
          <!-- Content -->
          <tr>
            <td style="padding: 32px 0;">
              <p style="margin: 0 0 8px 0; font-size: 12px; font-weight: 600; color: #737373; text-transform: uppercase; letter-spacing: 0.1em;">
                Sign In
              </p>
              <h1 style="margin: 0 0 16px 0; font-size: 24px; font-weight: 700; color: #171717; letter-spacing: -0.02em;">
                Your magic link is ready.
              </h1>
              <p style="margin: 0 0 24px 0; font-size: 16px; line-height: 1.6; color: #525252;">
                Click the button below to sign in to ExitClarity. This link expires in 24 hours.
              </p>
              <!-- Button -->
              <a href="${url}" style="display: inline-block; background-color: #171717; color: #ffffff; font-size: 14px; font-weight: 500; text-decoration: none; padding: 12px 24px;">
                Sign in to ExitClarity &rarr;
              </a>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding-top: 32px; border-top: 1px solid #e5e5e5;">
              <p style="margin: 0; font-size: 13px; line-height: 1.6; color: #737373;">
                If you didn't request this email, you can safely ignore it.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`,
      text: `Sign in to ExitClarity\n\nClick this link to sign in: ${url}\n\nThis link expires in 24 hours.\n\nIf you didn't request this email, you can safely ignore it.`,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    console.error("[Resend Error]", error);
    throw new Error(`Failed to send email: ${error}`);
  }

  console.log("[Resend] Email sent successfully to", email);
}

export const authOptions: NextAuthOptions = {
  // Only use database adapter in production or when database is available
  ...((!isDev || process.env.USE_DATABASE === "true") && {
    adapter: PrismaAdapter(prisma) as any,
  }),
  providers: [
    // Dev-only: Simple email bypass for local development
    ...(isDev
      ? [
          CredentialsProvider({
            id: "dev-login",
            name: "Dev Login",
            credentials: {
              email: { label: "Email", type: "email", placeholder: "dev@example.com" },
            },
            async authorize(credentials) {
              if (!credentials?.email) return null;

              // When using database, find or create user
              if (process.env.USE_DATABASE === "true") {
                let user = await prisma.user.findUnique({
                  where: { email: credentials.email },
                });

                if (!user) {
                  user = await prisma.user.create({
                    data: {
                      email: credentials.email,
                      name: credentials.email.split('@')[0],
                    },
                  });
                }

                return {
                  id: user.id,
                  email: user.email,
                  name: user.name,
                };
              }

              // Without database, use mock ID
              const mockId = Buffer.from(credentials.email).toString('base64').substring(0, 25);

              return {
                id: mockId,
                email: credentials.email,
                name: credentials.email.split('@')[0],
              };
            },
          }),
        ]
      : []),
    // Production: Email magic link using Resend HTTP API
    // EmailProvider requires an adapter, so skip it in dev mode without database
    ...((!isDev || process.env.USE_DATABASE === "true") && process.env.RESEND_API_KEY
      ? [
          EmailProvider({
            server: {}, // Not used, we override with sendVerificationRequest
            from: process.env.EMAIL_FROM || "noreply@exitvelocity.me",
            sendVerificationRequest,
          }),
        ]
      : []),
  ],
  pages: {
    signIn: "/auth/signin",
    verifyRequest: "/auth/verify",
    error: "/auth/error",
  },
  session: {
    // Use JWT in dev mode for easier local development with CredentialsProvider
    // Use database sessions in production for email verification
    strategy: isDev ? "jwt" : "database",
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.email = user.email;
      }
      return token;
    },
    async session({ session, token, user }) {
      if (session.user) {
        // In JWT mode (dev), get id from token
        // In database mode (prod), get id from user
        session.user.id = (token?.id as string) || user?.id;
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
  debug: true, // Enable debug logging
  logger: {
    error(code, metadata) {
      console.error("[NextAuth Error]", code, metadata);
    },
    warn(code) {
      console.warn("[NextAuth Warning]", code);
    },
    debug(code, metadata) {
      console.log("[NextAuth Debug]", code, metadata);
    },
  },
  events: {
    async signIn({ user, account, isNewUser }) {
      console.log("[NextAuth Event] signIn:", { user: user?.email, account: account?.provider, isNewUser });
    },
    async createUser({ user }) {
      console.log("[NextAuth Event] createUser:", user?.email);
    },
    async linkAccount({ user, account }) {
      console.log("[NextAuth Event] linkAccount:", { user: user?.email, provider: account?.provider });
    },
  },
};
