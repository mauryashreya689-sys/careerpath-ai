"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Sparkles, ClipboardList, Target, CheckCircle2, ArrowRight, MessageSquareText, GitCompareArrows, Star, TrendingUp, AlertTriangle, Lightbulb } from "lucide-react";
import { Card, Badge, Button, ScoreRing, Progress, Stat, SectionTitle, EmptyState } from "@/components/ui";
import { RadarSkills } from "@/components/charts";
import type { RecommendationPayload } from "@/lib/ai/engine";
import { SKILL_MAP } from "@/lib/knowledge/skills";

export function DashboardClient({ userName, payload, completeness, progress, careerMeta }: {
  userName: string;
  payload: RecommendationPayload | null;
  completeness: number;
  progress: Record<string, string[]>;
  careerMeta: { slug: string; title: string; items: number }[];
}) {
  const [trackSlug, setTrackSlug] = useState(payload?.top5[0]?.slug ?? careerMeta[0]?.slug ?? "");
  const [rating, setRating] = useState(0);
  const [fbState, setFbState] = useState<"idle" | "sending" | "done">("idle");

  const totalDone = Object.values(progress).reduce((s, a) => s + a.length, 0);
  const track = careerMeta.find((c) => c.slug === trackSlug);
  const trackDone = (progress[trackSlug] ?? []).length;
  const trackPct = track && track.items ? Math.round((trackDone / track.items) * 100) : 0;

  const radar = useMemo(() => {
    const top = payload?.top5[0];
    if (!top) return null;
    const skills = [...top.requiredSkills].sort((a, b) => b.importance - a.importance).slice(0, 6);
    return {
      axes: skills.map((s) => s.name),
      series: [
        { name: "You", values: skills.map((s) => (s.have / 5) * 100) },
        { name: `${top.title} target`, values: skills.map((s) => (s.expected / 5) * 100) },
      ],
    };
  }, [payload]);

  const sendFeedback = async () => {
    if (!rating || !payload) return;
    setFbState("sending");
    await fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ careerSlug: payload.top5[0].slug, rating }) });
    setFbState("done");
  };

  return (
    <div className="space-y-6 fade-up">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Welcome back, {userName.split(" ")[0]} 👋</h1>
          <p className="mt-1 text-[13px] text-slate-400">Your career command center — evidence, gaps and next steps.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/assessment"><Button variant="secondary"><ClipboardList className="h-4 w-4" />{payload ? "Retake assessment" : "Start assessment"}</Button></Link>
          <Link href="/chat"><Button><MessageSquareText className="h-4 w-4" />Ask the coach</Button></Link>
        </div>
      </div>

      {!payload ? (
        <EmptyState
          icon={Sparkles}
          title="No recommendations yet"
          detail="Complete the interactive assessment (academics, skills, interests, personality, preferences) and the engine will generate your top-5 careers with full evidence in seconds."
          action={<Link href="/assessment"><Button size="lg">Begin assessment <ArrowRight className="h-4 w-4" /></Button></Link>}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat icon={Sparkles} label="Top match" value={`${payload.top5[0].score}%`} sub={payload.top5[0].title} />
            <Stat icon={CheckCircle2} label="Profile complete" value={`${completeness}%`} sub={completeness < 100 ? "Finish to confirm provisional matches" : "All sections captured"} tone="emerald" />
            <Stat icon={Target} label="Skills assessed" value={`${payload.profileSummary.assessedSkills}`} sub={`${payload.skillAnalysis.strengths.length} strengths identified`} tone="violet" />
            <Stat icon={TrendingUp} label="Roadmap items done" value={`${totalDone}`} sub={`${Object.keys(progress).length} career track(s) started`} tone="amber" />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <Card className="p-6">
                <SectionTitle title="Top recommended careers" sub={`Generated ${new Date(payload.generatedAt).toLocaleString()} · ${payload.searchStats.evaluated}/${payload.searchStats.total} careers fully evaluated`}
                  right={<Link href="/recommendations" className="text-[12px] font-semibold text-indigo-600 hover:underline">Full analysis →</Link>} />
                <div className="space-y-3">
                  {payload.top5.map((r) => (
                    <Link key={r.slug} href={`/careers/${r.slug}`} className="group flex items-center gap-4 rounded-xl border border-slate-100 p-3.5 transition hover:border-indigo-200 hover:bg-indigo-50/40">
                      <span className="w-5 text-center text-sm font-extrabold text-slate-300">{r.rank}</span>
                      <ScoreRing value={r.score} size={62} stroke={6} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[14px] font-bold text-slate-900 group-hover:text-indigo-700">{r.title}</span>
                          <Badge tone={r.confidence === "confirmed" ? "emerald" : r.confidence === "provisional" ? "amber" : "rose"}>{r.confidence}</Badge>
                          <Badge>{r.demand} demand</Badge>
                        </div>
                        <p className="mt-0.5 line-clamp-1 text-[12px] text-slate-400">{r.reasons[0]}</p>
                      </div>
                      <div className="hidden text-right sm:block">
                        <div className="text-[12px] font-bold text-slate-700">₹{r.salaryMin}–{r.salaryMax} LPA</div>
                        <div className="text-[10px] text-slate-400">~{r.educationYears}y study</div>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-slate-300 group-hover:text-indigo-500" />
                    </Link>
                  ))}
                </div>
              </Card>

              {radar && (
                <Card className="p-6">
                  <SectionTitle title="You vs your top career" sub="Skill levels (0–5 scale) against importance-ranked requirements" />
                  <RadarSkills axes={radar.axes} series={radar.series} />
                </Card>
              )}

              <Card className="p-6">
                <SectionTitle title="Personalized suggestions" sub="Generated from your gaps, strengths and rough-set confidence" />
                <div className="grid gap-3 sm:grid-cols-2">
                  {payload.suggestions.map((s, i) => (
                    <div key={i} className="rounded-xl bg-gradient-to-br from-slate-50 to-indigo-50/40 p-4 ring-1 ring-slate-100">
                      <div className="flex items-center gap-2 text-[13px] font-bold text-slate-800"><Lightbulb className="h-4 w-4 text-amber-500" />{s.title}</div>
                      <p className="mt-1.5 text-[12px] leading-relaxed text-slate-500">{s.detail}</p>
                      {s.href && <Link href={s.href} className="mt-2 inline-block text-[12px] font-semibold text-indigo-600 hover:underline">Go →</Link>}
                    </div>
                  ))}
                </div>
              </Card>
            </div>

            <div className="space-y-6">
              <Card className="p-6">
                <SectionTitle title="Skill strengths" />
                <div className="space-y-3">
                  {payload.skillAnalysis.strengths.slice(0, 6).map((s) => (
                    <div key={s.key}>
                      <div className="mb-1 flex justify-between text-[12px] font-medium"><span className="text-slate-600">{s.name}</span><span className="text-slate-400">L{s.level}/5</span></div>
                      <Progress value={(s.level / 5) * 100} tone="emerald" />
                    </div>
                  ))}
                  {!payload.skillAnalysis.strengths.length && <p className="text-[12px] text-slate-400">Rate more skills to reveal strengths.</p>}
                </div>
              </Card>

              <Card className="p-6">
                <SectionTitle title="Priority skill gaps" sub="Importance-weighted across your top 5" />
                <div className="space-y-3">
                  {payload.skillAnalysis.gaps.slice(0, 6).map((g) => (
                    <div key={g.key}>
                      <div className="mb-1 flex justify-between text-[12px] font-medium"><span className="text-slate-600">{g.name}</span><span className="text-slate-400">{g.careerCount} careers</span></div>
                      <Progress value={Math.min(100, g.weight * 22)} tone="amber" />
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-6">
                <SectionTitle title="Learning progress" />
                <select value={trackSlug} onChange={(e) => setTrackSlug(e.target.value)} className="mb-3 w-full rounded-xl border border-slate-200 px-3 py-2 text-[13px] outline-none focus:border-indigo-400">
                  {careerMeta.filter((c) => payload.top5.some((t) => t.slug === c.slug) || (progress[c.slug]?.length ?? 0) > 0).map((c) => (
                    <option key={c.slug} value={c.slug}>{c.title}</option>
                  ))}
                </select>
                <div className="flex items-center justify-between text-[12px] font-medium text-slate-500">
                  <span>{trackDone}/{track?.items ?? 0} items</span><span>{trackPct}%</span>
                </div>
                <Progress value={trackPct} className="mt-2" />
                <Link href={`/careers/${trackSlug}`} className="mt-3 inline-flex items-center gap-1 text-[12px] font-semibold text-indigo-600 hover:underline">
                  Open roadmap <ArrowRight className="h-3 w-3" />
                </Link>
              </Card>

              <Card className="p-6">
                <div className="flex items-center gap-2 text-[13px] font-bold text-slate-800"><GitCompareArrows className="h-4 w-4 text-indigo-500" />Not sure between two?</div>
                <p className="mt-1 text-[12px] text-slate-400">Compare careers side-by-side with radar overlays.</p>
                <Link href="/compare"><Button variant="secondary" size="sm" className="mt-3">Compare careers</Button></Link>
              </Card>

              <Card className="p-6">
                <div className="text-[13px] font-bold text-slate-800">How useful is your top match?</div>
                {fbState === "done" ? (
                  <p className="mt-2 flex items-center gap-1.5 text-[12px] font-medium text-emerald-600"><CheckCircle2 className="h-4 w-4" />Thanks — feedback recorded.</p>
                ) : (
                  <>
                    <div className="mt-2 flex gap-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button key={n} onClick={() => setRating(n)} className="cursor-pointer p-0.5">
                          <Star className={`h-6 w-6 ${n <= rating ? "fill-amber-400 text-amber-400" : "text-slate-200"}`} />
                        </button>
                      ))}
                    </div>
                    <Button size="sm" className="mt-3" disabled={!rating} loading={fbState === "sending"} onClick={sendFeedback}>Submit feedback</Button>
                  </>
                )}
              </Card>

              {payload.roughSets.boundary.length > 0 && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-[12px] leading-relaxed text-amber-700">
                  <div className="flex items-center gap-1.5 font-bold"><AlertTriangle className="h-4 w-4" />Rough-set boundary</div>
                  {payload.roughSets.boundary.length} career matches are provisional because parts of your profile are missing. Complete the assessment to move them into the confirmed (lower approximation) set.
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
