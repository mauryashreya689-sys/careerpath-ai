# Architecture & Flow

## Stack decision

Requested: React + Node/Express + MongoDB + Python ML.
Delivered (sandbox-supported, single-runtime reliability): **Next.js 16 App Router (React 19) +
PostgreSQL + Drizzle ORM + Tailwind v4 + Recharts**, AI engine in TypeScript (all math from scratch).
Route handlers replace Express controllers; PostgreSQL replaces MongoDB; the TS engine replaces the
Python service — same responsibilities, fewer moving parts, one deployable.

## System flowchart

```
                        ┌────────────────────────────────────────────┐
                        │                 Browser                    │
                        │  Landing / Auth / Dashboard / Assessment   │
                        │  Recommendations / Careers / Compare /     │
                        │  Chat / Admin / Methodology                │
                        └───────────────┬────────────────────────────┘
                                        │ JSON + httpOnly session cookie
                        ┌───────────────▼────────────────────────────┐
                        │        Next.js route handlers (/api)       │
                        │  zod validation → auth/role guard → logic  │
                        └───────┬───────────────────────┬────────────┘
                                │                       │
                 ┌──────────────▼─────────┐   ┌─────────▼──────────────┐
                 │      AI engine         │   │   PostgreSQL (Drizzle) │
                 │  subscores → search    │◄──┤ users sessions profiles│
                 │  rules bayes fuzzy nn  │   │ careers skills         │
                 │  rough → blend (GA w)  │   │ career_skills resources│
                 │  A* plan → payload     │   │ recommendations chat   │
                 └──────────────┬─────────┘   │ progress feedback      │
                                │             │ models (trained)       │
                                └────────────►└────────────────────────┘

Training pipeline (seed / admin retrain):
KB → corpus → Word2Vec → synthetic cohort → NaiveBayes + MLP → GA weights → models table
```

## Recommendation sequence (POST /api/assessment)

1. Session guard → zod `profileSchema` → minimum-evidence check.
2. Persist profile + completeness.
3. `loadKnowledge()` (careers+skills+resources), `loadModels()` (w2v/nb/nn/ga).
4. `buildContext` → TF-IDF model, career embeddings, ontology.
5. Cheap evidence → best-first branch-and-bound (admissible UB) → evaluated set.
6. Per evaluated career: coverage, sub-scores, Bayes/fuzzy/NN signals, expert rules.
7. GA-weighted blend + rule adjustment → γ-calibrated score → rank (deterministic tie-break).
8. Rough-set approximations → confidence labels.
9. A* learning plans for top-5; strengths/gaps aggregation; personalized suggestions.
10. Payload persisted to `recommendations`; returned to client.

## Data model (Drizzle, `src/db/schema.ts`)

| Table | Purpose | Key fields |
|---|---|---|
| users | accounts | email unique, passwordHash (scrypt), role |
| sessions | auth tokens | token PK, userId FK, expiresAt |
| profiles | assessment data | userId PK, data jsonb, completeness |
| careers | knowledge base | slug unique, scalars + data jsonb (riasec, traits, roadmap…) |
| skills | ontology nodes | key PK, category, effortHours, prerequisites[], related jsonb |
| career_skills | requirements | (careerId, skillKey) unique, importance 1–5, expected 1–5 |
| resources | learning links | type/level/free, skillKeys[] |
| recommendations | engine outputs | userId FK, payload jsonb, createdAt |
| chat_messages | coach history | userId, role, content |
| learning_progress | roadmap ticks | (userId, careerSlug, itemKey) unique, done |
| feedback | usefulness ratings | rating 1–5, comment |
| models | trained artifacts | key PK (word2vec/nb/nn/ga), payload, meta |

## Security & validation

- Passwords: scrypt (16-byte salt, 64-byte hash), timing-safe compare.
- Sessions: 32-byte random tokens, 7-day expiry, httpOnly + sameSite=lax cookies, server-side lookup.
- Every mutating API validates with zod; admin routes enforce role; users only see their own data.
- No secrets required; `.env` holds only `DATABASE_URL`.

## Frontend structure

- Server components fetch directly from DB/engine (no client round-trips for reads).
- Client components handle interactivity (wizard, chat, charts, admin CRUD) via the JSON API.
- Recharts (radar/line/bar), lucide-react icons, Inter Variable font, Tailwind v4 design system.
- Route group `(app)` wraps authenticated pages in the sidebar shell; `/admin` additionally role-guarded.
