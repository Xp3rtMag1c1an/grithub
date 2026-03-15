import {
  type User, type InsertUser,
  type Repo, type InsertRepo,
  type Commit, type InsertCommit,
  type Issue, type InsertIssue,
  type PullRequest, type InsertPullRequest,
  type PrComment, type InsertPrComment,
  type RepoStar, type InsertRepoStar,
  users, repos, commits, issues, pullRequests, prComments, repoStars,
} from "@shared/schema";
import { eq, and, desc, asc, isNull, sql, count } from "drizzle-orm";
import { db } from "./db";

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, data: Partial<InsertUser>): Promise<User | undefined>;

  // Repos
  getRepo(id: string): Promise<Repo | undefined>;
  getReposByUser(userId: string): Promise<Repo[]>;
  getPublicRepos(): Promise<Repo[]>;
  createRepo(userId: string, repo: InsertRepo): Promise<Repo>;
  updateRepo(id: string, userId: string, data: Partial<InsertRepo>): Promise<Repo | undefined>;
  archiveRepo(id: string, userId: string): Promise<Repo | undefined>;
  forkRepo(repoId: string, userId: string): Promise<Repo | undefined>;

  // Commits
  getCommit(id: string): Promise<Commit | undefined>;
  getCommitsByRepo(repoId: string): Promise<Commit[]>;
  getCommitsByUser(userId: string): Promise<Commit[]>;
  getCommitHeatmap(userId: string, days: number): Promise<{ date: string; count: number; effort: number }[]>;
  getRepoCommitHeatmap(repoId: string, days: number): Promise<{ date: string; count: number; effort: number }[]>;
  createCommit(userId: string, commit: InsertCommit): Promise<Commit>;
  updateCommit(id: string, userId: string, data: Partial<InsertCommit>): Promise<Commit | undefined>;
  deleteCommit(id: string, userId: string): Promise<boolean>;

  // Issues
  getIssue(id: string): Promise<Issue | undefined>;
  getIssuesByRepo(repoId: string): Promise<Issue[]>;
  createIssue(userId: string, issue: InsertIssue): Promise<Issue>;
  updateIssue(id: string, userId: string, data: Partial<InsertIssue>): Promise<Issue | undefined>;

  // Pull Requests
  getPullRequest(id: string): Promise<PullRequest | undefined>;
  getPullRequestsByRepo(repoId: string): Promise<PullRequest[]>;
  createPullRequest(userId: string, pr: InsertPullRequest): Promise<PullRequest>;
  updatePullRequest(id: string, userId: string, data: Partial<InsertPullRequest>): Promise<PullRequest | undefined>;

  // PR Comments
  getCommentsByPR(prId: string): Promise<PrComment[]>;
  createComment(userId: string, comment: InsertPrComment): Promise<PrComment>;

  // Stars
  getStarsByRepo(repoId: string): Promise<RepoStar[]>;
  getStarCount(repoId: string): Promise<number>;
  isStarred(repoId: string, userId: string): Promise<boolean>;
  toggleStar(repoId: string, userId: string): Promise<boolean>;

  // Analytics
  getStreakForRepo(repoId: string): Promise<number>;
  getGlobalStreak(userId: string): Promise<number>;
  getRecoveryScore(userId: string): Promise<number>;
  getRepoStats(repoId: string): Promise<{ totalCommits: number; currentStreak: number; lastCommitDate: string | null }>;
}

export class DatabaseStorage implements IStorage {

