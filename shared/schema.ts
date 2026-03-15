import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, date, timestamp, uniqueIndex, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// ── Users ──────────────────────────────────────────────
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  displayName: text("display_name"),
  bio: text("bio"),
  timezone: text("timezone").default("UTC"),
  privacy: text("privacy").default("public"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  email: true,
  username: true,
  password: true,
  displayName: true,
  bio: true,
  timezone: true,
  privacy: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// ── Repos ──────────────────────────────────────────────
export const repos = pgTable("repos", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  ownerUserId: varchar("owner_user_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  goalStatement: text("goal_statement"),
  tags: jsonb("tags").$type<string[]>().default([]),
  privacy: text("privacy").default("public"),
  forkedFromRepoId: varchar("forked_from_repo_id"),
  createdAt: timestamp("created_at").defaultNow(),
  archivedAt: timestamp("archived_at"),
});

export const insertRepoSchema = createInsertSchema(repos).pick({
  name: true,
  description: true,
  goalStatement: true,
  tags: true,
  privacy: true,
});

export type InsertRepo = z.infer<typeof insertRepoSchema>;
export type Repo = typeof repos.$inferSelect;

// ── Commits ────────────────────────────────────────────
export const commits = pgTable("commits", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  repoId: varchar("repo_id").notNull(),
  userId: varchar("user_id").notNull(),
  commitDate: text("commit_date").notNull(), // YYYY-MM-DD string
  effortScore: integer("effort_score").notNull(),
  durationMinutes: integer("duration_minutes").notNull(),
  note: text("note"),
  checklist: jsonb("checklist").$type<{ text: string; done: boolean }[]>(),
  mood: text("mood"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertCommitSchema = createInsertSchema(commits).pick({
  repoId: true,
  commitDate: true,
  effortScore: true,
  durationMinutes: true,
  note: true,
  checklist: true,
  mood: true,
});

export type InsertCommit = z.infer<typeof insertCommitSchema>;
export type Commit = typeof commits.$inferSelect;

// ── Issues ─────────────────────────────────────────────
export const issues = pgTable("issues", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  repoId: varchar("repo_id").notNull(),
  userId: varchar("user_id").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  tags: jsonb("tags").$type<string[]>().default([]),
  status: text("status").default("open"),
  createdAt: timestamp("created_at").defaultNow(),
  closedAt: timestamp("closed_at"),
});

export const insertIssueSchema = createInsertSchema(issues).pick({
  repoId: true,
  title: true,
  description: true,
  tags: true,
  status: true,
});

export type InsertIssue = z.infer<typeof insertIssueSchema>;
export type Issue = typeof issues.$inferSelect;

// ── Pull Requests ──────────────────────────────────────
export const pullRequests = pgTable("pull_requests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  repoId: varchar("repo_id").notNull(),
  creatorUserId: varchar("creator_user_id").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  status: text("status").default("open"),
  createdAt: timestamp("created_at").defaultNow(),
  closedAt: timestamp("closed_at"),
});

export const insertPullRequestSchema = createInsertSchema(pullRequests).pick({
  repoId: true,
  title: true,
  description: true,
});

export type InsertPullRequest = z.infer<typeof insertPullRequestSchema>;
export type PullRequest = typeof pullRequests.$inferSelect;

// ── PR Comments ────────────────────────────────────────
export const prComments = pgTable("pr_comments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  pullRequestId: varchar("pull_request_id").notNull(),
  userId: varchar("user_id").notNull(),
  comment: text("comment").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertPrCommentSchema = createInsertSchema(prComments).pick({
  pullRequestId: true,
  comment: true,
});

export type InsertPrComment = z.infer<typeof insertPrCommentSchema>;
export type PrComment = typeof prComments.$inferSelect;

// ── Repo Stars ─────────────────────────────────────────
export const repoStars = pgTable("repo_stars", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  repoId: varchar("repo_id").notNull(),
  userId: varchar("user_id").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertRepoStarSchema = createInsertSchema(repoStars).pick({
  repoId: true,
});

export type InsertRepoStar = z.infer<typeof insertRepoStarSchema>;
export type RepoStar = typeof repoStars.$inferSelect;
