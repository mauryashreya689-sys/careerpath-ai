import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "@/db";
import { users, sessions, profiles } from "@/db/schema";
import { eq } from "drizzle-orm";

export const SESSION_COOKIE = "cp_session";
export const GUEST_COOKIE = "cp_guest";
const SESSION_DAYS = 7;
const GUEST_USER: SessionUser = { id: -1, name: "Guest", email: "guest@demo.local", role: "guest" };

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

export async function createSession(userId: number): Promise<string> {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400_000);
  await db.insert(sessions).values({ token, userId, expiresAt });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, { httpOnly: true, sameSite: "lax", path: "/", expires: expiresAt });
  return token;
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    await db.delete(sessions).where(eq(sessions.token, token));
    jar.delete(SESSION_COOKIE);
  }
}

export interface SessionUser { id: number; name: string; email: string; role: string }

export async function getSessionUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const rows = await db.select({ user: users, session: sessions }).from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id)).where(eq(sessions.token, token));
  const row = rows[0];
  if (!row || row.session.expiresAt < new Date()) return null;
  return { id: row.user.id, name: row.user.name, email: row.user.email, role: row.user.role };
}

export async function ensureProfile(userId: number): Promise<void> {
  const existing = await db.select().from(profiles).where(eq(profiles.userId, userId));
  if (!existing.length) await db.insert(profiles).values({ userId, data: {}, completeness: 0 });
}

export function jsonError(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

export function getGuestUser(): SessionUser | null {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { cookies } = require("next/headers");
  try {
    const jar = cookies();
    if (jar.get(GUEST_COOKIE)?.value) return GUEST_USER;
  } catch { /* cookies unavailable outside request scope */ }
  return null;
}

export function setGuestCookie(jar: Awaited<ReturnType<typeof import("next/headers").cookies>>): void {
  jar.set(GUEST_COOKIE, "1", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 7 });
}

export function clearGuestCookie(jar: Awaited<ReturnType<typeof import("next/headers").cookies>>): void {
  jar.delete(GUEST_COOKIE);
}
