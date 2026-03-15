import { useQuery } from "@tanstack/react-query";
import { RepoCard } from "@/components/repo-card";
import { Card, CardContent } from "@/components/ui/card";
import { Star } from "lucide-react";

interface StarredRepo {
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

export default function Starred() {
  const { data: repos } = useQuery<StarredRepo[]>({
    queryKey: ["/api/starred"],
  });

  return (
    <div className="space-y-6" data-testid="starred-page">
      <h1 className="text-2xl font-bold tracking-tight">Starred Repos</h1>

      {repos && repos.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {repos.map((repo) => (
            <RepoCard key={repo.id} {...repo} />
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <Star className="size-12 mx-auto mb-4 text-muted-foreground" />
            <p className="text-muted-foreground">No starred repos yet. Explore and star repos you find interesting!</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
