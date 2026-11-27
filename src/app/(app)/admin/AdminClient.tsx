"use client";

import { useCallback, useEffect, useState } from "react";
import { Users, Sparkles, Database, Star, RefreshCw, Dna, Pencil, Trash2, Plus, BrainCircuit, Network, Scale } from "lucide-react";
import { Card, Badge, Button, Stat, SectionTitle, Modal, Input, Select, Textarea, Spinner, Field } from "@/components/ui";
import { DistributionBars, FitnessLine } from "@/components/charts";

const TABS = ["Overview", "Careers", "Resources", "Skills", "Models", "Recommendations", "Feedback"] as const;
type Tab = (typeof TABS)[number];
const RESOURCE: Record<Tab, string> = { Overview: "stats", Careers: "careers", Resources: "resources", Skills: "skills", Models: "models", Recommendations: "recommendations", Feedback: "feedback" };

/* eslint-disable @typescript-eslint/no-explicit-any */
export function AdminClient() {
  const [tab, setTab] = useState<Tab>("Overview");
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const [editCareer, setEditCareer] = useState<any>(null);
  const [editResource, setEditResource] = useState<any>(null);
  const [skillsList, setSkillsList] = useState<any[]>([]);

  const load = useCallback(async (t: Tab) => {
    setLoading(true);
    setNotice("");
    try {
      const res = await fetch(`/api/admin/${RESOURCE[t]}`);
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "Failed");
      setData(d);
      if (t === "Careers" || t === "Resources") {
        const s = await fetch("/api/admin/skills").then((r) => r.json());
        setSkillsList(s.skills ?? []);
      }
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Failed to load");
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(tab); }, [tab, load]);

  const optimize = async (mode: "ga" | "all") => {
    setBusy(mode);
    setNotice("");
    try {
      const res = await fetch("/api/admin/optimize", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode }) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "Optimization failed");
      setNotice(mode === "ga" ? `GA complete — fitness ${(d.summary.fitness * 100).toFixed(1)}% (baseline ${(d.summary.baseline * 100).toFixed(1)}%).` : "All models retrained successfully.");
      await load("Models");
      setTab("Models");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Failed");
    }
    setBusy("");
  };

  const saveCareer = async () => {
    if (!editCareer) return;
    setBusy("career");
    const payload = {
      title: editCareer.title, category: editCareer.category, summary: editCareer.summary,
      salaryMin: Number(editCareer.salaryMin), salaryMax: Number(editCareer.salaryMax),
      demand: editCareer.demand, educationYears: Number(editCareer.educationYears),
      skills: (editCareer.skills ?? []).map((s: any) => ({ key: s.key, importance: Number(s.importance), expected: Number(s.expected) })),
      ...(editCareer.dataJson ? (() => { try { return { data: JSON.parse(editCareer.dataJson) }; } catch { return {}; } })() : {}),
    };
    const res = await fetch(editCareer.id ? `/api/admin/careers?id=${editCareer.id}` : "/api/admin/careers", {
      method: editCareer.id ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
    });
    const d = await res.json();
    setNotice(res.ok ? "Career saved." : d.error ?? "Save failed");
    setBusy("");
    if (res.ok) { setEditCareer(null); load("Careers"); }
  };

  const saveResource = async () => {
    if (!editResource) return;
    setBusy("resource");
    const payload = {
      title: editResource.title, provider: editResource.provider, url: editResource.url,
      type: editResource.type, level: editResource.level, free: !!editResource.free,
      skillKeys: String(editResource.skillKeysText ?? "").split(",").map((s: string) => s.trim()).filter(Boolean),
      description: editResource.description ?? "",
    };
    const res = await fetch(editResource.id ? `/api/admin/resources?id=${editResource.id}` : "/api/admin/resources", {
      method: editResource.id ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
    });
    const d = await res.json();
    setNotice(res.ok ? "Resource saved." : d.error ?? "Save failed");
    setBusy("");
    if (res.ok) { setEditResource(null); load("Resources"); }
  };

  const deleteItem = async (resource: string, id: number) => {
    if (!confirm("Delete this item?")) return;
    const res = await fetch(`/api/admin/${resource}?id=${id}`, { method: "DELETE" });
    setNotice(res.ok ? "Deleted." : "Delete failed");
    load(tab);
  };

  const saveSkill = async (key: string, effortHours: number) => {
    const res = await fetch("/api/admin/skills", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key, effortHours }) });
    setNotice(res.ok ? `Skill ${key} updated.` : "Update failed");
  };

  const gaMeta = data?.models?.find?.((m: any) => m.key === "ga");
  const nnMeta = data?.models?.find?.((m: any) => m.key === "nn");
  const w2vMeta = data?.models?.find?.((m: any) => m.key === "word2vec");
  const nbMeta = data?.models?.find?.((m: any) => m.key === "nb");

  return (
    <div className="space-y-6 fade-up">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Admin console</h1>
          <p className="mt-1 text-[13px] text-slate-400">Knowledge base, models and recommendation data.</p>
        </div>
        <Badge tone="violet">Administrator</Badge>
      </div>

      <div className="flex gap-1.5 overflow-x-auto scroll-slim pb-1">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`shrink-0 cursor-pointer rounded-xl px-3.5 py-2 text-[12px] font-semibold transition ${tab === t ? "bg-violet-600 text-white shadow-sm shadow-violet-600/30" : "bg-white text-slate-500 ring-1 ring-slate-200 hover:bg-slate-50"}`}>
            {t}
          </button>
        ))}
      </div>

      {notice && <div className="rounded-xl bg-indigo-50 px-4 py-2.5 text-[12px] font-medium text-indigo-700">{notice}</div>}
      {loading ? <div className="flex justify-center py-16"><Spinner /></div> : (
        <>
          {tab === "Overview" && data && (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Stat icon={Users} label="Users" value={`${data.users}`} sub={`${data.students} students`} />
                <Stat icon={Sparkles} label="Recommendation runs" value={`${data.assessments}`} sub={`avg top match ${data.avgTopScore}%`} tone="violet" />
                <Stat icon={Database} label="Knowledge base" value={`${data.careers} careers`} sub={`${data.skills} skills · ${data.resources} resources`} tone="emerald" />
                <Stat icon={Star} label="Feedback" value={`${data.avgFeedback || "—"}${data.avgFeedback ? "/5" : ""}`} sub={`${data.feedbackCount} ratings`} tone="amber" />
              </div>
              <div className="grid gap-5 lg:grid-cols-2">
                <Card className="p-6">
                  <SectionTitle title="Top-match score distribution" sub="Across recent recommendation runs" />
                  <DistributionBars data={data.distribution} />
                </Card>
                <Card className="p-6">
                  <SectionTitle title="Recent runs" />
                  <div className="space-y-2 overflow-x-auto scroll-slim">
                    {data.recent.map((r: any) => (
                      <div key={r.id} className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-[12px]">
                        <span className="font-semibold text-slate-700">{r.user}</span>
                        <span className="text-slate-500">{r.top}</span>
                        <Badge tone="indigo">{r.score}%</Badge>
                        <span className="text-slate-400">{r.completeness}% profile</span>
                      </div>
                    ))}
                    {!data.recent.length && <p className="text-[12px] text-slate-400">No runs yet.</p>}
                  </div>
                </Card>
              </div>
            </div>
          )}

          {tab === "Careers" && data && (
            <Card className="p-6">
              <SectionTitle title="Career knowledge base" right={<Button size="sm" onClick={() => setEditCareer({ title: "", category: "Other", summary: "", salaryMin: 4, salaryMax: 12, demand: "Moderate", educationYears: 3, skills: [] })}><Plus className="h-3.5 w-3.5" />Add career</Button>} />
              <div className="overflow-x-auto scroll-slim">
                <table className="w-full min-w-[640px] text-left text-[13px]">
                  <thead><tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400"><th className="pb-2 pr-3">Career</th><th className="pb-2 pr-3">Category</th><th className="pb-2 pr-3">Salary</th><th className="pb-2 pr-3">Demand</th><th className="pb-2 pr-3">Skills</th><th className="pb-2">Actions</th></tr></thead>
                  <tbody className="divide-y divide-slate-50">
                    {data.careers.map((c: any) => (
                      <tr key={c.slug}>
                        <td className="py-2.5 pr-3 font-semibold text-slate-700">{c.title}</td>
                        <td className="py-2.5 pr-3"><Badge>{c.category}</Badge></td>
                        <td className="py-2.5 pr-3">₹{c.salaryMin}–{c.salaryMax}</td>
                        <td className="py-2.5 pr-3">{c.demand}</td>
                        <td className="py-2.5 pr-3">{c.skills.length}</td>
                        <td className="py-2.5">
                          <div className="flex gap-1">
                            <button className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600" onClick={() => setEditCareer({ ...c, dataJson: JSON.stringify({ description: c.description, outlook: c.outlook, internship: c.internship, roadmap: c.roadmap }, null, 1) })}><Pencil className="h-4 w-4" /></button>
                            <button className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-500" onClick={() => deleteItem("careers", c.id)}><Trash2 className="h-4 w-4" /></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-3 text-[11px] text-slate-400">Deleting a career removes its skill requirements (cascade). Recommendation payloads keep historical snapshots.</p>
            </Card>
          )}

          {tab === "Resources" && data && (
            <Card className="p-6">
              <SectionTitle title="Learning resources" right={<Button size="sm" onClick={() => setEditResource({ title: "", provider: "", url: "https://", type: "course", level: "beginner", free: true, skillKeysText: "", description: "" })}><Plus className="h-3.5 w-3.5" />Add resource</Button>} />
              <div className="space-y-2">
                {data.resources.map((r: any) => (
                  <div key={r.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 px-4 py-2.5 text-[12px]">
                    <span className="min-w-48 flex-1 font-semibold text-slate-700">{r.title}</span>
                    <span className="text-slate-400">{r.provider}</span>
                    <Badge tone={r.free ? "emerald" : "amber"}>{r.free ? "free" : "paid"}</Badge>
                    <Badge>{r.type}</Badge>
                    <Badge tone="indigo">{r.level}</Badge>
                    <button className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600" onClick={() => setEditResource({ ...r, skillKeysText: r.skillKeys.join(", ") })}><Pencil className="h-4 w-4" /></button>
                    <button className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-500" onClick={() => deleteItem("resources", r.id)}><Trash2 className="h-4 w-4" /></button>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {tab === "Skills" && data && (
            <Card className="p-6">
              <SectionTitle title="Skill ontology" sub="Effort hours feed the A* learning-path planner; related edges give transfer credit" />
              <div className="grid gap-2 sm:grid-cols-2">
                {data.skills.map((s: any) => (
                  <div key={s.key} className="flex items-center gap-3 rounded-xl bg-slate-50 px-4 py-2.5 text-[12px]">
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-slate-700">{s.name}</div>
                      <div className="text-[11px] text-slate-400">{s.category} · {s.related.length} relations · {s.prerequisites.length} prereqs</div>
                    </div>
                    <input type="number" defaultValue={s.effortHours} min={5} max={500}
                      onBlur={(e) => { const v = Number(e.target.value); if (v !== s.effortHours) saveSkill(s.key, v); }}
                      className="w-20 rounded-lg border border-slate-200 px-2 py-1 text-right text-[12px] outline-none focus:border-indigo-400" />
                    <span className="text-[11px] text-slate-400">hrs</span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {tab === "Models" && data && (
            <div className="space-y-5">
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => optimize("ga")} loading={busy === "ga"}><Dna className="h-4 w-4" />Re-run genetic optimizer</Button>
                <Button variant="secondary" onClick={() => optimize("all")} loading={busy === "all"}><RefreshCw className="h-4 w-4" />Retrain all models (~3s)</Button>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Card className="p-5">
                  <div className="flex items-center gap-2 text-[12px] font-bold text-slate-700"><Network className="h-4 w-4 text-indigo-500" />Word2Vec</div>
                  <p className="mt-2 text-[12px] text-slate-500">Vocab {w2vMeta?.meta?.vocab ?? "—"} · dim {w2vMeta?.meta?.dim ?? "—"} · {w2vMeta?.meta?.epochs ?? "—"} epochs · {w2vMeta?.meta?.updates ?? "—"} SGNS updates</p>
                </Card>
                <Card className="p-5">
                  <div className="flex items-center gap-2 text-[12px] font-bold text-slate-700"><Scale className="h-4 w-4 text-indigo-500" />Naive Bayes</div>
                  <p className="mt-2 text-[12px] text-slate-500">{nbMeta?.meta?.samples ?? "—"} samples · Laplace smoothing · 5 discretized evidence features</p>
                </Card>
                <Card className="p-5">
                  <div className="flex items-center gap-2 text-[12px] font-bold text-slate-700"><BrainCircuit className="h-4 w-4 text-indigo-500" />Neural classifier</div>
                  <p className="mt-2 text-[12px] text-slate-500">{nnMeta?.meta?.architecture ?? "—"}<br />Train acc <b>{nnMeta?.meta?.trainAcc != null ? (nnMeta.meta.trainAcc * 100).toFixed(1) : "—"}%</b> · held-out val acc <b>{nnMeta?.meta?.valAcc != null ? (nnMeta.meta.valAcc * 100).toFixed(1) : "—"}%</b></p>
                </Card>
                <Card className="p-5">
                  <div className="flex items-center gap-2 text-[12px] font-bold text-slate-700"><Dna className="h-4 w-4 text-indigo-500" />Genetic optimizer</div>
                  <p className="mt-2 text-[12px] text-slate-500">Fitness <b>{gaMeta?.meta?.fitness != null ? (gaMeta.meta.fitness * 100).toFixed(1) : "—"}%</b> vs baseline {gaMeta?.meta?.baseline != null ? (gaMeta.meta.baseline * 100).toFixed(1) : "—"}% · {gaMeta?.meta?.generations ?? "—"} gens × {gaMeta?.meta?.population ?? "—"} pop</p>
                </Card>
              </div>
              {gaMeta?.meta?.history && (
                <div className="grid gap-5 lg:grid-cols-2">
                  <Card className="p-6">
                    <SectionTitle title="GA fitness evolution" sub="0.7·top-1 accuracy + 0.3·MRR + entropy bonus, held-out ambiguous cohort" />
                    <FitnessLine history={gaMeta.meta.history as number[]} />
                  </Card>
                  <Card className="p-6">
                    <SectionTitle title="Optimized blending weights" sub="Diversity-constrained (4–45% per signal)" />
                    <div className="space-y-2">
                      {(gaMeta.weights ?? []).map((w: number, i: number) => (
                        <div key={i} className="flex items-center gap-3 text-[12px] text-slate-500">
                          <span className="w-44">{["Skill coverage", "Interest alignment", "Personality fit", "Academic fit", "Preference fit", "Naive Bayes", "Fuzzy suitability", "Neural classifier"][i]}</span>
                          <div className="h-1.5 flex-1 rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500" style={{ width: `${w * 200}%` }} /></div>
                          <span className="w-10 text-right font-bold text-slate-700">{(w * 100).toFixed(1)}%</span>
                        </div>
                      ))}
                    </div>
                  </Card>
                </div>
              )}
              <p className="text-[11px] leading-relaxed text-slate-400">Honesty note: NB / MLP / GA are fit on a seeded synthetic cohort generated from expert career prototypes — demonstration-grade models with measured metrics, not claims of real-world training. See docs/AI_ALGORITHMS.md.</p>
            </div>
          )}

          {tab === "Recommendations" && data && (
            <Card className="p-6">
              <SectionTitle title="Recommendation runs" sub="Latest 50 · heuristic search stats per run" />
              <div className="space-y-2">
                {data.recommendations.map((r: any) => (
                  <div key={r.id} className="rounded-xl bg-slate-50 px-4 py-3 text-[12px]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-700">{r.user} <span className="font-normal text-slate-400">({r.email})</span></span>
                      <span className="text-slate-400">{new Date(r.createdAt).toLocaleString()} · {r.evaluated}/{r.total} evaluated · {r.completeness}% profile</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {r.top5.map((t: any) => <Badge key={t.title} tone="indigo">{t.title} {t.score}%</Badge>)}
                    </div>
                  </div>
                ))}
                {!data.recommendations.length && <p className="text-[12px] text-slate-400">No runs yet.</p>}
              </div>
            </Card>
          )}

          {tab === "Feedback" && data && (
            <Card className="p-6">
              <SectionTitle title="Student feedback" />
              <div className="space-y-2">
                {data.feedback.map((f: any) => (
                  <div key={f.id} className="rounded-xl bg-slate-50 px-4 py-3 text-[12px]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-700">{f.userName} · <span className="text-indigo-600">{f.careerSlug}</span></span>
                      <span className="text-amber-500">{"★".repeat(f.rating)}{"☆".repeat(5 - f.rating)}</span>
                    </div>
                    {f.comment && <p className="mt-1 text-slate-500">{f.comment}</p>}
                  </div>
                ))}
                {!data.feedback.length && <p className="text-[12px] text-slate-400">No feedback yet.</p>}
              </div>
            </Card>
          )}
        </>
      )}

      <Modal open={!!editCareer} onClose={() => setEditCareer(null)} title={editCareer?.id ? "Edit career" : "Add career"} wide>
        {editCareer && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Title"><Input value={editCareer.title} onChange={(e) => setEditCareer({ ...editCareer, title: e.target.value })} /></Field>
              <Field label="Category"><Input value={editCareer.category} onChange={(e) => setEditCareer({ ...editCareer, category: e.target.value })} /></Field>
              <Field label="Salary min (₹ LPA)"><Input type="number" value={editCareer.salaryMin} onChange={(e) => setEditCareer({ ...editCareer, salaryMin: e.target.value })} /></Field>
              <Field label="Salary max (₹ LPA)"><Input type="number" value={editCareer.salaryMax} onChange={(e) => setEditCareer({ ...editCareer, salaryMax: e.target.value })} /></Field>
              <Field label="Demand"><Select value={editCareer.demand} onChange={(e) => setEditCareer({ ...editCareer, demand: e.target.value })}><option>Very High</option><option>High</option><option>Moderate</option><option>Growing</option><option>Steady</option></Select></Field>
              <Field label="Education years"><Input type="number" value={editCareer.educationYears} onChange={(e) => setEditCareer({ ...editCareer, educationYears: e.target.value })} /></Field>
            </div>
            <Field label="Summary"><Textarea rows={2} value={editCareer.summary} onChange={(e) => setEditCareer({ ...editCareer, summary: e.target.value })} /></Field>
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">Skill requirements</span>
                <Button size="sm" variant="secondary" onClick={() => setEditCareer({ ...editCareer, skills: [...(editCareer.skills ?? []), { key: skillsList[0]?.key ?? "python", importance: 3, expected: 3 }] })}><Plus className="h-3 w-3" />Add</Button>
              </div>
              <div className="space-y-2">
                {(editCareer.skills ?? []).map((s: any, i: number) => (
                  <div key={i} className="flex items-center gap-2">
                    <Select value={s.key} onChange={(e) => { const skills = [...editCareer.skills]; skills[i] = { ...s, key: e.target.value }; setEditCareer({ ...editCareer, skills }); }} className="flex-1">
                      {skillsList.map((sk) => <option key={sk.key} value={sk.key}>{sk.name}</option>)}
                    </Select>
                    <Select value={s.importance} onChange={(e) => { const skills = [...editCareer.skills]; skills[i] = { ...s, importance: Number(e.target.value) }; setEditCareer({ ...editCareer, skills }); }} className="w-24">
                      {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>imp {n}</option>)}
                    </Select>
                    <Select value={s.expected} onChange={(e) => { const skills = [...editCareer.skills]; skills[i] = { ...s, expected: Number(e.target.value) }; setEditCareer({ ...editCareer, skills }); }} className="w-24">
                      {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>lvl {n}</option>)}
                    </Select>
                    <button className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:text-rose-500" onClick={() => setEditCareer({ ...editCareer, skills: editCareer.skills.filter((_: any, j: number) => j !== i) })}><Trash2 className="h-4 w-4" /></button>
                  </div>
                ))}
              </div>
            </div>
            {editCareer.id && (
              <Field label="Advanced data (JSON: description, outlook, internship, roadmap…)" hint="Merged into the career's data document. Invalid JSON is ignored.">
                <Textarea rows={6} value={editCareer.dataJson ?? ""} onChange={(e) => setEditCareer({ ...editCareer, dataJson: e.target.value })} className="font-mono text-[11px]" />
              </Field>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setEditCareer(null)}>Cancel</Button>
              <Button onClick={saveCareer} loading={busy === "career"}>Save career</Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={!!editResource} onClose={() => setEditResource(null)} title={editResource?.id ? "Edit resource" : "Add resource"}>
        {editResource && (
          <div className="space-y-3">
            <Field label="Title"><Input value={editResource.title} onChange={(e) => setEditResource({ ...editResource, title: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Provider"><Input value={editResource.provider} onChange={(e) => setEditResource({ ...editResource, provider: e.target.value })} /></Field>
              <Field label="URL"><Input value={editResource.url} onChange={(e) => setEditResource({ ...editResource, url: e.target.value })} /></Field>
              <Field label="Type"><Select value={editResource.type} onChange={(e) => setEditResource({ ...editResource, type: e.target.value })}><option value="course">course</option><option value="certification">certification</option><option value="book">book</option><option value="project">project</option><option value="practice">practice</option></Select></Field>
              <Field label="Level"><Select value={editResource.level} onChange={(e) => setEditResource({ ...editResource, level: e.target.value })}><option value="beginner">beginner</option><option value="intermediate">intermediate</option><option value="advanced">advanced</option></Select></Field>
            </div>
            <Field label="Skill keys (comma-separated)" hint={skillsList.slice(0, 8).map((s) => s.key).join(", ") + "…"}>
              <Input value={editResource.skillKeysText} onChange={(e) => setEditResource({ ...editResource, skillKeysText: e.target.value })} />
            </Field>
            <Field label="Description"><Textarea rows={2} value={editResource.description} onChange={(e) => setEditResource({ ...editResource, description: e.target.value })} /></Field>
            <label className="flex items-center gap-2 text-[13px] font-medium text-slate-600">
              <input type="checkbox" checked={!!editResource.free} onChange={(e) => setEditResource({ ...editResource, free: e.target.checked })} className="h-4 w-4 accent-indigo-600" />Free resource
            </label>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setEditResource(null)}>Cancel</Button>
              <Button onClick={saveResource} loading={busy === "resource"}>Save resource</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
