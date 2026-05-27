import {
  pgTable,
  uuid,
  varchar,
  jsonb,
  timestamp,
} from "drizzle-orm/pg-core";
import { formsTable, formFieldsTable } from "./form";

export const analyticsEventsTable = pgTable("analytics_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  formId: uuid("form_id")
    .notNull()
    .references(() => formsTable.id, { onDelete: "cascade" }),
  eventType: varchar("event_type", { length: 20 }).notNull(), // VIEW, START, SUBMIT, DROP_OFF
  fieldId: uuid("field_id").references(() => formFieldsTable.id, { onDelete: "cascade" }), // Tracks drop-offs per field
  sessionId: uuid("session_id"), // Funnel session identifier
  metadata: jsonb("metadata"), // Holds OS, browser, screen size
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type SelectAnalyticsEvent = typeof analyticsEventsTable.$inferSelect;
export type InsertAnalyticsEvent = typeof analyticsEventsTable.$inferInsert;
