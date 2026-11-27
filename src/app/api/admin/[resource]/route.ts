import { db } from "@/db";
import { users, careers, careerSkills, resources, skills, feedback, recommendations, models, profiles } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { getSessionUser, jsonError } from "@/lib/auth";
import { careerUpdateSchema, resourceSchema, skillUpdateSchema } from "@/lib/validation";
import { loadKnowledge } from "@/lib/ai/engine";

async function guard() {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") return null;
  return user;
}

const idOf = (req: Request) => Number(new URL(req.url).searchParams.get("id"));

export async function GET(req: Request, { params }: { params: Promise<{ resource: string }> }) {
  if (!(await guard())) return jsonError("Admin access required", 403);
  const { resource } = await params;
  const kb = await loadKnowledge();
  switch (resource) {
    case "stats": {
      const [allUsers, allRecs, allFeedback, allProfiles] = await Promise.all([
        db.select().from(users),
        db.select({ rec: recommendations, user: users }).from(recommendations).innerJoin(users, eq(recommendations.userId, users.id)).orderBy(desc(recommendations.createdAt)).limit(300),
        db.select().from(feedback),
        db.select().from(profiles),
      ]);
      const topScores = allRecs.map((r) => (r.rec.payload as { top5?: { score: number }[] }).top5?.[0]?.score ?? 0);
      const buckets = [0, 0, 0, 0, 0];
      for (const s of topScores) buckets[Math.min(4, Math.floor(s / 20))]++;
      return Response.json({
        users: allUsers.length, students: allUsers.filter((u) => u.role === "student").length,
        assessments: allRecs.length, profilesCompleted: allProfiles.filter((p) => p.completeness >= 80).length,
        avgTopScore: topScores.length ? Math.round(topScores.reduce((a, b) => a + b, 0) / topScores.length) : 0,
        careers: kb.careers.length, skills: kb.skillDefs.length, resources: kb.resources.length,
        feedbackCount: allFeedback.length,
        avgFeedback: allFeedback.length ? +(allFeedback.reduce((a, f) => a + f.rating, 0) / allFeedback.length).toFixed(2) : 0,
        distribution: buckets.map((n, i) => ({ range: `${i * 20}–${i * 20 + 19}`, count: n })),
        recent: allRecs.slice(0, 12).map((r) => {
          const p = r.rec.payload as { top5?: { title: string; score: number }[]; completeness?: number };
          return { id: r.rec.id, user: r.user.name, email: r.user.email, top: p.top5?.[0]?.title ?? "—", score: p.top5?.[0]?.score ?? 0, completeness: p.completeness ?? 0, createdAt: r.rec.createdAt };
        }),
      });
    }
    case "careers": {
      const rows = await db.select({ id: careers.id, slug: careers.slug }).from(careers);
      return Response.json({ careers: kb.careers.map((c) => ({ ...c, id: rows.find((r) => r.slug === c.slug)?.id })) });
    }
    case "resources": return Response.json({ resources: kb.resources });
    case "skills": return Response.json({ skills: kb.skillDefs });
    case "feedback": {
      const rows = await db.select({ f: feedback, u: users }).from(feedback).innerJoin(users, eq(feedback.userId, users.id)).orderBy(desc(feedback.createdAt)).limit(100);
      return Response.json({ feedback: rows.map((r) => ({ ...r.f, userName: r.u.name, email: r.u.email })) });
    }
    case "recommendations": {
      const rows = await db.select({ rec: recommendations, u: users }).from(recommendations).innerJoin(users, eq(recommendations.userId, users.id)).orderBy(desc(recommendations.createdAt)).limit(50);
      return Response.json({
        recommendations: rows.map((r) => {
          const p = r.rec.payload as { top5?: { title: string; score: number; slug: string }[]; completeness?: number; searchStats?: { evaluated: number; total: number } };
          return { id: r.rec.id, user: r.u.name, email: r.u.email, createdAt: r.rec.createdAt, completeness: p.completeness ?? 0, evaluated: p.searchStats?.evaluated ?? 0, total: p.searchStats?.total ?? 0, top5: (p.top5 ?? []).map((t) => ({ title: t.title, score: t.score })) };
        }),
      });
    }
    case "models": {
      const rows = await db.select().from(models);
      return Response.json({
        models: rows.map((r) => ({
          key: r.key, meta: r.meta, updatedAt: r.updatedAt,
          weights: r.key === "ga" ? (r.payload as { weights?: number[] }).weights : undefined,
        })),
      });
    }
    default: return jsonError("Unknown resource", 404);
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ resource: string }> }) {
  if (!(await guard())) return jsonError("Admin access required", 403);
  const { resource } = await params;
  const body = await req.json().catch(() => null);
  if (resource === "resources") {
    const parsed = resourceSchema.safeParse(body);
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid resource");
    const [row] = await db.insert(resources).values({ ...parsed.data, description: parsed.data.description ?? "" }).returning();
    return Response.json({ resource: row });
  }
  if (resource === "careers") {
    const parsed = careerUpdateSchema.safeParse(body);
    if (!parsed.success || !parsed.data.title) return jsonError("Title required");
    const slug = parsed.data.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const data = {
      description: parsed.data.summary ?? "", riasec: { R: 0.5, I: 0.5, A: 0.5, S: 0.5, E: 0.5, C: 0.5 },
      traits: { analytical: 0.5, creative: 0.5, social: 0.5, leadership: 0.5, resilience: 0.5 },
      subjects: {}, prefs: { environments: ["office"], team: 0.5, priorities: { salary: 0.5, balance: 0.5, creativity: 0.5, impact: 0.5, stability: 0.5 }, domains: [] },
      outlook: "", tools: [], languages: [], certifications: [], internship: "", roadmap: [], interestExemplars: [],
      ...(parsed.data.data ?? {}),
    };
    try {
      const [row] = await db.insert(careers).values({
        slug, title: parsed.data.title, category: parsed.data.category ?? "Other", summary: parsed.data.summary ?? "",
        salaryMin: parsed.data.salaryMin ?? 4, salaryMax: parsed.data.salaryMax ?? 12, demand: parsed.data.demand ?? "Moderate",
        educationYears: parsed.data.educationYears ?? 3, data,
      }).returning();
      for (const s of parsed.data.skills ?? []) await db.insert(careerSkills).values({ careerId: row.id, skillKey: s.key, importance: s.importance, expected: s.expected });
      return Response.json({ career: row });
    } catch { return jsonError("A career with a similar title already exists.", 409); }
  }
  return jsonError("Unknown resource", 404);
}

