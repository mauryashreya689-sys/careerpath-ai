/**
 * Unit III: Genetic algorithm that optimizes the recommendation blending weights.
 * Chromosome = weight vector over evidence signals; fitness = top-1 accuracy + MRR
 * against ground-truth labels on a held-out synthetic cohort. Fully deterministic (seeded).
 */
import { mulberry32, gaussian, clamp } from "./prng";
import { dot } from "./text";

export interface GaSample { signals: number[][]; label: number } // signals[careerIdx][signalIdx]

export interface GaResult {
  weights: number[]; fitness: number; baseline: number; history: number[];
  generations: number; population: number; seed: number;
}

function normalizeWeights(w: number[]): number[] {
  // Diversity constraint: every signal contributes 4–45% of the blend.
  let pos = w.map((x) => clamp(x, 0.04, 0.45));
  for (let i = 0; i < 2; i++) {
    const s = pos.reduce((a, b) => a + b, 0);
    pos = pos.map((x) => clamp(x / s, 0.04, 0.45));
  }
  const s = pos.reduce((a, b) => a + b, 0);
  return pos.map((x) => x / s);
}

export function gaFitness(weights: number[], samples: GaSample[]): number {
  let acc = 0, mrr = 0;
  for (const s of samples) {
    const scores = s.signals.map((sig) => dot(weights, sig));
    const truth = scores[s.label];
    let rank = 1;
    for (let i = 0; i < scores.length; i++) if (i !== s.label && scores[i] > truth) rank++;
    if (rank === 1) acc++;
    mrr += 1 / rank;
  }
  const n = samples.length || 1;
  // Small entropy bonus discourages degenerate single-signal solutions.
  const entropy = -weights.reduce((s, w) => s + (w > 0 ? w * Math.log(w) : 0), 0) / Math.log(weights.length);
  return 0.7 * (acc / n) + 0.3 * (mrr / n) + 0.02 * entropy;
}

export function evolveWeights(
  samples: GaSample[], nSignals: number,
  opts: { population?: number; generations?: number; seed?: number; baseline?: number[] } = {},
): GaResult {
  const popSize = opts.population ?? 24;
  const gens = opts.generations ?? 30;
  const seed = opts.seed ?? 99;
  const rng = mulberry32(seed);
  const baseline = opts.baseline ?? new Array(nSignals).fill(1 / nSignals);

  let pop: number[][] = [normalizeWeights([...baseline])];
  while (pop.length < popSize) pop.push(normalizeWeights(Array.from({ length: nSignals }, () => rng())));

  const scored = () => pop.map((w) => ({ w, f: gaFitness(w, samples) })).sort((a, b) => b.f - a.f);
  let ranked = scored();
  const history = [ranked[0].f];

  for (let g = 0; g < gens; g++) {
    const next: number[][] = [ranked[0].w, ranked[1].w]; // elitism
    const tournament = () => {
      const a = ranked[Math.floor(rng() * popSize)];
      const b = ranked[Math.floor(rng() * popSize)];
      return a.f > b.f ? a.w : b.w;
    };
    while (next.length < popSize) {
      const p1 = tournament(), p2 = tournament();
      const alpha = 0.3 + rng() * 0.4;
      let child = p1.map((x, i) => alpha * x + (1 - alpha) * p2[i]);
      if (rng() < 0.8) child = child.map((x) => clamp(x + gaussian(rng) * 0.05, 0.005, 1));
      next.push(normalizeWeights(child));
    }
    pop = next;
    ranked = scored();
    history.push(+ranked[0].f.toFixed(4));
  }

  return {
    weights: ranked[0].w.map((x) => +x.toFixed(4)),
    fitness: +ranked[0].f.toFixed(4),
    baseline: +gaFitness(normalizeWeights(baseline), samples).toFixed(4),
    history, generations: gens, population: popSize, seed,
  };
}
