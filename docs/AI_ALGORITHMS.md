# AI Algorithms — Implementation & Viva Guide

Every algorithm here is implemented from scratch in TypeScript under `src/lib/ai/`.
No external ML services, no fabricated metrics. File references let you open the exact code during a viva.

---

## 1. Feature extraction — BoW & TF-IDF (`text.ts`)

- Tokenization: lowercase, punctuation stripped, stopword list (~90 words).
- Bag-of-Words: term frequency counts.
- TF-IDF: `tf = 1 + log(count)`, `idf = log((N+1)/(df+1)) + 1`, L2-normalized vectors.
- Similarity: cosine (dot of normalized vectors).
- Used for: student interest text vs career documents; chatbot intent matching.

**Viva question:** *Why log-tf?* Dampens repeated terms; idf down-weights ubiquitous words.

## 2. Word2Vec — skip-gram with negative sampling (`word2vec.ts`)

- Trained **inside the app** on the knowledge-base corpus (career docs + exemplars + skill/resource text).
- Vocabulary: terms with count ≥ 2 (≈346 words). Dim 32, window ≤3 (random per center), 6 epochs,
  5 negatives sampled from unigram^0.75 table, LR 0.05 → 0 linear decay, seeded PRNG (mulberry32).
- Update rule (SGNS): for (center, context, label): `g = (label − σ(w·c))·lr`; update context vec and
  accumulate gradient into center vec.
- Document embedding: IDF-weighted mean of word vectors, L2-normalized.
- Interest text similarity: `0.6·clamp(1.6·tfidfCos) + 0.4·clamp((embCos−0.35)/0.55)`.

**Honest limitation:** small corpus ⇒ embeddings capture corpus-level semantics only. This is a real
Word2Vec implementation, not pretrained GloVe. Measured meta (vocab/updates) is stored in the `models` table.

## 3. Ontology + BFS/DFS (`ontology.ts`)

- 50 skills; edges: `is-a` category, weighted `related-to` (symmetric), `prerequisite` DAG.
- **Transfer credit:** coverage(required s) = max(direct level/expected, max over owned o of
  (level_o/expected)·relatedness(s,o)·0.85). Same-category floor 0.35.
- **BFS layering:** prerequisite closure of a career's skills; depth(skill) = 1 + max(depth(prereqs));
  layers become roadmap stages (foundations first).
- **DFS:** enumerates prerequisite chains to a target (cycle-safe, capped) — shows all valid paths.

## 4. A* learning-path planner (`search.ts: astarLearningPlan`)

- Needs = required skills below target + prerequisite closure below level 2.
- State = bitmask of learned needs. Action = learn any need whose prereqs are satisfied.
- Cost model: `effort(s) = baseEffort(s)·(1 − have/6)·(1 − 0.3·maxRelatedness(s, known∪learned))`
  — learning related skills first reduces later effort (synergy), so **order matters**.
- Heuristic: `h = 0.7·Σ remaining base effort` — admissible (0.7 is the max possible discount).
- Open list ordered by f = g+h; closed map keeps best g per state; cap 6000 expansions with a
  greedy prerequisite-respecting fallback. Output: order, hours, savings vs naive, expanded states.

**Viva question:** *Why is h admissible?* Every remaining need must be learned; 0.7×base is the
lowest possible per-skill cost, so h never overestimates.

## 5. Heuristic career search (`search.ts: bestFirstCareerSearch`)

- Cheap evidence per career: RIASEC cosine + academic fit (no skill/NLP work).
- Upper bound: `UB = w_cheap·cheap + (1−w_cheap) + margin` where margin covers Bayes/NN weights and
  the max rule adjustment (±0.08) ⇒ admissible.
- Expand best UB first; prune when UB ≤ current 5th-best full score (min 8 evaluated for alternatives).
- Results page displays evaluated/pruned counts and expansion order.

## 6. Rule-based expert system (`rules.ts`)

14 predicate rules over extracted facts, e.g.:
- R01: `math ≥ 75 ∧ (python ≥ 3 ∨ statistics ≥ 3) → boost(data-scientist, +0.04)`
- R10: `educationYears(career) > willingness → penalty(−0.06)` + explanation
- R13: `textSim ≥ 0.45 → boost(+0.03)` (semantic evidence)
Adjustment clamped to ±0.08; every fired rule is rendered with its message and point effect.

