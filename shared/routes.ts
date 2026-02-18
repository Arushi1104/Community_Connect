import { z } from "zod";
import { insertUserSchema, insertComplaintSchema, insertEventSchema, insertPollSchema, insertVoteSchema, insertPostSchema, insertCommentSchema, users, complaints, events, polls, votes, posts, comments, likes } from "./schema";

export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  unauthorized: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
};

export const api = {
  auth: {
    register: {
      method: "POST",
      path: "/api/register",
      input: insertUserSchema,
      responses: {
        201: z.custom<typeof users.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
    login: {
      method: "POST",
      path: "/api/login",
      input: z.object({ houseNumber: z.string(), password: z.string() }),
      responses: {
        200: z.custom<typeof users.$inferSelect>(),
        401: errorSchemas.unauthorized,
      },
    },
    logout: {
      method: "POST",
      path: "/api/logout",
      responses: {
        200: z.object({ message: z.string() }),
      },
    },
    me: {
      method: "GET",
      path: "/api/user",
      responses: {
        200: z.custom<typeof users.$inferSelect>(),
        401: errorSchemas.unauthorized,
      },
    },
  },
  complaints: {
    list: {
      method: "GET",
      path: "/api/complaints",
      input: z.object({
        status: z.enum(["pending", "in_progress", "resolved"]).optional(),
        category: z.string().optional(),
      }).optional(),
      responses: {
        200: z.array(z.custom<typeof complaints.$inferSelect & { user: typeof users.$inferSelect }>()),
      },
    },
    create: {
      method: "POST",
      path: "/api/complaints",
      input: insertComplaintSchema,
      responses: {
        201: z.custom<typeof complaints.$inferSelect>(),
        400: errorSchemas.validation,
        401: errorSchemas.unauthorized,
      },
    },
    updateStatus: {
      method: "PATCH",
      path: "/api/complaints/:id/status",
      input: z.object({ status: z.enum(["pending", "in_progress", "resolved"]) }),
      responses: {
        200: z.custom<typeof complaints.$inferSelect>(),
        404: errorSchemas.notFound,
        401: errorSchemas.unauthorized,
      },
    },
  },
  events: {
    list: {
      method: "GET",
      path: "/api/events",
      responses: {
        200: z.array(z.custom<typeof events.$inferSelect>()),
      },
    },
    upcoming: {
      method: "GET",
      path: "/api/events/upcoming",
      responses: {
        200: z.array(z.custom<typeof events.$inferSelect>()),
      },
    },
    create: {
      method: "POST",
      path: "/api/events",
      input: insertEventSchema,
      responses: {
        201: z.custom<typeof events.$inferSelect>(),
        400: errorSchemas.validation,
        401: errorSchemas.unauthorized,
      },
    },
    delete: {
      method: "DELETE",
      path: "/api/events/:id",
      responses: {
        204: z.null(),
        401: errorSchemas.unauthorized,
        403: z.object({ message: z.string() }),
      },
    },
  },
  polls: {
    list: {
      method: "GET",
      path: "/api/polls",
      responses: {
        200: z.array(z.custom<typeof polls.$inferSelect & { votes: typeof votes.$inferSelect[] }>()),
      },
    },
    create: {
      method: "POST",
      path: "/api/polls",
      input: insertPollSchema,
      responses: {
        201: z.custom<typeof polls.$inferSelect>(),
        400: errorSchemas.validation,
        401: errorSchemas.unauthorized,
      },
    },
    vote: {
      method: "POST",
      path: "/api/polls/:id/vote",
      input: z.object({ optionIndex: z.number() }),
      responses: {
        201: z.custom<typeof votes.$inferSelect>(),
        400: errorSchemas.validation,
        404: errorSchemas.notFound,
        401: errorSchemas.unauthorized,
      },
    },
  },
  posts: {
    list: {
      method: "GET",
      path: "/api/posts",
      responses: {
        200: z.array(z.custom<any>()), // Type inferred manually in implementation
      },
    },
    create: {
      method: "POST",
      path: "/api/posts",
      input: insertPostSchema,
      responses: {
        201: z.custom<typeof posts.$inferSelect>(),
        400: errorSchemas.validation,
        401: errorSchemas.unauthorized,
      },
    },
    update: {
      method: "PUT",
      path: "/api/posts/:id",
      input: insertPostSchema,
      responses: {
        200: z.custom<typeof posts.$inferSelect>(),
        401: errorSchemas.unauthorized,
      },
    },
    delete: {
      method: "DELETE",
      path: "/api/posts/:id",
      responses: {
        204: z.null(),
        401: errorSchemas.unauthorized,
      },
    },
    like: {
      method: "POST",
      path: "/api/posts/:id/like",
      responses: {
        200: z.object({ message: z.string() }),
        401: errorSchemas.unauthorized,
      },
    },
    comment: {
      method: "POST",
      path: "/api/posts/:id/comment",
      input: insertCommentSchema,
      responses: {
        201: z.custom<typeof comments.$inferSelect>(),
        401: errorSchemas.unauthorized,
      },
    },
  },
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      url = url.replace(`:${key}`, String(value));
    });
  }
  return url;
}
