import Sidebar from "./Sidebar";
import { Link } from "wouter";
import { Menu } from "lucide-react";
import { Button } from "./ui/button";
import { Sheet, SheetContent, SheetTrigger } from "./ui/sheet";
import { useAuth } from "@/hooks/use-auth";

export default function Layout({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();

  if (!user) {
    return <main className="min-h-screen bg-background">{children}</main>;
  }

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Header */}
        <header className="md:hidden flex items-center justify-between p-4 border-b bg-card sticky top-0 z-20">
          <span className="font-display font-bold text-xl text-primary">ColonyConnect</span>
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon">
                <Menu className="w-5 h-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="p-0 w-72">
               {/* Re-using Sidebar logic for mobile would be ideal, simplified for now */}
               <div className="p-6">
                 <h2 className="font-display font-bold text-xl mb-6">Menu</h2>
                 <nav className="space-y-4">
                   <Link href="/" className="block py-2 text-lg">Dashboard</Link>
                   <Link href="/complaints" className="block py-2 text-lg">Complaints</Link>
                   <Link href="/events" className="block py-2 text-lg">Events</Link>
                   <Link href="/polls" className="block py-2 text-lg">Polls</Link>
                 </nav>
               </div>
            </SheetContent>
          </Sheet>
        </header>

        <main className="flex-1 p-4 md:p-8 overflow-y-auto">
          <div className="max-w-7xl mx-auto space-y-8">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
