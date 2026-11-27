export const SUBJECTS = ["math", "physics", "chemistry", "biology", "computerScience", "english", "commerce", "arts"] as const;
export type SubjectKey = (typeof SUBJECTS)[number];
export const SUBJECT_LABELS: Record<SubjectKey, string> = {
  math: "Mathematics", physics: "Physics", chemistry: "Chemistry", biology: "Biology",
  computerScience: "Computer Science", english: "English", commerce: "Commerce / Economics", arts: "Arts / Humanities",
};

export const RIASEC = ["R", "I", "A", "S", "E", "C"] as const;
export type RiasecKey = (typeof RIASEC)[number];
export const RIASEC_LABELS: Record<RiasecKey, string> = {
  R: "Realistic (hands-on)", I: "Investigative (analytical)", A: "Artistic (creative)",
  S: "Social (helping)", E: "Enterprising (leading)", C: "Conventional (organizing)",
};

export const TRAITS = ["analytical", "creative", "social", "leadership", "resilience"] as const;
export type TraitKey = (typeof TRAITS)[number];
export const TRAIT_LABELS: Record<TraitKey, string> = {
  analytical: "Analytical thinking", creative: "Creativity", social: "Collaboration",
  leadership: "Leadership", resilience: "Resilience",
};

export const PRIORITIES = ["salary", "balance", "creativity", "impact", "stability"] as const;
export type PriorityKey = (typeof PRIORITIES)[number];
export const PRIORITY_LABELS: Record<PriorityKey, string> = {
  salary: "Salary", balance: "Work-life balance", creativity: "Creative freedom",
  impact: "Social impact", stability: "Job stability",
};

export const ENVIRONMENTS = ["office", "remote", "hybrid", "lab", "field"] as const;
export const DOMAINS = ["software", "data-ai", "security-cloud", "design", "business", "finance", "marketing", "engineering", "gaming"] as const;

export interface SkillDef {
  key: string; name: string; category: string; description: string;
  effortHours: number; prerequisites: string[]; related: { key: string; weight: number }[];
}

export interface RoadmapStage {
  title: string; months: string; focus: string; topics: string[]; skillKeys: string[];
  projects: { title: string; description: string }[]; resourceIds: number[]; milestone: string;
}

export interface CareerDef {
  slug: string; title: string; category: string; summary: string; description: string;
  riasec: Record<RiasecKey, number>; traits: Record<TraitKey, number>;
  subjects: Partial<Record<SubjectKey, number>>;
  prefs: { environments: string[]; team: number; priorities: Record<PriorityKey, number>; domains: string[] };
  educationYears: number; salaryMin: number; salaryMax: number; demand: string; outlook: string;
  tools: string[]; languages: string[]; certifications: { name: string; provider: string }[];
  internship: string;
  skills: { key: string; importance: number; expected: number }[];
  roadmap: RoadmapStage[];
  interestExemplars: string[];
}

export interface ResourceDef {
  id: number; title: string; provider: string; url: string; type: string; level: string;
  free: boolean; skillKeys: string[]; description: string;
}

export interface ProfileData {
  academics?: {
    gradeLevel?: string; stream?: string; institution?: string; graduationYear?: number;
    subjects?: Partial<Record<SubjectKey, number>>;
  };
  skills?: Record<string, number>; // 0..5 self assessment
  interests?: { riasec?: Partial<Record<RiasecKey, number>>; text?: string }; // likert 1..5
  personality?: Partial<Record<TraitKey, number>>; // likert 1..5
  preferences?: {
    priorities?: Partial<Record<PriorityKey, number>>; environment?: string;
    workStyle?: string; domains?: string[]; educationYears?: number;
  };
}

export const SKILL_LEVELS = ["None", "Aware", "Beginner", "Intermediate", "Advanced", "Expert"] as const;
