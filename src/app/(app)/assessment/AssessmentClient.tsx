"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Wrench, Heart, Brain, SlidersHorizontal, ArrowLeft, ArrowRight, Sparkles, Check } from "lucide-react";
import { Button, Card, Input, Select, Textarea, Progress, Badge } from "@/components/ui";
import { SUBJECTS, SUBJECT_LABELS, RIASEC, TRAITS, PRIORITIES, PRIORITY_LABELS, ENVIRONMENTS, DOMAINS, SKILL_LEVELS, type ProfileData, type RiasecKey, type TraitKey, type SubjectKey } from "@/lib/knowledge/types";
import { SKILLS, ASSESSED_SKILLS, SKILL_MAP } from "@/lib/knowledge/skills";

const RIASEC_ITEMS: { dim: RiasecKey; text: string }[] = [
  { dim: "R", text: "I enjoy building, assembling or repairing physical things." },
  { dim: "R", text: "I like working with tools, machines or hardware." },
  { dim: "I", text: "I like solving mathematical or scientific puzzles." },
  { dim: "I", text: "I enjoy investigating how things work and analyzing data." },
  { dim: "A", text: "I enjoy designing, drawing, writing or making music." },
  { dim: "A", text: "I like expressing original ideas without strict rules." },
  { dim: "S", text: "I like helping, teaching or mentoring other people." },
  { dim: "S", text: "I enjoy teamwork and understanding people's feelings." },
  { dim: "E", text: "I like leading groups and persuading people." },
  { dim: "E", text: "I enjoy setting ambitious goals and taking charge." },
  { dim: "C", text: "I like organizing information and following clear procedures." },
  { dim: "C", text: "I enjoy working with numbers, records and structured plans." },
];

const TRAIT_ITEMS: { trait: TraitKey; text: string; reversed?: boolean }[] = [
  { trait: "analytical", text: "I break problems into logical steps before acting." },
  { trait: "analytical", text: "I prefer going with my gut over analyzing details.", reversed: true },
  { trait: "creative", text: "I often come up with unusual ideas or designs." },
  { trait: "creative", text: "I prefer proven routines over experimenting.", reversed: true },
  { trait: "social", text: "I gain energy from working closely with people." },
  { trait: "social", text: "I do my best work completely alone.", reversed: true },
  { trait: "leadership", text: "I naturally take charge in group projects." },
  { trait: "leadership", text: "I avoid making decisions on behalf of others.", reversed: true },
  { trait: "resilience", text: "I stay calm and persistent when things go wrong." },
  { trait: "resilience", text: "Setbacks make me want to give up.", reversed: true },
];

const LIKERT = ["Strongly disagree", "Disagree", "Neutral", "Agree", "Strongly agree"];
const STEPS = [
  { key: "academics", title: "Academics", icon: BookOpen, desc: "Your academic performance anchors the evidence." },
  { key: "skills", title: "Skills", icon: Wrench, desc: "Rate yourself honestly — gaps become your roadmap." },
  { key: "interests", title: "Interests", icon: Heart, desc: "RIASEC inventory + free text analyzed with NLP." },
  { key: "personality", title: "Personality", icon: Brain, desc: "Five work traits, two statements each." },
  { key: "preferences", title: "Preferences", icon: SlidersHorizontal, desc: "What you want from your work life." },
];

function Likert({ value, onChange }: { value?: number; onChange: (v: number) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" onClick={() => onChange(n)} title={LIKERT[n - 1]}
          className={`h-8 min-w-8 cursor-pointer rounded-lg px-2 text-[12px] font-semibold transition ${value === n ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/30" : "bg-slate-100 text-slate-500 hover:bg-slate-200"}`}>
          {n}
        </button>
      ))}
    </div>
  );
}

