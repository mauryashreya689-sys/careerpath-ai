import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("student"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const sessions = pgTable("sessions", {
  token: text("token").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** One row per student. `data` holds the full assessment profile (validated with zod). */
export const profiles = pgTable("profiles", {
  userId: integer("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  data: jsonb("data").notNull().default({}),
  completeness: integer("completeness").notNull().default(0),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const careers = pgTable("careers", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  category: text("category").notNull(),
  summary: text("summary").notNull(),
  salaryMin: integer("salary_min").notNull(),
  salaryMax: integer("salary_max").notNull(),
  demand: text("demand").notNull(),
  educationYears: integer("education_years").notNull(),
  /** riasec, traits, subjects, prefs, tools, languages, certifications, outlook, internship, roadmap, description, interestExemplars */
  data: jsonb("data").notNull(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const skills = pgTable("skills", {
  key: text("key").primaryKey(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  description: text("description").notNull(),
  effortHours: integer("effort_hours").notNull(),
  prerequisites: text("prerequisites").array().notNull().default([]),
  /** [{ key, weight }] ontology edges */
  related: jsonb("related").notNull().default([]),
});

export const careerSkills = pgTable(
  "career_skills",
  {
    id: serial("id").primaryKey(),
    careerId: integer("career_id").notNull().references(() => careers.id, { onDelete: "cascade" }),
    skillKey: text("skill_key").notNull().references(() => skills.key),
    importance: integer("importance").notNull(), // 1..5
    expected: integer("expected").notNull(), // 1..5 target proficiency
  },
  (t) => [uniqueIndex("career_skill_unique").on(t.careerId, t.skillKey)],
);

export const resources = pgTable("resources", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  provider: text("provider").notNull(),
  url: text("url").notNull(),
  type: text("type").notNull(), // course | certification | book | project | practice
  level: text("level").notNull(), // beginner | intermediate | advanced
  free: boolean("free").notNull().default(true),
  skillKeys: text("skill_keys").array().notNull().default([]),
  description: text("description").notNull().default(""),
});

export const recommendations = pgTable("recommendations", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  payload: jsonb("payload").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const chatMessages = pgTable("chat_messages", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  role: text("role").notNull(), // user | assistant
  content: text("content").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const progress = pgTable(
  "learning_progress",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    careerSlug: text("career_slug").notNull(),
    itemKey: text("item_key").notNull(),
    done: boolean("done").notNull().default(true),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("progress_unique").on(t.userId, t.careerSlug, t.itemKey)],
);

export const feedback = pgTable("feedback", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  careerSlug: text("career_slug").notNull(),
  rating: integer("rating").notNull(), // 1..5 usefulness
  comment: text("comment").notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Trained artifacts: word2vec vectors, naive-bayes tables, MLP weights, GA-optimized weights. */
export const models = pgTable("models", {
  key: text("key").primaryKey(),
  payload: jsonb("payload").notNull(),
  meta: jsonb("meta").notNull().default({}),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});
