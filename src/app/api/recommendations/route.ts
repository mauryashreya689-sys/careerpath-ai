import { db } from "@/db";
import { recommendations } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { getSessionUser, jsonError } from "@/lib/auth";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return jsonError("Not authenticated", 401);
  const rows = await db.select().from(recommendations).where(eq(recommendations.userId, user.id)).orderBy(desc(recommendations.createdAt)).limit(5);
  return Response.json({
    latest: rows[0] ? { id: rows[0].id, createdAt: rows[0].createdAt, payload: rows[0].payload } : null,
    history: rows.map((r) => ({ id: r.id, createdAt: r.createdAt })),
  });
}
