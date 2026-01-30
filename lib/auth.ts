import { NextAuthOptions } from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import EmailProvider from "next-auth/providers/email";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "@/lib/prisma";

const isDev = process.env.NODE_ENV === "development";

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
    // Production: Email magic link (only include when we have valid email config)
    // EmailProvider requires an adapter, so skip it in dev mode without database
    // Also skip if EMAIL_SERVER is placeholder value
    ...((!isDev || process.env.USE_DATABASE === "true") &&
        process.env.EMAIL_SERVER &&
        !process.env.EMAIL_SERVER.includes("example.com")
      ? [
          EmailProvider({
            server: process.env.EMAIL_SERVER,
            from: process.env.EMAIL_FROM,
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
    strategy: "jwt", // Always use JWT for simplicity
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
};
