import { db } from "@/db";
import { recommendations } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth";
import { loadKnowledge, type CareerRec } from "@/lib/ai/engine";
import { CompareClient } from "./CompareClient";

export const dynamic = "force-dynamic";

export default async function ComparePage() {
  const user = await getSessionUser();
  if (!user) return null;
  const [kb, recRows] = await Promise.all([
    loadKnowledge(),
    db.select().from(recommendations).where(eq(recommendations.userId, user.id)).orderBy(desc(recommendations.createdAt)).limit(1),
  ]);
  const payload = recRows[0]?.payload as { ranked?: CareerRec[]; top5?: CareerRec[] } | undefined;
  const careers = kb.careers.map((c) => ({
    slug: c.slug, title: c.title, category: c.category, salaryMin: c.salaryMin, salaryMax: c.salaryMax,
    demand: c.demand, educationYears: c.educationYears, environments: c.prefs.environments,
    skills: c.skills.map((s) => s.key),
  }));
  return <CompareClient careers={careers} recs={payload?.ranked ?? []} defaults={(payload?.top5 ?? []).slice(0, 2).map((r) => r.slug)} />;
}
