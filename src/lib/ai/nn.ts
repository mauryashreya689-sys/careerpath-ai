/**
 * Unit III: Neural network career classifier — a small MLP (input → 16 ReLU → softmax)
 * trained from scratch with mini-batch SGD on a seeded synthetic cohort derived from the
 * expert knowledge base. Accuracy figures are measured on a held-out split, never fabricated.
 */
import { mulberry32, shuffle } from "./prng";

export interface MlpModel {
  sizes: number[];
  W1: number[][]; b1: number[];
  W2: number[][]; b2: number[];
}

export interface TrainResult {
  model: MlpModel;
  trainAcc: number; valAcc: number; epochs: number; samples: number; valSamples: number; lossHistory: number[];
}

function softmax(z: number[]): number[] {
  const m = Math.max(...z);
  const e = z.map((x) => Math.exp(x - m));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((x) => x / s);
}

export function mlpForward(model: MlpModel, x: number[]): { hidden: number[]; probs: number[] } {
  const hidden = model.b1.map((b, j) => {
    let z = b;
    for (let i = 0; i < x.length; i++) z += model.W1[j][i] * x[i];
    return Math.max(0, z);
  });
  const out = model.b2.map((b, k) => {
    let z = b;
    for (let j = 0; j < hidden.length; j++) z += model.W2[k][j] * hidden[j];
    return z;
  });
  return { hidden, probs: softmax(out) };
}

export function trainMlp(
  X: number[][], labels: number[], nOut: number,
  val: { X: number[][]; labels: number[] },
  opts: { hidden?: number; epochs?: number; lr?: number; seed?: number } = {},
): TrainResult {
  const hidden = opts.hidden ?? 16;
  const epochs = opts.epochs ?? 70;
  const lr = opts.lr ?? 0.06;
  const rng = mulberry32(opts.seed ?? 7);
  const nIn = X[0].length;
  const xavier = (fanIn: number, fanOut: number) => {
    const s = Math.sqrt(6 / (fanIn + fanOut));
    return () => (rng() * 2 - 1) * s;
  };
  const init1 = xavier(nIn, hidden), init2 = xavier(hidden, nOut);
  const model: MlpModel = {
    sizes: [nIn, hidden, nOut],
    W1: Array.from({ length: hidden }, () => Array.from({ length: nIn }, init1)),
    b1: new Array(hidden).fill(0),
    W2: Array.from({ length: nOut }, () => Array.from({ length: hidden }, init2)),
    b2: new Array(nOut).fill(0),
  };

  const idxs = X.map((_, i) => i);
  const lossHistory: number[] = [];
  for (let e = 0; e < epochs; e++) {
    let loss = 0;
    for (const i of shuffle(idxs, rng)) {
      const x = X[i];
      const { hidden: h, probs } = mlpForward(model, x);
      loss -= Math.log(Math.max(1e-9, probs[labels[i]]));
      const dOut = probs.map((p, k) => p - (k === labels[i] ? 1 : 0));
      const dHid = h.map((hj, j) => (hj > 0 ? dOut.reduce((s, d, k) => s + d * model.W2[k][j], 0) : 0));
      for (let k = 0; k < nOut; k++) {
        for (let j = 0; j < hidden; j++) model.W2[k][j] -= lr * (dOut[k] * h[j] + 1e-4 * model.W2[k][j]);
        model.b2[k] -= lr * dOut[k];
      }
      for (let j = 0; j < hidden; j++) {
        for (let ii = 0; ii < nIn; ii++) model.W1[j][ii] -= lr * dHid[j] * x[ii];
        model.b1[j] -= lr * dHid[j];
      }
    }
    if (e % 5 === 0 || e === epochs - 1) lossHistory.push(+(loss / X.length).toFixed(4));
  }

  const acc = (Xs: number[][], ys: number[]) => {
    let ok = 0;
    for (let i = 0; i < Xs.length; i++) {
      const { probs } = mlpForward(model, Xs[i]);
      if (probs.indexOf(Math.max(...probs)) === ys[i]) ok++;
    }
    return Xs.length ? +(ok / Xs.length).toFixed(4) : 0;
  };

  return {
    model, trainAcc: acc(X, labels), valAcc: acc(val.X, val.labels),
    epochs, samples: X.length, valSamples: val.X.length, lossHistory,
  };
}
