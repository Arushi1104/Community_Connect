import { useState } from "react";
import { useComplaints } from "@/hooks/use-complaints";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, Plus, MapPin, ImageIcon } from "lucide-react";
import StatusBadge from "@/components/StatusBadge";
import Map from "@/components/Map";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertComplaintSchema } from "@shared/schema";
import { z } from "zod";
import { motion, AnimatePresence } from "framer-motion";

export default function Complaints() {
  const { complaints, createComplaint, isCreating, updateStatus, isLoading } = useComplaints();
  const { user } = useAuth();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [filter, setFilter] = useState("all");

  const formSchema = insertComplaintSchema.extend({
    location: z.object({ lat: z.number(), lng: z.number() }),
  });

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      location: { lat: 51.505, lng: -0.09 }, // Default location
      images: [],
    }
  });

  const onSubmit = (data: z.infer<typeof formSchema>) => {
    createComplaint(data, {
      onSuccess: () => {
        setIsDialogOpen(false);
        form.reset();
      }
    });
  };

  const filteredComplaints = complaints?.filter(c => 
    filter === "all" ? true : c.status === filter
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold">Complaints</h1>
          <p className="text-muted-foreground">Report and track community issues.</p>
        </div>

        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button className="shadow-lg shadow-primary/25 hover:shadow-xl hover:-translate-y-0.5 transition-all">
              <Plus className="w-4 h-4 mr-2" />
              New Complaint
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Report an Issue</DialogTitle>
            </DialogHeader>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Title</Label>
                  <Input {...form.register("title")} placeholder="Broken streetlight..." />
                  {form.formState.errors.title && <span className="text-red-500 text-xs">{form.formState.errors.title.message}</span>}
                </div>
                <div className="space-y-2">
                  <Label>Category</Label>
                  <Select onValueChange={(val) => form.setValue("category", val)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="garbage">Garbage</SelectItem>
                      <SelectItem value="water">Water Supply</SelectItem>
                      <SelectItem value="electricity">Electricity</SelectItem>
                      <SelectItem value="security">Security</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                  {form.formState.errors.category && <span className="text-red-500 text-xs">{form.formState.errors.category.message}</span>}
                </div>
              </div>
              
              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea {...form.register("description")} placeholder="Describe the issue in detail..." />
                {form.formState.errors.description && <span className="text-red-500 text-xs">{form.formState.errors.description.message}</span>}
              </div>

              <div className="space-y-2">
                <Label>Location (Click on map)</Label>
                <div className="h-48 rounded-md overflow-hidden border">
                  <Map 
                    onLocationSelect={(lat, lng) => form.setValue("location", { lat, lng })}
                    selectedLocation={form.watch("location")}
                    center={[51.505, -0.09]}
                  />
                </div>
                <input type="hidden" {...form.register("location.lat")} />
              </div>

              <div className="flex justify-end pt-4">
                <Button type="submit" disabled={isCreating}>
                  {isCreating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Submit Report"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex gap-2 pb-4 overflow-x-auto">
        {["all", "pending", "in_progress", "resolved"].map((status) => (
          <Button
            key={status}
            variant={filter === status ? "default" : "outline"}
            size="sm"
            onClick={() => setFilter(status)}
            className="capitalize rounded-full"
          >
            {status.replace("_", " ")}
          </Button>
        ))}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-64 bg-muted/20 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <AnimatePresence>
            {filteredComplaints?.map((complaint) => (
              <motion.div
                key={complaint.id}
                layout
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.2 }}
              >
                <Card className="h-full flex flex-col hover:border-primary/50 transition-colors">
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <StatusBadge status={complaint.status as any} />
                      <span className="text-xs text-muted-foreground">
                        {new Date(complaint.createdAt!).toLocaleDateString()}
                      </span>
                    </div>
                    <CardTitle className="mt-2 text-xl truncate" title={complaint.title}>{complaint.title}</CardTitle>
                    <CardDescription className="flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      <span>Location attached</span>
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex-1">
                    <p className="text-sm text-muted-foreground line-clamp-3">
                      {complaint.description}
                    </p>
                    <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
                      <div className="w-6 h-6 rounded-full bg-secondary flex items-center justify-center font-bold">
                        {complaint.user.name.charAt(0)}
                      </div>
                      <span>Reported by {complaint.user.name}</span>
                    </div>
                  </CardContent>
                  
                  {user?.role === "admin" && (
                    <CardFooter className="border-t bg-muted/10 p-4">
                      <Select 
                        defaultValue={complaint.status} 
                        onValueChange={(val: any) => updateStatus({ id: complaint.id, status: val })}
                      >
                        <SelectTrigger className="w-full h-9">
                          <SelectValue placeholder="Update Status" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="pending">Mark as Pending</SelectItem>
                          <SelectItem value="in_progress">Mark In Progress</SelectItem>
                          <SelectItem value="resolved">Mark Resolved</SelectItem>
                        </SelectContent>
                      </Select>
                    </CardFooter>
                  )}
                </Card>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
