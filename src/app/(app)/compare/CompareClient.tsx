"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { GitCompareArrows, Plus, X } from "lucide-react";
import { Card, Badge, ScoreRing, SectionTitle, EmptyState } from "@/components/ui";
import { RadarSkills, ScoreBars } from "@/components/charts";
import type { CareerRec } from "@/lib/ai/engine";

interface CompareCareer {
  slug: string; title: string; category: string; salaryMin: number; salaryMax: number;
  demand: string; educationYears: number; environments: string[]; skills: string[];
}

export function CompareClient({ careers, recs, defaults }: { careers: CompareCareer[]; recs: CareerRec[]; defaults: string[] }) {
  const [selected, setSelected] = useState<string[]>(defaults.length ? defaults : [careers[0]?.slug].filter(Boolean));
  const recMap = useMemo(() => Object.fromEntries(recs.map((r) => [r.slug, r])), [recs]);
  const chosen = selected.map((s) => careers.find((c) => c.slug === s)).filter((c): c is CompareCareer => !!c);

  const toggle = (slug: string) => {
    setSelected((cur) => cur.includes(slug) ? cur.filter((s) => s !== slug) : cur.length >= 3 ? cur : [...cur, slug]);
  };

  const overlap = chosen.length >= 2
    ? chosen[0].skills.filter((k) => chosen.slice(1).every((c) => c.skills.includes(k)))
    : [];

  const radar = chosen.length >= 2 && chosen.every((c) => recMap[c.slug]) ? {
    axes: ["Skill", "Interest", "Personality", "Academic", "Preference"],
    series: chosen.map((c) => {
      const r = recMap[c.slug];
      return { name: c.title, values: [r.subscores.skill, r.subscores.interest, r.subscores.personality, r.subscores.academic, r.subscores.preference] };
    }),
  } : null;

  return (
    <div className="space-y-6 fade-up">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Compare careers</h1>
        <p className="mt-1 text-[13px] text-slate-400">Pick up to 3 careers. Match scores appear once you&apos;ve generated recommendations.</p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {careers.map((c) => {
          const active = selected.includes(c.slug);
          return (
            <button key={c.slug} onClick={() => toggle(c.slug)}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-[12px] font-semibold transition ${active ? "bg-indigo-600 text-white" : "bg-white text-slate-500 ring-1 ring-slate-200 hover:bg-slate-50"}`}>
              {active ? <X className="h-3 w-3" /> : <Plus className="h-3 w-3" />}{c.title}
            </button>
          );
        })}
      </div>

      {chosen.length < 2 ? (
        <EmptyState icon={GitCompareArrows} title="Select at least two careers" detail="Use the chips above to build your comparison. Your top matches are preselected when available." />
      ) : (
        <>
          <Card className="overflow-x-auto scroll-slim p-6">
            <table className="w-full min-w-[560px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="pb-3 pr-4 font-bold">Dimension</th>
                  {chosen.map((c) => <th key={c.slug} className="pb-3 pr-4 font-bold text-slate-700">{c.title}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                <tr><td className="py-3 pr-4 font-medium text-slate-500">Your match</td>
                  {chosen.map((c) => <td key={c.slug} className="py-3 pr-4">{recMap[c.slug] ? <ScoreRing value={recMap[c.slug].score} size={56} stroke={5} /> : <span className="text-slate-300">—</span>}</td>)}</tr>
                <tr><td className="py-3 pr-4 font-medium text-slate-500">Category</td>
                  {chosen.map((c) => <td key={c.slug} className="py-3 pr-4"><Badge tone="indigo">{c.category}</Badge></td>)}</tr>
                <tr><td className="py-3 pr-4 font-medium text-slate-500">Salary (₹ LPA)</td>
                  {chosen.map((c) => <td key={c.slug} className="py-3 pr-4 font-bold text-slate-800">{c.salaryMin}–{c.salaryMax}</td>)}</tr>
                <tr><td className="py-3 pr-4 font-medium text-slate-500">Demand</td>
                  {chosen.map((c) => <td key={c.slug} className="py-3 pr-4">{c.demand}</td>)}</tr>
                <tr><td className="py-3 pr-4 font-medium text-slate-500">Study path</td>
                  {chosen.map((c) => <td key={c.slug} className="py-3 pr-4">~{c.educationYears} years</td>)}</tr>
                <tr><td className="py-3 pr-4 font-medium text-slate-500">Environments</td>
                  {chosen.map((c) => <td key={c.slug} className="py-3 pr-4 text-slate-500">{c.environments.join(", ")}</td>)}</tr>
                <tr><td className="py-3 pr-4 font-medium text-slate-500">Skill gaps (yours)</td>
                  {chosen.map((c) => <td key={c.slug} className="py-3 pr-4 text-slate-500">{recMap[c.slug] ? recMap[c.slug].missingSkills.length : "—"}</td>)}</tr>
                <tr><td className="py-3 pr-4 font-medium text-slate-500">Roadmap</td>
                  {chosen.map((c) => <td key={c.slug} className="py-3 pr-4"><Link className="font-semibold text-indigo-600 hover:underline" href={`/careers/${c.slug}`}>Open →</Link></td>)}</tr>
              </tbody>
            </table>
            {overlap.length > 0 && (
              <div className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-[12px] text-emerald-700 ring-1 ring-emerald-100">
                <b>Shared core skills ({overlap.length}):</b> {overlap.join(", ")} — switching between these paths later is cheaper than it looks.
              </div>
            )}
          </Card>

          <div className="grid gap-5 lg:grid-cols-2">
            {radar && (
              <Card className="p-6">
                <SectionTitle title="Fit profile overlay" sub="Your five evidence sub-scores per career" />
                <RadarSkills axes={radar.axes} series={radar.series} />
              </Card>
            )}
            {chosen.some((c) => recMap[c.slug]) && (
              <Card className="p-6">
                <SectionTitle title="Compatibility scores" />
                <ScoreBars data={chosen.filter((c) => recMap[c.slug]).map((c) => ({ label: c.title, score: recMap[c.slug].score }))} />
              </Card>
            )}
          </div>
        </>
      )}
    </div>
  );
}
