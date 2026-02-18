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

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

export async function registerRoutes(httpServer: Server, app: Express): Promise<Server> {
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

  const requireAuth = (req: any, res: any, next: any) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    next();
  };

  // Auth Routes
  app.post(api.auth.register.path, async (req, res, next) => {
    try {
      const existingUser = await storage.getUserByHouseNumber(req.body.houseNumber);
      if (existingUser) return res.status(400).json({ message: "House number already registered" });
      const hashedPassword = await hashPassword(req.body.password);
      const user = await storage.createUser({ ...req.body, password: hashedPassword });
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

  // Complaint Routes
  app.get(api.complaints.list.path, requireAuth, async (req, res) => {
    const results = await storage.getComplaints();
    res.json(results);
  });

  app.post(api.complaints.create.path, requireAuth, async (req, res) => {
    let category = req.body.category;
    if (category?.toLowerCase() === "other") {
      try {
        const response = await openai.chat.completions.create({
          model: "gpt-4o",
          messages: [
            { role: "system", content: "Categorize community complaint: garbage, water, electricity, security, other. Return only the word." },
            { role: "user", content: `Title: ${req.body.title}\nDesc: ${req.body.description}` }
          ],
        });
        const aiCat = response.choices[0].message.content?.trim().toLowerCase();
        if (aiCat && ["garbage", "water", "electricity", "security"].includes(aiCat)) category = aiCat;
      } catch (e) { console.error(e); }
    }
    const complaint = await storage.createComplaint({ ...req.body, category, userId: (req.user as any).id });
    res.status(201).json(complaint);
  });

  app.patch(api.complaints.updateStatus.path, requireAuth, async (req, res) => {
    if ((req.user as any).role !== "admin") return res.sendStatus(403);
    const updated = await storage.updateComplaintStatus(Number(req.params.id), req.body.status);
    if (!updated) return res.sendStatus(404);
    res.json(updated);
  });

  // Event Routes
  app.get(api.events.list.path, requireAuth, async (req, res) => {
    await storage.cleanupExpiredEvents();
    res.json(await storage.getEvents());
  });

  app.get(api.events.upcoming.path, requireAuth, async (req, res) => {
    res.json(await storage.getUpcomingEvents(2));
  });

  app.post(api.events.create.path, requireAuth, async (req, res) => {
    const event = await storage.createEvent({ ...req.body, date: new Date(req.body.date), createdBy: (req.user as any).id });
    res.status(201).json(event);
  });

  app.delete(api.events.delete.path, requireAuth, async (req, res) => {
    if ((req.user as any).role !== "admin") return res.status(403).json({ message: "Only admins can delete events" });
    await storage.deleteEvent(Number(req.params.id));
    res.sendStatus(204);
  });

  // Poll Routes (Legacy Support)
  app.get(api.polls.list.path, requireAuth, async (req, res) => {
    res.json(await storage.getPolls());
  });

  app.post(api.polls.create.path, requireAuth, async (req, res) => {
    if ((req.user as any).role !== "admin") return res.sendStatus(403);
    const poll = await storage.createPoll({ ...req.body, expiresAt: new Date(req.body.expiresAt), createdBy: (req.user as any).id });
    res.status(201).json(poll);
  });

  app.post(api.polls.vote.path, requireAuth, async (req, res) => {
    const pollId = Number(req.params.id);
    const userId = (req.user as any).id;
    if (await storage.hasUserVoted(pollId, userId)) return res.status(400).json({ message: "Already voted" });
    const vote = await storage.createVote({ pollId, userId, optionIndex: req.body.optionIndex });
    res.status(201).json(vote);
  });

  // Post Routes (Community Feed)
  app.get(api.posts.list.path, requireAuth, async (req, res) => {
    res.json(await storage.getPosts());
  });

  app.post(api.posts.create.path, requireAuth, async (req, res) => {
    const post = await storage.createPost({ ...req.body, userId: (req.user as any).id });
    res.status(201).json(post);
  });

  app.put(api.posts.update.path, requireAuth, async (req, res) => {
    const post = await storage.updatePost(Number(req.params.id), req.body.content, (req.user as any).id);
    if (!post) return res.sendStatus(401);
    res.json(post);
  });

  app.delete(api.posts.delete.path, requireAuth, async (req, res) => {
    await storage.deletePost(Number(req.params.id), (req.user as any).id);
    res.sendStatus(204);
  });

  app.post(api.posts.like.path, requireAuth, async (req, res) => {
    await storage.toggleLike(Number(req.params.id), (req.user as any).id);
    res.json({ message: "Toggled like" });
  });

  app.post(api.posts.comment.path, requireAuth, async (req, res) => {
    const comment = await storage.createComment({ ...req.body, postId: Number(req.params.id), userId: (req.user as any).id });
    res.status(201).json(comment);
  });

  await seedDatabase();
  return httpServer;
}

async function seedDatabase() {
  const existingUsers = await storage.getUserByHouseNumber("ADMIN");
  if (!existingUsers) {
    console.log("Seeding database...");
    const adminPassword = await hashPassword("admin123");
    const admin = await storage.createUser({ houseNumber: "ADMIN", password: adminPassword, name: "Community Admin", role: "admin", isVerified: true });
    const userPassword = await hashPassword("user123");
    const user = await storage.createUser({ houseNumber: "A-101", password: userPassword, name: "John Doe", role: "resident", isVerified: true });
    await storage.createEvent({ title: "Community Cleanup Drive", description: "Join us!", date: new Date(Date.now() + 86400000), location: { lat: 28.6139, lng: 77.2090 }, createdBy: admin.id });
    await storage.createPoll({ question: "Install new lights?", options: ["Yes", "No"], expiresAt: new Date(Date.now() + 86400000), createdBy: admin.id });
    await storage.createPost({ content: "Welcome to our new community portal!", userId: admin.id });
    console.log("Database seeded!");
  }
}
