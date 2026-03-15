import { useState } from "react";
import { useRoute, useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { Heatmap } from "@/components/heatmap";
import { QuickCommitDialog } from "@/components/quick-commit-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Star,
  GitFork,
  Flame,
  Plus,
  Clock,
  MessageSquare,
  Archive,
  ArrowLeft,
  AlertCircle,
  GitPullRequest,
  CircleDot,
} from "lucide-react";
import { Link } from "wouter";

// ── Types ────────────────────────────────────────────────────

interface RepoDetail {
  id: string;
  ownerUserId: string;
  name: string;
  description: string | null;
  goalStatement: string | null;
  tags: string[] | null;
  privacy: string | null;
  forkedFromRepoId: string | null;
  createdAt: string;
  archivedAt: string | null;
  streak: number;
  totalCommits: number;
  lastCommitDate: string | null;
  starCount: number;
  isStarred: boolean;
  ownerUsername: string;
}

interface Commit {
  id: string;
  repoId: string;
  userId: string;
  commitDate: string;
  effortScore: number;
  durationMinutes: number;
  note: string | null;
  mood: string | null;
  createdAt: string;
}

interface Issue {
  id: string;
  repoId: string;
  userId: string;
  title: string;
  description: string | null;
  tags: string[] | null;
  status: string | null;
  createdAt: string;
  closedAt: string | null;
}

interface PullRequest {
  id: string;
  repoId: string;
  creatorUserId: string;
  title: string;
  description: string | null;
  status: string | null;
  createdAt: string;
  closedAt: string | null;
}

interface PrComment {
  id: string;
  pullRequestId: string;
  userId: string;
  comment: string;
  createdAt: string;
}

interface HeatmapEntry {
  date: string;
  count: number;
  effort: number;
}

// ── Effort Badge ─────────────────────────────────────────────

function EffortDots({ score }: { score: number }) {
  const colors = ["bg-green-500", "bg-emerald-500", "bg-yellow-500", "bg-orange-500", "bg-red-500"];
  return (
    <div className="flex gap-0.5" data-testid={`effort-dots-${score}`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <div
          key={i}
          className={`w-2 h-2 rounded-full ${i < score ? colors[score - 1] : "bg-muted"}`}
        />
      ))}
    </div>
  );
}

// ── Issue Tag Color ──────────────────────────────────────────

function issueTagColor(tag: string): string {
  switch (tag.toLowerCase()) {
    case "burnout": return "bg-red-500/10 text-red-400 border-red-500/20";
    case "time": return "bg-amber-500/10 text-amber-400 border-amber-500/20";
    case "energy": return "bg-blue-500/10 text-blue-400 border-blue-500/20";
    case "motivation": return "bg-purple-500/10 text-purple-400 border-purple-500/20";
    case "health": return "bg-green-500/10 text-green-400 border-green-500/20";
    default: return "";
  }
}

// ── Main Component ───────────────────────────────────────────

