import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { RepoCard } from "@/components/repo-card";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, Compass } from "lucide-react";

interface ExploreRepo {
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
  ownerUsername: string;
}

type SortOption = "stars" | "active" | "streak";

export default function Explore() {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortOption>("stars");

  const { data: repos } = useQuery<ExploreRepo[]>({
    queryKey: ["/api/repos/explore"],
  });

  const filtered = useMemo(() => {
    if (!repos) return [];
    let result = [...repos];

    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.description?.toLowerCase().includes(q) ||
          r.ownerUsername?.toLowerCase().includes(q) ||
          r.tags?.some((t) => t.toLowerCase().includes(q))
      );
    }

    switch (sort) {
      case "stars":
        result.sort((a, b) => (b.starCount ?? 0) - (a.starCount ?? 0));
        break;
      case "active":
        result.sort((a, b) => (b.totalCommits ?? 0) - (a.totalCommits ?? 0));
        break;
      case "streak":
        result.sort((a, b) => (b.streak ?? 0) - (a.streak ?? 0));
        break;
    }

    return result;
  }, [repos, search, sort]);

  return (
    <div className="space-y-6" data-testid="explore-page">
      <h1 className="text-2xl font-bold tracking-tight">Explore</h1>

      <div className="flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            placeholder="Search repos, tags, or users..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
            data-testid="explore-search"
          />
        </div>
        <Select value={sort} onValueChange={(v) => setSort(v as SortOption)}>
          <SelectTrigger className="w-44" data-testid="explore-sort">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="stars">Most Starred</SelectItem>
            <SelectItem value="active">Most Active</SelectItem>
            <SelectItem value="streak">Longest Streak</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((repo) => (
            <RepoCard key={repo.id} {...repo} />
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <Compass className="size-12 mx-auto mb-4 text-muted-foreground" />
            <p className="text-muted-foreground">
              {search ? "No repos match your search." : "No public repos yet. Be the first to share!"}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
