import Link from "next/link";
import { ArrowLeft, Search, Network, Scale, BrainCircuit, CheckCircle2 } from "lucide-react";
import { loadModels } from "@/lib/ai/engine";
import { Logo } from "@/components/shell";
import { Badge } from "@/components/ui";

export const dynamic = "force-dynamic";

const pct = (v: unknown) => (typeof v === "number" ? `${(v * 100).toFixed(1)}%` : "—");

export default async function MethodologyPage() {
  let metas: Record<string, Record<string, unknown>> = {};
  try { metas = (await loadModels()).metas; } catch { /* db may be empty pre-seed */ }
  const nn = metas.nn ?? {}, ga = metas.ga ?? {}, w2v = metas.word2vec ?? {};

  const units = [
    {
      icon: Search, title: "Unit I — Introduction to AI & Problem Solving", color: "text-indigo-600 bg-indigo-50",
      items: [
        ["Intelligent agent", "The engine is a goal-based agent: perceive (assessment) → model (knowledge base + trained artifacts) → reason (8 signals) → act (ranked recommendations + roadmap)."],
        ["BFS on the skill ontology", "Prerequisite closure of a career's required skills is layered breadth-first: depth 0 = foundations, deeper layers = later stages. This generates the roadmap ordering."],
        ["DFS path enumeration", "Depth-first walks enumerate prerequisite chains to any skill (cycle-safe), exposing every valid learning path for inspection."],
        ["A* learning-path planning", "States = sets of learned skills; g = effort hours with a synergy discount (related known skills cut cost up to 30%); h = 0.7× remaining base effort (admissible). Output: effort-minimal ordering of YOUR missing skills."],
        ["Heuristic career search", "Best-first branch-and-bound: cheap RIASEC/academic evidence yields an optimistic upper bound per career; careers that cannot beat the current 5th-best are pruned without full evaluation. Your results page shows evaluated vs pruned counts."],
      ],
    },
    {
      icon: Network, title: "Unit II — Knowledge Representation", color: "text-violet-600 bg-violet-50",
      items: [
        ["Ontology", `50 skills with is-a categories, weighted related-to edges and prerequisite DAG links. Related skills earn transfer credit in coverage scoring (e.g. statistics → data analysis 0.7).`],
        ["Predicate logic & rule-based system", "14 expert rules (R01–R14) over facts like math(m) ∧ python≥3 → boost(data-scientist, +4). Every fired rule is shown with its message and point effect."],
        ["BoW & TF-IDF", "Your free-text interests and all career documents are tokenized (stopword-filtered), weighted by tf·idf, and compared with cosine similarity."],
        ["Word2Vec (actually trained here)", `Skip-gram with negative sampling, trained from scratch in TypeScript on the knowledge-base corpus: vocab ${w2v.vocab ?? "—"}, dim ${w2v.dim ?? 32}, ${w2v.epochs ?? 6} epochs, ${w2v.updates ?? "—"} parameter updates. Document embeddings = IDF-weighted mean word vectors; used for semantic interest matching and chatbot intent similarity.`],
        ["NLP interest analysis", "Text similarity = 0.6·scaled TF-IDF cosine + 0.4·scaled embedding cosine, blended into the interest signal (25% of it)."],
      ],
    },
    {
      icon: Scale, title: "Unit III — Decision Making in Uncertainty", color: "text-emerald-600 bg-emerald-50",
      items: [
        ["Probabilistic reasoning", "Naive Bayes over 5 discretized evidence features (low/mid/high buckets), Laplace-smoothed, fit on 600 seeded synthetic profiles. Per-career conditional likelihoods are normalized into the displayed posterior."],
        ["Fuzzy logic", "Skill ratings and evidence scores get linguistic memberships (none/beginner/…/expert, low/medium/high). A Mamdani rule base (IF coverage high AND interest high THEN suitability very-high…) is aggregated and centroid-defuzzified."],
        ["Neural network", `A 12→24(ReLU)→12(softmax) MLP trained from scratch with SGD on the synthetic cohort. Measured: train accuracy ${pct(nn.trainAcc)}, held-out validation accuracy ${pct(nn.valAcc)} (${nn.epochs ?? "—"} epochs). It contributes a small, GA-weighted signal — never the sole decider.`],
        ["Genetic algorithm", `Population 24 × 30 generations, tournament selection, blend crossover, Gaussian mutation, elitism. Fitness = 0.7·top-1 + 0.3·MRR + entropy bonus on a harder held-out cohort (noisy, 40% ambiguous mixed-interest students). Result: ${pct(ga.baseline)} baseline → ${pct(ga.fitness)} optimized. Weights are diversity-constrained (4–45% per signal).`],
        ["Rough sets", "With incomplete answers, criteria on known attributes define the lower approximation (confirmed matches); allowing unknowns to pass defines the upper approximation. The boundary region = provisional matches, shown honestly with the missing sections listed."],
      ],
    },
    {
      icon: BrainCircuit, title: "Unit IV — Real-World Applications", color: "text-amber-600 bg-amber-50",
      items: [
        ["Expert system architecture", "Knowledge base (PostgreSQL) + inference engine (rules, search, probabilistic/fuzzy/neural) + explanation facility (reasons, fired rules, signal breakdown) + admin knowledge acquisition console."],
        ["NLP chatbot", "Intent classification via TF-IDF cosine over exemplars + keyword predicates + Word2Vec similarity; retrieval-based answers grounded in your profile, computed recommendations and the knowledge base. Works with zero external APIs."],
        ["Ethical & explainable AI", "No random scores; every point traceable. Incomplete data widens confidence bounds instead of fabricating values. Synthetic-data models are labeled demonstration-grade with measured metrics. Salary figures are indicative, not promises."],
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-[#f7f8fc]">
      <header className="sticky top-0 z-40 border-b border-slate-200/60 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5">
          <Logo />
          <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-slate-500 hover:text-indigo-600"><ArrowLeft className="h-4 w-4" />Back to app</Link>
        </div>
      </header>
      <main className="mx-auto max-w-4xl space-y-8 px-4 py-10">
        <div>
          <Badge tone="indigo">Viva-ready</Badge>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">AI methodology — what actually runs</h1>
          <p className="mt-3 text-[14px] leading-relaxed text-slate-500">
            Every technique below is implemented in the engine (TypeScript, no external ML services) and mapped to the university AI syllabus.
            Numbers shown are <b>measured from the live trained artifacts in the database</b>, not fabricated. Full derivations: <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[12px]">docs/AI_ALGORITHMS.md</code>.
          </p>
        </div>

        <div className="card p-6">
          <h2 className="text-[15px] font-bold text-slate-900">Pipeline flow</h2>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-[12px] font-semibold text-slate-600">
            {["Assessment", "Validation (zod)", "Feature extraction (TF-IDF · W2V · vectors)", "Cheap evidence + best-first search", "Per-career: coverage · rules · Bayes · fuzzy · MLP", "GA-weighted blend + calibration", "Rough-set confidence", "Top-5 + alternatives + A* roadmap"].map((s, i, arr) => (
              <span key={s} className="flex items-center gap-2">
                <span className="rounded-lg bg-indigo-50 px-2.5 py-1.5 text-indigo-700">{s}</span>
                {i < arr.length - 1 && <span className="text-slate-300">→</span>}
              </span>
            ))}
          </div>
          <p className="mt-3 text-[12px] text-slate-400">Final score = clamp(Σ wᵢ·signalᵢ + rule adjustment), displayed with a monotone γ=1.6 calibration to avoid ceiling saturation. Ranking is never random.</p>
        </div>

        {units.map(({ icon: Icon, title, color, items }) => (
          <section key={title} className="card p-6">
            <div className="flex items-center gap-3">
              <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${color}`}><Icon className="h-5 w-5" /></span>
              <h2 className="text-[16px] font-bold text-slate-900">{title}</h2>
            </div>
            <div className="mt-4 space-y-3">
              {items.map(([name, desc]) => (
                <div key={name} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  <p className="text-[13px] leading-relaxed text-slate-600"><b className="text-slate-800">{name}:</b> {desc}</p>
                </div>
              ))}
            </div>
          </section>
        ))}

        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
          <h2 className="text-[15px] font-bold text-amber-800">Honest limitations (say this in your viva)</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[13px] leading-relaxed text-amber-700">
            <li>Word2Vec is trained on a small domain corpus ({String(w2v.vocab ?? "—")} words) — it captures corpus-level semantics, not general-language meaning like pretrained GloVe.</li>
            <li>NB / MLP / GA fit a seeded synthetic cohort derived from expert prototypes. Metrics (e.g. MLP val {pct(nn.valAcc)}) are real measurements on held-out synthetic data — not real-world accuracy claims.</li>
            <li>Salary ranges are indicative India entry-to-mid figures from the knowledge base, not live market data.</li>
            <li>The GA optimizes ranking quality on that cohort; the diversity constraint keeps every evidence signal contributing.</li>
          </ul>
        </section>
      </main>
    </div>
  );
}
