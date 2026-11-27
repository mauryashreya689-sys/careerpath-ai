/** Shared evidence extraction: turns a student profile into per-career sub-scores and signals. */
import type { CareerDef, ProfileData, SkillDef } from "../knowledge/types";
import { RIASEC, TRAITS, PRIORITIES } from "../knowledge/types";
import { buildOntology, skillCoverage, type Ontology, type CoverageDetail } from "./ontology";
import { fitTfidf, tfidfVector, tokenize, cosine, normalize, dot, type TfidfModel } from "./text";
import { textEmbedding, type W2VModel } from "./word2vec";
import { fuzzySuitability } from "./fuzzy";
import type { NbModel } from "./bayes";
import { NB_FEATURES, bucket } from "./bayes";
import { mlpForward, type MlpModel } from "./nn";
import { clamp } from "./prng";

export const SIGNAL_NAMES = ["Skill coverage", "Interest alignment", "Personality fit", "Academic fit", "Preference fit", "Naive Bayes likelihood", "Fuzzy suitability", "Neural classifier"] as const;
export const DEFAULT_WEIGHTS = [0.26, 0.22, 0.12, 0.13, 0.09, 0.07, 0.08, 0.03];

export interface SubScores {
  skill: number; interest: number; personality: number; academic: number; preference: number;
  textSim: number; interestCos: number; coverage: CoverageDetail[];
  subjectsKnown: boolean; topSkillsAssessed: boolean; topSkillReady: boolean;
}

export interface EngineContext {
  careers: CareerDef[];
  skillDefs: SkillDef[];
  onto: Ontology;
  tfidf: TfidfModel;
  careerTfidf: Record<string, number[]>;
  w2v: W2VModel | null;
  careerEmb: Record<string, number[] | null>;
  nb: NbModel | null;
  nn: MlpModel | null;
  weights: number[];
}

export function careerDoc(c: CareerDef, skillDefs: SkillDef[]): string {
  const skillNames = c.skills.map((s) => skillDefs.find((k) => k.key === s.key)?.name ?? s.key);
  return [c.title, c.summary, c.description, ...c.interestExemplars, ...c.tools, ...c.languages, ...skillNames].join(" ");
}

export function buildContext(
  careers: CareerDef[], skillDefs: SkillDef[],
  models: { w2v?: W2VModel | null; nb?: NbModel | null; nn?: MlpModel | null; weights?: number[] | null },
): EngineContext {
  const docs = careers.map((c) => tokenize(careerDoc(c, skillDefs)));
  const extra = skillDefs.map((s) => tokenize(`${s.name} ${s.description}`));
  const tfidf = fitTfidf([...docs, ...extra]);
  const careerTfidf: Record<string, number[]> = {};
  const careerEmb: Record<string, number[] | null> = {};
  const idfOf = (t: string) => { const i = tfidf.index.get(t); return i === undefined ? 1 : tfidf.idf[i]; };
  careers.forEach((c, i) => {
    careerTfidf[c.slug] = tfidfVector(docs[i], tfidf);
    careerEmb[c.slug] = models.w2v ? textEmbedding(docs[i], models.w2v, idfOf) : null;
  });
  return {
    careers, skillDefs, onto: buildOntology(skillDefs), tfidf, careerTfidf,
    w2v: models.w2v ?? null, careerEmb, nb: models.nb ?? null, nn: models.nn ?? null,
    weights: models.weights ?? DEFAULT_WEIGHTS,
  };
}

