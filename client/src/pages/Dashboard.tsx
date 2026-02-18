import { useComplaints } from "@/hooks/use-complaints";
import { useEvents } from "@/hooks/use-events";
import { useAuth } from "@/hooks/use-auth";
import Map from "@/components/Map";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, AlertCircle, Calendar } from "lucide-react";
import { motion } from "framer-motion";

export default function Dashboard() {
  const { user } = useAuth();
  const { complaints, isLoading: complaintsLoading } = useComplaints();
  const { events, isLoading: eventsLoading } = useEvents();

  if (complaintsLoading || eventsLoading) {
    return (
      <div className="flex justify-center items-center h-96">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const markers = [
    ...(complaints?.map(c => ({
      id: c.id,
      lat: c.location.lat,
      lng: c.location.lng,
      title: c.title,
      type: "complaint" as const
    })) || []),
    ...(events?.map(e => ({
      id: e.id,
      lat: e.location.lat,
      lng: e.location.lng,
      title: e.title,
      type: "event" as const
    })) || [])
  ];

  // Calculate quick stats
  const pendingComplaints = complaints?.filter(c => c.status === "pending").length || 0;
  const upcomingEvents = events?.filter(e => new Date(e.date) > new Date()).length || 0;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Community Overview</h1>
          <p className="text-muted-foreground mt-1">Welcome back, {user?.name}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <Card className="shadow-sm hover:shadow-md transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Pending Complaints</CardTitle>
              <AlertCircle className="w-4 h-4 text-orange-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{pendingComplaints}</div>
              <p className="text-xs text-muted-foreground">Requires attention</p>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
        >
          <Card className="shadow-sm hover:shadow-md transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Upcoming Events</CardTitle>
              <Calendar className="w-4 h-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{upcomingEvents}</div>
              <p className="text-xs text-muted-foreground">Happening soon</p>
            </CardContent>
          </Card>
        </motion.div>
        
        {/* Can add more stats here */}
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4 }}
        className="h-[500px] w-full"
      >
        <Card className="h-full flex flex-col shadow-md overflow-hidden">
          <CardHeader className="border-b bg-muted/20">
            <CardTitle>Interactive Map</CardTitle>
          </CardHeader>
          <div className="flex-1 relative">
            <Map 
              markers={markers} 
              center={[51.505, -0.09]} // Default center, ideally should come from user's community setting
              className="h-full w-full rounded-none border-0" 
            />
          </div>
        </Card>
      </motion.div>
    </div>
  );
}
