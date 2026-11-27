import { notFound } from "next/navigation";
import { db } from "@/db";
import { progress, recommendations } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth";
import { loadKnowledge, type CareerRec } from "@/lib/ai/engine";
import { CareerDetailClient } from "./CareerDetailClient";

export const dynamic = "force-dynamic";

export default async function CareerDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await getSessionUser();
  if (!user) return null;
  const kb = await loadKnowledge();
  const career = kb.careers.find((c) => c.slug === slug);
  if (!career) notFound();
  const skillKeys = career.skills.map((s) => s.key);
  const resources = kb.resources.filter((r) => r.skillKeys.some((k) => skillKeys.includes(k)));
  const [progRows, recRows] = await Promise.all([
    db.select().from(progress).where(eq(progress.userId, user.id)),
    db.select().from(recommendations).where(eq(recommendations.userId, user.id)).orderBy(desc(recommendations.createdAt)).limit(1),
  ]);
  const done = progRows.filter((r) => r.careerSlug === slug && r.done).map((r) => r.itemKey);
  const payload = recRows[0]?.payload as { ranked?: CareerRec[] } | undefined;
  const rec = payload?.ranked?.find((r) => r.slug === slug) ?? null;
  const skillNames = Object.fromEntries(kb.skillDefs.map((s) => [s.key, s.name]));
  return <CareerDetailClient career={career} resources={resources} initialDone={done} rec={rec} skillNames={skillNames} />;
}
