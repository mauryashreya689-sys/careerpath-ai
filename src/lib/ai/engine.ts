/** Recommendation engine orchestrator: loads knowledge + models, runs the full AI pipeline. */
import { db } from "@/db";
import { careers as careersTable, careerSkills, skills as skillsTable, resources as resourcesTable, models as modelsTable } from "@/db/schema";
import type { CareerDef, ProfileData, SkillDef, ResourceDef } from "../knowledge/types";
import { RIASEC, TRAITS, RIASEC_LABELS, TRAIT_LABELS, SKILL_LEVELS, SUBJECT_LABELS, type SubjectKey } from "../knowledge/types";
import { normalize, cosine } from "./text";
import { buildContext, computeSubscores, signalsArray, bayesSignals, nnSignals, blend, SIGNAL_NAMES, DEFAULT_WEIGHTS, type EngineContext, type SubScores } from "./subscores";
import { bestFirstCareerSearch, astarLearningPlan, type LearningPlan } from "./search";
import { applyRules, type Facts, type FiredRule } from "./rules";
import { roughApproximations } from "./rough";
import type { CoverageDetail } from "./ontology";
import type { W2VModel } from "./word2vec";
import type { NbModel } from "./bayes";
import type { MlpModel } from "./nn";
import { clamp } from "./prng";

export interface KnowledgeBase { careers: CareerDef[]; skillDefs: SkillDef[]; resources: ResourceDef[] }

export async function loadKnowledge(): Promise<KnowledgeBase> {
  const [cRows, csRows, sRows, rRows] = await Promise.all([
    db.select().from(careersTable),
    db.select().from(careerSkills),
    db.select().from(skillsTable),
    db.select().from(resourcesTable),
  ]);
  const skillDefs: SkillDef[] = sRows.map((s) => ({
    key: s.key, name: s.name, category: s.category, description: s.description,
    effortHours: s.effortHours, prerequisites: s.prerequisites, related: s.related as SkillDef["related"],
  }));
  const byCareer = new Map<number, { key: string; importance: number; expected: number }[]>();
  for (const r of csRows) {
    const list = byCareer.get(r.careerId) ?? [];
    list.push({ key: r.skillKey, importance: r.importance, expected: r.expected });
    byCareer.set(r.careerId, list);
  }
  const careers: CareerDef[] = cRows.map((c) => ({
    ...(c.data as object),
    slug: c.slug, title: c.title, category: c.category, summary: c.summary,
    salaryMin: c.salaryMin, salaryMax: c.salaryMax, demand: c.demand, educationYears: c.educationYears,
    skills: byCareer.get(c.id) ?? [],
  })) as CareerDef[];
  const resources: ResourceDef[] = rRows.map((r) => ({ ...r }));
  return { careers, skillDefs, resources };
}

export interface StoredModels { w2v: W2VModel | null; nb: NbModel | null; nn: MlpModel | null; weights: number[] | null; metas: Record<string, Record<string, unknown>> }

export async function loadModels(): Promise<StoredModels> {
  const rows = await db.select().from(modelsTable);
  const get = (k: string) => rows.find((r) => r.key === k);
  const w2vRow = get("word2vec"), nbRow = get("nb"), nnRow = get("nn"), gaRow = get("ga");
  return {
    w2v: (w2vRow?.payload as { model?: W2VModel })?.model ?? null,
    nb: (nbRow?.payload as NbModel)?.careers ? (nbRow!.payload as NbModel) : null,
    nn: (nnRow?.payload as { model?: MlpModel })?.model ?? null,
    weights: (gaRow?.payload as { weights?: number[] })?.weights ?? null,
    metas: Object.fromEntries(rows.map((r) => [r.key, r.meta as Record<string, unknown>])),
  };
}

export interface CareerRec {
  slug: string; title: string; category: string; rank: number; score: number;
  subscores: { skill: number; interest: number; personality: number; academic: number; preference: number };
  signals: { name: string; value: number; weight: number }[];
  bayesProbability: number; nnConfidence: number; fuzzyScore: number;
  reasons: string[]; firedRules: FiredRule[];
  requiredSkills: CoverageDetail[]; missingSkills: CoverageDetail[];
  learningPlan: LearningPlan | null;
  confidence: "confirmed" | "provisional" | "unlikely"; missingData: string[];
  salaryMin: number; salaryMax: number; demand: string; educationYears: number;
}

