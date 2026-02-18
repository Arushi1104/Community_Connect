import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertUserSchema } from "@shared/schema";
import { z } from "zod";

export default function AuthPage() {
  const { login, register, isLoggingIn, isRegistering, user } = useAuth();
  const [, setLocation] = useLocation();

  if (user) {
    setLocation("/");
    return null;
  }

  const loginSchema = z.object({
    houseNumber: z.string().min(1, "House number is required"),
    password: z.string().min(1, "Password is required"),
  });

  type LoginForm = z.infer<typeof loginSchema>;
  type RegisterForm = z.infer<typeof insertUserSchema>;

  const LoginForm = () => {
    const { register: formRegister, handleSubmit, formState: { errors } } = useForm<LoginForm>({
      resolver: zodResolver(loginSchema)
    });

    return (
      <form onSubmit={handleSubmit((data) => login(data))} className="space-y-4 mt-4">
        <div className="space-y-2">
          <Label htmlFor="houseNumber">House Number</Label>
          <Input id="houseNumber" {...formRegister("houseNumber")} placeholder="A-101" />
          {errors.houseNumber && <span className="text-destructive text-sm">{errors.houseNumber.message}</span>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input id="password" type="password" {...formRegister("password")} />
          {errors.password && <span className="text-destructive text-sm">{errors.password.message}</span>}
        </div>
        <Button type="submit" className="w-full" disabled={isLoggingIn}>
          {isLoggingIn ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Sign In"}
        </Button>
      </form>
    );
  };

  const RegisterForm = () => {
    const { register: formRegister, handleSubmit, formState: { errors } } = useForm<RegisterForm>({
      resolver: zodResolver(insertUserSchema)
    });

    return (
      <form onSubmit={handleSubmit((data) => register(data))} className="space-y-4 mt-4">
        <div className="space-y-2">
          <Label htmlFor="reg-name">Full Name</Label>
          <Input id="reg-name" {...formRegister("name")} placeholder="John Doe" />
          {errors.name && <span className="text-destructive text-sm">{errors.name.message}</span>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="reg-house">House Number</Label>
          <Input id="reg-house" {...formRegister("houseNumber")} placeholder="A-101" />
          {errors.houseNumber && <span className="text-destructive text-sm">{errors.houseNumber.message}</span>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="reg-pass">Password</Label>
          <Input id="reg-pass" type="password" {...formRegister("password")} />
          {errors.password && <span className="text-destructive text-sm">{errors.password.message}</span>}
        </div>
        <Button type="submit" className="w-full" disabled={isRegistering}>
          {isRegistering ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Create Account"}
        </Button>
      </form>
    );
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-center items-center bg-primary text-primary-foreground p-12">
        <div className="max-w-lg space-y-6 text-center">
          {/* scenic mountain landscape - community vibe */}
          <div className="mb-8 relative w-full aspect-video rounded-2xl overflow-hidden shadow-2xl">
            <img 
              src="https://images.unsplash.com/photo-1560518883-ce09059ee971?w=800&auto=format&fit=crop&q=60" 
              alt="Community Life"
              className="object-cover w-full h-full"
            />
            <div className="absolute inset-0 bg-primary/20" />
          </div>
          <h1 className="text-4xl font-display font-bold">Welcome to ColonyConnect</h1>
          <p className="text-lg opacity-90">
            Empowering communities with smart management, transparent voting, and seamless communication.
          </p>
        </div>
      </div>

      <div className="flex items-center justify-center p-6 bg-background">
        <Card className="w-full max-w-md shadow-xl border-border/50">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-display">Get Started</CardTitle>
            <CardDescription>Manage your community life with ease</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="login" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="login">Login</TabsTrigger>
                <TabsTrigger value="register">Register</TabsTrigger>
              </TabsList>
              <TabsContent value="login">
                <LoginForm />
              </TabsContent>
              <TabsContent value="register">
                <RegisterForm />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
