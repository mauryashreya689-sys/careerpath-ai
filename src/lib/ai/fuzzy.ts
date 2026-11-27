/** Unit III: Fuzzy logic — linguistic memberships + Mamdani inference with centroid defuzzification. */

export const tri = (x: number, a: number, b: number, c: number) =>
  x <= a || x >= c ? 0 : x < b ? (x - a) / (b - a) : (c - x) / (c - b);
export const trap = (x: number, a: number, b: number, c: number, d: number) =>
  x <= a || x >= d ? 0 : x < b ? (x - a) / (b - a) : x > c ? (d - x) / (d - c) : 1;

/** Membership of a 0..5 skill self-rating in linguistic levels. */
export function skillMemberships(level: number) {
  return {
    none: trap(level, -1, -0.5, 0.3, 1),
    beginner: tri(level, 0.5, 1.75, 3),
    intermediate: tri(level, 2, 3, 4),
    advanced: tri(level, 3, 4, 4.9),
    expert: trap(level, 4, 4.7, 5.5, 6),
  };
}

/** Membership of a normalized 0..1 evidence score in low/medium/high. */
export function evidenceMemberships(x: number) {
  return {
    low: trap(x, -1, -0.5, 0.25, 0.45),
    medium: tri(x, 0.3, 0.55, 0.75),
    high: trap(x, 0.6, 0.8, 1.5, 2),
  };
}

const OUT_SETS: Record<string, (x: number) => number> = {
  veryLow: (x) => tri(x, -0.2, 0.05, 0.25),
  low: (x) => tri(x, 0.1, 0.3, 0.5),
  medium: (x) => tri(x, 0.35, 0.55, 0.75),
  high: (x) => tri(x, 0.6, 0.78, 0.95),
  veryHigh: (x) => trap(x, 0.78, 0.92, 1.2, 1.5),
};

export interface FuzzyRule {
  /** rule strength in [0,1] */
  strength: number;
  output: keyof typeof OUT_SETS;
}

/** Mamdani: clip consequents at rule strength, aggregate with max, centroid defuzzify. */
export function defuzzify(rules: FuzzyRule[]): number {
  const N = 101;
  let num = 0, den = 0;
  for (let i = 0; i < N; i++) {
    const x = i / (N - 1);
    let mu = 0;
    for (const r of rules) mu = Math.max(mu, Math.min(r.strength, OUT_SETS[r.output](x)));
    num += x * mu;
    den += mu;
  }
  return den === 0 ? 0.5 : num / den;
}

/** Expert-defined rule base mapping evidence to career suitability. */
export function fuzzySuitability(skillCoverage: number, interest: number, academic: number, personality: number): { score: number; fired: number } {
  const s = evidenceMemberships(skillCoverage);
  const i = evidenceMemberships(interest);
  const a = evidenceMemberships(academic);
  const p = evidenceMemberships(personality);
  const rules: FuzzyRule[] = [
    { strength: Math.min(s.high, i.high), output: "veryHigh" },
    { strength: Math.min(s.high, i.medium), output: "high" },
    { strength: Math.min(s.medium, i.high), output: "high" },
    { strength: Math.min(s.medium, i.medium), output: "medium" },
    { strength: i.low * 0.9, output: "low" },
    { strength: Math.min(s.low, i.low), output: "veryLow" },
    { strength: Math.min(a.high, p.high) * 0.8, output: "high" },
    { strength: Math.min(s.low, i.high) * 0.8, output: "medium" },
  ];
  return { score: defuzzify(rules), fired: rules.filter((r) => r.strength > 0.05).length };
}
