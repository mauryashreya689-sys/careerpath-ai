/**
 * Seeded synthetic cohort generator. Profiles are sampled around expert career
 * prototypes with noise — used ONLY to fit demonstration-grade NB / MLP / GA models.
 * No real user data is used; limitations are documented in docs/AI_ALGORITHMS.md.
 */
import type { CareerDef, ProfileData, RiasecKey, TraitKey, SubjectKey, PriorityKey } from "../knowledge/types";
import { RIASEC, TRAITS, PRIORITIES, SUBJECTS } from "../knowledge/types";
import { ASSESSED_SKILLS } from "../knowledge/skills";
import { mulberry32, gaussian, clamp, type Rng } from "./prng";
import { computeSubscores, type EngineContext, type SubScores } from "./subscores";

export interface SyntheticSample {
  profile: ProfileData; label: string; labelIdx: number;
  subs: Record<string, SubScores>;
}

function noisy(base: number, sd: number, rng: Rng, lo: number, hi: number): number {
  return clamp(Math.round(base + gaussian(rng) * sd), lo, hi);
}

export function generateCohort(
  ctx: EngineContext, n: number, seed: number,
  opts: { noiseScale?: number; ambiguous?: number } = {},
): SyntheticSample[] {
  const rng = mulberry32(seed);
  const ns = opts.noiseScale ?? 1;
  const amb = opts.ambiguous ?? 0;
  const out: SyntheticSample[] = [];
  for (let i = 0; i < n; i++) {
    let labelIdx = Math.floor(rng() * ctx.careers.length);
    let career: CareerDef = ctx.careers[labelIdx];
    // Ambiguous students: prototype is a blend of two careers; label is one of them.
    let mix: CareerDef | null = null;
    let mixW = 0;
    if (rng() < amb) {
      const otherIdx = Math.floor(rng() * ctx.careers.length);
      if (otherIdx !== labelIdx) {
        const other = ctx.careers[otherIdx];
        mixW = 0.35 + rng() * 0.25;
        if (rng() < 0.5) { mix = career; career = other; labelIdx = otherIdx; }
        else { mix = other; }
      }
    }
    const blendVal = (a: number, b: number) => (mix ? a * (1 - mixW) + b * mixW : a);
    const subjects: Partial<Record<SubjectKey, number>> = {};
    for (const s of SUBJECTS) {
      const w = blendVal(career.subjects[s] ?? 0, mix?.subjects[s] ?? 0);
      if (w > 0 || rng() < 0.6) subjects[s] = noisy(52 + w * 34, 9 * ns, rng, 30, 99);
    }
    const reqMap = new Map(career.skills.map((s) => [s.key, s]));
    const mixMap = mix ? new Map(mix.skills.map((s) => [s.key, s])) : null;
    const skills: Record<string, number> = {};
    for (const key of ASSESSED_SKILLS) {
      const req = reqMap.get(key);
      const mreq = mixMap?.get(key);
      if (req || mreq) skills[key] = noisy(blendVal(req?.expected ?? 0.5, mreq?.expected ?? 0.5) + 0.3, 0.9 * ns, rng, 0, 5);
      else {
        const rel = Math.max(0, ...career.skills.map((r) => ctx.onto.relatedness(key, r.key)));
        skills[key] = noisy(rel > 0.3 ? 1.6 : 0.6, 0.9 * ns, rng, 0, 5);
      }
    }
    const riasec: Partial<Record<RiasecKey, number>> = {};
    for (const k of RIASEC) riasec[k] = noisy(blendVal(career.riasec[k], mix?.riasec[k] ?? 0) * 5, 0.7 * ns, rng, 1, 5);
    const personality: Partial<Record<TraitKey, number>> = {};
    for (const k of TRAITS) personality[k] = noisy(blendVal(career.traits[k], mix?.traits[k] ?? 0) * 5, 0.7 * ns, rng, 1, 5);
    const priorities: Partial<Record<PriorityKey, number>> = {};
    for (const k of PRIORITIES) priorities[k] = noisy(blendVal(career.prefs.priorities[k], mix?.prefs.priorities[k] ?? 0) * 5, 1.6 * ns, rng, 1, 5);
    const envs = ["office", "remote", "hybrid", "lab", "field"];
    const domainPool = ["software", "data-ai", "security-cloud", "design", "business", "finance", "marketing", "engineering", "gaming"];
    const profile: ProfileData = {
      academics: { gradeLevel: "undergraduate", stream: "science-pcm", subjects },
      skills,
      interests: { riasec, text: career.interestExemplars[Math.floor(rng() * career.interestExemplars.length)] },
      personality,
      preferences: {
        priorities,
        environment: rng() < 0.3 ? envs[Math.floor(rng() * envs.length)] : career.prefs.environments[Math.floor(rng() * career.prefs.environments.length)],
        workStyle: rng() < 0.25 ? (["team", "solo", "either"][Math.floor(rng() * 3)]) : (career.prefs.team > 0.6 ? "team" : career.prefs.team < 0.45 ? "solo" : "either"),
        domains: rng() < 0.25 ? [domainPool[Math.floor(rng() * domainPool.length)]] : [career.prefs.domains[0]],
        educationYears: clamp(career.educationYears + Math.round(gaussian(rng) * 1.2), 1, 8),
      },
    };
    const subs: Record<string, SubScores> = {};
    for (const c of ctx.careers) subs[c.slug] = computeSubscores(profile, c, ctx);
    out.push({ profile, label: career.slug, labelIdx, subs });
  }
  return out;
}
