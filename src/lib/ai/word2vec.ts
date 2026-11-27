/**
 * Unit II: Word2Vec — skip-gram with negative sampling, trained from scratch on
 * the career knowledge-base corpus. Small corpus => embeddings capture corpus-level
 * semantics (documented honestly in docs/AI_ALGORITHMS.md).
 */
import { mulberry32, shuffle, type Rng } from "./prng";
import { normalize } from "./text";

export interface W2VModel {
  dim: number;
  vectors: Record<string, number[]>;
}

export function trainWord2Vec(
  docs: string[][],
  opts: { dim?: number; window?: number; epochs?: number; neg?: number; lr?: number; seed?: number } = {},
): { model: W2VModel; meta: Record<string, number> } {
  const dim = opts.dim ?? 32;
  const window = opts.window ?? 3;
  const epochs = opts.epochs ?? 6;
  const neg = opts.neg ?? 5;
  const lr0 = opts.lr ?? 0.05;
  const rng = mulberry32(opts.seed ?? 42);

  const freq = new Map<string, number>();
  for (const doc of docs) for (const t of doc) freq.set(t, (freq.get(t) ?? 0) + 1);
  const vocab = [...freq.keys()].filter((t) => (freq.get(t) ?? 0) >= 2).sort();
  const idx = new Map(vocab.map((t, i) => [t, i]));
  const V = vocab.length;

  const W = Array.from({ length: V }, () => Array.from({ length: dim }, () => (rng() - 0.5) / dim));
  const C = Array.from({ length: V }, () => new Array(dim).fill(0));

  // Unigram^0.75 negative sampling table.
  const table: number[] = [];
  const pow = vocab.map((t) => Math.pow(freq.get(t) ?? 1, 0.75));
  const total = pow.reduce((a, b) => a + b, 0);
  vocab.forEach((_, i) => {
    const count = Math.max(1, Math.round((pow[i] / total) * 4000));
    for (let k = 0; k < count; k++) table.push(i);
  });

  const pairs: [number, number][] = [];
  for (const doc of docs) {
    const ids = doc.map((t) => idx.get(t)).filter((x): x is number => x !== undefined);
    for (let i = 0; i < ids.length; i++) {
      const w = 1 + Math.floor(rng() * window);
      for (let j = Math.max(0, i - w); j <= Math.min(ids.length - 1, i + w); j++) {
        if (i !== j) pairs.push([ids[i], ids[j]]);
      }
    }
  }

  const sig = (x: number) => 1 / (1 + Math.exp(-Math.max(-8, Math.min(8, x))));
  let updates = 0;
  for (let e = 0; e < epochs; e++) {
    const lr = lr0 * (1 - e / epochs);
    for (const [center, context] of shuffle(pairs, rng)) {
      const grad = new Array(dim).fill(0);
      const targets: [number, number][] = [[context, 1]];
      for (let k = 0; k < neg; k++) {
        const s = table[Math.floor(rng() * table.length)];
        if (s !== context) targets.push([s, 0]);
      }
      for (const [t, label] of targets) {
        let z = 0;
        for (let d = 0; d < dim; d++) z += W[center][d] * C[t][d];
        const g = (label - sig(z)) * lr;
        for (let d = 0; d < dim; d++) {
          grad[d] += g * C[t][d];
          C[t][d] += g * W[center][d];
        }
      }
      for (let d = 0; d < dim; d++) W[center][d] += grad[d];
      updates++;
    }
  }

  const vectors: Record<string, number[]> = {};
  vocab.forEach((t, i) => { vectors[t] = normalize(W[i]).map((x) => +x.toFixed(5)); });
  return {
    model: { dim, vectors },
    meta: { vocab: V, dim, epochs, pairs: pairs.length, updates, seed: opts.seed ?? 42 },
  };
}

/** IDF-weighted mean of word vectors = document embedding. */
export function textEmbedding(tokens: string[], model: W2VModel, idfOf: (t: string) => number): number[] | null {
  const acc = new Array(model.dim).fill(0);
  let wsum = 0;
  for (const t of tokens) {
    const v = model.vectors[t];
    if (v) {
      const w = idfOf(t);
      for (let d = 0; d < model.dim; d++) acc[d] += v[d] * w;
      wsum += w;
    }
  }
  return wsum === 0 ? null : normalize(acc);
}

export function nearestWords(word: string, model: W2VModel, k = 5): { word: string; sim: number }[] {
  const v = model.vectors[word];
  if (!v) return [];
  return Object.entries(model.vectors)
    .filter(([w]) => w !== word)
    .map(([w, u]) => ({ word: w, sim: v.reduce((s, x, i) => s + x * u[i], 0) }))
    .sort((a, b) => b.sim - a.sim)
    .slice(0, k);
}

export type { Rng };
