import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { hashPassword, verifyPassword, createSession, destroySession, getSessionUser, ensureProfile, jsonError } from "@/lib/auth";
import { registerSchema, loginSchema } from "@/lib/validation";

export async function POST(req: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  try {
    if (action === "register") {
      const body = await req.json().catch(() => null);
      const parsed = registerSchema.safeParse(body);
      if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid input");
      const { name, email, password } = parsed.data;
      const existing = await db.select().from(users).where(eq(users.email, email));
      if (existing.length) return jsonError("An account with this email already exists.", 409);
      const [user] = await db.insert(users).values({ name, email, passwordHash: hashPassword(password), role: "student" }).returning();
      await ensureProfile(user.id);
      await createSession(user.id);
      return Response.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
    }
    if (action === "login") {
      const body = await req.json().catch(() => null);
      const parsed = loginSchema.safeParse(body);
      if (!parsed.success) return jsonError("Enter a valid email and password.");
      const [user] = await db.select().from(users).where(eq(users.email, parsed.data.email));
      if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) return jsonError("Invalid email or password.", 401);
      await createSession(user.id);
      return Response.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
    }
    if (action === "logout") {
      await destroySession();
      return Response.json({ ok: true });
    }
    return jsonError("Unknown action", 404);
  } catch (e) {
    console.error("auth error", e);
    return jsonError("Authentication failed. Please try again.", 500);
  }
}

export async function GET(_req: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  if (action !== "me") return jsonError("Unknown action", 404);
  const user = await getSessionUser();
  return Response.json({ user });
}
