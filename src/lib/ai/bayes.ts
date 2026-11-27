/** Unit III: Probabilistic reasoning — Naive Bayes over discretized evidence (Laplace smoothing). */

export const NB_FEATURES = ["skill", "interest", "personality", "academic", "preference"] as const;
export type NbFeature = (typeof NB_FEATURES)[number];
export const bucket = (x: number): "low" | "mid" | "high" => (x < 0.35 ? "low" : x < 0.65 ? "mid" : "high");

export interface NbModel {
  careers: string[];
  counts: Record<string, Record<string, Record<string, number>>>; // career → feature → bucket → count
  totals: Record<string, number>;
  samples: number;
}

export function trainNaiveBayes(samples: { label: string; features: Record<NbFeature, number> }[], careers: string[]): NbModel {
  const counts: NbModel["counts"] = {};
  const totals: NbModel["totals"] = {};
  for (const c of careers) {
    counts[c] = {};
    totals[c] = 0;
    for (const f of NB_FEATURES) counts[c][f] = { low: 0, mid: 0, high: 0 };
  }
  for (const s of samples) {
    totals[s.label]++;
    for (const f of NB_FEATURES) counts[s.label][f][bucket(s.features[f])]++;
  }
  return { careers, counts, totals, samples: samples.length };
}

export function nbPosterior(model: NbModel, features: Record<NbFeature, number>): Record<string, number> {
  const logs: Record<string, number> = {};
  const N = model.samples || 1;
  for (const c of model.careers) {
    let log = Math.log((model.totals[c] + 1) / (N + model.careers.length));
    for (const f of NB_FEATURES) {
      const b = bucket(features[f]);
      log += Math.log((model.counts[c][f][b] + 1) / (model.totals[c] + 3));
    }
    logs[c] = log;
  }
  const max = Math.max(...Object.values(logs));
  const exps = Object.fromEntries(Object.entries(logs).map(([c, l]) => [c, Math.exp(l - max)]));
  const sum = Object.values(exps).reduce((a, b) => a + b, 0);
  return Object.fromEntries(Object.entries(exps).map(([c, e]) => [c, e / sum]));
}
