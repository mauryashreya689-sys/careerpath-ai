/**
 * Unit IV: NLP chatbot — intent classification (TF-IDF cosine over exemplars + keyword
 * predicates + Word2Vec semantic similarity), retrieval-based answer generation grounded
 * in the student's profile, recommendations and the career knowledge base. No external
 * API required; every answer cites real computed evidence.
 */
import type { CareerDef, ProfileData, ResourceDef } from "../knowledge/types";
import { RIASEC_LABELS, TRAIT_LABELS, RIASEC, TRAITS, SKILL_LEVELS } from "../knowledge/types";
import { fitTfidf, tfidfVector, tokenize, cosine } from "./text";
import { textEmbedding, type W2VModel } from "./word2vec";
import type { RecommendationPayload, CareerRec } from "./engine";

export interface ChatContext {
  userName: string;
  profile: ProfileData | null;
  payload: RecommendationPayload | null;
  careers: CareerDef[];
  resources: ResourceDef[];
  progress: Record<string, string[]>;
  w2v: W2VModel | null;
}

interface Intent { id: string; exemplars: string[]; keywords: string[] }

const INTENTS: Intent[] = [
  { id: "greeting", exemplars: ["hello hi hey there", "good morning evening", "hi assistant"], keywords: ["hello", "hi", "hey"] },
  { id: "top", exemplars: ["what are my top 5 careers", "what are my top recommendations", "which career is best for me", "show my results matches", "what should i become"], keywords: ["top", "best", "recommend", "result", "match", "top 5", "top five"] },
  { id: "explain", exemplars: ["why this score explain my recommendation", "why does it outrank the other", "how was my compatibility calculated", "justify this career for me"], keywords: ["why", "explain", "score", "justify", "outrank", "calculated"] },
  { id: "gaps", exemplars: ["what skills am i missing", "show my skill gaps weaknesses", "what should i improve", "which skills do i lack"], keywords: ["gap", "missing", "lack", "weakness", "improve"] },
  { id: "roadmap", exemplars: ["give me a learning roadmap plan", "how do i start step by step", "what should i learn first next", "study path for this career"], keywords: ["roadmap", "plan", "start", "path", "step", "learn first", "next"] },
  { id: "resources", exemplars: ["recommend courses certifications books", "where can i learn this free", "best resources tutorials", "which certification should i do"], keywords: ["course", "certification", "resource", "book", "tutorial", "learn", "free"] },
  { id: "salary", exemplars: ["what is the salary pay package", "how much will i earn", "scope and demand jobs", "future outlook of this career"], keywords: ["salary", "pay", "earn", "package", "lpa", "scope", "demand", "job", "outlook"] },
  { id: "compare", exemplars: ["compare these two careers", "difference between versus vs", "which is better option among"], keywords: ["compare", "versus", "vs", "difference", "better"] },
  { id: "personality", exemplars: ["what is my personality interest profile", "my riasec traits strengths", "what am i good at"], keywords: ["personality", "riasec", "trait", "interest", "strength", "good at"] },
  { id: "progress", exemplars: ["how is my learning progress", "what have i completed", "show my checklist status"], keywords: ["progress", "completed", "checklist", "done", "status"] },
  { id: "education", exemplars: ["which degree college course after 12th", "how many years of study education", "do i need a masters"], keywords: ["degree", "college", "12th", "masters", "btech", "education", "study years", "stream"] },
  { id: "alternatives", exemplars: ["other options besides top five", "alternative backup careers", "what else could i consider"], keywords: ["alternative", "backup", "other", "else", "besides"] },
  { id: "how", exemplars: ["how does this system work algorithm", "what ai techniques are used", "is this explainable transparent"], keywords: ["algorithm", "how does", "ai", "technique", "work", "transparent", "explainable"] },
];

const ALIASES: Record<string, string[]> = {
  "software-engineer": ["software engineer", "software developer", "software", "sde", "coder", "programming"],
  "data-scientist": ["data scientist", "data science", "analytics scientist"],
  "ai-ml-engineer": ["ai engineer", "ml engineer", "machine learning engineer", "ai/ml", "artificial intelligence", "deep learning"],
  "cybersecurity-analyst": ["cybersecurity", "cyber security", "security analyst", "ethical hacker", "hacking", "soc"],
  "cloud-devops-engineer": ["devops", "cloud engineer", "cloud", "sre", "platform engineer"],
  "ux-designer": ["ux", "ui designer", "product designer", "designer", "design"],
  "product-manager": ["product manager", "product management", "pm", "apm"],
  "business-analyst": ["business analyst", "business analysis"],
  "digital-marketer": ["marketing", "digital marketing", "marketer", "seo"],
  "financial-analyst": ["financial analyst", "finance", "investment", "cfa"],
  "robotics-engineer": ["robotics", "robot", "drone", "embedded"],
  "game-developer": ["game developer", "game dev", "game", "unity", "unreal"],
};

