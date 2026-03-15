import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Heatmap } from "@/components/heatmap";
import { RepoCard } from "@/components/repo-card";
import { QuickCommitDialog } from "@/components/quick-commit-dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Flame, TrendingUp, Calendar, Plus, FolderGit2 } from "lucide-react";

interface Analytics {
  globalStreak: number;
  recoveryScore: number;
  last7: number;
  last30: number;
  last90: number;
  totalCommits: number;
}

interface HeatmapEntry {
  date: string;
  count: number;
  effort: number;
}

interface RepoWithStats {
  id: string;
  name: string;
  description: string | null;
  tags: string[] | null;
  privacy: string | null;
  forkedFromRepoId: string | null;
  streak: number;
  totalCommits: number;
  lastCommitDate: string | null;
  starCount: number;
}

export default function Dashboard() {
  const [commitOpen, setCommitOpen] = useState(false);

  const { data: analytics } = useQuery<Analytics>({
    queryKey: ["/api/analytics"],
  });

  const { data: heatmapData } = useQuery<HeatmapEntry[]>({
    queryKey: ["/api/heatmap"],
  });

  const { data: repos } = useQuery<RepoWithStats[]>({
    queryKey: ["/api/repos"],
  });

  return (
    <div className="space-y-6" data-testid="dashboard-page">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <Button onClick={() => setCommitOpen(true)} data-testid="quick-commit-button">
          <Plus className="size-4 mr-2" />
          Quick Commit
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card data-testid="stat-streak">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
              <Flame className="size-4 text-orange-400" />
              Global Streak
            </div>
            <p className="text-2xl font-bold">{analytics?.globalStreak ?? 0}<span className="text-sm font-normal text-muted-foreground ml-1">days</span></p>
          </CardContent>
        </Card>
        <Card data-testid="stat-recovery">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
              <TrendingUp className="size-4 text-primary" />
              Recovery Score
            </div>
            <p className="text-2xl font-bold">{analytics?.recoveryScore ?? 0}<span className="text-sm font-normal text-muted-foreground ml-1">%</span></p>
          </CardContent>
        </Card>
        <Card data-testid="stat-7d">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
              <Calendar className="size-4" />
              Last 7 Days
            </div>
            <p className="text-2xl font-bold">{analytics?.last7 ?? 0}<span className="text-sm font-normal text-muted-foreground ml-1">commits</span></p>
          </CardContent>
        </Card>
        <Card data-testid="stat-30d">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
              <Calendar className="size-4" />
              Last 30 Days
            </div>
            <p className="text-2xl font-bold">{analytics?.last30 ?? 0}<span className="text-sm font-normal text-muted-foreground ml-1">commits</span></p>
          </CardContent>
        </Card>
      </div>

      {/* Heatmap */}
      <Card data-testid="heatmap-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Contribution Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <Heatmap data={heatmapData ?? []} />
        </CardContent>
      </Card>

      {/* Repos Grid */}
      <div>
        <h2 className="text-lg font-semibold mb-3">Your Repos</h2>
        {repos && repos.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {repos.map((repo) => (
              <RepoCard key={repo.id} {...repo} />
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="py-12 text-center">
              <FolderGit2 className="size-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground">No repos yet. Create your first repo to start tracking.</p>
            </CardContent>
          </Card>
        )}
      </div>

      <QuickCommitDialog open={commitOpen} onOpenChange={setCommitOpen} />
    </div>
  );
}
