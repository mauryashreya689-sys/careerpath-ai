# CareerPath AI — Intelligent Career Recommendation & Guidance System

A complete, database-backed, explainable AI career platform. Students complete a multi-dimensional
assessment; a transparent multi-algorithm engine ranks 12 careers with 0–100% compatibility scores,
skill-gap analysis, A*-planned learning roadmaps, an NLP career coach, comparison tools, learning
progress tracking and a full admin console.

**No paid APIs or external credentials are required. Everything runs locally.**

---

## Quick start (minimum effort)

```bash
npm install                      # dependencies
npx drizzle-kit push --force     # create tables in PostgreSQL (DATABASE_URL in .env)
npx tsx scripts/seed.ts          # knowledge base + demo accounts + trains all AI models (~3s)
npm run build && npm start       # production server on :3000
```

> In the hosted sandbox the app is already built, seeded and running — just open the preview URL.

### Demo accounts (pre-seeded, with a completed assessment)

| Role    | Email               | Password   |
|---------|---------------------|------------|
| Student | `student@demo.com`  | `student123` |
| Admin   | `admin@careerpath.ai` | `admin123` |

The login page also has one-click **Student demo / Admin demo** buttons.

### Environment

`.env` needs only:

```
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/app_db
```

---

## Feature map

| Module | Where | What works |
|---|---|---|
| Auth | `/register`, `/login` | scrypt-hashed passwords, DB session tokens, httpOnly cookies, role guard |
| Assessment | `/assessment` | 5-step wizard: academics (8 subjects), 36 skill ratings, 12-item RIASEC + free text, 10-item personality (reverse-scored), preferences; draft autosave; skippable sections |
| Recommendations | `/recommendations` | Top-5 + alternatives with full evidence: 8-signal breakdown, fired expert rules, required/missing skills, A* learning plan, rough-set confidence |
| Dashboard | `/dashboard` | Stats, top-5 cards, radar (you vs target), strengths/gaps, suggestions, learning progress, feedback |
| Career library | `/careers`, `/careers/[slug]` | 12 careers; overview, interactive roadmap checklists (persisted), skills coverage, 35 real free/paid resources |
| Compare | `/compare` | Up to 3 careers: table + radar overlay + score bars + shared-skill analysis |
| AI Coach | `/chat` | NLP intent classification; answers grounded in your computed results; history persisted; suggestion chips |
| Admin | `/admin` | Stats, careers CRUD (+skill requirements), resources CRUD, skill effort editing, model metrics, GA re-run / full retrain with fitness chart, runs explorer, feedback |
| Methodology | `/methodology` | Viva-ready explanation with live measured model metrics |
| Health | `/api/health` | DB connectivity check |

## Architecture (chosen for reliability)

The preferred MERN+Python stack was adapted to the sandbox's supported runtime:
**Next.js 16 (App Router, React 19) + PostgreSQL + Drizzle ORM + Tailwind v4**, with the AI engine
implemented in **TypeScript** (NumPy-style math written from scratch). One deployable, one database,
zero cross-service failure modes — functionally equivalent to the requested split stack.

```
Browser (React 19 + Tailwind + Recharts)
   │  fetch (JSON, cookie session)
Next.js route handlers (/api/*) ── zod validation ── auth guard
   │
AI engine (src/lib/ai/*)  ←→  PostgreSQL (Drizzle)
   ├─ text.ts        BoW / TF-IDF / cosine
   ├─ word2vec.ts    skip-gram + negative sampling (trained in-app)
   ├─ ontology.ts    skill graph, BFS layers, DFS paths, transfer credit
   ├─ search.ts      A* learning planner + best-first career pruning
   ├─ rules.ts       14 predicate-logic expert rules
   ├─ bayes.ts       Naive Bayes (Laplace)
   ├─ fuzzy.ts       Mamdani inference + centroid defuzzification
   ├─ nn.ts          MLP 12→24→12, SGD from scratch
   ├─ ga.ts          genetic weight optimizer
   ├─ rough.ts       lower/upper approximations for incomplete data
   ├─ synthetic.ts   seeded cohort generator (transparent, documented)
   ├─ subscores.ts   evidence extraction & signal assembly
   ├─ engine.ts      orchestrator → recommendation payload
   ├─ models.ts      training pipeline (persisted artifacts)
   └─ chatbot.ts     intent classification + grounded answer generation
```

See `docs/ARCHITECTURE.md` for the flowchart and data model,
`docs/AI_ALGORITHMS.md` for algorithm derivations (college viva),
and `docs/TEST_REPORT.md` for the executed test results.

## AI algorithms actually running

1. **TF-IDF + BoW** text features (interest text, chatbot intents)
2. **Word2Vec** skip-gram trained from scratch on the career corpus (semantic similarity)
3. **Skill ontology** with BFS layering, DFS path enumeration, weighted transfer credit
4. **A\*** effort-optimal learning-path search (synergy-aware costs, admissible heuristic)
5. **Best-first branch-and-bound** career prioritization with admissible upper bounds
6. **Rule-based expert system** — 14 predicate rules with explanations
7. **Naive Bayes** probabilistic classification (Laplace smoothing)
8. **Mamdani fuzzy logic** with centroid defuzzification
9. **MLP neural network** trained with SGD — measured train/val accuracy shown in admin
10. **Genetic algorithm** optimizing the 8 blending weights — measured fitness improvement
11. **Rough sets** for incomplete profiles (confirmed vs provisional matches)
12. **NLP chatbot** (intent classification + retrieval, profile-grounded, offline fallback)

Honesty: models 7/9/10 are fit on a **seeded synthetic cohort** generated from expert career
prototypes (no real user data exists yet). All reported metrics are measured on held-out splits.
This is labeled in the UI, admin console and docs — nothing is fabricated.

## Useful commands

```bash
npm run build          # production build
npx next typegen       # route type generation
npm exec tsc -- --noEmit
npx tsx scripts/seed.ts        # reseed (idempotent: clears + rebuilds everything)
npx tsx scripts/integration-test.ts  # end-to-end API tests against a running server
```

## Project layout

```
src/db/            Drizzle schema + pool
src/lib/knowledge/ Expert knowledge base (12 careers, 50 skills, 35 resources)
src/lib/ai/        The AI engine (see above)
src/lib/auth.ts    scrypt + sessions
src/lib/validation.ts  zod schemas
src/app/           Pages (App Router) + API route handlers
scripts/           seed.ts, integration-test.ts
docs/              AI_ALGORITHMS.md, ARCHITECTURE.md, TEST_REPORT.md
```
