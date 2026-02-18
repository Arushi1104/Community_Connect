import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import session from "express-session";
import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import MemoryStore from "memorystore";

import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const scryptAsync = promisify(scrypt);

async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

async function comparePassword(supplied: string, stored: string) {
  const [hashed, salt] = stored.split(".");
  const hashedBuf = Buffer.from(hashed, "hex");
  const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
  return timingSafeEqual(hashedBuf, suppliedBuf);
}

export async function registerRoutes(httpServer: Server, app: Express): Promise<Server> {
  // Auth Setup
  const SessionStore = MemoryStore(session);
  app.use(
    session({
      secret: process.env.SESSION_SECRET || "secret",
      resave: false,
      saveUninitialized: false,
      store: new SessionStore({
        checkPeriod: 86400000,
      }),
      cookie: { secure: process.env.NODE_ENV === "production" },
    })
  );

  app.use(passport.initialize());
  app.use(passport.session());

  passport.use(
    new LocalStrategy(
      { usernameField: "houseNumber" },
      async (houseNumber, password, done) => {
        try {
          const user = await storage.getUserByHouseNumber(houseNumber);
          if (!user) return done(null, false, { message: "Incorrect house number." });
          if (!(await comparePassword(password, user.password)))
            return done(null, false, { message: "Incorrect password." });
          return done(null, user);
        } catch (err) {
          return done(err);
        }
      }
    )
  );

  passport.serializeUser((user: any, done) => done(null, user.id));
  passport.deserializeUser(async (id: number, done) => {
    try {
      const user = await storage.getUser(id);
      done(null, user);
    } catch (err) {
      done(err);
    }
  });

  // Auth Routes
  app.post(api.auth.register.path, async (req, res, next) => {
    try {
      const existingUser = await storage.getUserByHouseNumber(req.body.houseNumber);
      if (existingUser) {
        return res.status(400).json({ message: "House number already registered" });
      }
      const hashedPassword = await hashPassword(req.body.password);
      const user = await storage.createUser({
        ...req.body,
        password: hashedPassword,
      });
      req.login(user, (err) => {
        if (err) return next(err);
        res.status(201).json(user);
      });
    } catch (err) {
      next(err);
    }
  });

  app.post(api.auth.login.path, passport.authenticate("local"), (req, res) => {
    res.status(200).json(req.user);
  });

  app.post(api.auth.logout.path, (req, res, next) => {
    req.logout((err) => {
      if (err) return next(err);
      res.status(200).json({ message: "Logged out" });
    });
  });

  app.get(api.auth.me.path, (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    res.json(req.user);
  });

  // Middleware to check auth
  const requireAuth = (req: any, res: any, next: any) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    next();
  };

  // Complaint Routes
  app.get(api.complaints.list.path, requireAuth, async (req, res) => {
    const complaints = await storage.getComplaints();
    res.json(complaints);
  });

  app.post(api.complaints.create.path, requireAuth, async (req, res) => {
    let category = req.body.category;

    // AI Categorization if category is "Other" or not provided (though schema enforces it, we might want to override or suggest)
    // The requirement says "When a complaint is submitted, AI classifies it"
    // We'll trust the AI if the user selects "Other" or if we want to auto-correct.
    // For now, let's say if the category is "Other", we try to classify it.
    if (category === "Other" || category === "other") {
      try {
        const response = await openai.chat.completions.create({
          model: "gpt-4o", // or gpt-4o-mini
          messages: [
            {
              role: "system",
              content: "You are a helpful assistant for a community management portal. Categorize the following complaint into one of these categories: garbage, water, electricity, security. If it fits none, return 'other'. Return only the category name in lowercase."
            },
            {
              role: "user",
              content: `Title: ${req.body.title}\nDescription: ${req.body.description}`
            }
          ],
        });
        const suggestedCategory = response.choices[0].message.content?.trim().toLowerCase();
        if (suggestedCategory && ["garbage", "water", "electricity", "security"].includes(suggestedCategory)) {
          category = suggestedCategory;
        }
      } catch (error) {
        console.error("AI Categorization failed:", error);
        // Fallback to "other" if AI fails
      }
    }

    const complaint = await storage.createComplaint({
      ...req.body,
      category, // Use the (possibly AI-updated) category
      userId: (req.user as any).id,
    });
    res.status(201).json(complaint);
  });

  app.patch(api.complaints.updateStatus.path, requireAuth, async (req, res) => {
    // Only admin can update status (simplified check)
    if ((req.user as any).role !== "admin") return res.sendStatus(403);
    
    const updated = await storage.updateComplaintStatus(
      Number(req.params.id),
      req.body.status
    );
    if (!updated) return res.sendStatus(404);
    res.json(updated);
  });

  // Event Routes
  app.get(api.events.list.path, requireAuth, async (req, res) => {
    const events = await storage.getEvents();
    res.json(events);
  });

  app.post(api.events.create.path, requireAuth, async (req, res) => {
    // Only admin can create events
    if ((req.user as any).role !== "admin") return res.sendStatus(403);

    const event = await storage.createEvent({
      ...req.body,
      createdBy: (req.user as any).id,
    });
    res.status(201).json(event);
  });

  // Poll Routes
  app.get(api.polls.list.path, requireAuth, async (req, res) => {
    const polls = await storage.getPolls();
    res.json(polls);
  });

  app.post(api.polls.create.path, requireAuth, async (req, res) => {
    // Only admin can create polls
    if ((req.user as any).role !== "admin") return res.sendStatus(403);

    const poll = await storage.createPoll({
      ...req.body,
      createdBy: (req.user as any).id,
    });
    res.status(201).json(poll);
  });

  app.post(api.polls.vote.path, requireAuth, async (req, res) => {
    const pollId = Number(req.params.id);
    const userId = (req.user as any).id;

    if (await storage.hasUserVoted(pollId, userId)) {
      return res.status(400).json({ message: "Already voted" });
    }

    const vote = await storage.createVote({
      pollId,
      userId,
      optionIndex: req.body.optionIndex,
    });
    res.status(201).json(vote);
  });
  
  // Seed Database with Initial Data if empty
  await seedDatabase();

  return httpServer;
}

async function seedDatabase() {
  const existingUsers = await storage.getUserByHouseNumber("ADMIN");
  if (!existingUsers) {
    console.log("Seeding database...");
    const adminPassword = await hashPassword("admin123");
    const admin = await storage.createUser({
      houseNumber: "ADMIN",
      password: adminPassword,
      name: "Community Admin",
      role: "admin",
      isVerified: true,
    });

    const userPassword = await hashPassword("user123");
    const user = await storage.createUser({
      houseNumber: "A-101",
      password: userPassword,
      name: "John Doe",
      role: "resident",
      isVerified: true,
    });

    // Sample Event
    await storage.createEvent({
      title: "Community Cleanup Drive",
      description: "Join us for a community cleanup this Saturday!",
      date: new Date("2024-12-01"),
      location: { lat: 28.6139, lng: 77.2090 },
      createdBy: admin.id,
    });

    // Sample Poll
    await storage.createPoll({
      question: "Should we install new park lights?",
      options: ["Yes", "No", "Maybe later"],
      expiresAt: new Date("2024-12-31"),
      createdBy: admin.id,
    });
    
    // Sample Complaint
    await storage.createComplaint({
      title: "Broken Streetlight",
      description: "The streetlight near block A is not working.",
      category: "electricity",
      location: { lat: 28.6140, lng: 77.2091 },
      images: [],
      userId: user.id,
    });

    console.log("Database seeded!");
  }
}
