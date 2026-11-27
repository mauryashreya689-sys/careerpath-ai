import { db } from "@/db";
import { recommendations } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth";
import { loadKnowledge } from "@/lib/ai/engine";
import { CareersClient } from "./CareersClient";

export const dynamic = "force-dynamic";

export default async function CareersPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const [kb, recRows] = await Promise.all([
    loadKnowledge(),
    db.select().from(recommendations).where(eq(recommendations.userId, user.id)).orderBy(desc(recommendations.createdAt)).limit(1),
  ]);
  const scores: Record<string, number> = {};
  const payload = recRows[0]?.payload as { ranked?: { slug: string; score: number }[] } | undefined;
  for (const r of payload?.ranked ?? []) scores[r.slug] = r.score;
  const careers = kb.careers.map((c) => ({
    slug: c.slug, title: c.title, category: c.category, summary: c.summary,
    salaryMin: c.salaryMin, salaryMax: c.salaryMax, demand: c.demand,
    educationYears: c.educationYears, skillCount: c.skills.length,
  }));
  return <CareersClient careers={careers} scores={scores} />;
}
