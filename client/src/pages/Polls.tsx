import { useState } from "react";
import { usePolls } from "@/hooks/use-polls";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Loader2, Plus, Check, X } from "lucide-react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertPollSchema } from "@shared/schema";
import { z } from "zod";
import { formatDistanceToNow } from "date-fns";

export default function Polls() {
  const { polls, createPoll, isCreating, vote, isVoting, isLoading } = usePolls();
  const { user } = useAuth();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  // Schema for poll creation with date string handling
  const formSchema = insertPollSchema.extend({
    expiresAt: z.string().transform(str => new Date(str)),
  });

  const form = useForm<any>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      options: ["", ""], // Start with 2 empty options
    }
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "options",
  });

  const onSubmit = (data: any) => {
    createPoll(data, {
      onSuccess: () => {
        setIsDialogOpen(false);
        form.reset();
      }
    });
  };

  const handleVote = (pollId: number, optionIndex: number) => {
    vote({ pollId, optionIndex });
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-display font-bold">Community Polls</h1>
          <p className="text-muted-foreground">Voice your opinion on important matters.</p>
        </div>

        {user?.role === "admin" && (
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="w-4 h-4 mr-2" />
                Create Poll
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>Create New Poll</DialogTitle>
              </DialogHeader>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="space-y-2">
                  <Label>Question</Label>
                  <Input {...form.register("question")} placeholder="e.g. Should we renovate the park?" />
                </div>
                <div className="space-y-2">
                  <Label>Expires At</Label>
                  <Input type="datetime-local" {...form.register("expiresAt")} />
                </div>
                
                <div className="space-y-2">
                  <Label>Options</Label>
                  {fields.map((field, index) => (
                    <div key={field.id} className="flex gap-2">
                      <Input 
                        {...form.register(`options.${index}`)} 
                        placeholder={`Option ${index + 1}`} 
                      />
                      {index > 1 && (
                        <Button type="button" variant="ghost" size="icon" onClick={() => remove(index)}>
                          <X className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  ))}
                  <Button type="button" variant="outline" size="sm" onClick={() => append("")} className="w-full">
                    <Plus className="w-4 h-4 mr-2" /> Add Option
                  </Button>
                </div>

                <Button type="submit" className="w-full" disabled={isCreating}>
                  {isCreating ? <Loader2 className="animate-spin w-4 h-4 mr-2" /> : "Launch Poll"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {polls?.map((poll) => {
          const totalVotes = poll.votes.length;
          const userVoted = poll.votes.find(v => v.userId === user?.id);
          const isExpired = new Date(poll.expiresAt) < new Date();

          return (
            <Card key={poll.id} className={`flex flex-col ${isExpired ? 'opacity-80' : ''}`}>
              <CardHeader>
                <div className="flex justify-between items-start mb-2">
                  <span className={`text-xs px-2 py-1 rounded-full ${isExpired ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
                    {isExpired ? 'Closed' : 'Active'}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    Ends {formatDistanceToNow(new Date(poll.expiresAt))}
                  </span>
                </div>
                <CardTitle>{poll.question}</CardTitle>
                <p className="text-sm text-muted-foreground">{totalVotes} votes total</p>
              </CardHeader>
              <CardContent className="flex-1 space-y-3">
                {poll.options.map((option: string, index: number) => {
                  const voteCount = poll.votes.filter(v => v.optionIndex === index).length;
                  const percentage = totalVotes > 0 ? Math.round((voteCount / totalVotes) * 100) : 0;
                  const isSelected = userVoted?.optionIndex === index;

                  return (
                    <div key={index} className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span className={isSelected ? "font-bold text-primary" : ""}>
                          {option} {isSelected && "(You)"}
                        </span>
                        <span className="font-mono text-muted-foreground">{percentage}%</span>
                      </div>
                      <div className="h-2 w-full bg-secondary rounded-full overflow-hidden">
                        <div 
                          className={`h-full transition-all duration-500 ${isSelected ? 'bg-primary' : 'bg-primary/50'}`}
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                      {!userVoted && !isExpired && (
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          className="w-full h-6 text-xs mt-1"
                          onClick={() => handleVote(poll.id, index)}
                          disabled={isVoting}
                        >
                          Vote
                        </Button>
                      )}
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
