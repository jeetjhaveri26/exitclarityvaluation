import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

const isDev = process.env.NODE_ENV !== "production";

/**
 * Check if the current session belongs to an admin user.
 * Returns the session if admin, null otherwise.
 *
 * Safe default: in production with no ADMIN_EMAILS configured, returns null (no admin access).
 * In development, all authenticated users are treated as admin.
 */
export async function requireAdmin() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;

  // Dev mode: all authenticated users are admin
  if (isDev) return session;

  // Production with no allowlist: nobody is admin
  if (ADMIN_EMAILS.length === 0) return null;

  // Production with allowlist: check email
  const email = session.user.email?.toLowerCase();
  if (!email || !ADMIN_EMAILS.includes(email)) return null;

  return session;
}
