import { z } from "zod";
import { router, protectedProcedure, publicProcedure } from "../../trpc";
import { db } from "@repo/db";
import { formsTable, formFieldsTable, responseAnswersTable, responsesTable } from "@repo/db/schema";
import { eq, and, desc, like, isNull, sql } from "drizzle-orm";
import { slugify, generateRandomString } from "@repo/utils";
import { TRPCError } from "@trpc/server";

const TAGS = ["Forms"];

export const formRouter = router({
  create: protectedProcedure
    .input(
      z.object({
        title: z.string().min(1, "Form title is required"),
        description: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const creatorId = ctx.user.id;
      const baseSlug = slugify(input.title) || "form";
      const randomSuffix = generateRandomString(6);
      const slug = `${baseSlug}-${randomSuffix}`;

      // Default premium design theme
      const defaultTheme = {
        primaryColor: "#6d28d9", // Purple
        backgroundColor: "#09090b", // Dark zinc
        textColor: "#f4f4f5", // Light grey
        buttonTextColor: "#ffffff",
        fontFamily: "var(--font-geist-sans)",
        welcomeTitle: "Welcome to our form",
        welcomeDescription: "We look forward to hearing your feedback.",
        thankyouTitle: "Thank you!",
        thankyouDescription: "Your submission has been safely recorded.",
      };

      const [newForm] = await db
        .insert(formsTable)
        .values({
          creatorId,
          title: input.title,
          description: input.description || "",
          slug,
          isPublished: false,
          visibility: "PRIVATE",
          theme: defaultTheme,
        })
        .returning();

      return newForm;
    }),

  list: protectedProcedure
    .input(
      z.object({
        search: z.string().optional(),
        visibility: z.enum(["PUBLIC", "UNLISTED", "PRIVATE"]).optional(),
        isPublished: z.boolean().optional(),
        page: z.number().default(1),
        limit: z.number().default(10),
      })
    )
    .query(async ({ input, ctx }) => {
      const creatorId = ctx.user.id;
      const offset = (input.page - 1) * input.limit;

      let whereClause = and(
        eq(formsTable.creatorId, creatorId),
        isNull(formsTable.deletedAt)
      );

      if (input.search) {
        whereClause = and(whereClause, like(formsTable.title, `%${input.search}%`));
      }
      if (input.visibility) {
        whereClause = and(whereClause, eq(formsTable.visibility, input.visibility));
      }
      if (input.isPublished !== undefined) {
        whereClause = and(whereClause, eq(formsTable.isPublished, input.isPublished));
      }

      const forms = await db.query.formsTable.findMany({
        where: whereClause,
        orderBy: [desc(formsTable.createdAt)],
        limit: input.limit,
        offset: offset,
      });

      // Fetch submission counts for each form to display stats elegantly
      const formsWithStats = await Promise.all(
        forms.map(async (form) => {
          const [countResult] = await db
            .select({ count: sql<number>`count(*)` })
            .from(responsesTable)
            .where(eq(responsesTable.formId, form.id));

          return {
            ...form,
            submissionsCount: countResult?.count || 0,
          };
        })
      );

      return {
        forms: formsWithStats,
        page: input.page,
        limit: input.limit,
      };
    }),

  getById: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ input, ctx }) => {
      const creatorId = ctx.user.id;
      const form = await db.query.formsTable.findFirst({
        where: and(eq(formsTable.id, input.id), isNull(formsTable.deletedAt)),
      });

      if (!form) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Form not found or has been deleted",
        });
      }

      if (form.creatorId !== creatorId) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You do not own this form",
        });
      }

      const fields = await db.query.formFieldsTable.findMany({
        where: eq(formFieldsTable.formId, form.id),
        orderBy: [formFieldsTable.orderIndex],
      });

      return {
        ...form,
        fields,
      };
    }),

  getBySlug: publicProcedure
    .input(z.object({ slug: z.string() }))
    .query(async ({ input }) => {
      const form = await db.query.formsTable.findFirst({
        where: and(eq(formsTable.slug, input.slug), isNull(formsTable.deletedAt)),
      });

      if (!form) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Form not found",
        });
      }

      // If form is unpublished and private, users cannot open it
      if (!form.isPublished && form.visibility === "PRIVATE") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "This form is currently offline (draft)",
        });
      }

      const fields = await db.query.formFieldsTable.findMany({
        where: eq(formFieldsTable.formId, form.id),
        orderBy: [formFieldsTable.orderIndex],
      });

      return {
        id: form.id,
        title: form.title,
        description: form.description,
        isPublished: form.isPublished,
        visibility: form.visibility,
        slug: form.slug,
        theme: form.theme,
        submissionLimit: form.submissionLimit,
        expiresAt: form.expiresAt,
        hasPassword: !!form.passwordHash,
        fields,
      };
    }),

  update: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        title: z.string().min(1, "Title is required").optional(),
        description: z.string().optional(),
        isPublished: z.boolean().optional(),
        visibility: z.enum(["PUBLIC", "UNLISTED", "PRIVATE"]).optional(),
        slug: z.string().optional(),
        theme: z.any().optional(),
        submissionLimit: z.number().nullable().optional(),
        expiresAt: z.date().nullable().optional(),
        password: z.string().nullable().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const creatorId = ctx.user.id;
      const form = await db.query.formsTable.findFirst({
        where: and(eq(formsTable.id, input.id), isNull(formsTable.deletedAt)),
      });

      if (!form) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Form not found" });
      }

      if (form.creatorId !== creatorId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Unauthorized access" });
      }

      const updateData: any = {};
      if (input.title !== undefined) updateData.title = input.title;
      if (input.description !== undefined) updateData.description = input.description;
      if (input.isPublished !== undefined) updateData.isPublished = input.isPublished;
      if (input.visibility !== undefined) updateData.visibility = input.visibility;
      if (input.theme !== undefined) updateData.theme = input.theme;
      if (input.submissionLimit !== undefined) updateData.submissionLimit = input.submissionLimit;
      if (input.expiresAt !== undefined) updateData.expiresAt = input.expiresAt;
      
      if (input.slug !== undefined) {
        // Enforce unique slug checks
        const sanitizedSlug = slugify(input.slug);
        const existingForm = await db.query.formsTable.findFirst({
          where: and(eq(formsTable.slug, sanitizedSlug), isNull(formsTable.deletedAt)),
        });
        if (existingForm && existingForm.id !== form.id) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Custom slug is already in use" });
        }
        updateData.slug = sanitizedSlug;
      }

      if (input.password !== undefined) {
        if (input.password === null || input.password === "") {
          updateData.passwordHash = null;
        } else {
          // Store plain text or hash. Since it is database credentials, hashing is robust
          const bcrypt = require("bcrypt");
          updateData.passwordHash = await bcrypt.hash(input.password, 10);
        }
      }

      const [updatedForm] = await db
        .update(formsTable)
        .set(updateData)
        .where(eq(formsTable.id, form.id))
        .returning();

      return updatedForm;
    }),

  updateFields: protectedProcedure
    .input(
      z.object({
        formId: z.string(),
        fields: z.array(
          z.object({
            id: z.string().optional(), // If empty, create new field
            type: z.string(),
            label: z.string(),
            description: z.string().optional(),
            placeholder: z.string().optional(),
            isRequired: z.boolean().default(false),
            options: z.any().optional(),
            validationRules: z.any().optional(),
            conditionalLogic: z.any().optional(),
          })
        ),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const creatorId = ctx.user.id;
      const form = await db.query.formsTable.findFirst({
        where: and(eq(formsTable.id, input.formId), isNull(formsTable.deletedAt)),
      });

      if (!form || form.creatorId !== creatorId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Unauthorized access" });
      }

      // Execute atomic sync within a transaction
      await db.transaction(async (tx) => {
        // 1. Fetch current fields
        const currentFields = await tx
          .select()
          .from(formFieldsTable)
          .where(eq(formFieldsTable.formId, form.id));

        const incomingIds = input.fields.map(f => f.id).filter(Boolean) as string[];

        // 2. Identify fields to delete
        const toDelete = currentFields.filter(f => !incomingIds.includes(f.id));
        if (toDelete.length > 0) {
          await tx
            .delete(formFieldsTable)
            .where(
              and(
                eq(formFieldsTable.formId, form.id),
                sql`id in ${toDelete.map(f => f.id)}`
              )
            );
        }

        // 3. Insert or Update incoming fields
        for (let i = 0; i < input.fields.length; i++) {
          const field = input.fields[i]!;
          const fieldData = {
            formId: form.id,
            type: field.type,
            label: field.label,
            description: field.description || "",
            placeholder: field.placeholder || "",
            isRequired: field.isRequired,
            orderIndex: i, // index-based ordering
            options: field.options || null,
            validationRules: field.validationRules || null,
            conditionalLogic: field.conditionalLogic || null,
          };

          if (field.id) {
            await tx
              .update(formFieldsTable)
              .set(fieldData)
              .where(eq(formFieldsTable.id, field.id));
          } else {
            await tx
              .insert(formFieldsTable)
              .values(fieldData);
          }
        }
      });

      const updatedFields = await db.query.formFieldsTable.findMany({
        where: eq(formFieldsTable.formId, form.id),
        orderBy: [formFieldsTable.orderIndex],
      });

      return updatedFields;
    }),

  duplicate: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ input, ctx }) => {
      const creatorId = ctx.user.id;
      const form = await db.query.formsTable.findFirst({
        where: and(eq(formsTable.id, input.id), isNull(formsTable.deletedAt)),
      });

      if (!form || form.creatorId !== creatorId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Unauthorized access" });
      }

      const baseSlug = `${form.slug}-copy`;
      const suffix = generateRandomString(4);
      const slug = `${baseSlug}-${suffix}`;

      const [newForm] = await db
        .insert(formsTable)
        .values({
          creatorId,
          title: `${form.title} (Copy)`,
          description: form.description,
          slug,
          isPublished: false,
          visibility: "PRIVATE",
          theme: form.theme,
          submissionLimit: form.submissionLimit,
          expiresAt: form.expiresAt,
          passwordHash: form.passwordHash,
        })
        .returning();

      if (!newForm) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to duplicate form" });
      }

      // Fetch original fields and duplicate them
      const fields = await db.query.formFieldsTable.findMany({
        where: eq(formFieldsTable.formId, form.id),
        orderBy: [formFieldsTable.orderIndex],
      });

      if (fields.length > 0) {
        const fieldsToInsert = fields.map((field) => ({
          formId: newForm.id,
          type: field.type,
          label: field.label,
          description: field.description,
          placeholder: field.placeholder,
          isRequired: field.isRequired,
          orderIndex: field.orderIndex,
          options: field.options,
          validationRules: field.validationRules,
          conditionalLogic: field.conditionalLogic,
        }));

        await db.insert(formFieldsTable).values(fieldsToInsert);
      }

      return newForm;
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ input, ctx }) => {
      const creatorId = ctx.user.id;
      const form = await db.query.formsTable.findFirst({
        where: and(eq(formsTable.id, input.id), isNull(formsTable.deletedAt)),
      });

      if (!form || form.creatorId !== creatorId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Unauthorized access" });
      }

      // Soft delete: sets deletedAt timestamp
      const [archivedForm] = await db
        .update(formsTable)
        .set({ deletedAt: new Date() })
        .where(eq(formsTable.id, form.id))
        .returning();

      return archivedForm;
    }),
});
