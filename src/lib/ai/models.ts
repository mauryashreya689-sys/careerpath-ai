/** Training pipeline: Word2Vec → synthetic cohort → Naive Bayes + MLP → GA weight optimization. */
import { db } from "@/db";
import { models as modelsTable } from "@/db/schema";
import { eq } from "drizzle-orm";
import { tokenize } from "./text";
import { trainWord2Vec } from "./word2vec";
import { buildContext, careerDoc, nnInputs, signalsArray, bayesSignals, nnSignals, DEFAULT_WEIGHTS } from "./subscores";
import { generateCohort } from "./synthetic";
import { trainNaiveBayes, NB_FEATURES, type NbFeature } from "./bayes";
import { trainMlp } from "./nn";
import { evolveWeights, type GaSample } from "./ga";
import type { KnowledgeBase, StoredModels } from "./engine";

const SEED = 2024;
const N_TRAIN = 600, N_VAL = 150, N_GA = 120;

async function upsert(key: string, payload: unknown, meta: unknown) {
  const rows = await db.select().from(modelsTable).where(eq(modelsTable.key, key));
  if (rows.length) {
    await db.update(modelsTable).set({ payload: payload as object, meta: meta as object, updatedAt: new Date() }).where(eq(modelsTable.key, key));
  } else {
    await db.insert(modelsTable).values({ key, payload: payload as object, meta: meta as object });
  }
}

function corpusDocs(kb: KnowledgeBase): string[][] {
  const docs: string[][] = [];
  for (const c of kb.careers) {
    docs.push(tokenize(careerDoc(c, kb.skillDefs)));
    for (const ex of c.interestExemplars) docs.push(tokenize(ex));
  }
  for (const s of kb.skillDefs) docs.push(tokenize(`${s.name} ${s.description} ${s.category}`));
  for (const r of kb.resources) docs.push(tokenize(`${r.title} ${r.description}`));
  return docs;
}

export async function trainAllModels(kb: KnowledgeBase): Promise<Record<string, unknown>> {
  const t0 = Date.now();
  const w2v = trainWord2Vec(corpusDocs(kb), { dim: 32, epochs: 6, seed: 42 });
  await upsert("word2vec", { model: w2v.model }, { ...w2v.meta, trainedAt: new Date().toISOString(), corpus: "career knowledge base" });

  const ctx1 = buildContext(kb.careers, kb.skillDefs, { w2v: w2v.model });
  const cohort = generateCohort(ctx1, N_TRAIN + N_VAL, SEED);
  const train = cohort.slice(0, N_TRAIN);
  const val = cohort.slice(N_TRAIN, N_TRAIN + N_VAL);
  // Harder held-out cohort for GA: noisier, with ambiguous mixed-interest students.
  const gaSet = generateCohort(ctx1, N_GA, SEED + 1, { noiseScale: 1.8, ambiguous: 0.4 });
  const slugs = kb.careers.map((c) => c.slug);

  const pick5 = (s: (typeof train)[number]) => {
    const sub = s.subs[s.label];
    return Object.fromEntries(NB_FEATURES.map((f) => [f, sub[f]])) as Record<NbFeature, number>;
  };
  const nb = trainNaiveBayes(train.map((s) => ({ label: s.label, features: pick5(s) })), slugs);
  await upsert("nb", nb, { samples: N_TRAIN, features: [...NB_FEATURES], smoothing: "Laplace(1)", trainedAt: new Date().toISOString() });

  const nnRes = trainMlp(
    train.map((s) => nnInputs(s.subs[s.label], s.profile)), train.map((s) => s.labelIdx), slugs.length,
    { X: val.map((s) => nnInputs(s.subs[s.label], s.profile)), labels: val.map((s) => s.labelIdx) },
    { hidden: 24, epochs: 110, lr: 0.05, seed: 7 },
  );
  await upsert("nn", { model: nnRes.model }, {
    trainAcc: nnRes.trainAcc, valAcc: nnRes.valAcc, epochs: nnRes.epochs, samples: nnRes.samples,
    valSamples: nnRes.valSamples, lossHistory: nnRes.lossHistory, architecture: "12→24(ReLU)→12(softmax)",
    dataset: "seeded synthetic cohort (expert prototypes + noise)", trainedAt: new Date().toISOString(),
  });

  const ga = await runGa(kb, { w2v: w2v.model, nb, nn: nnRes.model, weights: null, metas: {} }, gaSet);
  return {
    word2vec: w2v.meta, nb: { samples: N_TRAIN },
    nn: { trainAcc: nnRes.trainAcc, valAcc: nnRes.valAcc },
    ga: { fitness: ga.fitness, baseline: ga.baseline },
    seconds: +((Date.now() - t0) / 1000).toFixed(1),
  };
}

export async function runGa(kb: KnowledgeBase, stored: StoredModels, gaSet?: ReturnType<typeof generateCohort>) {
  const ctx = buildContext(kb.careers, kb.skillDefs, stored);
  const cohort = gaSet ?? generateCohort(ctx, N_GA, SEED + 1, { noiseScale: 1.8, ambiguous: 0.4 });
  const samples: GaSample[] = cohort.map((s) => {
    const bayes = bayesSignals(s.subs, ctx);
    const nn = nnSignals(s.subs, s.profile, ctx);
    return {
      signals: kb.careers.map((c) => signalsArray(s.subs[c.slug], bayes[c.slug], nn[c.slug])),
      label: s.labelIdx,
    };
  });
  const ga = evolveWeights(samples, 8, { population: 24, generations: 30, seed: 99, baseline: DEFAULT_WEIGHTS });
  await upsert("ga", { weights: ga.weights }, {
    fitness: ga.fitness, baseline: ga.baseline, history: ga.history, generations: ga.generations,
    population: ga.population, seed: ga.seed, samples: samples.length,
    objective: "0.7·top1 + 0.3·MRR on held-out synthetic cohort", trainedAt: new Date().toISOString(),
  });
  return ga;
}
