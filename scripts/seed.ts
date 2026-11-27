/** Idempotent seed: knowledge base, demo accounts, trained models, demo recommendation. */
import "dotenv/config";
import { randomBytes, scryptSync } from "node:crypto";
import { db, pool } from "../src/db";
import * as t from "../src/db/schema";
import { SKILLS } from "../src/lib/knowledge/skills";
import { CAREERS } from "../src/lib/knowledge/careers";
import { RESOURCES } from "../src/lib/knowledge/resources";
import type { ProfileData } from "../src/lib/knowledge/types";
import { loadKnowledge, loadModels, recommend, profileCompleteness } from "../src/lib/ai/engine";
import { trainAllModels } from "../src/lib/ai/models";

const hash = (pw: string) => {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(pw, salt, 64).toString("hex")}`;
};

const demoProfile: ProfileData = {
  academics: { gradeLevel: "undergraduate", stream: "science-pcm", institution: "National Institute of Technology", graduationYear: 2027, subjects: { math: 88, physics: 82, computerScience: 92, english: 74, commerce: 55, arts: 48 } },
  skills: { python: 4, javascript: 3, sql: 3, git: 3, statistics: 3, linearAlgebra: 3, dataAnalysis: 3, dataViz: 2, machineLearning: 2, linux: 2, networking: 2, cloudPlatforms: 1, docker: 1, networkSecurity: 1, ethicalHacking: 1, uiDesign: 1, uxResearch: 1, figma: 2, visualDesign: 1, communication: 3, leadership: 2, projectManagement: 2, problemSolving: 4, marketResearch: 1, financialModeling: 0, accounting: 1, seo: 1, contentWriting: 2, webAnalytics: 1, electronics: 1, embeddedSystems: 0, mechanics: 1, gameEngines: 2, gameDesign: 2 },
  interests: { riasec: { R: 3, I: 5, A: 3, S: 2, E: 3, C: 4 }, text: "I love programming and analyzing data to find patterns. Building machine learning models and solving mathematical problems excites me more than anything." },
  personality: { analytical: 5, creative: 3, social: 3, leadership: 3, resilience: 4 },
  preferences: { priorities: { salary: 4, balance: 3, creativity: 3, impact: 4, stability: 4 }, environment: "hybrid", workStyle: "either", domains: ["data-ai", "software"], educationYears: 5 },
};

async function main() {
  console.log("Clearing tables…");
  await db.delete(t.sessions); await db.delete(t.chatMessages); await db.delete(t.progress);
  await db.delete(t.feedback); await db.delete(t.recommendations); await db.delete(t.profiles);
  await db.delete(t.careerSkills); await db.delete(t.careers); await db.delete(t.skills);
  await db.delete(t.resources); await db.delete(t.models); await db.delete(t.users);

  console.log("Seeding skills ontology…");
  for (const s of SKILLS) await db.insert(t.skills).values({ key: s.key, name: s.name, category: s.category, description: s.description, effortHours: s.effortHours, prerequisites: s.prerequisites, related: s.related });

  console.log("Seeding careers + requirements…");
  for (const c of CAREERS) {
    const { slug, title, category, summary, salaryMin, salaryMax, demand, educationYears, skills: reqs, ...data } = c;
    const [row] = await db.insert(t.careers).values({ slug, title, category, summary, salaryMin, salaryMax, demand, educationYears, data }).returning();
    for (const s of reqs) await db.insert(t.careerSkills).values({ careerId: row.id, skillKey: s.key, importance: s.importance, expected: s.expected });
  }

  console.log("Seeding resources…");
  for (const r of RESOURCES) await db.insert(t.resources).values({ title: r.title, provider: r.provider, url: r.url, type: r.type, level: r.level, free: r.free, skillKeys: r.skillKeys, description: r.description });

  console.log("Creating accounts…");
  const [admin] = await db.insert(t.users).values({ name: "Platform Admin", email: "admin@careerpath.ai", passwordHash: hash("admin123"), role: "admin" }).returning();
  const [student] = await db.insert(t.users).values({ name: "Aarav Sharma", email: "student@demo.com", passwordHash: hash("student123"), role: "student" }).returning();
  await db.insert(t.profiles).values({ userId: admin.id, data: {}, completeness: 0 });
  await db.insert(t.profiles).values({ userId: student.id, data: demoProfile, completeness: profileCompleteness(demoProfile) });

  console.log("Training models (Word2Vec → NB → MLP → GA)…");
  const kb = await loadKnowledge();
  const summary = await trainAllModels(kb);
  console.log("Training summary:", JSON.stringify(summary, null, 2));

  console.log("Generating demo recommendation…");
  const stored = await loadModels();
  const payload = await recommend(demoProfile, kb, stored);
  await db.insert(t.recommendations).values({ userId: student.id, payload });
  console.log("Demo top-5:", payload.top5.map((r) => `${r.title} ${r.score}%`).join(" | "));
  console.log("Search stats:", JSON.stringify(payload.searchStats));

  await db.insert(t.progress).values([
    { userId: student.id, careerSlug: "data-scientist", itemKey: "s0-t0", done: true },
    { userId: student.id, careerSlug: "data-scientist", itemKey: "s0-t1", done: true },
    { userId: student.id, careerSlug: "data-scientist", itemKey: "s0-p0", done: true },
    { userId: student.id, careerSlug: "ai-ml-engineer", itemKey: "s0-t0", done: true },
  ]);
  await db.insert(t.chatMessages).values({ userId: student.id, role: "assistant", content: "Hi Aarav! 👋 I'm your CareerPath coach. Your assessment is analyzed — ask me “What are my top 5 careers?” or “Why data scientist?” and I'll cite the exact evidence." });
  await db.insert(t.feedback).values({ userId: student.id, careerSlug: payload.top5[0].slug, rating: 5, comment: "The score breakdown and skill gaps match my intuition really well." });

  console.log("✅ Seed complete.");
  console.log("Demo student: student@demo.com / student123");
  console.log("Admin: admin@careerpath.ai / admin123");
  await pool.end();
}

main().catch(async (e) => { console.error(e); await pool.end(); process.exit(1); });