export interface RecommendationPayload {
  generatedAt: string; completeness: number;
  top5: CareerRec[]; alternatives: CareerRec[]; ranked: CareerRec[];
  roughSets: { lower: string[]; upper: string[]; boundary: string[] };
  searchStats: { evaluated: number; total: number; pruned: string[]; order: string[] };
  weightsUsed: { name: string; weight: number }[]; gaFitness: number | null;
  skillAnalysis: { strengths: { key: string; name: string; level: number }[]; gaps: { key: string; name: string; weight: number; careerCount: number }[] };
  suggestions: { title: string; detail: string; href?: string }[];
  profileSummary: { riasecTop: string[]; traitsTop: string[]; assessedSkills: number };
  models: { nb: boolean; nn: boolean; w2v: boolean; ga: boolean };
}

export function profileCompleteness(p: ProfileData): number {
  let score = 0;
  const subj = Object.keys(p.academics?.subjects ?? {}).length;
  if (subj >= 3) score += 15; else score += subj * 5;
  if (p.academics?.gradeLevel) score += 5;
  if (p.academics?.stream) score += 5;
  score += Math.min(1, Object.keys(p.skills ?? {}).length / 24) * 25;
  const ri = Object.keys(p.interests?.riasec ?? {}).length;
  if (ri >= 4) score += 15; else score += ri * 3;
  if ((p.interests?.text ?? "").trim().length >= 20) score += 5;
  const tr = Object.keys(p.personality ?? {}).length;
  score += tr >= 5 ? 15 : tr >= 3 ? 10 : tr * 3;
  const pr = p.preferences ?? {};
  if (Object.keys(pr.priorities ?? {}).length >= 3) score += 6;
  if (pr.environment) score += 3;
  if ((pr.domains ?? []).length >= 1) score += 3;
  if (pr.educationYears !== undefined) score += 3;
  return Math.round(Math.min(100, score));
}

function cheapEvidence(p: ProfileData, c: CareerDef): { value: number; academic: number } {
  const riasecVec = RIASEC.map((k) => (p.interests?.riasec?.[k] ?? 3) / 5);
  const cos = cosine(normalize(riasecVec), normalize(RIASEC.map((k) => c.riasec[k])));
  const subjects = p.academics?.subjects ?? {};
  let acc = 0, wsum = 0;
  for (const [k, w] of Object.entries(c.subjects)) {
    const v = subjects[k as keyof typeof subjects];
    if (v !== undefined) { acc += w * (v / 100); wsum += w; }
  }
  const academic = wsum === 0 ? 0.5 : acc / wsum;
  // Optimistic interest estimate (text similarity bounded by 1) keeps the search bound admissible.
  return { value: 0.65 * (0.75 * cos + 0.25) + 0.35 * academic, academic };
}

function buildReasons(c: CareerDef, sub: SubScores, p: ProfileData): string[] {
  const reasons: { s: number; text: string }[] = [];
  const riTop = [...RIASEC].sort((a, b) => (p.interests?.riasec?.[b] ?? 3) - (p.interests?.riasec?.[a] ?? 3)).slice(0, 2);
  reasons.push({ s: sub.interest, text: `Interest alignment ${(sub.interest * 100).toFixed(0)}% — your ${riTop.map((k) => RIASEC_LABELS[k].split(" ")[0]).join(" + ")} profile matches this career's RIASEC signature (cosine ${sub.interestCos.toFixed(2)}).` });
  const covered = sub.coverage.filter((d) => d.coverage >= 0.7).sort((a, b) => b.importance - a.importance).slice(0, 3);
  reasons.push({ s: sub.skill, text: `You already cover ${(sub.skill * 100).toFixed(0)}% of weighted skill requirements${covered.length ? ` — strengths in ${covered.map((d) => d.name).join(", ")}` : ""}.` });
  const subjectScores = p.academics?.subjects ?? {};
  const knownSubs = Object.entries(c.subjects)
    .filter(([k]) => subjectScores[k as SubjectKey] !== undefined)
    .sort((a, b) => b[1] - a[1]).slice(0, 2)
    .map(([k]) => `${SUBJECT_LABELS[k as SubjectKey]} ${subjectScores[k as SubjectKey]}/100`);
  if (knownSubs.length) reasons.push({ s: sub.academic, text: `Academic evidence supports the fit (${knownSubs.join(", ")}).` });
  const strongTraits = TRAITS.filter((t) => (p.personality?.[t] ?? 0) >= 4 && c.traits[t] >= 0.65);
  if (strongTraits.length) reasons.push({ s: sub.personality, text: `Your ${strongTraits.map((t) => TRAIT_LABELS[t].toLowerCase()).join(" and ")} ${strongTraits.length > 1 ? "traits fit" : "trait fits"} the day-to-day work.` });
  if (sub.textSim >= 0.4) reasons.push({ s: sub.textSim + 0.1, text: `Your written interests are semantically similar to this career (NLP similarity ${(sub.textSim * 100).toFixed(0)}%).` });
  const domains = (p.preferences?.domains ?? []).filter((d) => c.prefs.domains.includes(d));
  if (domains.length) reasons.push({ s: sub.preference, text: `Matches your preferred domain (${domains.join(", ")}) and work environment.` });
  return reasons.sort((a, b) => b.s - a.s).slice(0, 4).map((r) => r.text);
}