export function computeSubscores(profile: ProfileData, career: CareerDef, ctx: EngineContext): SubScores {
  const skills = profile.skills ?? {};
  const cov = skillCoverage(skills, career.skills, ctx.onto);

  const riasecVec = RIASEC.map((k) => (profile.interests?.riasec?.[k] ?? 3) / 5);
  const careerRiasec = RIASEC.map((k) => career.riasec[k]);
  const interestCos = cosine(normalize(riasecVec), normalize(careerRiasec));

  let textSim = 0;
  const text = profile.interests?.text ?? "";
  const tokens = tokenize(text);
  if (tokens.length > 0) {
    const tfSim = cosine(tfidfVector(tokens, ctx.tfidf), ctx.careerTfidf[career.slug] ?? []);
    let embPart = 0;
    if (ctx.w2v) {
      const idfOf = (t: string) => { const i = ctx.tfidf.index.get(t); return i === undefined ? 1 : ctx.tfidf.idf[i]; };
      const q = textEmbedding(tokens, ctx.w2v, idfOf);
      const d = ctx.careerEmb[career.slug];
      if (q && d) embPart = clamp((cosine(q, d) - 0.35) / 0.55, 0, 1);
    }
    textSim = 0.6 * clamp(1.6 * tfSim, 0, 1) + 0.4 * embPart;
  }
  const interest = tokens.length > 0 ? 0.75 * interestCos + 0.25 * textSim : interestCos;

  const traitVec = TRAITS.map((k) => (profile.personality?.[k] ?? 3) / 5);
  const careerTraits = TRAITS.map((k) => career.traits[k]);
  const rmse = Math.sqrt(traitVec.reduce((s, v, i) => s + (v - careerTraits[i]) ** 2, 0) / traitVec.length);
  const personality = clamp(1 - rmse, 0, 1);

  const subjects = profile.academics?.subjects ?? {};
  const entries = Object.entries(career.subjects) as [keyof typeof subjects, number][];
  const totalW = entries.reduce((s, [, w]) => s + w, 0);
  let acc = 0, wsum = 0;
  for (const [k, w] of entries) {
    const v = subjects[k];
    if (v !== undefined) { acc += w * (v / 100); wsum += w; }
  }
  const academic = wsum === 0 ? 0.5 : acc / wsum;
  const topSubjects = [...entries].sort((a, b) => b[1] - a[1]).slice(0, 2);
  const subjectsKnown = topSubjects.some(([k]) => subjects[k] !== undefined);

  const prefs = profile.preferences ?? {};
  const envScore = prefs.environment ? (career.prefs.environments.includes(prefs.environment) ? 1 : 0.25) : 0.6;
  const teamVal = prefs.workStyle === "team" ? 0.8 : prefs.workStyle === "solo" ? 0.25 : 0.55;
  const teamScore = 1 - Math.abs(teamVal - career.prefs.team);
  const prioVec = PRIORITIES.map((k) => (prefs.priorities?.[k] ?? 3) / 5);
  const careerPrio = PRIORITIES.map((k) => career.prefs.priorities[k]);
  const prioCos = cosine(normalize(prioVec), normalize(careerPrio));
  const domainScore = prefs.domains?.length ? (prefs.domains.some((d) => career.prefs.domains.includes(d)) ? 1 : 0.3) : 0.6;
  const preference = 0.3 * envScore + 0.15 * teamScore + 0.35 * prioCos + 0.2 * domainScore;

  const top2 = [...cov.details].sort((a, b) => b.importance - a.importance).slice(0, 2);
  return {
    skill: cov.score, interest, personality, academic, preference, textSim, interestCos, coverage: cov.details,
    subjectsKnown,
    topSkillsAssessed: top2.every((d) => d.assessed),
    topSkillReady: top2.every((d) => d.coverage >= 0.5),
  };
}

export function fuzzySignal(sub: SubScores): number {
  return fuzzySuitability(sub.skill, sub.interest, sub.academic, sub.personality).score;
}

/** Per-career conditional log-likelihoods, normalized into a distribution (see docs). */
export function bayesSignals(subs: Record<string, SubScores>, ctx: EngineContext): Record<string, number> {
  if (!ctx.nb) return Object.fromEntries(ctx.careers.map((c) => [c.slug, 0.5]));
  const m = ctx.nb;
  const logs: Record<string, number> = {};
  for (const c of ctx.careers) {
    const s = subs[c.slug];
    let log = Math.log((m.totals[c.slug] + 1) / (m.samples + m.careers.length));
    for (const f of NB_FEATURES) {
      const b = bucket(s[f]);
      log += Math.log(((m.counts[c.slug]?.[f]?.[b] ?? 0) + 1) / ((m.totals[c.slug] ?? 0) + 3));
    }
    logs[c.slug] = log;
  }
  const max = Math.max(...Object.values(logs));
  const exps = Object.fromEntries(Object.entries(logs).map(([k, v]) => [k, Math.exp(v - max)]));
  const sum = Object.values(exps).reduce((a, b) => a + b, 0);
  return Object.fromEntries(Object.entries(exps).map(([k, v]) => [k, v / sum]));
}

export function nnInputs(sub: SubScores, profile: ProfileData): number[] {
  return [sub.skill, sub.interest, sub.personality, sub.academic, sub.preference, fuzzySignal(sub),
    ...RIASEC.map((k) => (profile.interests?.riasec?.[k] ?? 3) / 5)];
}

export function nnSignals(subs: Record<string, SubScores>, profile: ProfileData, ctx: EngineContext): Record<string, number> {
  if (!ctx.nn) return Object.fromEntries(ctx.careers.map((c) => [c.slug, 0.5]));
  const raw: Record<string, number> = {};
  ctx.careers.forEach((c, i) => {
    const { probs } = mlpForward(ctx.nn!, nnInputs(subs[c.slug], profile));
    raw[c.slug] = probs[i] ?? 0;
  });
  const max = Math.max(...Object.values(raw), 1e-9);
  return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, v / max]));
}

export function signalsArray(sub: SubScores, bayesRel: number, nnRel: number): number[] {
  return [sub.skill, sub.interest, sub.personality, sub.academic, sub.preference, bayesRel, fuzzySignal(sub), nnRel];
}

export const blend = (weights: number[], signals: number[]) => clamp(dot(weights, signals), 0, 1);
