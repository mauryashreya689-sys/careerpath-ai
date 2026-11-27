"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, ArrowRight } from "lucide-react";
import { Badge, ScoreRing, Input } from "@/components/ui";

interface CareerLite {
  slug: string; title: string; category: string; summary: string;
  salaryMin: number; salaryMax: number; demand: string; educationYears: number; skillCount: number;
}

export function CareersClient({ careers, scores }: { careers: CareerLite[]; scores: Record<string, number> }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const categories = ["All", ...new Set(careers.map((c) => c.category))];
  const filtered = useMemo(() => careers.filter((c) =>
    (cat === "All" || c.category === cat) &&
    (q === "" || `${c.title} ${c.summary} ${c.category}`.toLowerCase().includes(q.toLowerCase())),
  ), [careers, q, cat]);

  return (
    <div className="space-y-6 fade-up">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Career library</h1>
        <p className="mt-1 text-[13px] text-slate-400">{careers.length} expert-profiled careers · salaries are indicative India entry-to-mid ranges (₹ LPA).</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-300" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search careers…" className="pl-9" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {categories.map((c) => (
            <button key={c} onClick={() => setCat(c)}
              className={`cursor-pointer rounded-full px-3 py-1.5 text-[12px] font-semibold transition ${cat === c ? "bg-indigo-600 text-white" : "bg-white text-slate-500 ring-1 ring-slate-200 hover:bg-slate-50"}`}>
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {filtered.map((c) => (
          <Link key={c.slug} href={`/careers/${c.slug}`} className="card group flex flex-col p-5 transition-all hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-lg">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Badge tone="indigo">{c.category}</Badge>
                <h3 className="mt-2 text-[15px] font-bold text-slate-900 group-hover:text-indigo-700">{c.title}</h3>
              </div>
              {scores[c.slug] !== undefined && <ScoreRing value={scores[c.slug]} size={52} stroke={5} />}
            </div>
            <p className="mt-2 flex-1 text-[12px] leading-relaxed text-slate-500">{c.summary}</p>
            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-400">
              <span className="font-semibold text-slate-600">₹{c.salaryMin}–{c.salaryMax} LPA</span>
              <span>{c.demand} demand</span>
              <span>{c.skillCount} skills</span>
              <ArrowRight className="h-3.5 w-3.5 text-slate-300 group-hover:text-indigo-500" />
            </div>
          </Link>
        ))}
      </div>
      {!filtered.length && <p className="py-10 text-center text-sm text-slate-400">No careers match your search.</p>}
    </div>
  );
}
