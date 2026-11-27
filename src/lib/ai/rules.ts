/**
 * Unit II + IV: Rule-based expert system. Predicate-logic rules over extracted facts
 * produce transparent score adjustments with human-readable explanations.
 */
import type { CareerDef, ProfileData, SubjectKey } from "../knowledge/types";

export interface Facts {
  subjects: Partial<Record<SubjectKey, number>>;
  skills: Record<string, number>;
  riasec: Record<string, number>;
  traits: Record<string, number>;
  prefs: NonNullable<ProfileData["preferences"]>;
  textSims: Record<string, number>;
  coverage: Record<string, number>;
}

export interface FiredRule { id: string; label: string; delta: number; message: string }

interface Rule {
  id: string; label: string; career?: string; delta: number;
  when: (f: Facts, c: CareerDef) => boolean;
  message: (f: Facts, c: CareerDef) => string;
}

const sk = (f: Facts, k: string) => f.skills[k] ?? 0;
const sub = (f: Facts, k: SubjectKey) => f.subjects[k];

const RULES: Rule[] = [
  { id: "R01", label: "Math → Data Science", career: "data-scientist", delta: 0.04,
    when: (f) => (sub(f, "math") ?? 0) >= 75 && (sk(f, "python") >= 3 || sk(f, "statistics") >= 3),
    message: (f) => `Math ${sub(f, "math")}/100 with ${sk(f, "python") >= 3 ? "Python" : "Statistics"} ability satisfies the quantitative core of Data Science.` },
  { id: "R02", label: "Math + ML → AI Engineering", career: "ai-ml-engineer", delta: 0.04,
    when: (f) => (sub(f, "math") ?? 0) >= 80 && sk(f, "machineLearning") >= 2,
    message: () => "Strong mathematics plus ML exposure matches the math-intensive AI/ML track." },
  { id: "R03", label: "CS + coding → Software", career: "software-engineer", delta: 0.04,
    when: (f) => (sub(f, "computerScience") ?? 0) >= 75 && (sk(f, "javascript") >= 3 || sk(f, "python") >= 3),
    message: () => "High Computer Science marks and working programming skill satisfy the software engineering predicate." },
  { id: "R04", label: "Physics + hardware → Robotics", career: "robotics-engineer", delta: 0.04,
    when: (f) => (sub(f, "physics") ?? 0) >= 75 && (sk(f, "electronics") >= 2 || sk(f, "cpp") >= 3),
    message: () => "Physics strength with electronics/C++ evidence supports hands-on robotics work." },
  { id: "R05", label: "Arts + design → UX", career: "ux-designer", delta: 0.04,
    when: (f) => (sub(f, "arts") ?? 0) >= 70 && (sk(f, "uiDesign") >= 2 || (f.traits.creative ?? 0) >= 4),
    message: () => "Arts background with design skill or high creativity fits the UX craft profile." },
  { id: "R06", label: "Commerce + accounting → Finance", career: "financial-analyst", delta: 0.04,
    when: (f) => (sub(f, "commerce") ?? 0) >= 75 && sk(f, "accounting") >= 2,
    message: () => "Commerce performance plus accounting knowledge satisfies the finance-analyst rule." },
  { id: "R07", label: "English + writing → Marketing", career: "digital-marketer", delta: 0.04,
    when: (f) => (sub(f, "english") ?? 0) >= 75 && sk(f, "contentWriting") >= 3,
    message: () => "Strong English and copywriting ability match content-driven marketing." },
  { id: "R08", label: "Social + leadership → PM", career: "product-manager", delta: 0.03,
    when: (f) => (f.traits.social ?? 0) >= 4 && (f.traits.leadership ?? 0) >= 4,
    message: () => "High collaboration and leadership traits fire the product-management rule." },
  { id: "R09", label: "Investigative + realistic → Cyber", career: "cybersecurity-analyst", delta: 0.03,
    when: (f) => (f.riasec.I ?? 0) >= 4 && (f.riasec.R ?? 0) >= 4 && sk(f, "networking") >= 2,
    message: () => "Investigative + hands-on interest profile with networking skill fits security operations." },
  { id: "R10", label: "Education constraint", delta: -0.06,
    when: (f, c) => f.prefs.educationYears !== undefined && c.educationYears > f.prefs.educationYears,
    message: (f, c) => `${c.title} typically needs ~${c.educationYears} years of study, above your ${f.prefs.educationYears}-year plan — flagged as a constraint.` },
  { id: "R11", label: "Domain preference match", delta: 0.03,
    when: (f, c) => (f.prefs.domains ?? []).some((d) => c.prefs.domains.includes(d)),
    message: (_, c) => `You explicitly selected a domain this career belongs to (${c.prefs.domains.join(", ")}).` },
  { id: "R12", label: "Environment mismatch", delta: -0.02,
    when: (f, c) => !!f.prefs.environment && !c.prefs.environments.includes(f.prefs.environment),
    message: (f) => `Your preferred environment (${f.prefs.environment}) is uncommon in this role.` },
  { id: "R13", label: "Semantic interest match", delta: 0.03,
    when: (f, c) => (f.textSims[c.slug] ?? 0) >= 0.45,
    message: () => "Your written interests are semantically close to this career's description (TF-IDF + Word2Vec evidence)." },
  { id: "R14", label: "Already job-ready core", delta: 0.03,
    when: (f, c) => (f.coverage[c.slug] ?? 0) >= 0.75,
    message: () => "You already cover ≥75% of this career's weighted skill requirements." },
];

export function applyRules(facts: Facts, career: CareerDef): { fired: FiredRule[]; adjustment: number } {
  const fired: FiredRule[] = [];
  let adjustment = 0;
  for (const r of RULES) {
    if (r.career && r.career !== career.slug) continue;
    try {
      if (r.when(facts, career)) {
        fired.push({ id: r.id, label: r.label, delta: r.delta, message: r.message(facts, career) });
        adjustment += r.delta;
      }
    } catch { /* missing facts never fire a rule */ }
  }
  return { fired, adjustment: Math.max(-0.08, Math.min(0.08, adjustment)) };
}

export const RULE_COUNT = RULES.length;
