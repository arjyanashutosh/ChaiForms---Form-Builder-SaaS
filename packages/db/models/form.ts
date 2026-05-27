import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  integer,
  jsonb,
  timestamp,
} from "drizzle-orm/pg-core";
import { usersTable } from "./user";

export const formsTable = pgTable("forms", {
  id: uuid("id").primaryKey().defaultRandom(),
  creatorId: uuid("creator_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  isPublished: boolean("is_published").default(false).notNull(),
  visibility: varchar("visibility", { length: 20 }).default("PRIVATE").notNull(), // PUBLIC, UNLISTED, PRIVATE
  slug: varchar("slug", { length: 255 }).notNull().unique(),
  theme: jsonb("theme"), // styling configurations
  submissionLimit: integer("submission_limit"),
  expiresAt: timestamp("expires_at"),
  passwordHash: varchar("password_hash", { length: 255 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").$onUpdate(() => new Date()),
  deletedAt: timestamp("deleted_at"),
});

export const formFieldsTable = pgTable("form_fields", {
  id: uuid("id").primaryKey().defaultRandom(),
  formId: uuid("form_id")
    .notNull()
    .references(() => formsTable.id, { onDelete: "cascade" }),
  type: varchar("type", { length: 50 }).notNull(), // short_text, long_text, email, number, single_select, multi_select, checkbox, dropdown, date, rating, phone, url, file_upload, linear_scale
  label: varchar("label", { length: 255 }).notNull(),
  description: text("description"),
  placeholder: varchar("placeholder", { length: 255 }),
  isRequired: boolean("is_required").default(false).notNull(),
  orderIndex: integer("order_index").notNull(),
  options: jsonb("options"), // select, dropdown options
  validationRules: jsonb("validation_rules"), // Zod rule metadata (regex, lengths, etc.)
  conditionalLogic: jsonb("conditional_logic"), // Branching rules
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").$onUpdate(() => new Date()),
});

export const formVersionsTable = pgTable("form_versions", {
  id: uuid("id").primaryKey().defaultRandom(),
  formId: uuid("form_id")
    .notNull()
    .references(() => formsTable.id, { onDelete: "cascade" }),
  versionNumber: integer("version_number").notNull(),
  fieldsData: jsonb("fields_data").notNull(), // Snapshot of form fields
  publishedAt: timestamp("published_at").defaultNow().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const responsesTable = pgTable("responses", {
  id: uuid("id").primaryKey().defaultRandom(),
  formId: uuid("form_id")
    .notNull()
    .references(() => formsTable.id, { onDelete: "cascade" }),
  sessionId: uuid("session_id"), // Tracks respondent funnel views
  respondentEmail: varchar("respondent_email", { length: 255 }),
  completionTimeSeconds: integer("completion_time_seconds"),
  ipAddress: varchar("ip_address", { length: 45 }),
  userAgent: text("user_agent"),
  deviceType: varchar("device_type", { length: 50 }),
  browser: varchar("browser", { length: 50 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const responseAnswersTable = pgTable("response_answers", {
  id: uuid("id").primaryKey().defaultRandom(),
  responseId: uuid("response_id")
    .notNull()
    .references(() => responsesTable.id, { onDelete: "cascade" }),
  fieldId: uuid("field_id")
    .notNull()
    .references(() => formFieldsTable.id, { onDelete: "cascade" }),
  answer: jsonb("answer").notNull(), // Holds text, array, numbers, etc.
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const templatesTable = pgTable("templates", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  category: varchar("category", { length: 100 }).notNull(),
  fieldsData: jsonb("fields_data").notNull(), // Template's preset fields
  theme: jsonb("theme"),
  isPublic: boolean("is_public").default(true).notNull(),
  createdBy: uuid("created_by").references(() => usersTable.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type SelectForm = typeof formsTable.$inferSelect;
export type InsertForm = typeof formsTable.$inferInsert;
export type SelectFormField = typeof formFieldsTable.$inferSelect;
export type InsertFormField = typeof formFieldsTable.$inferInsert;
export type SelectFormVersion = typeof formVersionsTable.$inferSelect;
export type InsertFormVersion = typeof formVersionsTable.$inferInsert;
export type SelectResponse = typeof responsesTable.$inferSelect;
export type InsertResponse = typeof responsesTable.$inferInsert;
export type SelectResponseAnswer = typeof responseAnswersTable.$inferSelect;
export type InsertResponseAnswer = typeof responseAnswersTable.$inferInsert;
export type SelectTemplate = typeof templatesTable.$inferSelect;
export type InsertTemplate = typeof templatesTable.$inferInsert;
