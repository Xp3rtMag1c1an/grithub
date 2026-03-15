import { useForm } from "react-hook-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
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
import { Button } from "@/components/ui/button";

interface QuickCommitDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultRepoId?: string;
}

interface CommitFormValues {
  repoId: string;
  commitDate: string;
  effortScore: number;
  durationMinutes: number;
  note: string;
  mood: string;
}

const MOODS = ["🔥", "💪", "😊", "😐", "😓", "😴"];

const EFFORT_LABELS = [
  { value: 1, label: "Light", color: "bg-green-500" },
  { value: 2, label: "Moderate", color: "bg-emerald-500" },
  { value: 3, label: "Solid", color: "bg-yellow-500" },
  { value: 4, label: "Hard", color: "bg-orange-500" },
  { value: 5, label: "Intense", color: "bg-red-500" },
];

export function QuickCommitDialog({ open, onOpenChange, defaultRepoId }: QuickCommitDialogProps) {
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: repos } = useQuery<{ id: string; name: string }[]>({
    queryKey: ["/api/repos"],
    enabled: open,
  });

  const today = new Date().toISOString().split("T")[0];

  const form = useForm<CommitFormValues>({
    defaultValues: {
      repoId: defaultRepoId || "",
      commitDate: today,
      effortScore: 3,
      durationMinutes: 30,
      note: "",
      mood: "",
    },
  });

  const mutation = useMutation({
    mutationFn: async (values: CommitFormValues) => {
      const res = await apiRequest("POST", "/api/commits", {
        repoId: values.repoId,
        commitDate: values.commitDate,
        effortScore: values.effortScore,
        durationMinutes: values.durationMinutes,
        note: values.note || undefined,
        mood: values.mood || undefined,
      });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Commit logged!", description: "Keep the streak going." });
      qc.invalidateQueries({ queryKey: ["/api/repos"] });
      qc.invalidateQueries({ queryKey: ["/api/heatmap"] });
      qc.invalidateQueries({ queryKey: ["/api/analytics"] });
      form.reset({ repoId: defaultRepoId || "", commitDate: today, effortScore: 3, durationMinutes: 30, note: "", mood: "" });
      onOpenChange(false);
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" data-testid="quick-commit-dialog">
        <DialogHeader>
          <DialogTitle>Quick Commit</DialogTitle>
          <DialogDescription>Log today's effort for a repo.</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
            <FormField
              control={form.control}
              name="repoId"
              rules={{ required: "Select a repo" }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Repo</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger data-testid="commit-repo-select">
                        <SelectValue placeholder="Select repo" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {repos?.map((r) => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="commitDate"
              rules={{ required: "Date is required" }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Date</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} data-testid="commit-date" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="effortScore"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Effort Score</FormLabel>
                  <div className="flex gap-2" data-testid="commit-effort">
                    {EFFORT_LABELS.map((e) => (
                      <button
                        key={e.value}
                        type="button"
                        onClick={() => field.onChange(e.value)}
                        className={`flex flex-col items-center gap-1 p-2 rounded-md border transition-colors ${
                          field.value === e.value
                            ? "border-primary bg-primary/10"
                            : "border-transparent hover:border-muted-foreground/20"
                        }`}
                        data-testid={`effort-${e.value}`}
                      >
                        <div className={`w-3 h-3 rounded-full ${e.color}`} />
                        <span className="text-[10px] text-muted-foreground">{e.label}</span>
                      </button>
                    ))}
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="durationMinutes"
              rules={{ required: "Duration is required", min: { value: 1, message: "Min 1 minute" } }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Duration (minutes)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      {...field}
                      onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                      data-testid="commit-duration"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="mood"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Mood (optional)</FormLabel>
                  <div className="flex gap-2" data-testid="commit-mood">
                    {MOODS.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => field.onChange(field.value === m ? "" : m)}
                        className={`text-xl p-1 rounded-md transition-colors ${
                          field.value === m
                            ? "bg-primary/10 ring-1 ring-primary"
                            : "hover:bg-muted"
                        }`}
                        data-testid={`mood-${m}`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="note"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Note (optional)</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="What did you work on?"
                      {...field}
                      data-testid="commit-note"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Button
              type="submit"
              className="w-full"
              disabled={mutation.isPending}
              data-testid="commit-submit"
            >
              {mutation.isPending ? "Logging..." : "Log Commit"}
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
