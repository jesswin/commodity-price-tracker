import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

/**
 * Admin access: one shared secret (ADMIN_SECRET). Logging in stores an HMAC of it in an httpOnly
 * cookie, never the secret itself. Fails closed when ADMIN_SECRET isn't set.
 */
export const ADMIN_COOKIE = "admin";

function token(secret: string) {
  return createHmac("sha256", secret).update("mandi-admin-v1").digest("hex");
}

const same = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export function adminConfigured() {
  return !!process.env.ADMIN_SECRET;
}

export function checkSecret(input: string): boolean {
  const secret = process.env.ADMIN_SECRET;
  return !!secret && same(input, secret);
}

export async function isAdmin(): Promise<boolean> {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) return false;
  const v = (await cookies()).get(ADMIN_COOKIE)?.value;
  return !!v && same(v, token(secret));
}

export async function setAdminCookie() {
  (await cookies()).set(ADMIN_COOKIE, token(process.env.ADMIN_SECRET!), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 60 * 60 * 12,
  });
}

export async function clearAdminCookie() {
  (await cookies()).delete(ADMIN_COOKIE);
}