export async function PUT(req: Request, { params }: { params: Promise<{ resource: string }> }) {
  if (!(await guard())) return jsonError("Admin access required", 403);
  const { resource } = await params;
  const id = idOf(req);
  const body = await req.json().catch(() => null);
  if (resource === "careers") {
    const parsed = careerUpdateSchema.safeParse(body);
    if (!parsed.success || !id) return jsonError("Invalid career update");
    const [existing] = await db.select().from(careers).where(eq(careers.id, id));
    if (!existing) return jsonError("Career not found", 404);
    const { skills: skillRows, data, ...scalars } = parsed.data;
    await db.update(careers).set({
      ...scalars,
      data: data ? { ...(existing.data as object), ...data } : existing.data,
      updatedAt: new Date(),
    }).where(eq(careers.id, id));
    if (skillRows) {
      await db.delete(careerSkills).where(eq(careerSkills.careerId, id));
      for (const s of skillRows) await db.insert(careerSkills).values({ careerId: id, skillKey: s.key, importance: s.importance, expected: s.expected });
    }
    return Response.json({ ok: true });
  }
  if (resource === "resources") {
    const parsed = resourceSchema.partial().safeParse(body);
    if (!parsed.success || !id) return jsonError("Invalid resource update");
    await db.update(resources).set(parsed.data).where(eq(resources.id, id));
    return Response.json({ ok: true });
  }
  if (resource === "skills") {
    const parsed = skillUpdateSchema.safeParse(body);
    if (!parsed.success) return jsonError("Invalid skill update");
    const { key, ...rest } = parsed.data;
    await db.update(skills).set(rest).where(eq(skills.key, key));
    return Response.json({ ok: true });
  }
  return jsonError("Unknown resource", 404);
}

export async function DELETE(req: Request, { params }: { params: Promise<{ resource: string }> }) {
  if (!(await guard())) return jsonError("Admin access required", 403);
  const { resource } = await params;
  const id = idOf(req);
  if (!id) return jsonError("id required");
  if (resource === "careers") { await db.delete(careers).where(eq(careers.id, id)); return Response.json({ ok: true }); }
  if (resource === "resources") { await db.delete(resources).where(eq(resources.id, id)); return Response.json({ ok: true }); }
  return jsonError("Unknown resource", 404);
}
