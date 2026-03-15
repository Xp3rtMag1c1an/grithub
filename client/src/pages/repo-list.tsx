import { useState } from "react";
import { useForm } from "react-hook-form";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { RepoCard } from "@/components/repo-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import { Plus, FolderGit2 } from "lucide-react";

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

interface NewRepoFormValues {
  name: string;
  description: string;
  goalStatement: string;
  tags: string;
  privacy: string;
}

export default function RepoList() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: repos } = useQuery<RepoWithStats[]>({
    queryKey: ["/api/repos"],
  });

  const form = useForm<NewRepoFormValues>({
    defaultValues: { name: "", description: "", goalStatement: "", tags: "", privacy: "public" },
  });

  const createMutation = useMutation({
    mutationFn: async (values: NewRepoFormValues) => {
      const res = await apiRequest("POST", "/api/repos", {
        name: values.name,
        description: values.description || undefined,
        goalStatement: values.goalStatement || undefined,
        tags: values.tags ? values.tags.split(",").map((t) => t.trim()).filter(Boolean) : [],
        privacy: values.privacy,
      });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Repo created!" });
      qc.invalidateQueries({ queryKey: ["/api/repos"] });
      form.reset();
      setDialogOpen(false);
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  return (
    <div className="space-y-6" data-testid="repo-list-page">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">My Repos</h1>
        <Button onClick={() => setDialogOpen(true)} data-testid="new-repo-button">
          <Plus className="size-4 mr-2" />
          New Repo
        </Button>
      </div>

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
            <p className="text-muted-foreground mb-4">No repos yet. Create your first one!</p>
            <Button onClick={() => setDialogOpen(true)} data-testid="empty-new-repo-button">
              <Plus className="size-4 mr-2" />
              Create Repo
            </Button>
          </CardContent>
        </Card>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent data-testid="new-repo-dialog">
          <DialogHeader>
            <DialogTitle>Create New Repo</DialogTitle>
            <DialogDescription>Track a new project or habit.</DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit((v) => createMutation.mutate(v))} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                rules={{ required: "Name is required" }}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input placeholder="my-project" {...field} data-testid="repo-name-input" />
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
                      <Textarea placeholder="What is this repo about?" {...field} data-testid="repo-description-input" />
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
                      <Input placeholder="e.g. Ship MVP by March" {...field} data-testid="repo-goal-input" />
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
                      <Input placeholder="coding, health, reading" {...field} data-testid="repo-tags-input" />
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
                        <SelectTrigger data-testid="repo-privacy-select">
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
              <Button type="submit" className="w-full" disabled={createMutation.isPending} data-testid="create-repo-submit">
                {createMutation.isPending ? "Creating..." : "Create Repo"}
              </Button>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
