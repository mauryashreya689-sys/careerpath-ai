import { db } from "@/db";
import { profiles } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSessionUser, ensureProfile, jsonError } from "@/lib/auth";
import { profileSchema } from "@/lib/validation";
import { profileCompleteness } from "@/lib/ai/engine";
import type { ProfileData } from "@/lib/knowledge/types";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return jsonError("Not authenticated", 401);
  await ensureProfile(user.id);
  const [row] = await db.select().from(profiles).where(eq(profiles.userId, user.id));
  return Response.json({ profile: row.data, completeness: row.completeness });
}

export async function PUT(req: Request) {
  const user = await getSessionUser();
  if (!user) return jsonError("Not authenticated", 401);
  const parsed = profileSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid profile data");
  await ensureProfile(user.id);
  const [row] = await db.select().from(profiles).where(eq(profiles.userId, user.id));
  const merged: ProfileData = { ...(row.data as ProfileData), ...parsed.data };
  const completeness = profileCompleteness(merged);
  await db.update(profiles).set({ data: merged, completeness, updatedAt: new Date() }).where(eq(profiles.userId, user.id));
  return Response.json({ ok: true, completeness });
}
