import { redirect } from "next/navigation";
import { db } from "@/db";
import { profiles, recommendations, progress } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth";
import { loadKnowledge, type RecommendationPayload } from "@/lib/ai/engine";
import { DashboardClient } from "./DashboardClient";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const [profRows, recRows, progRows, kb] = await Promise.all([
    db.select().from(profiles).where(eq(profiles.userId, user.id)),
    db.select().from(recommendations).where(eq(recommendations.userId, user.id)).orderBy(desc(recommendations.createdAt)).limit(1),
    db.select().from(progress).where(eq(progress.userId, user.id)),
    loadKnowledge(),
  ]);
  const grouped: Record<string, string[]> = {};
  for (const r of progRows) if (r.done) (grouped[r.careerSlug] ??= []).push(r.itemKey);
  const careerMeta = kb.careers.map((c) => ({
    slug: c.slug, title: c.title,
    items: c.roadmap.reduce((s, st) => s + st.topics.length + st.projects.length, 0),
  }));
  return (
    <DashboardClient
      userName={user.name}
      payload={(recRows[0]?.payload as RecommendationPayload) ?? null}
      completeness={profRows[0]?.completeness ?? 0}
      progress={grouped}
      careerMeta={careerMeta}
    />
  );
}
