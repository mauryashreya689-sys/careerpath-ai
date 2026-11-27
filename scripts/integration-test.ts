/** End-to-end API tests against a running server. Usage: npx tsx scripts/integration-test.ts [baseUrl] */
const BASE = process.argv[2] ?? "http://localhost:3000";
let passed = 0, failed = 0;
const results: string[] = [];

function check(name: string, cond: boolean, detail = "") {
  if (cond) { passed++; results.push(`PASS  ${name}`); }
  else { failed++; results.push(`FAIL  ${name}${detail ? " — " + detail : ""}`); }
}

class Client {
  cookie = "";
  async req(method: string, path: string, body?: unknown): Promise<{ status: number; data: any }> {
    const res = await fetch(BASE + path, {
      method,
      headers: { "Content-Type": "application/json", ...(this.cookie ? { cookie: this.cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: "manual",
    });
    const setCookie = res.headers.getSetCookie?.() ?? [];
    for (const c of setCookie) {
      const pair = c.split(";")[0];
      if (pair.startsWith("cp_session=")) this.cookie = pair;
    }
    let data: any = null;
    try { data = await res.json(); } catch { /* non-json */ }
    return { status: res.status, data };
  }
}

const artsProfile = {
  academics: { gradeLevel: "undergraduate", stream: "arts", subjects: { english: 91, arts: 88, commerce: 72, math: 55 } },
  skills: { uiDesign: 4, figma: 4, visualDesign: 3, uxResearch: 3, communication: 4, contentWriting: 4, creativity: 4, javascript: 1, python: 0, sql: 1, problemSolving: 3, teamwork: 4, marketResearch: 2, seo: 2, webAnalytics: 1, leadership: 3, projectManagement: 2, accounting: 0, statistics: 1, dataAnalysis: 1 },
  interests: { riasec: { R: 2, I: 3, A: 5, S: 4, E: 3, C: 2 }, text: "I love designing beautiful interfaces and understanding people. Sketching, prototyping and visual storytelling excite me." },
  personality: { analytical: 3, creative: 5, social: 4, leadership: 3, resilience: 4 },
  preferences: { priorities: { salary: 3, balance: 4, creativity: 5, impact: 4, stability: 3 }, environment: "remote", workStyle: "team", domains: ["design", "marketing"], educationYears: 3 },
};

async function main() {
  console.log(`Testing against ${BASE}\n`);
  const anon = new Client();
  const student = new Client();
  const admin = new Client();
  const email = `test_${Date.now()}@example.com`;

  // Health & auth
  const health = await anon.req("GET", "/api/health");
  check("health: db connected", health.status === 200 && health.data?.ok === true);
  const unauth = await anon.req("GET", "/api/recommendations");
  check("auth guard: 401 without session", unauth.status === 401);
  const reg = await student.req("POST", "/api/auth/register", { name: "Test Student", email, password: "testpass123" });
  check("register: creates account + session", reg.status === 200 && reg.data?.user?.email === email);
  const dup = await anon.req("POST", "/api/auth/register", { name: "Dup", email, password: "testpass123" });
  check("register: duplicate email rejected (409)", dup.status === 409);
  const badLogin = await anon.req("POST", "/api/auth/login", { email, password: "wrongpass" });
  check("login: wrong password rejected (401)", badLogin.status === 401);
  const badReg = await anon.req("POST", "/api/auth/register", { name: "X", email: "not-an-email", password: "short" });
  check("validation: bad register input rejected (400)", badReg.status === 400);
  const me = await student.req("GET", "/api/auth/me");
  check("session: /me returns user", me.data?.user?.email === email);

  // Profile & assessment
  const draft = await student.req("PUT", "/api/profile", { academics: artsProfile.academics });
  check("profile: draft save", draft.status === 200 && draft.data?.completeness > 0);
  const empty = await student.req("POST", "/api/assessment", {});
  check("assessment: insufficient evidence rejected (400)", empty.status === 400);
  const t0 = Date.now();
  const assess = await student.req("POST", "/api/assessment", artsProfile);
  const ms = Date.now() - t0;
  const p = assess.data?.payload;
  check(`assessment: engine returns payload (${ms}ms)`, assess.status === 200 && !!p, JSON.stringify(assess.data).slice(0, 200));
  check("engine: exactly 5 top careers", p?.top5?.length === 5);
  check("engine: scores in 0–100 and sorted", p?.top5?.every((r: any) => r.score >= 0 && r.score <= 100) && p?.top5?.[0].score >= p?.top5?.[4].score);
  check("engine: design-oriented profile ranks UX/design in top 2", ["ux-designer", "digital-marketer"].includes(p?.top5?.[0]?.slug) || ["ux-designer", "digital-marketer"].includes(p?.top5?.[1]?.slug), `got ${p?.top5?.[0]?.slug}`);
  check("engine: 8 signals with weights per career", p?.top5?.[0]?.signals?.length === 8);
  check("engine: reasons + required skills present", p?.top5?.[0]?.reasons?.length > 0 && p?.top5?.[0]?.requiredSkills?.length > 0);
  check("engine: A* learning plan for top career", !!p?.top5?.[0]?.learningPlan?.algorithm);
  check("engine: alternatives (ranks 6–8)", p?.alternatives?.length === 3);
  check("engine: search stats present", p?.searchStats?.evaluated >= 8);
  check("engine: GA weights used", p?.models?.ga === true && p?.weightsUsed?.length === 8);
  const rec = await student.req("GET", "/api/recommendations");
  check("recommendations: persisted + retrievable", rec.status === 200 && !!rec.data?.latest?.payload);

  // Rough sets with incomplete profile
  const partial = new Client();
  await partial.req("POST", "/api/auth/register", { name: "Partial Student", email: `partial_${Date.now()}@example.com`, password: "testpass123" });
  const partialAssess = await partial.req("POST", "/api/assessment", { academics: artsProfile.academics, skills: artsProfile.skills });
  const pp = partialAssess.data?.payload;
  check("rough sets: incomplete profile yields boundary region", partialAssess.status === 200 && pp?.roughSets?.boundary?.length > 0);
  check("rough sets: provisional confidence surfaced", pp?.top5?.some((r: any) => r.confidence === "provisional"));

  // Careers & resources
  const careers = await student.req("GET", "/api/careers");
  check("careers: 12 in knowledge base", careers.data?.careers?.length === 12);
  const detail = await student.req("GET", "/api/careers?slug=ux-designer");
  check("career detail: roadmap + resources", detail.data?.career?.roadmap?.length === 3 && detail.data?.resources?.length > 0);

  // Chatbot
  const chat1 = await student.req("POST", "/api/chat", { message: "What are my top 5 careers?" });
  check("chat: top-5 answer grounded in results", chat1.status === 200 && chat1.data?.reply?.includes(p?.top5?.[0]?.title));
  const chat2 = await student.req("POST", "/api/chat", { message: `Why ${p?.top5?.[0]?.title}? Explain my score` });
  check("chat: explanation cites signals", chat2.data?.reply?.includes("weight"));
  const chat3 = await student.req("POST", "/api/chat", { message: "What is the salary of a software engineer?" });
  check("chat: salary lookup works", chat3.data?.reply?.includes("LPA"));
  const chat4 = await student.req("POST", "/api/chat", { message: "compare ux designer vs digital marketing" });
  check("chat: comparison works", chat4.data?.reply?.includes("vs"));
  const chat5 = await student.req("POST", "/api/chat", { message: "asdf qwerty zzzz" });
  check("chat: graceful fallback", chat5.status === 200 && chat5.data?.reply?.length > 50);
  const chatBad = await student.req("POST", "/api/chat", { message: "" });
  check("chat: empty message rejected", chatBad.status === 400);
  const history = await student.req("GET", "/api/chat");
  check("chat: history persisted", history.data?.messages?.length >= 10);

  // Progress & feedback
  const prog = await student.req("POST", "/api/progress", { careerSlug: "ux-designer", itemKey: "s0-t0", done: true });
  check("progress: item toggled on", prog.status === 200 && prog.data?.done === true);
  const progGet = await student.req("GET", "/api/progress");
  check("progress: grouped retrieval", progGet.data?.progress?.["ux-designer"]?.includes("s0-t0"));
  const progOff = await student.req("POST", "/api/progress", { careerSlug: "ux-designer", itemKey: "s0-t0", done: false });
  check("progress: item toggled off", progOff.data?.done === false);
  const fb = await student.req("POST", "/api/feedback", { careerSlug: p?.top5?.[0]?.slug, rating: 5, comment: "Great match" });
  check("feedback: recorded", fb.status === 200);

  // Authorization
  const forbidden = await student.req("GET", "/api/admin/stats");
  check("authz: student blocked from admin (403)", forbidden.status === 403);

  // Admin
  const adminLogin = await admin.req("POST", "/api/auth/login", { email: "admin@careerpath.ai", password: "admin123" });
  check("admin: demo login", adminLogin.status === 200 && adminLogin.data?.user?.role === "admin");
  const stats = await admin.req("GET", "/api/admin/stats");
  check("admin: stats aggregate", stats.status === 200 && stats.data?.users >= 3 && stats.data?.assessments >= 3);
  const adminCareers = await admin.req("GET", "/api/admin/careers");
  const swe = adminCareers.data?.careers?.find((c: any) => c.slug === "software-engineer");
  check("admin: careers listed with ids", adminCareers.data?.careers?.length === 12 && !!swe?.id);
  const upd = await admin.req("PUT", `/api/admin/careers?id=${swe.id}`, { salaryMax: 30 });
  check("admin: career update", upd.status === 200);
  const after = await admin.req("GET", "/api/admin/careers");
  check("admin: update persisted", after.data?.careers?.find((c: any) => c.slug === "software-engineer")?.salaryMax === 30);
  const newRes = await admin.req("POST", "/api/admin/resources", { title: "Test Resource", provider: "Test", url: "https://example.com", type: "course", level: "beginner", free: true, skillKeys: ["python"], description: "temp" });
  check("admin: resource created", newRes.status === 200 && newRes.data?.resource?.id);
  const delRes = await admin.req("DELETE", `/api/admin/resources?id=${newRes.data?.resource?.id}`);
  check("admin: resource deleted", delRes.status === 200);
  const skillUpd = await admin.req("PUT", "/api/admin/skills", { key: "python", effortHours: 95 });
  check("admin: skill effort updated", skillUpd.status === 200);
  const models = await admin.req("GET", "/api/admin/models");
  check("admin: 4 trained model artifacts", models.data?.models?.length === 4);
  const nnMeta = models.data?.models?.find((m: any) => m.key === "nn")?.meta;
  check("admin: NN metrics are real numbers", typeof nnMeta?.valAcc === "number" && nnMeta.valAcc > 0 && nnMeta.valAcc < 1);
  const ga = await admin.req("POST", "/api/admin/optimize", { mode: "ga" });
  check("admin: GA re-run improves on baseline", ga.status === 200 && ga.data?.summary?.fitness >= ga.data?.summary?.baseline, JSON.stringify(ga.data?.summary ?? {}).slice(0, 120));
  const adminRecs = await admin.req("GET", "/api/admin/recommendations");
  check("admin: recommendation runs explorer", adminRecs.data?.recommendations?.length >= 3);
  const adminFb = await admin.req("GET", "/api/admin/feedback");
  check("admin: feedback list", adminFb.data?.feedback?.length >= 2);

  // Logout
  const out = await student.req("POST", "/api/auth/logout");
  const meAfter = await student.req("GET", "/api/auth/me");
  check("logout: session destroyed", out.status === 200 && meAfter.data?.user === null);

  console.log(results.join("\n"));
  console.log(`\n${passed} passed, ${failed} failed, ${passed + failed} total`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
