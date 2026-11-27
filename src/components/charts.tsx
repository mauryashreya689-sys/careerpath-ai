"use client";

import { ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, Radar, Legend, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, BarChart, Bar, Cell } from "recharts";

const PALETTE = ["#6366f1", "#a855f7", "#10b981", "#f59e0b"];

export function RadarSkills({ axes, series }: { axes: string[]; series: { name: string; values: number[] }[] }) {
  const data = axes.map((a, i) => {
    const row: Record<string, string | number> = { axis: a };
    for (const s of series) row[s.name] = Math.round(s.values[i] ?? 0);
    return row;
  });
  return (
    <ResponsiveContainer width="100%" height={280}>
      <RadarChart data={data} outerRadius="72%">
        <PolarGrid stroke="#e2e8f0" />
        <PolarAngleAxis dataKey="axis" tick={{ fontSize: 10, fill: "#64748b" }} />
        {series.map((s, i) => (
          <Radar key={s.name} name={s.name} dataKey={s.name} stroke={PALETTE[i % PALETTE.length]} fill={PALETTE[i % PALETTE.length]} fillOpacity={0.18} strokeWidth={2} />
        ))}
        <Legend wrapperStyle={{ fontSize: 11 }} />
        <Tooltip contentStyle={{ fontSize: 12, borderRadius: 12, border: "1px solid #e2e8f0" }} />
      </RadarChart>
    </ResponsiveContainer>
  );
}

export function FitnessLine({ history }: { history: number[] }) {
  const data = history.map((f, i) => ({ gen: i, fitness: +(f * 100).toFixed(1) }));
  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
        <CartesianGrid stroke="#eef0f6" vertical={false} />
        <XAxis dataKey="gen" tick={{ fontSize: 10, fill: "#94a3b8" }} />
        <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "#94a3b8" }} />
        <Tooltip contentStyle={{ fontSize: 12, borderRadius: 12, border: "1px solid #e2e8f0" }} formatter={(v) => [`${v}%`, "fitness"]} />
        <Line type="monotone" dataKey="fitness" stroke="#6366f1" strokeWidth={2.5} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function ScoreBars({ data }: { data: { label: string; score: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={Math.max(180, data.length * 44)}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 28, left: 8, bottom: 0 }}>
        <XAxis type="number" domain={[0, 100]} hide />
        <YAxis type="category" dataKey="label" width={150} tick={{ fontSize: 11, fill: "#475569" }} />
        <Tooltip contentStyle={{ fontSize: 12, borderRadius: 12, border: "1px solid #e2e8f0" }} formatter={(v) => [`${v}%`, "match"]} cursor={{ fill: "#f1f5f9" }} />
        <Bar dataKey="score" radius={[6, 6, 6, 6]} barSize={18} label={{ position: "right", fontSize: 11, fill: "#64748b", formatter: (v) => `${v}%` }}>
          {data.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} fillOpacity={0.85} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function DistributionBars({ data }: { data: { range: string; count: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
        <CartesianGrid stroke="#eef0f6" vertical={false} />
        <XAxis dataKey="range" tick={{ fontSize: 10, fill: "#94a3b8" }} />
        <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#94a3b8" }} />
        <Tooltip contentStyle={{ fontSize: 12, borderRadius: 12, border: "1px solid #e2e8f0" }} cursor={{ fill: "#f1f5f9" }} />
        <Bar dataKey="count" fill="#6366f1" radius={[6, 6, 0, 0]} barSize={30} />
      </BarChart>
    </ResponsiveContainer>
  );
}
