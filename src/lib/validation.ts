import { z } from "zod";
import { SUBJECTS, RIASEC, TRAITS, PRIORITIES, ENVIRONMENTS } from "./knowledge/types";

const subjectScores = z.partialRecord(z.enum(SUBJECTS), z.number().min(0).max(100));
const likert = (keys: readonly string[]) =>
  z.object(Object.fromEntries(keys.map((k) => [k, z.number().min(1).max(5)])) as Record<string, z.ZodNumber>).partial();

export const profileSchema = z.object({
  academics: z.object({
    gradeLevel: z.enum(["high-school", "undergraduate", "postgraduate"]).optional(),
    stream: z.string().max(40).optional(),
    institution: z.string().max(120).optional(),
    graduationYear: z.number().int().min(2000).max(2035).optional(),
    subjects: subjectScores.optional(),
  }).optional(),
  skills: z.record(z.string().max(40), z.number().min(0).max(5)).optional(),
  interests: z.object({
    riasec: likert(RIASEC).optional(),
    text: z.string().max(1200).optional(),
  }).optional(),
  personality: likert(TRAITS).optional(),
  preferences: z.object({
    priorities: likert(PRIORITIES).optional(),
    environment: z.enum(ENVIRONMENTS).optional(),
    workStyle: z.enum(["team", "solo", "either"]).optional(),
    domains: z.array(z.string().max(30)).max(9).optional(),
    educationYears: z.number().int().min(0).max(10).optional(),
  }).optional(),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(160),
  password: z.string().min(8).max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(128),
});

export const chatSchema = z.object({ message: z.string().trim().min(1).max(800) });

export const progressSchema = z.object({
  careerSlug: z.string().max(60),
  itemKey: z.string().max(40),
  done: z.boolean(),
});

export const feedbackSchema = z.object({
  careerSlug: z.string().max(60),
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(500).optional(),
});

export const careerUpdateSchema = z.object({
  title: z.string().min(3).max(80).optional(),
  category: z.string().min(2).max(40).optional(),
  summary: z.string().min(10).max(300).optional(),
  salaryMin: z.number().int().min(0).max(200).optional(),
  salaryMax: z.number().int().min(0).max(300).optional(),
  demand: z.string().max(30).optional(),
  educationYears: z.number().int().min(0).max(12).optional(),
  data: z.record(z.string(), z.unknown()).optional(),
  skills: z.array(z.object({
    key: z.string().max(40),
    importance: z.number().int().min(1).max(5),
    expected: z.number().int().min(1).max(5),
  })).max(20).optional(),
});

export const resourceSchema = z.object({
  title: z.string().min(3).max(160),
  provider: z.string().min(2).max(80),
  url: z.string().url().max(300),
  type: z.enum(["course", "certification", "book", "project", "practice"]),
  level: z.enum(["beginner", "intermediate", "advanced"]),
  free: z.boolean(),
  skillKeys: z.array(z.string().max(40)).max(10),
  description: z.string().max(300).optional(),
});

export const skillUpdateSchema = z.object({
  key: z.string().max(40),
  effortHours: z.number().int().min(5).max(500).optional(),
  description: z.string().max(300).optional(),
  related: z.array(z.object({ key: z.string().max(40), weight: z.number().min(0).max(1) })).max(10).optional(),
});

export type ProfileInput = z.infer<typeof profileSchema>;
