/**
 * Unit I: Problem solving as search.
 *  - A* over learning-plan states (synergy-aware effort model, admissible heuristic).
 *  - Best-first branch-and-bound to prioritize career evaluations.
 */
import type { Ontology } from "./ontology";

export interface LearningPlan {
  order: string[]; hours: number; baselineHours: number; savings: number; expanded: number; algorithm: string;
}

const PREREQ_LEVEL = 2;

/** A* finds an effort-minimal ordering of missing skills, honoring prerequisites. */
export function astarLearningPlan(
  studentSkills: Record<string, number>,
  required: { key: string; importance: number; expected: number }[],
  onto: Ontology,
): LearningPlan {
  // Collect needs: missing required skills + prerequisite closure below threshold.
  const needEffort = new Map<string, number>();
  const addNeed = (key: string, target: number) => {
    const def = onto.skills[key];
    if (!def) return;
    const have = studentSkills[key] ?? 0;
    if (have >= target) return;
    const eff = Math.round(def.effortHours * (1 - have / 6));
    needEffort.set(key, Math.max(needEffort.get(key) ?? 0, eff));
    for (const p of def.prerequisites) addNeed(p, PREREQ_LEVEL);
  };
  for (const r of required) addNeed(r.key, r.expected);

  const needs = [...needEffort.keys()];
  const n = needs.length;
  const idx = new Map(needs.map((k, i) => [k, i]));
  const base = needs.map((k) => needEffort.get(k)!);
  const baselineHours = base.reduce((a, b) => a + b, 0);
  if (n === 0) return { order: [], hours: 0, baselineHours: 0, savings: 0, expanded: 0, algorithm: "A* (nothing to learn)" };

  const prereqMask = needs.map((k) =>
    (onto.skills[k]?.prerequisites ?? []).reduce((m, p) => (idx.has(p) ? m | (1 << idx.get(p)!) : m), 0),
  );

  // Synergy: related known/learned skills cut effort by up to 30%.
  const synergy = (i: number, learned: number, owned: string[]): number => {
    let best = 0;
    for (const o of owned) best = Math.max(best, onto.relatedness(o, needs[i]));
    for (let j = 0; j < n; j++) if (learned & (1 << j)) best = Math.max(best, onto.relatedness(needs[j], needs[i]));
    return 1 - 0.3 * best;
  };

  const ownedKeys = Object.entries(studentSkills).filter(([, v]) => v >= PREREQ_LEVEL).map(([k]) => k);
  const full = (1 << n) - 1;
  const hOf = (mask: number) => {
    let h = 0;
    for (let i = 0; i < n; i++) if (!(mask & (1 << i))) h += base[i] * 0.7; // optimistic bound
    return h;
  };

  interface Node { mask: number; g: number; f: number; path: number[] }
  const open: Node[] = [{ mask: 0, g: 0, f: hOf(0), path: [] }];
  const bestG = new Map<number, number>([[0, 0]]);
  let expanded = 0;
  const CAP = 6000;

  while (open.length && expanded < CAP) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
    const node = open.splice(bi, 1)[0];
    if (node.mask === full) {
      const hours = Math.round(node.g);
      return {
        order: node.path.map((i) => needs[i]), hours, baselineHours,
        savings: baselineHours ? +(1 - hours / baselineHours).toFixed(3) : 0, expanded, algorithm: "A* search",
      };
    }
    expanded++;
    if ((bestG.get(node.mask) ?? Infinity) < node.g) continue;
    for (let i = 0; i < n; i++) {
      if (node.mask & (1 << i)) continue;
      if ((prereqMask[i] & node.mask) !== prereqMask[i]) continue;
      const step = base[i] * synergy(i, node.mask, ownedKeys);
      const g = node.g + step;
      const mask = node.mask | (1 << i);
      if (g < (bestG.get(mask) ?? Infinity)) {
        bestG.set(mask, g);
        open.push({ mask, g, f: g + hOf(mask), path: [...node.path, i] });
      }
    }
  }

  // Fallback: greedy prerequisite-respecting order (search cap reached).
  let mask = 0, g = 0;
  const path: number[] = [];
  while (mask !== full) {
    let bestI = -1, bestC = Infinity;
    for (let i = 0; i < n; i++) {
      if (mask & (1 << i) || (prereqMask[i] & mask) !== prereqMask[i]) continue;
      const c = base[i] * synergy(i, mask, ownedKeys);
      if (c < bestC) { bestC = c; bestI = i; }
    }
    if (bestI < 0) break;
    mask |= 1 << bestI; g += bestC; path.push(bestI);
  }
  const hours = Math.round(g);
  return { order: path.map((i) => needs[i]), hours, baselineHours, savings: baselineHours ? +(1 - hours / baselineHours).toFixed(3) : 0, expanded, algorithm: "Greedy best-first (A* cap)" };
}

export interface CareerSearchResult {
  evaluated: string[]; pruned: string[]; order: string[];
}

/**
 * Best-first search with an admissible upper bound: cheap interest/academic evidence
 * gives c ∈ [0,1]; full score ≤ wCheap·c + (1−wCheap). Careers whose bound cannot beat
 * the current 5th-best full score are pruned without full evaluation.
 */
export function bestFirstCareerSearch(
  cheap: { slug: string; value: number }[],
  wCheap: number,
  fullEval: (slug: string) => number,
  minEvaluated = 8,
  margin = 0,
): CareerSearchResult {
  const frontier = cheap
    .map((c) => ({ slug: c.slug, ub: wCheap * c.value + (1 - wCheap) + margin }))
    .sort((a, b) => b.ub - a.ub);
  const scores: { slug: string; score: number }[] = [];
  const pruned: string[] = [];
  for (const item of frontier) {
    const fifth = scores.length >= 5 ? [...scores].sort((a, b) => b.score - a.score)[4].score : -Infinity;
    if (scores.length >= minEvaluated && item.ub <= fifth) { pruned.push(item.slug); continue; }
    scores.push({ slug: item.slug, score: fullEval(item.slug) });
  }
  return { evaluated: scores.map((s) => s.slug), pruned, order: frontier.map((f) => f.slug) };
}
