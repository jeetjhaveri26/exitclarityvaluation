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
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Sign in to ExitClarity</h2>
          <p>Click the button below to sign in to your account:</p>
          <a href="${url}" style="display: inline-block; background-color: #000; color: #fff; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 16px 0;">
            Sign In
          </a>
          <p style="color: #666; font-size: 14px;">If you didn't request this email, you can safely ignore it.</p>
          <p style="color: #666; font-size: 14px;">This link expires in 24 hours.</p>
        </div>
      `,
      text: `Sign in to ExitClarity: ${url}`,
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
    // Use database sessions when adapter is present (required for email verification)
    // Use JWT only in dev mode without database
    strategy: (!isDev || process.env.USE_DATABASE === "true") ? "database" : "jwt",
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