export function AssessmentClient({ initial }: { initial?: ProfileData }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [profile, setProfile] = useState<ProfileData>(initial ?? {});
  const [riAnswers, setRiAnswers] = useState<Record<number, number>>({});
  const [trAnswers, setTrAnswers] = useState<Record<number, number>>({});
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  const subjects = profile.academics?.subjects ?? {};
  const skills = profile.skills ?? {};
  const ratedCount = Object.keys(skills).length;

  const categories = useMemo(() => {
    const cats = new Map<string, string[]>();
    for (const key of ASSESSED_SKILLS) {
      const cat = SKILL_MAP[key]?.category ?? "Other";
      cats.set(cat, [...(cats.get(cat) ?? []), key]);
    }
    return [...cats.entries()];
  }, []);

  const setSubject = (k: SubjectKey, v: number | undefined) => {
    const next = { ...subjects };
    if (v === undefined) delete next[k]; else next[k] = v;
    setProfile({ ...profile, academics: { ...profile.academics, subjects: next } });
  };

  const setInterestAnswer = (i: number, v: number) => {
    const next = { ...riAnswers, [i]: v };
    setRiAnswers(next);
    const riasec: Partial<Record<RiasecKey, number>> = {};
    for (const dim of RIASEC) {
      const idxs = RIASEC_ITEMS.map((it, j) => (it.dim === dim ? j : -1)).filter((j) => j >= 0);
      const vals = idxs.map((j) => next[j]).filter((x) => x !== undefined);
      if (vals.length) riasec[dim] = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
    }
    setProfile((p) => ({ ...p, interests: { ...p.interests, riasec } }));
  };

  const setTraitAnswer = (i: number, v: number) => {
    const next = { ...trAnswers, [i]: v };
    setTrAnswers(next);
    const personality: Partial<Record<TraitKey, number>> = {};
    for (const trait of TRAITS) {
      const idxs = TRAIT_ITEMS.map((it, j) => (it.trait === trait ? j : -1)).filter((j) => j >= 0);
      const vals = idxs.map((j) => next[j] !== undefined ? (TRAIT_ITEMS[j].reversed ? 6 - next[j] : next[j]) : undefined).filter((x): x is number => x !== undefined);
      if (vals.length) personality[trait] = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
    }
    setProfile((p) => ({ ...p, personality }));
  };

  const saveDraft = (p: ProfileData) => {
    fetch("/api/profile", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(p) }).catch(() => {});
  };

  const goto = (next: number) => {
    saveDraft(profile);
    setError("");
    setStep(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const generate = async () => {
    setGenerating(true);
    setError("");
    try {
      const res = await fetch("/api/assessment", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(profile) });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "Failed to generate recommendations."); setGenerating(false); return; }
      sessionStorage.setItem("guest_payload", JSON.stringify(data.payload));
      router.push("/recommendations");
      router.refresh();
    } catch {
      setError("Network error — please try again.");
      setGenerating(false);
    }
  };

  const stepValid = [
    Object.keys(subjects).length >= 2,
    ratedCount >= 5,
    Object.keys(profile.interests?.riasec ?? {}).length >= 4,
    Object.keys(profile.personality ?? {}).length >= 3,
    true,
  ];
  const hints = [
    "Add at least 2 subjects you've studied.",
    "Rate at least 5 skills (rate more for sharper results).",
    "Answer at least 8 interest statements (4 dimensions).",
    "Answer at least 6 personality statements.",
    "",
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6 fade-up">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Career assessment</h1>
        <p className="mt-1 text-[13px] text-slate-400">~10 minutes · drafts save automatically · skipped sections lower confidence honestly (rough sets), never fabricate data.</p>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto scroll-slim pb-1">
        {STEPS.map((s, i) => {
          const Icon = s.icon;
          const done = i < step;
          return (
            <button key={s.key} onClick={() => goto(i)}
              className={`flex shrink-0 cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-[12px] font-semibold transition ${i === step ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/30" : done ? "bg-emerald-50 text-emerald-600" : "bg-white text-slate-400 ring-1 ring-slate-200"}`}>
              {done ? <Check className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
              {s.title}
            </button>
          );
        })}
      </div>
      <Progress value={((step + 1) / STEPS.length) * 100} />

      <Card className="p-6">
        <div className="mb-5">
          <h2 className="text-lg font-bold text-slate-900">{STEPS[step].title}</h2>
          <p className="text-[12px] text-slate-400">{STEPS[step].desc}</p>
        </div>

        {step === 0 && (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-600">Current level</span>
                <Select value={profile.academics?.gradeLevel ?? ""} onChange={(e) => setProfile({ ...profile, academics: { ...profile.academics, gradeLevel: e.target.value || undefined } })}>
                  <option value="">Select…</option><option value="high-school">High school (11th–12th)</option><option value="undergraduate">Undergraduate</option><option value="postgraduate">Postgraduate</option>
                </Select>
              </label>
              <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-600">Stream</span>
                <Select value={profile.academics?.stream ?? ""} onChange={(e) => setProfile({ ...profile, academics: { ...profile.academics, stream: e.target.value || undefined } })}>
                  <option value="">Select…</option><option value="science-pcm">Science (PCM)</option><option value="science-pcb">Science (PCB)</option><option value="commerce">Commerce</option><option value="arts">Arts / Humanities</option><option value="other">Other</option>
                </Select>
              </label>
              <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-600">Institution (optional)</span>
                <Input value={profile.academics?.institution ?? ""} onChange={(e) => setProfile({ ...profile, academics: { ...profile.academics, institution: e.target.value } })} placeholder="Your school / college" />
              </label>
              <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-600">Expected graduation</span>
                <Input type="number" min={2000} max={2035} value={profile.academics?.graduationYear ?? ""} onChange={(e) => setProfile({ ...profile, academics: { ...profile.academics, graduationYear: e.target.value ? Number(e.target.value) : undefined } })} placeholder="2027" />
              </label>
            </div>
            <div>
              <div className="mb-2 text-xs font-semibold text-slate-600">Subject scores (0–100) — check the subjects you&apos;ve studied</div>
              <div className="space-y-2.5">
                {SUBJECTS.map((k) => {
                  const enabled = subjects[k] !== undefined;
                  return (
                    <div key={k} className="flex items-center gap-3">
                      <input type="checkbox" checked={enabled} onChange={(e) => setSubject(k, e.target.checked ? 70 : undefined)} className="h-4 w-4 accent-indigo-600" />
                      <span className={`w-44 text-[13px] ${enabled ? "font-medium text-slate-700" : "text-slate-300"}`}>{SUBJECT_LABELS[k]}</span>
                      <input type="range" min={0} max={100} disabled={!enabled} value={subjects[k] ?? 70}
                        onChange={(e) => setSubject(k, Number(e.target.value))}
                        className="flex-1 disabled:opacity-30" style={{ ["--fill" as string]: `${subjects[k] ?? 70}%` }} />
                      <span className={`w-9 text-right text-[13px] font-bold ${enabled ? "text-indigo-600" : "text-slate-300"}`}>{enabled ? subjects[k] : "—"}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <Badge tone="indigo">{ratedCount}/{ASSESSED_SKILLS.length} rated</Badge>
              <span className="text-[11px] text-slate-400">0 = none · 5 = expert</span>
            </div>
            {categories.map(([cat, keys]) => (
              <div key={cat}>
                <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">{cat}</div>
                <div className="space-y-2">
                  {keys.map((key) => (
                    <div key={key} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50/70 px-3 py-2">
                      <span className="text-[13px] font-medium text-slate-700">{SKILL_MAP[key]?.name ?? key}</span>
                      <div className="flex gap-1">
                        {[0, 1, 2, 3, 4, 5].map((n) => (
                          <button key={n} type="button" title={SKILL_LEVELS[n]}
                            onClick={() => setProfile({ ...profile, skills: { ...skills, [key]: n } })}
                            className={`h-7 w-7 cursor-pointer rounded-lg text-[11px] font-bold transition ${skills[key] === n ? "bg-indigo-600 text-white" : "bg-white text-slate-400 ring-1 ring-slate-200 hover:bg-slate-100"}`}>
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div className="space-y-3">
              {RIASEC_ITEMS.map((item, i) => (
                <div key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50/70 px-3.5 py-2.5">
                  <span className="max-w-md text-[13px] text-slate-700">{item.text}</span>
                  <Likert value={riAnswers[i]} onChange={(v) => setInterestAnswer(i, v)} />
                </div>
              ))}
            </div>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-600">In your own words: what excites you? (analyzed with TF-IDF + Word2Vec)</span>
              <Textarea rows={3} maxLength={1200} value={profile.interests?.text ?? ""}
                onChange={(e) => setProfile({ ...profile, interests: { ...profile.interests, text: e.target.value } })}
                placeholder="e.g. I love programming and finding patterns in data. Building things that think excites me…" />
              <span className="mt-1 block text-right text-[11px] text-slate-300">{(profile.interests?.text ?? "").length}/1200</span>
            </label>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3">
            {TRAIT_ITEMS.map((item, i) => (
              <div key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50/70 px-3.5 py-2.5">
                <span className="max-w-md text-[13px] text-slate-700">{item.text}</span>
                <Likert value={trAnswers[i]} onChange={(v) => setTraitAnswer(i, v)} />
              </div>
            ))}
            <p className="text-[11px] text-slate-400">1 = strongly disagree · 5 = strongly agree. Some items are reverse-scored.</p>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-6">
            <div>
              <div className="mb-2 text-xs font-semibold text-slate-600">What matters most? (1–5)</div>
              <div className="space-y-2.5">
                {PRIORITIES.map((k) => {
                  const v = profile.preferences?.priorities?.[k] ?? 3;
                  return (
                    <div key={k} className="flex items-center gap-3">
                      <span className="w-40 text-[13px] font-medium text-slate-700">{PRIORITY_LABELS[k]}</span>
                      <input type="range" min={1} max={5} value={v} className="flex-1" style={{ ["--fill" as string]: `${((v - 1) / 4) * 100}%` }}
                        onChange={(e) => setProfile({ ...profile, preferences: { ...profile.preferences, priorities: { ...profile.preferences?.priorities, [k]: Number(e.target.value) } } })} />
                      <span className="w-6 text-right text-[13px] font-bold text-indigo-600">{v}</span>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-600">Preferred environment</span>
                <Select value={profile.preferences?.environment ?? ""} onChange={(e) => setProfile({ ...profile, preferences: { ...profile.preferences, environment: e.target.value || undefined } })}>
                  <option value="">No preference</option>
                  {ENVIRONMENTS.map((env) => <option key={env} value={env}>{env[0].toUpperCase() + env.slice(1)}</option>)}
                </Select>
              </label>
              <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-600">Years of study you&apos;re willing to invest</span>
                <Select value={profile.preferences?.educationYears ?? ""} onChange={(e) => setProfile({ ...profile, preferences: { ...profile.preferences, educationYears: e.target.value ? Number(e.target.value) : undefined } })}>
                  <option value="">Flexible</option>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>{n} year{n > 1 ? "s" : ""}</option>)}
                </Select>
              </label>
            </div>
            <div>
              <div className="mb-2 text-xs font-semibold text-slate-600">Work style</div>
              <div className="flex gap-2">
                {["team", "solo", "either"].map((w) => (
                  <button key={w} type="button" onClick={() => setProfile({ ...profile, preferences: { ...profile.preferences, workStyle: w } })}
                    className={`cursor-pointer rounded-xl px-4 py-2 text-[13px] font-semibold capitalize transition ${profile.preferences?.workStyle === w ? "bg-indigo-600 text-white" : "bg-white text-slate-500 ring-1 ring-slate-200 hover:bg-slate-50"}`}>
                    {w === "either" ? "Mix of both" : w}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-2 text-xs font-semibold text-slate-600">Domains that attract you (pick any)</div>
              <div className="flex flex-wrap gap-2">
                {DOMAINS.map((d) => {
                  const active = (profile.preferences?.domains ?? []).includes(d);
                  return (
                    <button key={d} type="button"
                      onClick={() => {
                        const cur = profile.preferences?.domains ?? [];
                        const next = active ? cur.filter((x) => x !== d) : [...cur, d];
                        setProfile({ ...profile, preferences: { ...profile.preferences, domains: next } });
                      }}
                      className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[12px] font-semibold capitalize transition ${active ? "bg-violet-600 text-white" : "bg-white text-slate-500 ring-1 ring-slate-200 hover:bg-slate-50"}`}>
                      {d.replace("-", " / ")}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </Card>

      {error && <div className="rounded-xl bg-rose-50 px-4 py-3 text-[13px] font-medium text-rose-600">{error}</div>}
      {!stepValid[step] && hints[step] && <p className="text-[12px] font-medium text-amber-600">{hints[step]}</p>}

      <div className="flex items-center justify-between">
        <Button variant="ghost" disabled={step === 0} onClick={() => goto(step - 1)}><ArrowLeft className="h-4 w-4" />Back</Button>
        <div className="flex gap-2">
          {step < STEPS.length - 1 && <Button variant="ghost" onClick={() => goto(step + 1)}>Skip for now</Button>}
          {step < STEPS.length - 1 ? (
            <Button onClick={() => goto(step + 1)} disabled={!stepValid[step]}>Next <ArrowRight className="h-4 w-4" /></Button>
          ) : (
            <Button size="lg" loading={generating} onClick={generate}><Sparkles className="h-4 w-4" />Generate my recommendations</Button>
          )}
        </div>
      </div>
    </div>
  );
}
