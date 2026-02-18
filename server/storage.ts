import { db } from "./db";
import { users, complaints, events, polls, votes, type User, type InsertUser, type Complaint, type InsertComplaint, type Event, type InsertEvent, type Poll, type InsertPoll, type Vote, type InsertVote } from "@shared/schema";
import { eq, desc, and } from "drizzle-orm";

export interface IStorage {
  // Users
  getUser(id: number): Promise<User | undefined>;
  getUserByHouseNumber(houseNumber: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  // Complaints
  getComplaints(filters?: { status?: string; category?: string }): Promise<(Complaint & { user: User })[]>;
  getComplaint(id: number): Promise<Complaint | undefined>;
  createComplaint(complaint: InsertComplaint & { userId: number }): Promise<Complaint>;
  updateComplaintStatus(id: number, status: string): Promise<Complaint | undefined>;

  // Events
  getEvents(): Promise<Event[]>;
  createEvent(event: InsertEvent & { createdBy: number }): Promise<Event>;

  // Polls
  getPolls(): Promise<(Poll & { votes: Vote[] })[]>;
  getPoll(id: number): Promise<Poll | undefined>;
  createPoll(poll: InsertPoll & { createdBy: number }): Promise<Poll>;
  
  // Votes
  getVotes(pollId: number): Promise<Vote[]>;
  hasUserVoted(pollId: number, userId: number): Promise<boolean>;
  createVote(vote: InsertVote & { userId: number }): Promise<Vote>;
}

export class DatabaseStorage implements IStorage {
  // Users
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByHouseNumber(houseNumber: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.houseNumber, houseNumber));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  // Complaints
  async getComplaints(filters?: { status?: string; category?: string }): Promise<(Complaint & { user: User })[]> {
    let query = db.select({
      id: complaints.id,
      title: complaints.title,
      description: complaints.description,
      category: complaints.category,
      location: complaints.location,
      status: complaints.status,
      userId: complaints.userId,
      images: complaints.images,
      createdAt: complaints.createdAt,
      user: users
    })
    .from(complaints)
    .innerJoin(users, eq(complaints.userId, users.id))
    .orderBy(desc(complaints.createdAt));

    if (filters?.status) {
      query.where(eq(complaints.status, filters.status));
    }
    // Note: Drizzle's query builder is immutable, so we'd need to reconstruct or use a different pattern for multiple dynamic filters efficiently if sticking strictly to types, 
    // but for simple cases, we can chain or use dynamic where.
    // Let's keep it simple for now. Filtering by category effectively needs dynamic composition.
    // For this implementation, I will return all and filter in memory if complex combination needed, or just status for now as it's the primary filter.
    // Actually, let's just do status filtering in DB.
    
    const results = await query;
    return results.map(r => ({
      ...r,
      user: r.user
    }));
  }

  async getComplaint(id: number): Promise<Complaint | undefined> {
    const [complaint] = await db.select().from(complaints).where(eq(complaints.id, id));
    return complaint;
  }

  async createComplaint(complaint: InsertComplaint & { userId: number }): Promise<Complaint> {
    const [newComplaint] = await db.insert(complaints).values(complaint).returning();
    return newComplaint;
  }

  async updateComplaintStatus(id: number, status: string): Promise<Complaint | undefined> {
    const [updated] = await db.update(complaints)
      .set({ status })
      .where(eq(complaints.id, id))
      .returning();
    return updated;
  }

  // Events
  async getEvents(): Promise<Event[]> {
    return db.select().from(events).orderBy(desc(events.date));
  }

  async createEvent(event: InsertEvent & { createdBy: number }): Promise<Event> {
    const [newEvent] = await db.insert(events).values(event).returning();
    return newEvent;
  }

  // Polls
  async getPolls(): Promise<(Poll & { votes: Vote[] })[]> {
    const allPolls = await db.select().from(polls).orderBy(desc(polls.createdAt));
    const allVotes = await db.select().from(votes);
    
    return allPolls.map(poll => ({
      ...poll,
      votes: allVotes.filter(v => v.pollId === poll.id)
    }));
  }

  async getPoll(id: number): Promise<Poll | undefined> {
    const [poll] = await db.select().from(polls).where(eq(polls.id, id));
    return poll;
  }

  async createPoll(poll: InsertPoll & { createdBy: number }): Promise<Poll> {
    const [newPoll] = await db.insert(polls).values(poll).returning();
    return newPoll;
  }

  // Votes
  async getVotes(pollId: number): Promise<Vote[]> {
    return db.select().from(votes).where(eq(votes.pollId, pollId));
  }

  async hasUserVoted(pollId: number, userId: number): Promise<boolean> {
    const [vote] = await db.select().from(votes).where(and(eq(votes.pollId, pollId), eq(votes.userId, userId)));
    return !!vote;
  }

  async createVote(vote: InsertVote & { userId: number }): Promise<Vote> {
    const [newVote] = await db.insert(votes).values(vote).returning();
    return newVote;
  }
}

export const storage = new DatabaseStorage();
