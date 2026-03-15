import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import {
  insertUserSchema, insertRepoSchema, insertCommitSchema,
  insertIssueSchema, insertPullRequestSchema, insertPrCommentSchema,
} from "@shared/schema";

// Simple session: store current user id in memory keyed by a token
const sessions = new Map<string, string>();

function getUserId(req: Request): string | null {
  const token = req.headers.authorization?.replace("Bearer ", "");
  if (!token) return null;
  return sessions.get(token) || null;
}

function requireAuth(req: Request, res: Response): string | null {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return null;
  }
  return userId;
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // ── Auth ──────────────────────────────────────────
  app.post("/api/auth/register", async (req, res) => {
    try {
      const { email, username, password } = req.body;
      if (!email || !username || !password) {
        return res.status(400).json({ error: "Email, username, and password required" });
      }
      const existingEmail = await storage.getUserByEmail(email);
      if (existingEmail) return res.status(400).json({ error: "Email already in use" });
      const existingUsername = await storage.getUserByUsername(username);
      if (existingUsername) return res.status(400).json({ error: "Username already taken" });

      const user = await storage.createUser({ email, username, password });
      const token = `tok_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      sessions.set(token, user.id);
      res.json({ user: { ...user, password: undefined }, token });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email, password } = req.body;
      const user = await storage.getUserByEmail(email);
      if (!user || user.password !== password) {
        return res.status(401).json({ error: "Invalid credentials" });
      }
      const token = `tok_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      sessions.set(token, user.id);
      res.json({ user: { ...user, password: undefined }, token });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/auth/me", async (req, res) => {
    const userId = getUserId(req);
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    const user = await storage.getUser(userId);
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json({ ...user, password: undefined });
  });

  app.patch("/api/auth/profile", async (req, res) => {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const updated = await storage.updateUser(userId, req.body);
    if (!updated) return res.status(404).json({ error: "User not found" });
    res.json({ ...updated, password: undefined });
  });

  // ── Repos ─────────────────────────────────────────
  app.get("/api/repos", async (req, res) => {
    const userId = getUserId(req);
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    const repos = await storage.getReposByUser(userId);
    // Attach stats to each repo
    const reposWithStats = await Promise.all(repos.map(async (r) => {
      const stats = await storage.getRepoStats(r.id);
      const starCount = await storage.getStarCount(r.id);
      return { ...r, ...stats, starCount };
    }));
    res.json(reposWithStats);
  });

  app.get("/api/repos/explore", async (req, res) => {
    const repos = await storage.getPublicRepos();
    const reposWithStats = await Promise.all(repos.map(async (r) => {
      const stats = await storage.getRepoStats(r.id);
      const starCount = await storage.getStarCount(r.id);
      const owner = await storage.getUser(r.ownerUserId);
      return { ...r, ...stats, starCount, ownerUsername: owner?.username };
    }));
    res.json(reposWithStats);
  });

  app.get("/api/repos/:id", async (req, res) => {
    const repo = await storage.getRepo(req.params.id);
    if (!repo) return res.status(404).json({ error: "Repo not found" });
    const userId = getUserId(req);
    if (repo.privacy === "private" && repo.ownerUserId !== userId) {
      return res.status(403).json({ error: "Private repo" });
    }
    const stats = await storage.getRepoStats(repo.id);
    const starCount = await storage.getStarCount(repo.id);
    const isStarred = userId ? await storage.isStarred(repo.id, userId) : false;
    const owner = await storage.getUser(repo.ownerUserId);
    res.json({ ...repo, ...stats, starCount, isStarred, ownerUsername: owner?.username });
  });

  app.post("/api/repos", async (req, res) => {
    const userId = requireAuth(req, res);
    if (!userId) return;
    try {
      const data = insertRepoSchema.parse(req.body);
      const repo = await storage.createRepo(userId, data);
      res.json(repo);
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });

  app.patch("/api/repos/:id", async (req, res) => {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const updated = await storage.updateRepo(req.params.id, userId, req.body);
    if (!updated) return res.status(404).json({ error: "Not found or unauthorized" });
    res.json(updated);
  });

  app.post("/api/repos/:id/archive", async (req, res) => {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const archived = await storage.archiveRepo(req.params.id, userId);
    if (!archived) return res.status(404).json({ error: "Not found or unauthorized" });
    res.json(archived);
  });

  app.post("/api/repos/:id/fork", async (req, res) => {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const forked = await storage.forkRepo(req.params.id, userId);
    if (!forked) return res.status(404).json({ error: "Repo not found" });
    res.json(forked);
  });

  app.post("/api/repos/:id/star", async (req, res) => {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const isStarred = await storage.toggleStar(req.params.id, userId);
    const starCount = await storage.getStarCount(req.params.id);
    res.json({ isStarred, starCount });
  });

  // ── Commits ───────────────────────────────────────
  app.get("/api/repos/:repoId/commits", async (req, res) => {
    const commits = await storage.getCommitsByRepo(req.params.repoId);
    res.json(commits);
  });

  app.post("/api/commits", async (req, res) => {
    const userId = requireAuth(req, res);
    if (!userId) return;
    try {
      const data = insertCommitSchema.parse(req.body);
      const commit = await storage.createCommit(userId, data);
      res.json(commit);
    } catch (e: any) {
      if (e.message === "Duplicate commit for this date") {
        return res.status(409).json({ error: e.message });
      }
      res.status(400).json({ error: e.message });
    }
  });

  app.patch("/api/commits/:id", async (req, res) => {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const updated = await storage.updateCommit(req.params.id, userId, req.body);
    if (!updated) return res.status(404).json({ error: "Not found or unauthorized" });
    res.json(updated);
  });

  app.delete("/api/commits/:id", async (req, res) => {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const deleted = await storage.deleteCommit(req.params.id, userId);
    if (!deleted) return res.status(404).json({ error: "Not found or unauthorized" });
    res.json({ success: true });
  });

  // Heatmap endpoints
  app.get("/api/heatmap", async (req, res) => {
    const userId = getUserId(req);
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    const days = parseInt(req.query.days as string) || 365;
    const heatmap = await storage.getCommitHeatmap(userId, days);
    res.json(heatmap);
  });

  app.get("/api/repos/:repoId/heatmap", async (req, res) => {
    const days = parseInt(req.query.days as string) || 365;
    const heatmap = await storage.getRepoCommitHeatmap(req.params.repoId, days);
    res.json(heatmap);
  });

  // ── Issues ────────────────────────────────────────
  app.get("/api/repos/:repoId/issues", async (req, res) => {
    const issues = await storage.getIssuesByRepo(req.params.repoId);
    res.json(issues);
  });

  app.post("/api/issues", async (req, res) => {
    const userId = requireAuth(req, res);
    if (!userId) return;
    try {
      const data = insertIssueSchema.parse(req.body);
      const issue = await storage.createIssue(userId, data);
      res.json(issue);
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });

  app.patch("/api/issues/:id", async (req, res) => {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const updated = await storage.updateIssue(req.params.id, userId, req.body);
    if (!updated) return res.status(404).json({ error: "Not found or unauthorized" });
    res.json(updated);
  });

  // ── Pull Requests ─────────────────────────────────
  app.get("/api/repos/:repoId/prs", async (req, res) => {
    const prs = await storage.getPullRequestsByRepo(req.params.repoId);
    res.json(prs);
  });

  app.post("/api/prs", async (req, res) => {
    const userId = requireAuth(req, res);
    if (!userId) return;
    try {
      const data = insertPullRequestSchema.parse(req.body);
      const pr = await storage.createPullRequest(userId, data);
      res.json(pr);
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });

  app.patch("/api/prs/:id", async (req, res) => {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const updated = await storage.updatePullRequest(req.params.id, userId, req.body);
    if (!updated) return res.status(404).json({ error: "Not found or unauthorized" });
    res.json(updated);
  });

  // ── PR Comments ───────────────────────────────────
  app.get("/api/prs/:prId/comments", async (req, res) => {
    const comments = await storage.getCommentsByPR(req.params.prId);
    res.json(comments);
  });

  app.post("/api/prs/:prId/comments", async (req, res) => {
    const userId = requireAuth(req, res);
    if (!userId) return;
    try {
      const data = insertPrCommentSchema.parse({ ...req.body, pullRequestId: req.params.prId });
      const comment = await storage.createComment(userId, data);
      res.json(comment);
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });

  // ── Analytics ─────────────────────────────────────
  app.get("/api/analytics", async (req, res) => {
    const userId = getUserId(req);
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    const globalStreak = await storage.getGlobalStreak(userId);
    const recoveryScore = await storage.getRecoveryScore(userId);
    const allCommits = await storage.getCommitsByUser(userId);
    const now = Date.now();
    const last7 = allCommits.filter(c => (now - new Date(c.commitDate).getTime()) < 7 * 86400000).length;
    const last30 = allCommits.filter(c => (now - new Date(c.commitDate).getTime()) < 30 * 86400000).length;
    const last90 = allCommits.filter(c => (now - new Date(c.commitDate).getTime()) < 90 * 86400000).length;
    res.json({ globalStreak, recoveryScore, last7, last30, last90, totalCommits: allCommits.length });
  });

  // ── User lookup ───────────────────────────────────
  app.get("/api/users/:username", async (req, res) => {
    const user = await storage.getUserByUsername(req.params.username);
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json({ id: user.id, username: user.username, displayName: user.displayName, bio: user.bio, createdAt: user.createdAt });
  });

  // Get starred repos for current user
  app.get("/api/starred", async (req, res) => {
    const userId = getUserId(req);
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    const allRepos = await storage.getPublicRepos();
    const starredRepos = [];
    for (const repo of allRepos) {
      const starred = await storage.isStarred(repo.id, userId);
      if (starred) {
        const stats = await storage.getRepoStats(repo.id);
        const starCount = await storage.getStarCount(repo.id);
        const owner = await storage.getUser(repo.ownerUserId);
        starredRepos.push({ ...repo, ...stats, starCount, ownerUsername: owner?.username });
      }
    }
    // Also check user's own repos
    const userRepos = await storage.getReposByUser(userId);
    for (const repo of userRepos) {
      const starred = await storage.isStarred(repo.id, userId);
      if (starred && !starredRepos.find(r => r.id === repo.id)) {
        const stats = await storage.getRepoStats(repo.id);
        const starCount = await storage.getStarCount(repo.id);
        starredRepos.push({ ...repo, ...stats, starCount, ownerUsername: (await storage.getUser(userId))?.username });
      }
    }
    res.json(starredRepos);
  });

  return httpServer;
}
