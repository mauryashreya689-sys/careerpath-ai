/**
 * Unit I + II: Ontology of skills (is-a categories, weighted related-to edges,
 * prerequisite DAG) explored with BFS layering and DFS path enumeration.
 */
import type { SkillDef } from "../knowledge/types";

export interface Ontology {
  skills: Record<string, SkillDef>;
  relatedness: (a: string, b: string) => number;
}

export function buildOntology(skills: SkillDef[]): Ontology {
  const map = Object.fromEntries(skills.map((s) => [s.key, s]));
  const rel = new Map<string, number>();
  for (const s of skills) {
    for (const e of s.related) {
      rel.set(`${s.key}|${e.key}`, e.weight);
      rel.set(`${e.key}|${s.key}`, e.weight);
    }
  }
  const relatedness = (a: string, b: string): number => {
    if (a === b) return 1;
    const direct = rel.get(`${a}|${b}`);
    if (direct !== undefined) return direct;
    if (map[a] && map[b] && map[a].category === map[b].category) return 0.35; // shared parent class
    return 0;
  };
  return { skills: map, relatedness };
}

/** BFS over prerequisite edges → depth layers (foundation skills first). */
export function bfsLayers(targets: string[], onto: Ontology): string[][] {
  const needed = new Set<string>();
  const queue = [...targets];
  while (queue.length) {
    const k = queue.shift()!;
    if (needed.has(k) || !onto.skills[k]) continue;
    needed.add(k);
    queue.push(...onto.skills[k].prerequisites);
  }
  const depth = new Map<string, number>();
  const compute = (k: string, seen: Set<string>): number => {
    if (depth.has(k)) return depth.get(k)!;
    if (seen.has(k)) return 0; // cycle guard
    seen.add(k);
    const prereqs = onto.skills[k]?.prerequisites.filter((p) => needed.has(p)) ?? [];
    const d = prereqs.length === 0 ? 0 : 1 + Math.max(...prereqs.map((p) => compute(p, seen)));
    depth.set(k, d);
    return d;
  };
  for (const k of needed) compute(k, new Set());
  const layers: string[][] = [];
  for (const [k, d] of depth) {
    (layers[d] ??= []).push(k);
  }
  return layers.map((l) => l.sort());
}

/** DFS enumerating prerequisite chains to a target skill (cycle-safe). */
export function dfsPaths(target: string, onto: Ontology, maxPaths = 24): string[][] {
  const paths: string[][] = [];
  const walk = (k: string, path: string[]) => {
    if (paths.length >= maxPaths) return;
    const next = [...path, k];
    const prereqs = onto.skills[k]?.prerequisites ?? [];
    if (prereqs.length === 0 || next.includes(k) && path.includes(k)) {
      paths.push(next.reverse());
      return;
    }
    let expanded = false;
    for (const p of prereqs) {
      if (!path.includes(p) && onto.skills[p]) { expanded = true; walk(p, next); }
    }
    if (!expanded) paths.push(next.reverse());
  };
  walk(target, []);
  return paths;
}

export interface CoverageDetail {
  key: string; name: string; importance: number; expected: number;
  have: number; assessed: boolean; coverage: number; transferFrom?: string;
}

/** Importance-weighted skill coverage with ontology transfer credit. */
export function skillCoverage(
  studentSkills: Record<string, number>,
  required: { key: string; importance: number; expected: number }[],
  onto: Ontology,
): { score: number; details: CoverageDetail[] } {
  let wsum = 0, acc = 0;
  const details: CoverageDetail[] = [];
  for (const req of required) {
    const def = onto.skills[req.key];
    const assessed = studentSkills[req.key] !== undefined;
    const have = studentSkills[req.key] ?? 0;
    let cov = Math.min(1, have / req.expected);
    let transferFrom: string | undefined;
    for (const [k, lvl] of Object.entries(studentSkills)) {
      if (k === req.key || lvl <= 0) continue;
      const r = onto.relatedness(k, req.key);
      if (r > 0) {
        const transfer = Math.min(1, lvl / req.expected) * r * 0.85;
        if (transfer > cov) { cov = transfer; transferFrom = k; }
      }
    }
    acc += req.importance * cov;
    wsum += req.importance;
    details.push({ key: req.key, name: def?.name ?? req.key, importance: req.importance, expected: req.expected, have, assessed, coverage: +cov.toFixed(3), transferFrom });
  }
  return { score: wsum === 0 ? 0 : acc / wsum, details };
}
