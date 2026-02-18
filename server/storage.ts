import { db } from "./db";
import { users, complaints, events, polls, votes, posts, comments, likes, type User, type InsertUser, type Complaint, type InsertComplaint, type Event, type InsertEvent, type Poll, type InsertPoll, type Vote, type InsertVote, type Post, type InsertPost, type Comment, type InsertComment, type Like } from "@shared/schema";
import { eq, desc, and, gt, sql, count } from "drizzle-orm";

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
  getUpcomingEvents(limit?: number): Promise<Event[]>;
  createEvent(event: InsertEvent & { createdBy: number }): Promise<Event>;
  deleteEvent(id: number): Promise<void>;
  cleanupExpiredEvents(): Promise<void>;

  // Polls
  getPolls(): Promise<(Poll & { votes: Vote[] })[]>;
  getPoll(id: number): Promise<Poll | undefined>;
  createPoll(poll: InsertPoll & { createdBy: number }): Promise<Poll>;
  
  // Votes
  getVotes(pollId: number): Promise<Vote[]>;
  hasUserVoted(pollId: number, userId: number): Promise<boolean>;
  createVote(vote: InsertVote & { userId: number }): Promise<Vote>;

  // Posts
  getPosts(): Promise<(Post & { user: User; comments: (Comment & { user: User })[]; likes: Like[] })[]>;
  createPost(post: InsertPost & { userId: number }): Promise<Post>;
  updatePost(id: number, content: string, userId: number): Promise<Post | undefined>;
  deletePost(id: number, userId: number): Promise<void>;
  
  // Comments
  createComment(comment: InsertComment & { userId: number }): Promise<Comment>;
  
  // Likes
  toggleLike(postId: number, userId: number): Promise<void>;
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

  async getUpcomingEvents(limit: number = 2): Promise<Event[]> {
    // Show events that haven't happened yet
    return db.select().from(events)
      .where(gt(events.date, new Date()))
      .orderBy(events.date)
      .limit(limit);
  }

  async createEvent(event: InsertEvent & { createdBy: number }): Promise<Event> {
    const [newEvent] = await db.insert(events).values(event).returning();
    return newEvent;
  }

  async deleteEvent(id: number): Promise<void> {
    await db.delete(events).where(eq(events.id, id));
  }

  async cleanupExpiredEvents(): Promise<void> {
    const twelveHoursAgo = new Date(Date.now() - 12 * 60 * 60 * 1000);
    await db.delete(events).where(sql`${events.date} < ${twelveHoursAgo}`);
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

  // Posts
  async getPosts(): Promise<(Post & { user: User; comments: (Comment & { user: User })[]; likes: Like[] })[]> {
    const allPosts = await db.select({
      id: posts.id,
      content: posts.content,
      userId: posts.userId,
      createdAt: posts.createdAt,
      user: users
    })
    .from(posts)
    .innerJoin(users, eq(posts.userId, users.id))
    .orderBy(desc(posts.createdAt));

    const allComments = await db.select({
      id: comments.id,
      postId: comments.postId,
      userId: comments.userId,
      content: comments.content,
      createdAt: comments.createdAt,
      user: users
    })
    .from(comments)
    .innerJoin(users, eq(comments.userId, users.id));

    const allLikes = await db.select().from(likes);

    return allPosts.map(post => ({
      ...post,
      comments: allComments.filter(c => c.postId === post.id),
      likes: allLikes.filter(l => l.postId === post.id)
    }));
  }

  async createPost(post: InsertPost & { userId: number }): Promise<Post> {
    const [newPost] = await db.insert(posts).values(post).returning();
    return newPost;
  }

  async updatePost(id: number, content: string, userId: number): Promise<Post | undefined> {
    const [updated] = await db.update(posts)
      .set({ content })
      .where(and(eq(posts.id, id), eq(posts.userId, userId)))
      .returning();
    return updated;
  }

  async deletePost(id: number, userId: number): Promise<void> {
    // Delete likes and comments first
    await db.delete(likes).where(eq(likes.postId, id));
    await db.delete(comments).where(eq(comments.postId, id));
    await db.delete(posts).where(and(eq(posts.id, id), eq(posts.userId, userId)));
  }

  // Comments
  async createComment(comment: InsertComment & { userId: number }): Promise<Comment> {
    const [newComment] = await db.insert(comments).values(comment).returning();
    return newComment;
  }

  // Likes
  async toggleLike(postId: number, userId: number): Promise<void> {
    const [existing] = await db.select().from(likes).where(and(eq(likes.postId, postId), eq(likes.userId, userId)));
    if (existing) {
      await db.delete(likes).where(eq(likes.id, existing.id));
    } else {
      await db.insert(likes).values({ postId, userId });
    }
  }
}

export const storage = new DatabaseStorage();
