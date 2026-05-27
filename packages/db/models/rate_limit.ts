import {
  pgTable,
  uuid,
  varchar,
  integer,
  timestamp,
} from "drizzle-orm/pg-core";

export const rateLimitsTable = pgTable("rate_limits", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: varchar("key", { length: 255 }).notNull().unique(), // e.g. "submit:192.168.1.1"
  limitCount: integer("limit_count").notNull(),
  windowMs: integer("window_ms").notNull(),
  resetAt: timestamp("reset_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type SelectRateLimit = typeof rateLimitsTable.$inferSelect;
export type InsertRateLimit = typeof rateLimitsTable.$inferInsert;
