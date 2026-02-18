import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { Complaint, InsertComplaint, User } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";

type ComplaintWithUser = Complaint & { user: User };

export function useComplaints() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: complaints, isLoading } = useQuery({
    queryKey: [api.complaints.list.path],
    queryFn: async () => {
      const res = await fetch(api.complaints.list.path);
      if (!res.ok) throw new Error("Failed to fetch complaints");
      return await res.json() as ComplaintWithUser[];
    },
  });

  const createComplaintMutation = useMutation({
    mutationFn: async (data: InsertComplaint) => {
      const res = await fetch(api.complaints.create.path, {
        method: api.complaints.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to create complaint");
      return await res.json() as Complaint;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.complaints.list.path] });
      toast({ title: "Complaint Submitted", description: "We have received your report." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to submit complaint.", variant: "destructive" });
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: "pending" | "in_progress" | "resolved" }) => {
      const url = buildUrl(api.complaints.updateStatus.path, { id });
      const res = await fetch(url, {
        method: api.complaints.updateStatus.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("Failed to update status");
      return await res.json() as Complaint;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.complaints.list.path] });
      toast({ title: "Status Updated", description: "Complaint status has been changed." });
    },
  });

  return {
    complaints,
    isLoading,
    createComplaint: createComplaintMutation.mutate,
    isCreating: createComplaintMutation.isPending,
    updateStatus: updateStatusMutation.mutate,
    isUpdating: updateStatusMutation.isPending,
  };
}
