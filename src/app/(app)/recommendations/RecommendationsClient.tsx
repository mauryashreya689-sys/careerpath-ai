"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ChevronDown, Map, GitCompareArrows, CheckCircle2, AlertTriangle, Search, Scale, ShieldCheck, Clock, Zap, Sparkles } from "lucide-react";
import { Card, Badge, Button, ScoreRing, Progress, SectionTitle, EmptyState } from "@/components/ui";
import type { RecommendationPayload, CareerRec } from "@/lib/ai/engine";
import { SKILL_LEVELS } from "@/lib/knowledge/types";

function RecCard({ rec, defaultOpen }: { rec: CareerRec; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(!!defaultOpen);
  return (
    <Card className="overflow-hidden">
      <button onClick={() => setOpen(!open)} className="flex w-full cursor-pointer items-center gap-4 p-5 text-left">
        <span className="text-lg font-extrabold text-slate-200">#{rec.rank}</span>
        <ScoreRing value={rec.score} size={70} stroke={7} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[15px] font-bold text-slate-900">{rec.title}</span>
            <Badge tone={rec.confidence === "confirmed" ? "emerald" : rec.confidence === "provisional" ? "amber" : "rose"}>
              {rec.confidence === "confirmed" ? <CheckCircle2 className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}{rec.confidence}
            </Badge>
            <Badge>{rec.category}</Badge>
          </div>
          <p className="mt-1 line-clamp-2 text-[12px] text-slate-400">{rec.reasons[0]}</p>
        </div>
        <div className="hidden text-right md:block">
          <div className="text-[13px] font-bold text-slate-700">₹{rec.salaryMin}–{rec.salaryMax} LPA</div>
          <div className="text-[11px] text-slate-400">{rec.demand} demand · ~{rec.educationYears}y</div>
        </div>
        <ChevronDown className={`h-5 w-5 shrink-0 text-slate-300 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="space-y-5 border-t border-slate-100 p-5 fade-up">
          <div>
            <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">Why this career</div>
            <ul className="space-y-1.5">
              {rec.reasons.map((r, i) => <li key={i} className="flex items-start gap-2 text-[13px] text-slate-600"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />{r}</li>)}
            </ul>
          </div>

          <div>
            <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">Score composition (8 signals × GA-tuned weights)</div>
            <div className="space-y-1.5">
              {rec.signals.map((s) => (
                <div key={s.name} className="flex items-center gap-3">
                  <span className="w-44 shrink-0 text-[12px] text-slate-500">{s.name}</span>
                  <div className="h-1.5 flex-1 rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500" style={{ width: `${s.value * 100}%` }} /></div>
                  <span className="w-10 text-right text-[11px] font-semibold text-slate-600">{Math.round(s.value * 100)}%</span>
                  <span className="w-14 text-right text-[11px] text-slate-400">× {s.weight.toFixed(2)}</span>
                  <span className="w-14 text-right text-[11px] font-bold text-indigo-600">{(s.value * s.weight * 100).toFixed(1)} pts</span>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-slate-400">Naive Bayes posterior {Math.round(rec.bayesProbability * 100)}% · fuzzy suitability {Math.round(rec.fuzzyScore * 100)}% · neural confidence {Math.round(rec.nnConfidence * 100)}% · final calibrated with γ=1.6 (monotone, ranking preserved).</p>
          </div>

          {rec.firedRules.length > 0 && (
            <div>
              <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">Expert rules fired</div>
              <div className="space-y-1.5">
                {rec.firedRules.map((r) => (
                  <div key={r.id} className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2 text-[12px] text-slate-600">
                    <Badge tone={r.delta > 0 ? "indigo" : "rose"}>{r.id}</Badge>
                    <span className="flex-1">{r.message}</span>
                    <span className={`font-bold ${r.delta > 0 ? "text-emerald-600" : "text-rose-500"}`}>{r.delta > 0 ? "+" : ""}{(r.delta * 100).toFixed(0)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-5 lg:grid-cols-2">
            <div>
              <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">Required skills vs you</div>
              <div className="space-y-2">
                {[...rec.requiredSkills].sort((a, b) => b.importance - a.importance).map((s) => (
                  <div key={s.key}>
                    <div className="flex justify-between text-[12px]">
                      <span className="font-medium text-slate-600">{s.name} <span className="text-slate-300">· imp {s.importance}/5</span></span>
                      <span className="text-slate-400">{s.assessed ? `${SKILL_LEVELS[s.have]} → ${SKILL_LEVELS[s.expected]}` : "not assessed"}</span>
                    </div>
                    <Progress value={s.coverage * 100} tone={s.coverage >= 0.7 ? "emerald" : s.coverage >= 0.4 ? "amber" : "rose"} className="mt-1" />
                  </div>
                ))}
              </div>
            </div>
            <div className="space-y-4">
              {rec.missingSkills.length > 0 && (
                <div>
                  <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">Missing skills (priority order)</div>
                  <div className="flex flex-wrap gap-1.5">
                    {rec.missingSkills.map((m) => <Badge key={m.key} tone="amber">{m.name} → L{m.expected}</Badge>)}
                  </div>
                </div>
              )}
              {rec.learningPlan && rec.learningPlan.order.length > 0 && (
                <div className="rounded-xl bg-indigo-50/60 p-4 ring-1 ring-indigo-100">
                  <div className="flex items-center gap-1.5 text-[12px] font-bold text-indigo-700"><Zap className="h-3.5 w-3.5" />{rec.learningPlan.algorithm} learning plan</div>
                  <div className="mt-2 flex flex-wrap items-center gap-1 text-[11px] font-medium text-slate-600">
                    {rec.learningPlan.order.map((k, i) => (
                      <span key={k} className="flex items-center gap-1">
                        <span className="rounded-md bg-white px-2 py-0.5 ring-1 ring-indigo-100">{k}</span>
                        {i < rec.learningPlan!.order.length - 1 && <span className="text-indigo-300">→</span>}
                      </span>
                    ))}
                  </div>
                  <div className="mt-2 flex items-center gap-3 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />~{rec.learningPlan.hours}h</span>
                    <span>{Math.round(rec.learningPlan.savings * 100)}% saved via synergy ordering</span>
                    <span>{rec.learningPlan.expanded} states expanded</span>
                  </div>
                </div>
              )}
              {rec.missingData.length > 0 && (
                <div className="rounded-xl bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-700 ring-1 ring-amber-100">
                  <span className="font-bold">Provisional (rough-set boundary):</span> {rec.missingData.join("; ")}. Complete these to confirm the match.
                </div>
              )}
            </div>
          </div>

          <div className="flex gap-2">
            <Link href={`/careers/${rec.slug}`}><Button size="sm"><Map className="h-3.5 w-3.5" />Full roadmap</Button></Link>
            <Link href="/compare"><Button variant="secondary" size="sm"><GitCompareArrows className="h-3.5 w-3.5" />Compare</Button></Link>
          </div>
        </div>
      )}
    </Card>
  );
}

export function RecommendationsClient({ payload }: { payload?: RecommendationPayload | null }) {
  const [serverPayload, setServerPayload] = useState<RecommendationPayload | null>(payload ?? null);
  useEffect(() => {
    if (!serverPayload) {
      try {
        const raw = sessionStorage.getItem("guest_payload");
        if (raw) setServerPayload(JSON.parse(raw));
      } catch { /* ignore malformed guest payload */ }
    }
  }, [serverPayload]);
  const effective = serverPayload;
  if (!effective) {
    return (
      <div className="py-10 fade-up">
        <EmptyState icon={Sparkles} title="No analysis yet"
          detail="Complete the assessment and the engine will rank 12 careers with transparent, evidence-backed compatibility scores."
          action={<Link href="/assessment"><Button>Start assessment</Button></Link>} />
      </div>
    );
  }
  const p = effective;
  return (
    <div className="space-y-6 fade-up">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Your career recommendations</h1>
          <p className="mt-1 text-[13px] text-slate-400">Generated {new Date(p.generatedAt).toLocaleString()} · profile {p.completeness}% complete</p>
        </div>
        <div className="flex gap-1.5">
          {p.models.w2v && <Badge tone="violet">Word2Vec</Badge>}
          {p.models.nb && <Badge tone="indigo">Naive Bayes</Badge>}
          {p.models.nn && <Badge tone="indigo">Neural net</Badge>}
          {p.models.ga && <Badge tone="emerald">GA weights{p.gaFitness ? ` · ${Math.round(p.gaFitness * 100)}%` : ""}</Badge>}
        </div>
      </div>

      <Card className="p-5">
        <div className="grid gap-5 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-1.5 text-[12px] font-bold text-slate-700"><Search className="h-3.5 w-3.5 text-indigo-500" />Heuristic career search</div>
            <p className="mt-1 text-[12px] text-slate-500">{p.searchStats.evaluated}/{p.searchStats.total} careers fully evaluated; {p.searchStats.pruned.length} pruned by admissible upper bounds.</p>
            <p className="mt-1 text-[11px] text-slate-400">Expansion order: {p.searchStats.order.slice(0, 4).join(" → ")}…</p>
          </div>
          <div>
            <div className="flex items-center gap-1.5 text-[12px] font-bold text-slate-700"><Scale className="h-3.5 w-3.5 text-indigo-500" />Blending weights (GA-optimized)</div>
            <div className="mt-1.5 space-y-1">
              {p.weightsUsed.map((w) => (
                <div key={w.name} className="flex items-center gap-2 text-[11px] text-slate-500">
                  <span className="w-36 truncate">{w.name}</span>
                  <div className="h-1 flex-1 rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-400" style={{ width: `${w.weight * 200}%` }} /></div>
                  <span className="w-8 text-right font-semibold">{(w.weight * 100).toFixed(0)}%</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <div className="flex items-center gap-1.5 text-[12px] font-bold text-slate-700"><ShieldCheck className="h-3.5 w-3.5 text-indigo-500" />Rough-set confidence</div>
            <p className="mt-1 text-[12px] text-slate-500">Lower approximation (certain): <b>{p.roughSets.lower.length}</b> · Upper (possible): <b>{p.roughSets.upper.length}</b> · Boundary (provisional): <b>{p.roughSets.boundary.length}</b>.</p>
            <p className="mt-1 text-[11px] text-slate-400">Incomplete sections never invent data — they widen the boundary region instead.</p>
          </div>
        </div>
      </Card>

      <div className="space-y-4">
        {p.top5.map((r, i) => <RecCard key={r.slug} rec={r} defaultOpen={i === 0} />)}
      </div>

      {p.alternatives.length > 0 && (
        <div>
          <SectionTitle title="Alternative paths" sub="Ranks 6–8 — solid backups with transferable skills" />
          <div className="grid gap-4 sm:grid-cols-3">
            {p.alternatives.map((r) => (
              <Link key={r.slug} href={`/careers/${r.slug}`} className="card group flex items-center gap-3 p-4 transition hover:border-indigo-200">
                <ScoreRing value={r.score} size={54} stroke={5} />
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-bold text-slate-800 group-hover:text-indigo-700">{r.title}</div>
                  <div className="text-[11px] text-slate-400">{r.category} · ₹{r.salaryMin}–{r.salaryMax} LPA</div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