export default function RepoDetailPage() {
  const [, params] = useRoute("/repos/:id");
  const [, navigate] = useLocation();
  const repoId = params?.id ?? "";
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [commitDialogOpen, setCommitDialogOpen] = useState(false);
  const [issueDialogOpen, setIssueDialogOpen] = useState(false);
  const [prDialogOpen, setPrDialogOpen] = useState(false);
  const [settingsEditing, setSettingsEditing] = useState(false);
  const [selectedPrId, setSelectedPrId] = useState<string | null>(null);

  // ── Queries ──────────────────────────────────────────────

  const { data: repo } = useQuery<RepoDetail>({
    queryKey: [`/api/repos/${repoId}`],
    enabled: !!repoId,
  });

  const { data: commits } = useQuery<Commit[]>({
    queryKey: [`/api/repos/${repoId}/commits`],
    enabled: !!repoId,
  });

  const { data: heatmapData } = useQuery<HeatmapEntry[]>({
    queryKey: [`/api/repos/${repoId}/heatmap`],
    enabled: !!repoId,
  });

  const { data: issues } = useQuery<Issue[]>({
    queryKey: [`/api/repos/${repoId}/issues`],
    enabled: !!repoId,
  });

  const { data: prs } = useQuery<PullRequest[]>({
    queryKey: [`/api/repos/${repoId}/prs`],
    enabled: !!repoId,
  });

  const isOwner = repo?.ownerUserId === user?.id;

  // ── Mutations ────────────────────────────────────────────

  const starMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/repos/${repoId}/star`);
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [`/api/repos/${repoId}`] });
      qc.invalidateQueries({ queryKey: ["/api/starred"] });
    },
  });

  const forkMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/repos/${repoId}/fork`);
      return res.json();
    },
    onSuccess: (data) => {
      toast({ title: "Repo forked!" });
      qc.invalidateQueries({ queryKey: ["/api/repos"] });
      navigate(`/repos/${data.id}`);
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const archiveMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/repos/${repoId}/archive`);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Repo archived" });
      qc.invalidateQueries({ queryKey: [`/api/repos/${repoId}`] });
      qc.invalidateQueries({ queryKey: ["/api/repos"] });
    },
  });

  if (!repo) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="repo-detail-page">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Link href="/repos">
              <Button variant="ghost" size="icon" className="h-7 w-7" data-testid="back-button">
                <ArrowLeft className="size-4" />
              </Button>
            </Link>
            <h1 className="text-2xl font-bold tracking-tight">
              {repo.ownerUsername && (
                <span className="text-muted-foreground font-normal">{repo.ownerUsername}/</span>
              )}
              {repo.name}
            </h1>
            {repo.privacy === "private" && <Badge variant="outline">Private</Badge>}
            {repo.archivedAt && <Badge variant="secondary">Archived</Badge>}
          </div>
          {repo.description && <p className="text-muted-foreground">{repo.description}</p>}
        </div>
        <div className="flex gap-2 shrink-0">
          <Button
            variant={repo.isStarred ? "default" : "outline"}
            size="sm"
            onClick={() => starMutation.mutate()}
            disabled={starMutation.isPending}
            data-testid="star-button"
          >
            <Star className={`size-4 mr-1 ${repo.isStarred ? "fill-current" : ""}`} />
            {repo.starCount}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => forkMutation.mutate()}
            disabled={forkMutation.isPending}
            data-testid="fork-button"
          >
            <GitFork className="size-4 mr-1" />
            Fork
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview" data-testid="repo-tabs">
        <TabsList>
          <TabsTrigger value="overview" data-testid="tab-overview">Overview</TabsTrigger>
          <TabsTrigger value="commits" data-testid="tab-commits">Commits</TabsTrigger>
          <TabsTrigger value="issues" data-testid="tab-issues">Issues</TabsTrigger>
          <TabsTrigger value="prs" data-testid="tab-prs">Pull Requests</TabsTrigger>
          {isOwner && <TabsTrigger value="settings" data-testid="tab-settings">Settings</TabsTrigger>}
        </TabsList>

        {/* ── Overview ──────────────────────────────────────── */}
        <TabsContent value="overview" className="space-y-4">
          {repo.goalStatement && (
            <Card>
              <CardContent className="pt-4 pb-4">
                <p className="text-sm text-muted-foreground mb-1">Goal</p>
                <p className="font-medium">{repo.goalStatement}</p>
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card>
              <CardContent className="pt-4 pb-4">
                <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1"><Flame className="size-3 text-orange-400" /> Streak</p>
                <p className="text-xl font-bold">{repo.streak} <span className="text-xs font-normal text-muted-foreground">days</span></p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-4">
                <p className="text-xs text-muted-foreground mb-1">Total Commits</p>
                <p className="text-xl font-bold">{repo.totalCommits}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-4">
                <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1"><Star className="size-3" /> Stars</p>
                <p className="text-xl font-bold">{repo.starCount}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-4">
                <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1"><Clock className="size-3" /> Last Commit</p>
                <p className="text-sm font-medium">{repo.lastCommitDate || "Never"}</p>
              </CardContent>
            </Card>
          </div>

          {repo.tags && repo.tags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {repo.tags.map((tag) => (
                <Badge key={tag} variant="secondary">{tag}</Badge>
              ))}
            </div>
          )}

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Activity</CardTitle>
            </CardHeader>
            <CardContent>
              <Heatmap data={heatmapData ?? []} />
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Commits ───────────────────────────────────────── */}
        <TabsContent value="commits" className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold">Commits</h2>
            {isOwner && (
              <Button size="sm" onClick={() => setCommitDialogOpen(true)} data-testid="add-commit-button">
                <Plus className="size-4 mr-1" />
                Add Commit
              </Button>
            )}
          </div>

          {commits && commits.length > 0 ? (
            <div className="space-y-3">
              {commits.map((c) => (
                <Card key={c.id} data-testid={`commit-${c.id}`}>
                  <CardContent className="py-3 flex items-start gap-4">
                    <div className="pt-1">
                      <EffortDots score={c.effortScore} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-medium">{c.commitDate}</span>
                        {c.mood && <span>{c.mood}</span>}
                        <span className="text-muted-foreground flex items-center gap-1">
                          <Clock className="size-3" />
                          {c.durationMinutes}m
                        </span>
                      </div>
                      {c.note && <p className="text-sm text-muted-foreground mt-1">{c.note}</p>}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="py-12 text-center">
                <p className="text-muted-foreground">No commits yet. Log your first effort!</p>
              </CardContent>
            </Card>
          )}

          <QuickCommitDialog
            open={commitDialogOpen}
            onOpenChange={(open) => {
              setCommitDialogOpen(open);
              if (!open) {
                qc.invalidateQueries({ queryKey: [`/api/repos/${repoId}/commits`] });
                qc.invalidateQueries({ queryKey: [`/api/repos/${repoId}/heatmap`] });
                qc.invalidateQueries({ queryKey: [`/api/repos/${repoId}`] });
              }
            }}
            defaultRepoId={repoId}
          />
        </TabsContent>

        {/* ── Issues ────────────────────────────────────────── */}
        <TabsContent value="issues" className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold">Issues</h2>
            {isOwner && (
              <Button size="sm" onClick={() => setIssueDialogOpen(true)} data-testid="add-issue-button">
                <Plus className="size-4 mr-1" />
                New Issue
              </Button>
            )}
          </div>

          {issues && issues.length > 0 ? (
            <div className="space-y-2">
              {issues.map((issue) => (
                <IssueRow key={issue.id} issue={issue} isOwner={isOwner} repoId={repoId} />
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="py-12 text-center">
                <AlertCircle className="size-8 mx-auto mb-3 text-muted-foreground" />
                <p className="text-muted-foreground">No issues yet.</p>
              </CardContent>
            </Card>
          )}

          <NewIssueDialog
            open={issueDialogOpen}
            onOpenChange={setIssueDialogOpen}
            repoId={repoId}
          />
        </TabsContent>

        {/* ── Pull Requests ─────────────────────────────────── */}
        <TabsContent value="prs" className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold">Pull Requests</h2>
            <Button size="sm" onClick={() => setPrDialogOpen(true)} data-testid="add-pr-button">
              <Plus className="size-4 mr-1" />
              New PR
            </Button>
          </div>

          {prs && prs.length > 0 ? (
            <div className="space-y-2">
              {prs.map((pr) => (
                <Card
                  key={pr.id}
                  className="cursor-pointer hover:border-primary/40 transition-colors"
                  onClick={() => setSelectedPrId(selectedPrId === pr.id ? null : pr.id)}
                  data-testid={`pr-${pr.id}`}
                >
                  <CardContent className="py-3">
                    <div className="flex items-center gap-2">
                      <GitPullRequest className={`size-4 ${pr.status === "merged" ? "text-purple-400" : pr.status === "closed" ? "text-destructive" : "text-primary"}`} />
                      <span className="font-medium text-sm">{pr.title}</span>
                      <Badge variant={pr.status === "open" ? "default" : "secondary"} className="text-xs ml-auto">
                        {pr.status}
                      </Badge>
                    </div>
                    {pr.description && <p className="text-xs text-muted-foreground mt-1 ml-6">{pr.description}</p>}
                    {selectedPrId === pr.id && (
                      <div className="mt-3 ml-6" onClick={(e) => e.stopPropagation()}>
                        <PrComments prId={pr.id} />
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="py-12 text-center">
                <GitPullRequest className="size-8 mx-auto mb-3 text-muted-foreground" />
                <p className="text-muted-foreground">No pull requests yet.</p>
              </CardContent>
            </Card>
          )}

          <NewPrDialog
            open={prDialogOpen}
            onOpenChange={setPrDialogOpen}
            repoId={repoId}
          />
        </TabsContent>

        {/* ── Settings ──────────────────────────────────────── */}
        {isOwner && (
          <TabsContent value="settings" className="space-y-4">
            <RepoSettings repo={repo} />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}

// ── Issue Row ────────────────────────────────────────────────

function IssueRow({ issue, isOwner, repoId }: { issue: Issue; isOwner: boolean; repoId: string }) {
  const { toast } = useToast();
  const qc = useQueryClient();

  const toggleMutation = useMutation({
    mutationFn: async () => {
      const newStatus = issue.status === "open" ? "closed" : "open";
      const res = await apiRequest("PATCH", `/api/issues/${issue.id}`, { status: newStatus });
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [`/api/repos/${repoId}/issues`] });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  return (
    <Card data-testid={`issue-${issue.id}`}>
      <CardContent className="py-3 flex items-start gap-3">
        <CircleDot className={`size-4 mt-0.5 ${issue.status === "open" ? "text-primary" : "text-muted-foreground"}`} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-sm">{issue.title}</span>
            <Badge variant={issue.status === "open" ? "default" : "secondary"} className="text-xs">
              {issue.status}
            </Badge>
          </div>
          {issue.description && <p className="text-xs text-muted-foreground mt-1">{issue.description}</p>}
          {issue.tags && issue.tags.length > 0 && (
            <div className="flex gap-1 mt-2">
              {issue.tags.map((tag) => (
                <Badge key={tag} variant="outline" className={`text-[10px] ${issueTagColor(tag)}`}>
                  {tag}
                </Badge>
              ))}
            </div>
          )}
        </div>
        {isOwner && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => toggleMutation.mutate()}
            disabled={toggleMutation.isPending}
            data-testid={`issue-toggle-${issue.id}`}
          >
            {issue.status === "open" ? "Close" : "Reopen"}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

// ── New Issue Dialog ─────────────────────────────────────────

function NewIssueDialog({ open, onOpenChange, repoId }: { open: boolean; onOpenChange: (v: boolean) => void; repoId: string }) {
  const { toast } = useToast();
  const qc = useQueryClient();

  const form = useForm<{ title: string; description: string; tags: string }>({
    defaultValues: { title: "", description: "", tags: "" },
  });

  const mutation = useMutation({
    mutationFn: async (values: { title: string; description: string; tags: string }) => {
      const res = await apiRequest("POST", "/api/issues", {
        repoId,
        title: values.title,
        description: values.description || undefined,
        tags: values.tags ? values.tags.split(",").map((t) => t.trim()).filter(Boolean) : [],
      });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Issue created!" });
      qc.invalidateQueries({ queryKey: [`/api/repos/${repoId}/issues`] });
      form.reset();
      onOpenChange(false);
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="new-issue-dialog">
        <DialogHeader>
          <DialogTitle>New Issue</DialogTitle>
          <DialogDescription>Track a blocker, challenge, or obstacle.</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
            <FormField
              control={form.control}
              name="title"
              rules={{ required: "Title is required" }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Title</FormLabel>
                  <FormControl>
                    <Input placeholder="Describe the issue" {...field} data-testid="issue-title-input" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea placeholder="More details..." {...field} data-testid="issue-description-input" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="tags"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tags (comma-separated)</FormLabel>
                  <FormControl>
                    <Input placeholder="burnout, time, energy, motivation, health" {...field} data-testid="issue-tags-input" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" className="w-full" disabled={mutation.isPending} data-testid="create-issue-submit">
              {mutation.isPending ? "Creating..." : "Create Issue"}
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

// ── New PR Dialog ────────────────────────────────────────────

function NewPrDialog({ open, onOpenChange, repoId }: { open: boolean; onOpenChange: (v: boolean) => void; repoId: string }) {
  const { toast } = useToast();
  const qc = useQueryClient();

  const form = useForm<{ title: string; description: string }>({
    defaultValues: { title: "", description: "" },
  });

  const mutation = useMutation({
    mutationFn: async (values: { title: string; description: string }) => {
      const res = await apiRequest("POST", "/api/prs", {
        repoId,
        title: values.title,
        description: values.description || undefined,
      });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "PR created!" });
      qc.invalidateQueries({ queryKey: [`/api/repos/${repoId}/prs`] });
      form.reset();
      onOpenChange(false);
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="new-pr-dialog">
        <DialogHeader>
          <DialogTitle>New Pull Request</DialogTitle>
          <DialogDescription>Propose a change or milestone.</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
            <FormField
              control={form.control}
              name="title"
              rules={{ required: "Title is required" }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Title</FormLabel>
                  <FormControl>
                    <Input placeholder="PR title" {...field} data-testid="pr-title-input" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea placeholder="What does this change?" {...field} data-testid="pr-description-input" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" className="w-full" disabled={mutation.isPending} data-testid="create-pr-submit">
              {mutation.isPending ? "Creating..." : "Create PR"}
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

// ── PR Comments ──────────────────────────────────────────────

function PrComments({ prId }: { prId: string }) {
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: comments } = useQuery<PrComment[]>({
    queryKey: [`/api/prs/${prId}/comments`],
  });

  const form = useForm<{ comment: string }>({
    defaultValues: { comment: "" },
  });

  const mutation = useMutation({
    mutationFn: async (values: { comment: string }) => {
      const res = await apiRequest("POST", `/api/prs/${prId}/comments`, {
        comment: values.comment,
      });
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [`/api/prs/${prId}/comments`] });
      form.reset();
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  return (
    <div className="space-y-3" data-testid={`pr-comments-${prId}`}>
      <Separator />
      <p className="text-xs font-medium flex items-center gap-1">
        <MessageSquare className="size-3" />
        Comments ({comments?.length ?? 0})
      </p>

      {comments && comments.length > 0 && (
        <div className="space-y-2">
          {comments.map((c) => (
            <div key={c.id} className="bg-muted/50 rounded-md p-2 text-xs" data-testid={`comment-${c.id}`}>
              <p>{c.comment}</p>
              <p className="text-muted-foreground mt-1">{new Date(c.createdAt).toLocaleDateString()}</p>
            </div>
          ))}
        </div>
      )}

      <Form {...form}>
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="flex gap-2">
          <FormField
            control={form.control}
            name="comment"
            rules={{ required: true }}
            render={({ field }) => (
              <FormItem className="flex-1">
                <FormControl>
                  <Input placeholder="Add a comment..." {...field} className="text-xs h-8" data-testid={`pr-comment-input-${prId}`} />
                </FormControl>
              </FormItem>
            )}
          />
          <Button type="submit" size="sm" disabled={mutation.isPending} data-testid={`pr-comment-submit-${prId}`}>
            Post
          </Button>
        </form>
      </Form>
    </div>
  );
}

// ── Repo Settings ────────────────────────────────────────────

function RepoSettings({ repo }: { repo: RepoDetail }) {
  const { toast } = useToast();
  const qc = useQueryClient();

  const form = useForm({
    defaultValues: {
      name: repo.name,
      description: repo.description ?? "",
      goalStatement: repo.goalStatement ?? "",
      tags: repo.tags?.join(", ") ?? "",
      privacy: repo.privacy ?? "public",
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (values: { name: string; description: string; goalStatement: string; tags: string; privacy: string }) => {
      const res = await apiRequest("PATCH", `/api/repos/${repo.id}`, {
        name: values.name,
        description: values.description || undefined,
        goalStatement: values.goalStatement || undefined,
        tags: values.tags ? values.tags.split(",").map((t) => t.trim()).filter(Boolean) : [],
        privacy: values.privacy,
      });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Repo updated!" });
      qc.invalidateQueries({ queryKey: [`/api/repos/${repo.id}`] });
      qc.invalidateQueries({ queryKey: ["/api/repos"] });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const archiveMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/repos/${repo.id}/archive`);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Repo archived" });
      qc.invalidateQueries({ queryKey: [`/api/repos/${repo.id}`] });
      qc.invalidateQueries({ queryKey: ["/api/repos"] });
    },
  });

  return (
    <div className="space-y-6 max-w-2xl" data-testid="repo-settings">
      <Card>
        <CardHeader>
          <CardTitle>General</CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit((v) => updateMutation.mutate(v))} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                rules={{ required: "Name is required" }}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input {...field} data-testid="settings-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea {...field} data-testid="settings-description" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="goalStatement"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Goal Statement</FormLabel>
                    <FormControl>
                      <Input {...field} data-testid="settings-goal" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="tags"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tags (comma-separated)</FormLabel>
                    <FormControl>
                      <Input {...field} data-testid="settings-tags" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="privacy"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Visibility</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="settings-privacy">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="public">Public</SelectItem>
                        <SelectItem value="private">Private</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit" disabled={updateMutation.isPending} data-testid="settings-save">
                {updateMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      <Card className="border-destructive/50">
        <CardHeader>
          <CardTitle className="text-destructive">Danger Zone</CardTitle>
          <CardDescription>This action cannot be undone.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            variant="destructive"
            onClick={() => archiveMutation.mutate()}
            disabled={archiveMutation.isPending || !!repo.archivedAt}
            data-testid="archive-repo-button"
          >
            <Archive className="size-4 mr-2" />
            {repo.archivedAt ? "Already Archived" : "Archive Repo"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