export async function recommend(p: ProfileData, kb: KnowledgeBase, stored: StoredModels): Promise<RecommendationPayload> {
  const ctx = buildContext(kb.careers, kb.skillDefs, stored);
  const weights = ctx.weights;
  const wCheap = weights[1] * 0.65 + weights[3] * 0.35;
  const cheap = kb.careers.map((c) => ({ slug: c.slug, value: cheapEvidence(p, c).value }));
  const subsCache = new Map<string, SubScores>();
  const coreCache = new Map<string, number>();

  const coreScore = (slug: string): number => {
    if (coreCache.has(slug)) return coreCache.get(slug)!;
    const c = kb.careers.find((x) => x.slug === slug)!;
    const sub = computeSubscores(p, c, ctx);
    subsCache.set(slug, sub);
    const facts = factsFor(p, c, sub);
    const { adjustment } = applyRules(facts, c);
    const core = weights[0] * sub.skill + weights[1] * sub.interest + weights[2] * sub.personality +
      weights[3] * sub.academic + weights[4] * sub.preference + weights[6] * Math.min(1, Math.max(0, fuzzyOf(sub))) + adjustment;
    coreCache.set(slug, core);
    return core;
  };

  const search = bestFirstCareerSearch(cheap, wCheap, coreScore, 8, weights[5] + weights[7] + 0.08);
  const evaluated = search.evaluated;
  const subs: Record<string, SubScores> = Object.fromEntries(evaluated.map((s) => [s, subsCache.get(s)!]));
  const evalCtx: EngineContext = { ...ctx, careers: kb.careers.filter((c) => evaluated.includes(c.slug)) };
  const bayes = bayesSignals(subs, evalCtx);
  const nn = nnSignals(subs, p, evalCtx);

  const rough = roughApproximations(p, evalCtx.careers, Object.fromEntries(evaluated.map((s) => {
    const x = subs[s];
    return [s, { interest: x.interest, personality: x.personality, academic: x.academic, topSkillReady: x.topSkillReady, topSkillsAssessed: x.topSkillsAssessed, subjectsKnown: x.subjectsKnown }];
  })));

  const entries: CareerRec[] = evaluated.map((slug) => {
    const c = kb.careers.find((x) => x.slug === slug)!;
    const sub = subs[slug];
    const sig = signalsArray(sub, bayes[slug], nn[slug]);
    const facts = factsFor(p, c, sub);
    const { fired, adjustment } = applyRules(facts, c);
    const final = clamp(blend(weights, sig) + adjustment, 0, 1);
    // Monotone power calibration (γ=1.6) counteracts ceiling saturation; ranking is preserved.
    const calibrated = Math.pow(final, 1.6);
    const missing = sub.coverage.filter((d) => d.coverage < 0.7).sort((a, b) => b.importance * (1 - b.coverage) - a.importance * (1 - a.coverage));
    const rc = rough.perCareer[slug];
    return {
      slug, title: c.title, category: c.category, rank: 0, score: Math.round(calibrated * 1000) / 10,
      subscores: { skill: Math.round(sub.skill * 100), interest: Math.round(sub.interest * 100), personality: Math.round(sub.personality * 100), academic: Math.round(sub.academic * 100), preference: Math.round(sub.preference * 100) },
      signals: SIGNAL_NAMES.map((name, i) => ({ name, value: +sig[i].toFixed(3), weight: weights[i] })),
      bayesProbability: +bayes[slug].toFixed(3), nnConfidence: +nn[slug].toFixed(3), fuzzyScore: +sig[6].toFixed(3),
      reasons: buildReasons(c, sub, p), firedRules: fired,
      requiredSkills: sub.coverage, missingSkills: missing,
      learningPlan: null,
      confidence: rc?.status ?? "provisional", missingData: rc?.missing ?? [],
      salaryMin: c.salaryMin, salaryMax: c.salaryMax, demand: c.demand, educationYears: c.educationYears,
    };
  }).sort((a, b) => b.score - a.score || b.subscores.skill - a.subscores.skill || b.subscores.interest - a.subscores.interest);
  entries.forEach((e, i) => { e.rank = i + 1; });

  const top5 = entries.slice(0, 5);
  for (const e of top5) {
    const c = kb.careers.find((x) => x.slug === e.slug)!;
    e.learningPlan = astarLearningPlan(p.skills ?? {}, c.skills, ctx.onto);
  }

  const strengths = Object.entries(p.skills ?? {})
    .filter(([, v]) => v >= 3).sort((a, b) => b[1] - a[1]).slice(0, 8)
    .map(([key, level]) => ({ key, name: kb.skillDefs.find((s) => s.key === key)?.name ?? key, level }));
  const gapAgg = new Map<string, { key: string; name: string; weight: number; careerCount: number }>();
  for (const e of top5) for (const m of e.missingSkills) {
    const g = gapAgg.get(m.key) ?? { key: m.key, name: m.name, weight: 0, careerCount: 0 };
    g.weight += m.importance * (1 - m.coverage); g.careerCount++;
    gapAgg.set(m.key, g);
  }
  const gaps = [...gapAgg.values()].sort((a, b) => b.weight - a.weight).slice(0, 8);

  const suggestions: RecommendationPayload["suggestions"] = [];
  const topGap = top5[0]?.missingSkills[0];
  if (topGap) {
    const res = kb.resources.find((r) => r.skillKeys.includes(topGap.key) && r.free) ?? kb.resources.find((r) => r.skillKeys.includes(topGap.key));
    const def = kb.skillDefs.find((s) => s.key === topGap.key);
    suggestions.push({
      title: `Close your ${topGap.name} gap first`,
      detail: res ? `Start with “${res.title}” (${res.provider}). ~${def?.effortHours ?? 60} focused hours to a working level; it unlocks ${top5[0].title}.` : `Allocate ~${def?.effortHours ?? 60} hours to reach level ${topGap.expected}.`,
      href: `/careers/${top5[0].slug}`,
    });
  }
  if (strengths[0]) {
    const careers = top5.filter((e) => e.requiredSkills.some((r) => r.key === strengths[0].key && r.coverage >= 0.7)).map((e) => e.title);
    suggestions.push({ title: `Leverage ${strengths[0].name}`, detail: `Your ${SKILL_LEVELS[strengths[0].level]} level is a differentiator${careers.length ? ` for ${careers.slice(0, 2).join(" and ")}` : ""}. Feature it in projects and your resume.` });
  }
  const completeness = profileCompleteness(p);
  if (completeness < 100) suggestions.push({ title: "Sharpen your results", detail: `Profile is ${completeness}% complete. ${rough.boundary.length} matches sit in the rough-set boundary region — completing the missing sections converts them to confirmed matches.`, href: "/assessment" });
  if (top5.length >= 2) suggestions.push({ title: "Pressure-test your top match", detail: `Ask the AI coach: “Why does ${top5[0].title} outrank ${top5[1].title} for me?” — it will cite the exact evidence.`, href: "/chat" });

  const riasecTop = [...RIASEC].sort((a, b) => (p.interests?.riasec?.[b] ?? 0) - (p.interests?.riasec?.[a] ?? 0)).slice(0, 2).map((k) => RIASEC_LABELS[k]);
  const traitsTop = [...TRAITS].sort((a, b) => (p.personality?.[b] ?? 0) - (p.personality?.[a] ?? 0)).slice(0, 2).map((k) => TRAIT_LABELS[k]);

  return {
    generatedAt: new Date().toISOString(), completeness,
    top5, alternatives: entries.slice(5, 8), ranked: entries,
    roughSets: { lower: rough.lower, upper: rough.upper, boundary: rough.boundary },
    searchStats: { evaluated: evaluated.length, total: kb.careers.length, pruned: search.pruned, order: search.order },
    weightsUsed: SIGNAL_NAMES.map((name, i) => ({ name, weight: weights[i] })),
    gaFitness: (stored.metas.ga?.fitness as number) ?? null,
    skillAnalysis: { strengths, gaps },
    suggestions,
    profileSummary: { riasecTop, traitsTop, assessedSkills: Object.keys(p.skills ?? {}).length },
    models: { nb: !!stored.nb, nn: !!stored.nn, w2v: !!stored.w2v, ga: !!stored.weights },
  };
}

function fuzzyOf(sub: SubScores): number {
  // local import avoidance: reuse signalsArray's fuzzy via subscores
  return signalsArray(sub, 0.5, 0.5)[6];
}

function factsFor(p: ProfileData, c: CareerDef, sub: SubScores): Facts {
  return {
    subjects: p.academics?.subjects ?? {},
    skills: p.skills ?? {},
    riasec: (p.interests?.riasec ?? {}) as Record<string, number>,
    traits: (p.personality ?? {}) as Record<string, number>,
    prefs: p.preferences ?? {},
    textSims: { [c.slug]: sub.textSim },
    coverage: { [c.slug]: sub.skill },
  };
}

export { DEFAULT_WEIGHTS };
