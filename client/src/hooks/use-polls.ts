import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { Poll, InsertPoll, Vote } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";

type PollWithVotes = Poll & { votes: Vote[] };

export function usePolls() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: polls, isLoading } = useQuery({
    queryKey: [api.polls.list.path],
    queryFn: async () => {
      const res = await fetch(api.polls.list.path);
      if (!res.ok) throw new Error("Failed to fetch polls");
      return await res.json() as PollWithVotes[];
    },
  });

  const createPollMutation = useMutation({
    mutationFn: async (data: InsertPoll) => {
      const res = await fetch(api.polls.create.path, {
        method: api.polls.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to create poll");
      return await res.json() as Poll;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.polls.list.path] });
      toast({ title: "Poll Created", description: "New poll is now active." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create poll.", variant: "destructive" });
    },
  });

  const voteMutation = useMutation({
    mutationFn: async ({ pollId, optionIndex }: { pollId: number; optionIndex: number }) => {
      const url = buildUrl(api.polls.vote.path, { id: pollId });
      const res = await fetch(url, {
        method: api.polls.vote.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ optionIndex }),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to vote");
      }
      return await res.json() as Vote;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.polls.list.path] });
      toast({ title: "Vote Recorded", description: "Thank you for participating!" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  return {
    polls,
    isLoading,
    createPoll: createPollMutation.mutate,
    isCreating: createPollMutation.isPending,
    vote: voteMutation.mutate,
    isVoting: voteMutation.isPending,
  };
}
