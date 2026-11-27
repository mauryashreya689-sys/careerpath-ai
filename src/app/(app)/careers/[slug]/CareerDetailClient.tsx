"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ExternalLink, CheckCircle2, Circle, Zap, Clock, Briefcase, Award, Wrench, Code2, Target } from "lucide-react";
import { Card, Badge, Button, ScoreRing, Progress, SectionTitle } from "@/components/ui";
import type { CareerDef, ResourceDef } from "@/lib/knowledge/types";
import { SKILL_LEVELS } from "@/lib/knowledge/types";
import type { CareerRec } from "@/lib/ai/engine";

const TABS = ["Overview", "Roadmap", "Skills", "Resources"] as const;

export function CareerDetailClient({ career, resources, initialDone, rec, skillNames }: {
  career: CareerDef; resources: ResourceDef[]; initialDone: string[]; rec: CareerRec | null; skillNames: Record<string, string>;
}) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Overview");
  const [done, setDone] = useState<Set<string>>(new Set(initialDone));

  const items = useMemo(() => career.roadmap.flatMap((s, si) => [
    ...s.topics.map((_, ti) => `s${si}-t${ti}`),
    ...s.projects.map((_, pi) => `s${si}-p${pi}`),
  ]), [career]);
  const pct = items.length ? Math.round((items.filter((k) => done.has(k)).length / items.length) * 100) : 0;

  const toggle = async (key: string) => {
    const next = !done.has(key);
    setDone((prev) => { const s = new Set(prev); if (next) s.add(key); else s.delete(key); return s; });
    await fetch("/api/progress", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ careerSlug: career.slug, itemKey: key, done: next }) });
  };

  const resById = (id: number) => resources.find((r) => r.id === id);

  return (
    <div className="space-y-6 fade-up">
      <Link href="/careers" className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-slate-400 hover:text-indigo-600"><ArrowLeft className="h-3.5 w-3.5" />Career library</Link>

      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="indigo">{career.category}</Badge>
              <Badge tone="emerald">{career.demand} demand</Badge>
              <Badge>~{career.educationYears} years study</Badge>
            </div>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">{career.title}</h1>
            <p className="mt-1 max-w-xl text-[13px] text-slate-500">{career.summary}</p>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[12px] text-slate-500">
              <span><b className="text-slate-800">₹{career.salaryMin}–{career.salaryMax} LPA</b> indicative</span>
              <span>{career.skills.length} core skills</span>
              <span>{career.roadmap.length} roadmap stages</span>
            </div>
          </div>
          {rec ? (
            <div className="text-center">
              <ScoreRing value={rec.score} size={96} sub="your match" />
              <div className="mt-1"><Badge tone={rec.confidence === "confirmed" ? "emerald" : "amber"}>{rec.confidence}</Badge></div>
            </div>
          ) : (
            <Link href="/assessment"><Button variant="secondary">Get your match score</Button></Link>
          )}
        </div>
      </Card>

      <div className="flex gap-1.5 overflow-x-auto scroll-slim">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`shrink-0 cursor-pointer rounded-xl px-4 py-2 text-[13px] font-semibold transition ${tab === t ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/30" : "bg-white text-slate-500 ring-1 ring-slate-200 hover:bg-slate-50"}`}>
            {t}{t === "Roadmap" && items.length ? ` · ${pct}%` : ""}
          </button>
        ))}
      </div>

      {tab === "Overview" && (
        <div className="grid gap-5 lg:grid-cols-3">
          <Card className="p-6 lg:col-span-2">
            <SectionTitle title="About this career" />
            <p className="text-[13px] leading-relaxed text-slate-600">{career.description}</p>
            <div className="mt-4 rounded-xl bg-slate-50 p-4 text-[13px] leading-relaxed text-slate-600">
              <span className="font-bold text-slate-800">Outlook: </span>{career.outlook}
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <div className="flex items-center gap-1.5 text-[12px] font-bold text-slate-700"><Wrench className="h-3.5 w-3.5 text-indigo-500" />Tools & technologies</div>
                <div className="mt-2 flex flex-wrap gap-1.5">{career.tools.map((t) => <Badge key={t}>{t}</Badge>)}</div>
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-[12px] font-bold text-slate-700"><Code2 className="h-3.5 w-3.5 text-indigo-500" />Languages</div>
                <div className="mt-2 flex flex-wrap gap-1.5">{career.languages.map((t) => <Badge key={t} tone="violet">{t}</Badge>)}</div>
              </div>
            </div>
          </Card>
          <div className="space-y-5">
            <Card className="p-6">
              <div className="flex items-center gap-1.5 text-[13px] font-bold text-slate-800"><Award className="h-4 w-4 text-amber-500" />Certifications</div>
              <ul className="mt-3 space-y-2">
                {career.certifications.map((c) => (
                  <li key={c.name} className="text-[12px] text-slate-600"><span className="font-semibold">{c.name}</span><span className="text-slate-400"> — {c.provider}</span></li>
                ))}
              </ul>
            </Card>
            <Card className="p-6">
              <div className="flex items-center gap-1.5 text-[13px] font-bold text-slate-800"><Briefcase className="h-4 w-4 text-indigo-500" />Internship & job prep</div>
              <p className="mt-2 text-[12px] leading-relaxed text-slate-500">{career.internship}</p>
            </Card>
          </div>
        </div>
      )}

      {tab === "Roadmap" && (
        <div className="space-y-5">
          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex-1">
                <div className="flex justify-between text-[12px] font-semibold text-slate-600"><span>Your progress</span><span>{items.filter((k) => done.has(k)).length}/{items.length} · {pct}%</span></div>
                <Progress value={pct} className="mt-2" tone="emerald" />
              </div>
            </div>
            {rec?.learningPlan && rec.learningPlan.order.length > 0 && (
              <div className="mt-4 rounded-xl bg-indigo-50/60 p-4 ring-1 ring-indigo-100">
                <div className="flex items-center gap-1.5 text-[12px] font-bold text-indigo-700"><Zap className="h-3.5 w-3.5" />{rec.learningPlan.algorithm}: your missing skills, effort-optimal order</div>
                <div className="mt-2 flex flex-wrap gap-1 text-[11px] font-medium text-slate-600">
                  {rec.learningPlan.order.map((k, i) => (
                    <span key={k} className="flex items-center gap-1">
                      <span className="rounded-md bg-white px-2 py-0.5 ring-1 ring-indigo-100">{skillNames[k] ?? k}</span>
                      {i < rec.learningPlan!.order.length - 1 && <span className="text-indigo-300">→</span>}
                    </span>
                  ))}
                </div>
                <div className="mt-2 flex items-center gap-1 text-[11px] text-slate-500"><Clock className="h-3 w-3" />~{rec.learningPlan.hours}h total · {Math.round(rec.learningPlan.savings * 100)}% saved vs naive order (synergy-aware cost model)</div>
              </div>
            )}
          </Card>

          {career.roadmap.length === 0 && <p className="text-sm text-slate-400">Roadmap coming soon — an admin can add stages in the console.</p>}
          {career.roadmap.map((stage, si) => (
            <Card key={si} className="p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-500">Stage {si + 1} · months {stage.months}</div>
                  <h3 className="text-[15px] font-bold text-slate-900">{stage.title}</h3>
                  <p className="text-[12px] text-slate-400">{stage.focus}</p>
                </div>
                <Badge tone="violet">{stage.skillKeys.map((k) => skillNames[k] ?? k).slice(0, 3).join(" · ")}</Badge>
              </div>
              <div className="mt-4 grid gap-5 md:grid-cols-2">
                <div>
                  <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">Topics — tick as you learn</div>
                  <div className="space-y-1.5">
                    {stage.topics.map((t, ti) => {
                      const key = `s${si}-t${ti}`;
                      const checked = done.has(key);
                      return (
                        <button key={key} onClick={() => toggle(key)} className="flex w-full cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] transition hover:bg-slate-50">
                          {checked ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />}
                          <span className={checked ? "text-slate-400 line-through" : "text-slate-600"}>{t}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">Projects</div>
                  <div className="space-y-1.5">
                    {stage.projects.map((p, pi) => {
                      const key = `s${si}-p${pi}`;
                      const checked = done.has(key);
                      return (
                        <button key={key} onClick={() => toggle(key)} className="flex w-full cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 text-left transition hover:bg-slate-50">
                          {checked ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />}
                          <span>
                            <span className={`block text-[13px] font-semibold ${checked ? "text-slate-400 line-through" : "text-slate-700"}`}>{p.title}</span>
                            <span className="block text-[11px] text-slate-400">{p.description}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {stage.resourceIds.map((id) => {
                      const r = resById(id);
                      return r ? (
                        <a key={id} href={r.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-600 hover:bg-indigo-100">
                          {r.title.length > 34 ? r.title.slice(0, 34) + "…" : r.title} <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : null;
                    })}
                  </div>
                </div>
              </div>
              <div className="mt-4 rounded-xl bg-emerald-50 px-4 py-2.5 text-[12px] text-emerald-700 ring-1 ring-emerald-100">
                <b>Milestone:</b> {stage.milestone}
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === "Skills" && (
        <Card className="p-6">
          <SectionTitle title="Required skills" sub={rec ? "Compared against your assessment (with ontology transfer credit)" : "Take the assessment to see your coverage"} />
          <div className="space-y-3">
            {[...career.skills].sort((a, b) => b.importance - a.importance).map((s) => {
              const detail = rec?.requiredSkills.find((d) => d.key === s.key);
              return (
                <div key={s.key} className="flex flex-wrap items-center gap-3">
                  <span className="w-52 text-[13px] font-medium text-slate-700">{skillNames[s.key] ?? s.key}</span>
                  <span className="flex w-20 gap-0.5">{[1, 2, 3, 4, 5].map((n) => <span key={n} className={`h-1.5 w-3 rounded-full ${n <= s.importance ? "bg-indigo-400" : "bg-slate-100"}`} />)}</span>
                  <span className="w-28 text-[11px] text-slate-400">target {SKILL_LEVELS[s.expected]}</span>
                  {detail ? (
                    <>
                      <div className="min-w-24 flex-1"><Progress value={detail.coverage * 100} tone={detail.coverage >= 0.7 ? "emerald" : detail.coverage >= 0.4 ? "amber" : "rose"} /></div>
                      <span className="w-24 text-right text-[11px] font-semibold text-slate-500">{Math.round(detail.coverage * 100)}% covered</span>
                    </>
                  ) : <span className="flex-1 text-[11px] text-slate-300">—</span>}
                </div>
              );
            })}
          </div>
          {rec && rec.missingSkills.length > 0 && (
            <div className="mt-5 rounded-xl bg-amber-50 p-4 text-[12px] text-amber-700 ring-1 ring-amber-100">
              <div className="flex items-center gap-1.5 font-bold"><Target className="h-4 w-4" />Focus next</div>
              <p className="mt-1">{rec.missingSkills.slice(0, 4).map((m) => `${m.name} (you: ${SKILL_LEVELS[m.have]}, target: ${SKILL_LEVELS[m.expected]})`).join(" · ")}</p>
            </div>
          )}
        </Card>
      )}

      {tab === "Resources" && (
        <div className="grid gap-4 sm:grid-cols-2">
          {resources.map((r) => (
            <Card key={r.id} className="flex flex-col p-5">
              <div className="flex items-center gap-2">
                <Badge tone={r.free ? "emerald" : "amber"}>{r.free ? "Free" : "Paid"}</Badge>
                <Badge>{r.type}</Badge>
                <Badge tone="indigo">{r.level}</Badge>
              </div>
              <h3 className="mt-2 text-[14px] font-bold text-slate-900">{r.title}</h3>
              <p className="mt-1 flex-1 text-[12px] text-slate-500">{r.description}</p>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-400">{r.provider}</span>
                <a href={r.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[12px] font-bold text-indigo-600 hover:underline">Open <ExternalLink className="h-3 w-3" /></a>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