function findCareers(message: string, careers: CareerDef[]): CareerDef[] {
  const m = ` ${message.toLowerCase().replace(/[^a-z0-9/\s]/g, " ").replace(/\s+/g, " ")} `;
  const hits: { c: CareerDef; pos: number }[] = [];
  for (const c of careers) {
    const names = [c.title.toLowerCase(), ...(ALIASES[c.slug] ?? [])];
    for (const n of names) {
      const pos = m.indexOf(` ${n}`);
      if (pos >= 0) { hits.push({ c, pos }); break; }
    }
  }
  return hits.sort((a, b) => a.pos - b.pos).map((h) => h.c);
}

function classify(message: string, w2v: W2VModel | null): { intent: string; confidence: number } {
  const docs = INTENTS.map((i) => tokenize(i.exemplars.join(" ")));
  const model = fitTfidf(docs);
  const q = tokenize(message);
  const qv = tfidfVector(q, model);
  const m = message.toLowerCase();
  let best = { intent: "fallback", confidence: 0 };
  INTENTS.forEach((intent, i) => {
    let score = cosine(qv, tfidfVector(docs[i], model));
    const kw = intent.keywords.filter((k) => m.includes(k)).length;
    score += Math.min(0.3, kw * 0.12);
    if (w2v) {
      const idfOf = (t: string) => { const ix = model.index.get(t); return ix === undefined ? 1 : model.idf[ix]; };
      const qe = textEmbedding(q, w2v, idfOf);
      const de = textEmbedding(docs[i], w2v, idfOf);
      if (qe && de) score += 0.25 * Math.max(0, cosine(qe, de) - 0.4);
    }
    if (score > best.confidence) best = { intent: intent.id, confidence: score };
  });
  return best.confidence >= 0.16 ? best : { intent: "fallback", confidence: best.confidence };
}

const fmtPct = (x: number) => `${Math.round(x * 100)}%`;

function recFor(ctx: ChatContext, mentioned: CareerDef[]): CareerRec | null {
  if (!ctx.payload) return null;
  if (mentioned.length) {
    const r = ctx.payload.ranked.find((x) => x.slug === mentioned[0].slug);
    if (r) return r;
  }
  return ctx.payload.top5[0] ?? null;
}

function careerBySlug(ctx: ChatContext, slug: string): CareerDef | undefined {
  return ctx.careers.find((c) => c.slug === slug);
}

function resourcesFor(ctx: ChatContext, skillKeys: string[], n = 3): ResourceDef[] {
  const scored = ctx.resources.map((r) => ({ r, s: r.skillKeys.filter((k) => skillKeys.includes(k)).length + (r.free ? 0.5 : 0) }))
    .filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
  return scored.slice(0, n).map((x) => x.r);
}

const noAssessment = "You haven't completed an assessment yet, so I can't personalize this fully. Take the 10-minute assessment (Dashboard → New assessment) and I'll ground every answer in your own evidence. Meanwhile, here's what I know from the career knowledge base:";

