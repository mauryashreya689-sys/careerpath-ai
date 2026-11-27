import { db } from "@/db";
import { progress, recommendations } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { loadKnowledge } from "@/lib/ai/engine";
import { getSessionUser } from "@/lib/auth";

export async function GET(req: Request) {
  const slug = new URL(req.url).searchParams.get("slug");
  const kb = await loadKnowledge();
  if (!slug) {
    return Response.json({ careers: kb.careers.map((c) => ({ ...c, roadmap: undefined, interestExemplars: undefined })) });
  }
  const career = kb.careers.find((c) => c.slug === slug);
  if (!career) return Response.json({ error: "Career not found" }, { status: 404 });
  const skillKeys = career.skills.map((s) => s.key);
  const resources = kb.resources.filter((r) => r.skillKeys.some((k) => skillKeys.includes(k)));
  const user = await getSessionUser();
  let done: string[] = [];
  let recEntry = null;
  if (user) {
    const rows = await db.select().from(progress).where(eq(progress.userId, user.id));
    done = rows.filter((r) => r.careerSlug === slug && r.done).map((r) => r.itemKey);
    const [latest] = await db.select().from(recommendations).where(eq(recommendations.userId, user.id)).orderBy(desc(recommendations.createdAt)).limit(1);
    if (latest) {
      const payload = latest.payload as { ranked?: { slug: string }[] };
      recEntry = payload.ranked?.find((r) => r.slug === slug) ?? null;
    }
  }
  return Response.json({ career, resources, done, rec: recEntry, skillDefs: kb.skillDefs.filter((s) => skillKeys.includes(s.key) || career.skills.some((cs) => s.prerequisites.includes(cs.key))) });
}