## 7. Naive Bayes (`bayes.ts`)

- Features: 5 sub-scores discretized low(<0.35)/mid/high(≥0.65).
- P(c) priors + P(bucket|c) with Laplace(+1) smoothing; trained on 600 synthetic profiles.
- Runtime: per-career conditional log-likelihood using that career's own alignment evidence,
  normalized across careers into the displayed posterior. (Documented modeling choice.)

## 8. Fuzzy logic (`fuzzy.ts`)

- Memberships: trapezoid/triangle sets for skill levels (0–5) and evidence (0–1): low/medium/high.
- Mamdani rules, e.g. `min(coverage.high, interest.high) → veryHigh`; consequents clipped at rule
  strength, aggregated with max, **centroid defuzzification** over 101 points.

## 9. Neural network (`nn.ts`)

- MLP 12 inputs (5 sub-scores + fuzzy + 6 RIASEC) → 24 ReLU → 12 softmax.
- Xavier init (seeded), per-sample SGD, lr 0.05, L2 1e-4, 110 epochs, 600 train / 150 val.
- Measured metrics stored (typical: train ~70%, val ~65% on synthetic data — chance is 8.3%).
- Contributes one GA-weighted signal; never the sole decider. **Experimental/demo-grade, labeled.**

## 10. Genetic algorithm (`ga.ts`)

- Chromosome: 8 blending weights, diversity-constrained to [0.04, 0.45], sum 1.
- Fitness on 120 held-out **harder** samples (noise×1.8, 40% ambiguous two-career mixes):
  `0.7·top1 + 0.3·MRR + 0.02·normalizedEntropy`.
- Pop 24, 30 generations, elitism 2, tournament(2), blend crossover (α∈[0.3,0.7]),
  Gaussian mutation σ=0.05 (p=0.8). Seeded ⇒ reproducible.
- Measured: baseline ≈ 0.85 → optimized ≈ 0.90 on the current corpus (live values in admin Models tab / `models` table; reproducible via seed).

## 11. Rough sets (`rough.ts`)

- Per career, 4 criteria (core skills assessed & near-ready; key subjects known; interest inventory;
  personality). Known-and-failing ⇒ excluded. All known passing + no unknowns ⇒ **lower approximation**
  (confirmed). Unknowns present ⇒ **upper only** (boundary ⇒ provisional, missing sections listed).
- Incomplete data never invents values — it widens the boundary honestly.

## 12. NLP chatbot (`chatbot.ts`)

- 13 intents with exemplar documents; score = TF-IDF cosine + keyword bonus (≤0.3) +
  0.25·max(0, embCos−0.4); threshold 0.16 else fallback.
- Career mention detection via alias table; answers are **retrieval-based and grounded**: score
  breakdowns, fired rules, gaps, roadmap stages, next unchecked item, resources, salaries, comparisons.
- History persisted per user; works fully offline (no LLM key needed).

## Scoring pipeline (`engine.ts`, `subscores.ts`)

```
signals = [skillCoverage, interest, personality, academic, preference, bayesRel, fuzzy, nnRel]
final   = clamp(Σ wᵢ·signalᵢ + ruleAdjustment, 0, 1)      # w from GA (models table)
score   = round(100 · final^1.6, 1)                        # monotone calibration, ranking preserved
```

Sub-scores:
- skill: importance-weighted ontology coverage (see §3)
- interest: 0.75·RIASEC cosine + 0.25·textSim (pure cosine if no text)
- personality: 1 − RMSE(trait vector, career trait vector)
- academic: Σ w_subject·score/100 over known subjects (neutral 0.5 if none)
- preference: 0.3·env + 0.15·workstyle + 0.35·priority cosine + 0.2·domain overlap

## Synthetic cohort (`synthetic.ts`) — read this before claiming accuracy

Profiles are sampled around expert career prototypes with Gaussian noise (seeded mulberry32).
The GA cohort adds 40% ambiguous students (blended prototypes) and 1.8× noise. These datasets fit
NB/MLP/GA **for demonstration**; metrics are honest measurements on held-out synthetic splits.
With real user feedback accumulated, the same pipeline can refit on genuine data — the admin
"Retrain all" button is the hook.
