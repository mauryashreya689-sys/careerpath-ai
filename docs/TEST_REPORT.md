# Test Report — CareerPath AI

Executed in the project sandbox against the production build (`npm run build` + platform server).
Reproduce: `npx tsx scripts/integration-test.ts http://localhost:3000`

## 1. Build & type validation

| Check | Command | Result |
|---|---|---|
| Route type generation | `npx next typegen` | ✅ Types generated successfully |
| TypeScript strict | `npm exec tsc -- --noEmit --pretty false` | ✅ 0 errors |
| Production build | `npm run build` | ✅ All 24 routes compiled (10 static prerenders, rest dynamic) |
| Server + DB health | platform `build_and_start` → `/api/health` | ✅ `{ ok: true }` (PostgreSQL ping) |

## 2. End-to-end API tests — **50 / 50 passed**

Engine latency measured in-test: **~56 ms** per full recommendation run (12-career knowledge base,
8 signals, A* plans for top-5).

### Auth & validation (8)
- ✅ health: db connected
- ✅ auth guard: 401 without session
- ✅ register: creates account + session
- ✅ register: duplicate email rejected (409)
- ✅ login: wrong password rejected (401)
- ✅ validation: bad register input rejected (400)
- ✅ session: /me returns user
- ✅ logout: session destroyed

### Assessment & AI engine (12)
- ✅ profile: draft save
- ✅ assessment: insufficient evidence rejected (400)
- ✅ assessment: engine returns payload (56ms)
- ✅ engine: exactly 5 top careers
- ✅ engine: scores in 0–100 and sorted
- ✅ engine: design-oriented profile ranks UX/design in top 2 (persona sanity check)
- ✅ engine: 8 signals with weights per career
- ✅ engine: reasons + required skills present
- ✅ engine: A* learning plan for top career
- ✅ engine: alternatives (ranks 6–8)
- ✅ engine: search stats present (≥8 evaluated)
- ✅ engine: GA weights used
- ✅ recommendations: persisted + retrievable

### Uncertainty handling (2)
- ✅ rough sets: incomplete profile yields boundary region
- ✅ rough sets: provisional confidence surfaced

### Knowledge base (2)
- ✅ careers: 12 in knowledge base
- ✅ career detail: roadmap (3 stages) + resources

### NLP chatbot (7)
- ✅ chat: top-5 answer grounded in results
- ✅ chat: explanation cites signals/weights
- ✅ chat: salary lookup works
- ✅ chat: comparison works
- ✅ chat: graceful fallback on gibberish
- ✅ chat: empty message rejected (400)
- ✅ chat: history persisted (≥10 messages)

### Progress & feedback (4)
- ✅ progress: item toggled on / off (2 tests)
- ✅ progress: grouped retrieval
- ✅ feedback: recorded

### Authorization & admin (15)
- ✅ authz: student blocked from admin (403)
- ✅ admin: demo login
- ✅ admin: stats aggregate
- ✅ admin: careers listed with ids
- ✅ admin: career update + persisted (2 tests)
- ✅ admin: resource created / deleted (2 tests)
- ✅ admin: skill effort updated
- ✅ admin: 4 trained model artifacts
- ✅ admin: NN metrics are real numbers (0 < valAcc < 1)
- ✅ admin: GA re-run improves on baseline
- ✅ admin: recommendation runs explorer
- ✅ admin: feedback list

## 3. Page render smoke tests — 12 / 12 pages, HTTP 200, zero application errors

`/`, `/login`, `/register`, `/methodology` (anonymous) ·
`/dashboard`, `/assessment`, `/recommendations`, `/careers`, `/careers/data-scientist`, `/compare`, `/chat` (student session) ·
`/admin` (admin session). Dashboard renders personalized content ("Welcome back").

## 4. Measured model metrics (from the live `models` table, seeded run)

| Model | Metric | Value |
|---|---|---|
| Word2Vec | vocab / dim / epochs / SGNS updates | 346 / 32 / 6 / 27,384 |
| Naive Bayes | training samples | 600 (Laplace-smoothed) |
| MLP 12→24→12 | train acc / held-out val acc | ~70% / **66.7%** (chance = 8.3%) |
| Genetic optimizer | baseline → optimized fitness | **0.848 → 0.899** (120 harder held-out samples) |

These are measurements on seeded synthetic data derived from expert prototypes — demonstration-grade,
explicitly labeled in UI and docs. No real-world accuracy is claimed.

## 5. Bugs found & fixed during development

1. **dotenv hoisting** — seed imported db before env load → switched to `import "dotenv/config"` first.
2. **Zod v4 API** — `z.object(enum, …)` invalid → `z.partialRecord` for subject scores.
3. **GA dataset leakage** — synthetic preferences were too clean; GA zeroed other signals → added
   preference noise + ambiguous mixed-profile students + entropy bonus + 4–45% diversity constraint.
4. **Score ceiling saturation** — three careers tied at 100% → monotone γ=1.6 calibration + one-decimal
   scores + deterministic tie-breaks; rule cap tightened to ±0.08 (search margin updated to stay admissible).
5. **Chatbot plural mismatch** — "top 5 careers" misrouted to alternatives intent → lightweight plural
   stemming in tokenizer + stronger exemplars; Word2Vec retrained on the stemmed corpus.
6. **Admin career ids** — knowledge-base objects lacked DB ids for edit/delete → admin API now joins ids.

## 6. Known limitations (honest scope)

- NB/MLP/GA fit synthetic data; refit on real feedback is the documented next step (admin "Retrain all").
- Word2Vec corpus is small (346 words) — domain semantics only.
- Salaries are indicative knowledge-base figures, not live market data.
- Sessions use DB tokens (no CSRF token layer; sameSite=lax mitigates; acceptable for this deployment).
- Chatbot is retrieval-based by design (no external LLM dependency); it never hallucinates numbers.
