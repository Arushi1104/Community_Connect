import { useState } from "react";
import { useEvents } from "@/hooks/use-events";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Calendar as CalendarIcon, Clock, MapPin, Plus, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertEventSchema } from "@shared/schema";
import { format } from "date-fns";
import { z } from "zod";
import Map from "@/components/Map";

export default function Events() {
  const { events, createEvent, isCreating, isLoading } = useEvents();
  const { user } = useAuth();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  // Extend schema to handle date inputs from form (string) -> date object
  const formSchema = insertEventSchema.extend({
    location: z.object({ lat: z.number(), lng: z.number() }),
    date: z.string().transform(str => new Date(str)), // Input returns string
  });

  const form = useForm<any>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      location: { lat: 51.505, lng: -0.09 },
    }
  });

  const onSubmit = (data: any) => {
    createEvent(data, {
      onSuccess: () => {
        setIsDialogOpen(false);
        form.reset();
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-display font-bold">Community Events</h1>
          <p className="text-muted-foreground">Upcoming gatherings and activities.</p>
        </div>

        {user?.role === "admin" && (
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="w-4 h-4 mr-2" />
                Create Event
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-xl">
              <DialogHeader>
                <DialogTitle>Host New Event</DialogTitle>
              </DialogHeader>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="space-y-2">
                  <Label>Event Title</Label>
                  <Input {...form.register("title")} placeholder="Summer BBQ" />
                </div>
                <div className="space-y-2">
                  <Label>Date & Time</Label>
                  <Input type="datetime-local" {...form.register("date")} />
                </div>
                <div className="space-y-2">
                  <Label>Description</Label>
                  <Textarea {...form.register("description")} placeholder="Join us for..." />
                </div>
                <div className="space-y-2">
                  <Label>Location</Label>
                  <div className="h-40 rounded border overflow-hidden">
                    <Map 
                      onLocationSelect={(lat, lng) => form.setValue("location", { lat, lng })}
                      selectedLocation={form.watch("location")}
                      center={[51.505, -0.09]}
                    />
                  </div>
                  <input type="hidden" {...form.register("location.lat")} />
                </div>
                <Button type="submit" className="w-full" disabled={isCreating}>
                  {isCreating ? <Loader2 className="animate-spin w-4 h-4 mr-2" /> : "Publish Event"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Loading events...</div>
      ) : (
        <div className="space-y-4">
          {events?.map((event) => (
            <Card key={event.id} className="overflow-hidden hover:shadow-md transition-all border-l-4 border-l-primary">
              <div className="flex flex-col md:flex-row">
                <div className="bg-primary/5 p-6 flex flex-col justify-center items-center min-w-[120px] text-primary">
                  <span className="text-3xl font-bold font-display">
                    {format(new Date(event.date), "d")}
                  </span>
                  <span className="uppercase font-semibold tracking-wider text-sm">
                    {format(new Date(event.date), "MMM")}
                  </span>
                </div>
                <div className="flex-1 p-6">
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="text-xl font-bold">{event.title}</h3>
                  </div>
                  <div className="flex gap-4 text-sm text-muted-foreground mb-4">
                    <div className="flex items-center gap-1">
                      <Clock className="w-4 h-4" />
                      {format(new Date(event.date), "h:mm a")}
                    </div>
                    <div className="flex items-center gap-1">
                      <MapPin className="w-4 h-4" />
                      View on Map
                    </div>
                  </div>
                  <p className="text-muted-foreground">{event.description}</p>
                </div>
              </div>
            </Card>
          ))}
          {events?.length === 0 && (
            <div className="text-center py-12 bg-muted/20 rounded-xl border border-dashed">
              <p className="text-muted-foreground">No upcoming events scheduled.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