  // ── Users ──────────────────────────────────────────────

  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username)).limit(1);
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    return user;
  }

  async createUser(data: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values({
      email: data.email,
      username: data.username,
      password: data.password,
      displayName: data.displayName ?? null,
      bio: data.bio ?? null,
      timezone: data.timezone ?? "UTC",
      privacy: data.privacy ?? "public",
    }).returning();
    return user;
  }

  async updateUser(id: string, data: Partial<InsertUser>): Promise<User | undefined> {
    const updateData: Record<string, any> = {};
    if (data.displayName !== undefined) updateData.displayName = data.displayName;
    if (data.bio !== undefined) updateData.bio = data.bio;
    if (data.timezone !== undefined) updateData.timezone = data.timezone;
    if (data.privacy !== undefined) updateData.privacy = data.privacy;
    if (data.password !== undefined) updateData.password = data.password;
    if (data.username !== undefined) updateData.username = data.username;

    if (Object.keys(updateData).length === 0) return this.getUser(id);

    const [user] = await db.update(users).set(updateData).where(eq(users.id, id)).returning();
    return user;
  }

  // ── Repos ──────────────────────────────────────────────

  async getRepo(id: string): Promise<Repo | undefined> {
    const [repo] = await db.select().from(repos).where(eq(repos.id, id)).limit(1);
    return repo;
  }

  async getReposByUser(userId: string): Promise<Repo[]> {
    return db.select().from(repos)
      .where(and(eq(repos.ownerUserId, userId), isNull(repos.archivedAt)))
      .orderBy(desc(repos.createdAt));
  }

  async getPublicRepos(): Promise<Repo[]> {
    return db.select().from(repos)
      .where(and(eq(repos.privacy, "public"), isNull(repos.archivedAt)))
      .orderBy(desc(repos.createdAt));
  }

  async createRepo(userId: string, data: InsertRepo): Promise<Repo> {
    const [repo] = await db.insert(repos).values({
      ownerUserId: userId,
      name: data.name,
      description: data.description ?? null,
      goalStatement: data.goalStatement ?? null,
      tags: data.tags ?? [],
      privacy: data.privacy ?? "public",
    }).returning();
    return repo;
  }

  async updateRepo(id: string, userId: string, data: Partial<InsertRepo>): Promise<Repo | undefined> {
    const existing = await this.getRepo(id);
    if (!existing || existing.ownerUserId !== userId) return undefined;

    const updateData: Record<string, any> = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.goalStatement !== undefined) updateData.goalStatement = data.goalStatement;
    if (data.tags !== undefined) updateData.tags = data.tags;
    if (data.privacy !== undefined) updateData.privacy = data.privacy;

    if (Object.keys(updateData).length === 0) return existing;

    const [repo] = await db.update(repos).set(updateData).where(eq(repos.id, id)).returning();
    return repo;
  }

  async archiveRepo(id: string, userId: string): Promise<Repo | undefined> {
    const existing = await this.getRepo(id);
    if (!existing || existing.ownerUserId !== userId) return undefined;

    const [repo] = await db.update(repos)
      .set({ archivedAt: new Date() })
      .where(eq(repos.id, id))
      .returning();
    return repo;
  }

  async forkRepo(repoId: string, userId: string): Promise<Repo | undefined> {
    const original = await this.getRepo(repoId);
    if (!original) return undefined;

    const [forked] = await db.insert(repos).values({
      ownerUserId: userId,
      name: original.name,
      description: original.description,
      goalStatement: original.goalStatement,
      tags: original.tags ? [...(original.tags as string[])] : [],
      privacy: "public",
      forkedFromRepoId: original.id,
    }).returning();
    return forked;
  }

  // ── Commits ────────────────────────────────────────────

  async getCommit(id: string): Promise<Commit | undefined> {
    const [commit] = await db.select().from(commits).where(eq(commits.id, id)).limit(1);
    return commit;
  }

  async getCommitsByRepo(repoId: string): Promise<Commit[]> {
    return db.select().from(commits)
      .where(eq(commits.repoId, repoId))
      .orderBy(desc(commits.commitDate));
  }

  async getCommitsByUser(userId: string): Promise<Commit[]> {
    return db.select().from(commits)
      .where(eq(commits.userId, userId))
      .orderBy(desc(commits.commitDate));
  }

  async getCommitHeatmap(userId: string, _days: number): Promise<{ date: string; count: number; effort: number }[]> {
    const result = await db
      .select({
        date: commits.commitDate,
        count: sql<number>`cast(count(*) as int)`,
        effort: sql<number>`cast(sum(${commits.effortScore}) as int)`,
      })
      .from(commits)
      .where(eq(commits.userId, userId))
      .groupBy(commits.commitDate);
    return result;
  }

  async getRepoCommitHeatmap(repoId: string, _days: number): Promise<{ date: string; count: number; effort: number }[]> {
    const result = await db
      .select({
        date: commits.commitDate,
        count: sql<number>`cast(count(*) as int)`,
        effort: sql<number>`cast(sum(${commits.effortScore}) as int)`,
      })
      .from(commits)
      .where(eq(commits.repoId, repoId))
      .groupBy(commits.commitDate);
    return result;
  }

  async createCommit(userId: string, data: InsertCommit): Promise<Commit> {
    // Check for duplicate
    const [existing] = await db.select().from(commits)
      .where(and(
        eq(commits.repoId, data.repoId!),
        eq(commits.userId, userId),
        eq(commits.commitDate, data.commitDate),
      ))
      .limit(1);

    if (existing) throw new Error("Duplicate commit for this date");

    const [commit] = await db.insert(commits).values({
      repoId: data.repoId!,
      userId,
      commitDate: data.commitDate,
      effortScore: data.effortScore,
      durationMinutes: data.durationMinutes,
      note: data.note ?? null,
      checklist: data.checklist ?? null,
      mood: data.mood ?? null,
    }).returning();
    return commit;
  }

  async updateCommit(id: string, userId: string, data: Partial<InsertCommit>): Promise<Commit | undefined> {
    const existing = await this.getCommit(id);
    if (!existing || existing.userId !== userId) return undefined;

    const updateData: Record<string, any> = {};
    if (data.effortScore !== undefined) updateData.effortScore = data.effortScore;
    if (data.durationMinutes !== undefined) updateData.durationMinutes = data.durationMinutes;
    if (data.note !== undefined) updateData.note = data.note;
    if (data.checklist !== undefined) updateData.checklist = data.checklist;
    if (data.mood !== undefined) updateData.mood = data.mood;

    if (Object.keys(updateData).length === 0) return existing;

    const [commit] = await db.update(commits).set(updateData).where(eq(commits.id, id)).returning();
    return commit;
  }

  async deleteCommit(id: string, userId: string): Promise<boolean> {
    const existing = await this.getCommit(id);
    if (!existing || existing.userId !== userId) return false;

    await db.delete(commits).where(eq(commits.id, id));
    return true;
  }

  // ── Issues ─────────────────────────────────────────────

  async getIssue(id: string): Promise<Issue | undefined> {
    const [issue] = await db.select().from(issues).where(eq(issues.id, id)).limit(1);
    return issue;
  }

  async getIssuesByRepo(repoId: string): Promise<Issue[]> {
    return db.select().from(issues)
      .where(eq(issues.repoId, repoId))
      .orderBy(desc(issues.createdAt));
  }

  async createIssue(userId: string, data: InsertIssue): Promise<Issue> {
    const [issue] = await db.insert(issues).values({
      repoId: data.repoId!,
      userId,
      title: data.title,
      description: data.description ?? null,
      tags: data.tags ?? [],
      status: data.status ?? "open",
    }).returning();
    return issue;
  }

  async updateIssue(id: string, userId: string, data: Partial<InsertIssue>): Promise<Issue | undefined> {
    const existing = await this.getIssue(id);
    if (!existing || existing.userId !== userId) return undefined;

    const updateData: Record<string, any> = {};
    if (data.title !== undefined) updateData.title = data.title;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.tags !== undefined) updateData.tags = data.tags;
    if (data.status !== undefined) {
      updateData.status = data.status;
      if (data.status === "closed") updateData.closedAt = new Date();
    }

    if (Object.keys(updateData).length === 0) return existing;

    const [issue] = await db.update(issues).set(updateData).where(eq(issues.id, id)).returning();
    return issue;
  }

  // ── Pull Requests ──────────────────────────────────────

  async getPullRequest(id: string): Promise<PullRequest | undefined> {
    const [pr] = await db.select().from(pullRequests).where(eq(pullRequests.id, id)).limit(1);
    return pr;
  }

  async getPullRequestsByRepo(repoId: string): Promise<PullRequest[]> {
    return db.select().from(pullRequests)
      .where(eq(pullRequests.repoId, repoId))
      .orderBy(desc(pullRequests.createdAt));
  }

  async createPullRequest(userId: string, data: InsertPullRequest): Promise<PullRequest> {
    const [pr] = await db.insert(pullRequests).values({
      repoId: data.repoId!,
      creatorUserId: userId,
      title: data.title,
      description: data.description ?? null,
    }).returning();
    return pr;
  }

  async updatePullRequest(id: string, userId: string, data: Partial<InsertPullRequest>): Promise<PullRequest | undefined> {
    const existing = await this.getPullRequest(id);
    if (!existing || existing.creatorUserId !== userId) return undefined;

    const updateData: Record<string, any> = {};
    if (data.title !== undefined) updateData.title = data.title;
    if (data.description !== undefined) updateData.description = data.description;
    if ((data as any).status !== undefined) {
      updateData.status = (data as any).status;
      if ((data as any).status === "closed") updateData.closedAt = new Date();
    }

    if (Object.keys(updateData).length === 0) return existing;

    const [pr] = await db.update(pullRequests).set(updateData).where(eq(pullRequests.id, id)).returning();
    return pr;
  }

  // ── PR Comments ────────────────────────────────────────

  async getCommentsByPR(prId: string): Promise<PrComment[]> {
    return db.select().from(prComments)
      .where(eq(prComments.pullRequestId, prId))
      .orderBy(asc(prComments.createdAt));
  }

  async createComment(userId: string, data: InsertPrComment): Promise<PrComment> {
    const [comment] = await db.insert(prComments).values({
      pullRequestId: data.pullRequestId!,
      userId,
      comment: data.comment,
    }).returning();
    return comment;
  }

  // ── Stars ──────────────────────────────────────────────

  async getStarsByRepo(repoId: string): Promise<RepoStar[]> {
    return db.select().from(repoStars).where(eq(repoStars.repoId, repoId));
  }

  async getStarCount(repoId: string): Promise<number> {
    const [result] = await db.select({ count: sql<number>`cast(count(*) as int)` })
      .from(repoStars)
      .where(eq(repoStars.repoId, repoId));
    return result?.count ?? 0;
  }

  async isStarred(repoId: string, userId: string): Promise<boolean> {
    const [star] = await db.select().from(repoStars)
      .where(and(eq(repoStars.repoId, repoId), eq(repoStars.userId, userId)))
      .limit(1);
    return !!star;
  }

  async toggleStar(repoId: string, userId: string): Promise<boolean> {
    const [existing] = await db.select().from(repoStars)
      .where(and(eq(repoStars.repoId, repoId), eq(repoStars.userId, userId)))
      .limit(1);

    if (existing) {
      await db.delete(repoStars).where(eq(repoStars.id, existing.id));
      return false; // unstarred
    }

    await db.insert(repoStars).values({ repoId, userId });
    return true; // starred
  }

  // ── Analytics ──────────────────────────────────────────

  private calcStreak(sortedDates: string[]): number {
    if (sortedDates.length === 0) return 0;
    let streak = 1;
    const today = new Date().toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    if (sortedDates[0] !== today && sortedDates[0] !== yesterday) return 0;

    for (let i = 0; i < sortedDates.length - 1; i++) {
      const curr = new Date(sortedDates[i]);
      const prev = new Date(sortedDates[i + 1]);
      const diff = (curr.getTime() - prev.getTime()) / 86400000;
      if (diff === 1) streak++;
      else break;
    }
    return streak;
  }

  async getStreakForRepo(repoId: string): Promise<number> {
    const result = await db
      .selectDistinct({ date: commits.commitDate })
      .from(commits)
      .where(eq(commits.repoId, repoId))
      .orderBy(desc(commits.commitDate));
    return this.calcStreak(result.map(r => r.date));
  }

  async getGlobalStreak(userId: string): Promise<number> {
    const result = await db
      .selectDistinct({ date: commits.commitDate })
      .from(commits)
      .where(eq(commits.userId, userId))
      .orderBy(desc(commits.commitDate));
    return this.calcStreak(result.map(r => r.date));
  }

  async getRecoveryScore(userId: string): Promise<number> {
    const result = await db
      .selectDistinct({ date: commits.commitDate })
      .from(commits)
      .where(eq(commits.userId, userId))
      .orderBy(asc(commits.commitDate));

    const dates = result.map(r => r.date);
    let recoveries = 0;
    for (let i = 1; i < dates.length; i++) {
      const curr = new Date(dates[i]);
      const prev = new Date(dates[i - 1]);
      const gap = (curr.getTime() - prev.getTime()) / 86400000;
      if (gap >= 3) recoveries++;
    }
    return recoveries;
  }

  async getRepoStats(repoId: string): Promise<{ totalCommits: number; currentStreak: number; lastCommitDate: string | null }> {
    const [countResult] = await db
      .select({ total: sql<number>`cast(count(*) as int)` })
      .from(commits)
      .where(eq(commits.repoId, repoId));

    const [lastCommit] = await db
      .select({ date: commits.commitDate })
      .from(commits)
      .where(eq(commits.repoId, repoId))
      .orderBy(desc(commits.commitDate))
      .limit(1);

    const currentStreak = await this.getStreakForRepo(repoId);

    return {
      totalCommits: countResult?.total ?? 0,
      currentStreak,
      lastCommitDate: lastCommit?.date ?? null,
    };
  }
}

export const storage = new DatabaseStorage();
