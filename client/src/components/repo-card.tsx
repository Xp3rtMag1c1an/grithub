import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Star, GitFork, Flame, Clock } from "lucide-react";

interface RepoCardProps {
  id: string;
  name: string;
  description?: string | null;
  tags?: string[] | null;
  streak?: number;
  totalCommits?: number;
  lastCommitDate?: string | null;
  starCount?: number;
  ownerUsername?: string;
  privacy?: string | null;
  forkedFromRepoId?: string | null;
}

export function RepoCard({
  id,
  name,
  description,
  tags,
  streak,
  totalCommits,
  lastCommitDate,
  starCount,
  ownerUsername,
  privacy,
  forkedFromRepoId,
}: RepoCardProps) {
  return (
    <Link href={`/repos/${id}`}>
      <Card
        className="hover:border-primary/40 transition-colors cursor-pointer h-full"
        data-testid={`repo-card-${id}`}
      >
        <CardHeader className="pb-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <CardTitle className="text-base truncate flex items-center gap-2">
                {ownerUsername && (
                  <span className="text-muted-foreground font-normal">{ownerUsername}/</span>
                )}
                {name}
                {privacy === "private" && (
                  <Badge variant="outline" className="text-[10px] ml-1">Private</Badge>
                )}
              </CardTitle>
            </div>
            {forkedFromRepoId && (
              <GitFork className="size-3.5 text-muted-foreground shrink-0 mt-1" />
            )}
          </div>
          {description && (
            <p className="text-sm text-muted-foreground line-clamp-2 mt-1">{description}</p>
          )}
        </CardHeader>
        <CardContent className="pb-4">
          {tags && tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mb-3">
              {tags.map((tag) => (
                <Badge key={tag} variant="secondary" className="text-[10px]">
                  {tag}
                </Badge>
              ))}
            </div>
          )}
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            {typeof starCount === "number" && (
              <span className="flex items-center gap-1" data-testid={`repo-stars-${id}`}>
                <Star className="size-3" />
                {starCount}
              </span>
            )}
            {typeof streak === "number" && streak > 0 && (
              <span className="flex items-center gap-1 text-orange-400" data-testid={`repo-streak-${id}`}>
                <Flame className="size-3" />
                {streak}d
              </span>
            )}
            {typeof totalCommits === "number" && (
              <span className="flex items-center gap-1">
                {totalCommits} commits
              </span>
            )}
            {lastCommitDate && (
              <span className="flex items-center gap-1">
                <Clock className="size-3" />
                {lastCommitDate}
              </span>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