export function respond(message: string, ctx: ChatContext): { reply: string; suggestions: string[] } {
  const { intent } = classify(message, ctx.w2v);
  const mentioned = findCareers(message, ctx.careers);
  const rec = recFor(ctx, mentioned);
  const career = mentioned[0] ?? (rec ? careerBySlug(ctx, rec.slug) : undefined);
  const name = ctx.userName.split(" ")[0] || "there";
  const suggestions = ["What are my top 5 careers?", "What skills am I missing?", "Give me a learning roadmap", "Compare my top two careers"];

  switch (intent) {
    case "greeting":
      return {
        reply: `Hi ${name}! 👋 I'm your CareerPath coach. ${ctx.payload ? `Your current top match is **${ctx.payload.top5[0].title} (${ctx.payload.top5[0].score}%)**. Ask me why, what to learn next, or how any two careers compare.` : "Complete the assessment and I'll explain your matches, skill gaps and roadmap with real evidence."}`,
        suggestions,
      };
    case "top": {
      if (!ctx.payload) return { reply: noAssessment + "\n• We track 12 careers across software, data/AI, security, design, business, finance, engineering and gaming.\n• Browse them under Careers to see salaries, demand and roadmaps.", suggestions: ["What careers exist?", "How does this work?"] };
      const lines = ctx.payload.top5.map((r) => `${r.rank}. **${r.title} — ${r.score}%** · ${r.reasons[0] ?? ""}`);
      return { reply: `Here are your top 5 matches, ${name}:\n${lines.join("\n")}\nScores blend 8 evidence signals with GA-optimized weights — ask “why ${ctx.payload.top5[0].title}?” for the full breakdown.`, suggestions: [`Why ${ctx.payload.top5[0].title}?`, "What skills am I missing?", "Show alternatives"] };
    }
    case "explain": {
      if (!rec) return { reply: noAssessment + "\n• Every score is a weighted blend of skill coverage, interests, personality, academics, preferences, Naive Bayes, fuzzy logic and a neural classifier — no randomness.", suggestions };
      const sig = rec.signals.map((s) => `• ${s.name}: ${fmtPct(s.value)} × weight ${s.weight.toFixed(2)} → ${(s.value * s.weight * 100).toFixed(1)} pts`).join("\n");
      const rules = rec.firedRules.length ? `\nExpert rules fired:\n${rec.firedRules.map((r) => `• [${r.id}] ${r.message} (${r.delta > 0 ? "+" : ""}${(r.delta * 100).toFixed(0)} pts)`).join("\n")}` : "";
      const other = ctx.payload?.top5.find((t) => t.slug !== rec.slug);
      const versus = other && message.toLowerCase().includes("outrank") ? `\nvs ${other.title} (${other.score}%): the gap comes mainly from ${rec.subscores.skill >= other.subscores.skill ? "skill coverage" : "interest alignment"} (${rec.subscores.skill}% vs ${other.subscores.skill}% skill, ${rec.subscores.interest}% vs ${other.subscores.interest}% interest).` : "";
      return { reply: `**${rec.title} — ${rec.score}%** (${rec.confidence} match)\n${sig}${rules}${versus}\nConfidence: ${rec.confidence}${rec.missingData.length ? ` — still missing: ${rec.missingData.join("; ")}` : ""}.`, suggestions: ["What skills am I missing?", `Roadmap for ${rec.title}`, `Salary of ${rec.title}`] };
    }
    case "gaps": {
      if (!rec || !career) return { reply: noAssessment + "\n• Each career lists required skills with expected levels; your assessment ratings are compared against them.", suggestions };
      if (!rec.missingSkills.length) return { reply: `Impressive — you cover every core requirement for **${rec.title}** at ≥70%. Focus on depth: build portfolio projects from the roadmap's advanced stage.`, suggestions: [`Roadmap for ${rec.title}`] };
      const lines = rec.missingSkills.slice(0, 5).map((m) => `• **${m.name}** — you: ${SKILL_LEVELS[m.have]}, target: ${SKILL_LEVELS[m.expected]} (importance ${m.importance}/5)${m.transferFrom ? ` · partial credit from ${m.transferFrom}` : ""}`);
      const res = resourcesFor(ctx, rec.missingSkills.map((m) => m.key), 2);
      return { reply: `Skill gaps for **${rec.title}** (importance-weighted):\n${lines.join("\n")}\nStart here: ${res.map((r) => `${r.title} (${r.provider})`).join("; ")}.${rec.learningPlan ? `\nA* planner estimates **${rec.learningPlan.hours}h** total (${Math.round(rec.learningPlan.savings * 100)}% saved via skill synergy ordering).` : ""}`, suggestions: [`Roadmap for ${rec.title}`, "Recommend courses"] };
    }
    case "roadmap": {
      if (!career) return { reply: noAssessment + "\n• Every career has a 3-stage roadmap: Foundations → Core → Advanced, with projects and free resources.", suggestions };
      const stages = career.roadmap.map((s, i) => `**Stage ${i + 1}: ${s.title}** (${s.months} mo) — ${s.focus}\n  Topics: ${s.topics.join(", ")}\n  Projects: ${s.projects.map((p) => p.title).join("; ")}\n  Milestone: ${s.milestone}`).join("\n");
      const done = ctx.progress[career.slug] ?? [];
      const allItems = career.roadmap.flatMap((s, si) => [...s.topics.map((t, ti) => ({ key: `s${si}-t${ti}`, label: t })), ...s.projects.map((p, pi) => ({ key: `s${si}-p${pi}`, label: p.title }))]);
      const next = allItems.find((i) => !done.includes(i.key));
      const plan = rec?.slug === career.slug ? rec.learningPlan : null;
      return { reply: `Learning roadmap for **${career.title}**:\n${stages}\n${plan ? `\nOptimized missing-skill order (A* search): ${plan.order.slice(0, 6).join(" → ")} (~${plan.hours}h).` : ""}${next ? `\nYour next unchecked item: **${next.label}**.` : ""}`, suggestions: [`Courses for ${career.title}`, `Salary of ${career.title}`, "My progress"] };
    }
    case "resources": {
      const keys = rec && rec.slug === career?.slug && rec.missingSkills.length ? rec.missingSkills.map((m) => m.key) : (career?.skills.map((s) => s.key) ?? []);
      const res = resourcesFor(ctx, keys, 4);
      if (!res.length) return { reply: "Tell me which career or skill you want resources for — e.g. “courses for data science” or “learn docker”.", suggestions };
      const lines = res.map((r) => `• **${r.title}** — ${r.provider} · ${r.level} · ${r.free ? "free" : "paid"}\n  ${r.url}`);
      const certs = career ? `\nCertifications for ${career.title}: ${career.certifications.map((c) => `${c.name} (${c.provider})`).join("; ")}.` : "";
      return { reply: `Recommended learning resources${career ? ` for **${career.title}**` : ""}:\n${lines.join("\n")}${certs}`, suggestions: career ? [`Roadmap for ${career.title}`, "My skill gaps"] : suggestions };
    }
    case "salary": {
      if (!career) return { reply: "Which career's salary and scope should I look up? For example: “salary of data scientist”.", suggestions };
      return { reply: `**${career.title}** — indicative India ranges:\n• Entry to mid-level: **₹${career.salaryMin}–${career.salaryMax} LPA**\n• Demand: ${career.demand}\n• Outlook: ${career.outlook}\n• Typical study path: ~${career.educationYears} years${rec && rec.slug === career.slug ? `\nYour match: ${rec.score}% (${rec.confidence}).` : ""}`, suggestions: [`Roadmap for ${career.title}`, `Courses for ${career.title}`] };
    }
    case "compare": {
      const two = mentioned.slice(0, 2);
      const pair = two.length >= 2 ? two : (ctx.payload ? ctx.payload.top5.slice(0, 2).map((r) => careerBySlug(ctx, r.slug)!).filter(Boolean) : []);
      if (pair.length < 2) return { reply: "Name two careers to compare — e.g. “compare data scientist vs software engineer”.", suggestions };
      const [a, b] = pair;
      const ra = ctx.payload?.ranked.find((r) => r.slug === a.slug);
      const rb = ctx.payload?.ranked.find((r) => r.slug === b.slug);
      const overlap = a.skills.filter((s) => b.skills.some((x) => x.key === s.key)).map((s) => s.key);
      return {
        reply: `**${a.title} vs ${b.title}**\n• Your match: ${ra ? `${ra.score}%` : "n/a"} vs ${rb ? `${rb.score}%` : "n/a"}\n• Salary: ₹${a.salaryMin}–${a.salaryMax} vs ₹${b.salaryMin}–${b.salaryMax} LPA\n• Demand: ${a.demand} vs ${b.demand}\n• Study: ~${a.educationYears} vs ~${b.educationYears} years\n• Shared skills (${overlap.length}): ${overlap.slice(0, 6).join(", ") || "few"}\n• Work style: ${a.title} suits ${a.prefs.environments.join("/")} settings; ${b.title} suits ${b.prefs.environments.join("/")}.${ra && rb ? `\nVerdict: ${ra.score >= rb.score ? a.title : b.title} currently fits your evidence better (${Math.abs(ra.score - rb.score)} pt gap).` : ""}`,
        suggestions: [`Why ${ra?.title ?? a.title}?`, `Roadmap for ${a.title}`],
      };
    }
    case "personality": {
      const p = ctx.profile;
      if (!p?.interests?.riasec || !p.personality) return { reply: noAssessment + "\n• We map interests to the RIASEC model and personality to 5 work traits.", suggestions };
      const ri = [...RIASEC].sort((x, y) => (p.interests!.riasec![y] ?? 0) - (p.interests!.riasec![x] ?? 0)).slice(0, 3).map((k) => `${RIASEC_LABELS[k]} (${p.interests!.riasec![k]}/5)`);
      const tr = [...TRAITS].sort((x, y) => (p.personality![y] ?? 0) - (p.personality![x] ?? 0)).slice(0, 3).map((k) => `${TRAIT_LABELS[k]} (${p.personality![k]}/5)`);
      return { reply: `Your profile, ${name}:\n• Interests (RIASEC): ${ri.join(", ")}\n• Traits: ${tr.join(", ")}\n• Skills assessed: ${Object.keys(p.skills ?? {}).length}${ctx.payload ? `\nThis pattern is closest to **${ctx.payload.top5[0].title}** and **${ctx.payload.top5[1]?.title ?? "—"}**.` : ""}`, suggestions };
    }
    case "progress": {
      const entries = Object.entries(ctx.progress);
      if (!entries.length) return { reply: "No roadmap items checked off yet. Open a career roadmap and tick topics/projects as you complete them — I'll track your momentum here.", suggestions: ["Give me a learning roadmap"] };
      const lines = entries.map(([slug, done]) => {
        const c = careerBySlug(ctx, slug);
        if (!c) return null;
        const total = c.roadmap.reduce((s, st) => s + st.topics.length + st.projects.length, 0);
        return `• **${c.title}**: ${done.length}/${total} items (${Math.round((done.length / total) * 100)}%)`;
      }).filter(Boolean);
      return { reply: `Your learning progress:\n${lines.join("\n")}\nConsistency beats intensity — one checklist item per day compounds fast.`, suggestions };
    }
    case "education": {
      if (!career) return { reply: `Typical study paths: ${ctx.careers.slice(0, 6).map((c) => `${c.title} ~${c.educationYears}y`).join("; ")}… Ask about a specific career for degrees and certifications.`, suggestions };
      return { reply: `Education path for **${career.title}**:\n• Typical duration: ~${career.educationYears} years after 12th\n• Helpful subjects: ${Object.keys(career.subjects).join(", ")}\n• Certifications: ${career.certifications.map((c) => `${c.name} (${c.provider})`).join("; ")}\n• Internship advice: ${career.internship}`, suggestions: [`Roadmap for ${career.title}`] };
    }
    case "alternatives": {
      if (!ctx.payload?.alternatives.length) return { reply: noAssessment + "\n• After your top 5, the engine keeps ranks 6–8 as alternative paths.", suggestions };
      const lines = ctx.payload.alternatives.map((r) => `• **${r.title} — ${r.score}%** (${r.category})`);
      return { reply: `Solid alternatives beyond your top 5:\n${lines.join("\n")}\nThese share transferable skills with your top matches — switching later is cheaper than it looks.`, suggestions };
    }
    case "how":
      return {
        reply: "How CareerPath AI works (all transparent, no black box):\n1. **Feature extraction** — TF-IDF + a from-scratch Word2Vec encode your written interests; RIASEC/traits/academics become vectors.\n2. **Knowledge representation** — a skill ontology with prerequisites and weighted relations; predicate rules fire on your facts.\n3. **Search** — best-first branch-and-bound prioritizes careers; A* plans your learning path; BFS/DFS layer the roadmap.\n4. **Uncertainty** — Naive Bayes probabilities, Mamdani fuzzy logic, rough sets for incomplete answers, and an MLP trained on a seeded synthetic cohort.\n5. **Optimization** — a genetic algorithm tunes the 8 signal weights against held-out data.\nEvery score comes with its evidence breakdown. See the Methodology page for the full viva-ready explanation.",
        suggestions: ["Why my top match?", "What skills am I missing?"],
      };
    default: {
      if (career) {
        return { reply: `I matched your question to **${career.title}**. ${career.summary}\n• Salary ₹${career.salaryMin}–${career.salaryMax} LPA · demand ${career.demand}\n• Core skills: ${career.skills.slice(0, 5).map((s) => s.key).join(", ")}\nAsk me about its roadmap, courses, salary, or how it compares to another career.`, suggestions: [`Roadmap for ${career.title}`, `Salary of ${career.title}`] };
      }
      return {
        reply: `I'm not fully sure what you mean, ${name} — but I can help with any of these:\n• Your top 5 career matches and **why** (with score breakdowns)\n• Skill gaps, learning roadmaps and free courses\n• Salary, demand and education paths for 12 careers\n• Comparing any two careers\n• Your personality/interest profile and progress\nTry one of the suggestions below.`,
        suggestions,
      };
    }
  }
}
