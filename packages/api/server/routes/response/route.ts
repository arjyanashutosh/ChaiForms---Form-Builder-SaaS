import { z } from "zod";
import { router, publicProcedure, protectedProcedure } from "../../trpc";
import { db } from "@repo/db";
import {
  formsTable,
  formFieldsTable,
  responsesTable,
  responseAnswersTable,
  analyticsEventsTable,
  usersTable,
  rateLimitsTable,
} from "@repo/db/schema";
import { eq, and, sql, desc } from "drizzle-orm";
import { buildFormZodSchema } from "@repo/validators";
import { getBrowserInfo } from "@repo/utils";
import { sendSubmissionConfirmationEmail, sendCreatorNotificationEmail } from "@repo/email";
import { TRPCError } from "@trpc/server";
import bcrypt from "bcrypt";

const TAGS = ["Responses"];

export const responseRouter = router({
  verifyPassword: publicProcedure
    .input(
      z.object({
        formId: z.string(),
        password: z.string(),
      })
    )
    .mutation(async ({ input }) => {
      const form = await db.query.formsTable.findFirst({
        where: eq(formsTable.id, input.formId),
      });

      if (!form || !form.passwordHash) {
        return { success: true };
      }

      const isValid = await bcrypt.compare(input.password, form.passwordHash);
      if (!isValid) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "Incorrect password",
        });
      }

      return { success: true };
    }),

  trackView: publicProcedure
    .input(
      z.object({
        formId: z.string(),
        eventType: z.enum(["VIEW", "START", "DROP_OFF"]),
        fieldId: z.string().optional(),
        sessionId: z.string(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      // Record in analytics_events
      const [newEvent] = await db
        .insert(analyticsEventsTable)
        .values({
          formId: input.formId,
          eventType: input.eventType,
          fieldId: input.fieldId || null,
          sessionId: input.sessionId,
          metadata: {},
        })
        .returning();

      return newEvent;
    }),

  submit: publicProcedure
    .input(
      z.object({
        formId: z.string(),
        sessionId: z.string(),
        answers: z.record(z.string(), z.any()), // Map of fieldId -> value
        completionTimeSeconds: z.number().optional(),
        password: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      // 1. Rate Limit check (max 5 submissions per minute per form session key)
      const rateLimitKey = `submit:${input.formId}:${input.sessionId}`;
      const now = new Date();
      
      const [rateLimitRecord] = await db
        .select()
        .from(rateLimitsTable)
        .where(eq(rateLimitsTable.key, rateLimitKey));

      if (rateLimitRecord) {
        if (rateLimitRecord.resetAt > now) {
          if (rateLimitRecord.limitCount >= 5) {
            throw new TRPCError({
              code: "TOO_MANY_REQUESTS",
              message: "Too many submission attempts. Please try again in a minute.",
            });
          }
          await db
            .update(rateLimitsTable)
            .set({ limitCount: rateLimitRecord.limitCount + 1 })
            .where(eq(rateLimitsTable.id, rateLimitRecord.id));
        } else {
          // Reset window count
          await db
            .update(rateLimitsTable)
            .set({
              limitCount: 1,
              resetAt: new Date(now.getTime() + 60000),
            })
            .where(eq(rateLimitsTable.id, rateLimitRecord.id));
        }
      } else {
        await db.insert(rateLimitsTable).values({
          key: rateLimitKey,
          limitCount: 1,
          windowMs: 60000,
          resetAt: new Date(now.getTime() + 60000),
        });
      }

      const form = await db.query.formsTable.findFirst({
        where: eq(formsTable.id, input.formId),
      });

      if (!form || !form.isPublished) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "This form is currently offline or does not exist",
        });
      }

      // 1. Password verification check if password-protected
      if (form.passwordHash) {
        if (!input.password) {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "Password is required for this protected form",
          });
        }
        const isPasswordValid = await bcrypt.compare(input.password, form.passwordHash);
        if (!isPasswordValid) {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "Invalid form access password",
          });
        }
      }

      // 2. Form limits/expiry validations
      if (form.expiresAt && new Date() > new Date(form.expiresAt)) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "This form has expired and is no longer accepting submissions",
        });
      }

      if (form.submissionLimit) {
        const [countResult] = await db
          .select({ count: sql<number>`count(*)` })
          .from(responsesTable)
          .where(eq(responsesTable.formId, form.id));

        if (countResult && countResult.count >= form.submissionLimit) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "This form has reached its maximum submission limit",
          });
        }
      }

      // 3. Fetch questions configuration
      const fields = await db.query.formFieldsTable.findMany({
        where: eq(formFieldsTable.formId, form.id),
      });

      // 4. Server-side schema compilation & Zod validation
      const dynamicSchema = buildFormZodSchema(
        fields.map((f) => ({
          id: f.id,
          type: f.type,
          label: f.label,
          isRequired: f.isRequired,
          validationRules: f.validationRules,
          options: f.options,
        }))
      );

      const parsedAnswers = dynamicSchema.safeParse(input.answers);
      if (!parsedAnswers.success) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "One or more answers failed validation checks",
          cause: parsedAnswers.error.flatten(),
        });
      }

      // 5. Respondent Metadata parsing from headers
      // Since tRPC runs on Next.js/Express, we can read headers context if available.
      // We will fall back gracefully to placeholder items if headers are not injected.
      const userAgent = "Unknown UserAgent";
      const { browser, os, device: deviceType } = getBrowserInfo(userAgent);

      // Identify respondent email if form has email field
      let respondentEmail: string | null = null;
      const emailField = fields.find((f) => f.type === "email");
      if (emailField && input.answers[emailField.id]) {
        respondentEmail = String(input.answers[emailField.id]);
      }

      // 6. DB Transaction to save submission atomic
      const result = await db.transaction(async (tx) => {
        // Save response
        const [newResponse] = await tx
          .insert(responsesTable)
          .values({
            formId: form.id,
            sessionId: input.sessionId,
            respondentEmail,
            completionTimeSeconds: input.completionTimeSeconds || 0,
            ipAddress: "127.0.0.1",
            userAgent,
            deviceType,
            browser,
          })
          .returning();

        if (!newResponse) {
          throw new Error("Failed to record response");
        }

        // Save answers
        const answersToInsert = Object.entries(input.answers).map(([fieldId, answer]) => ({
          responseId: newResponse.id,
          fieldId,
          answer: answer ?? null,
        }));

        if (answersToInsert.length > 0) {
          await tx.insert(responseAnswersTable).values(answersToInsert);
        }

        // Record analytical submit event
        await tx.insert(analyticsEventsTable).values({
          formId: form.id,
          eventType: "SUBMIT",
          sessionId: input.sessionId,
          metadata: {},
        });

        return newResponse;
      });

      if (!result) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to submit response",
        });
      }

      // 7. Background Email dispatching
      try {
        // Build answer lists summary in HTML
        let summaryHtml = `<ul style="list-style: none; padding: 0;">`;
        fields.forEach((field) => {
          const ans = input.answers[field.id];
          let ansStr = "<em>No answer</em>";
          if (ans !== undefined && ans !== null && ans !== "") {
            ansStr = Array.isArray(ans) ? ans.join(", ") : String(ans);
          }
          summaryHtml += `
            <li style="margin-bottom: 12px; padding: 10px; bg: #f8fafc; border-radius: 6px; border: 1px solid #e2e8f0;">
              <strong style="color: #475569;">${field.label}</strong><br/>
              <span style="color: #0f172a; font-size: 1.1em;">${ansStr}</span>
            </li>
          `;
        });
        summaryHtml += `</ul>`;

        // Send to respondent if email collected
        if (respondentEmail) {
          await sendSubmissionConfirmationEmail(respondentEmail, form.title, summaryHtml);
        }

        // Send to form creator
        const creator = await db.query.usersTable.findFirst({
          where: eq(usersTable.id, form.creatorId),
        });
        if (creator && creator.email) {
          await sendCreatorNotificationEmail(creator.email, form.title, summaryHtml);
        }
      } catch (emailError) {
        console.error("[Submission Engine Email Warning] Failed to dispatch submission emails:", emailError);
      }

      return {
        success: true,
        responseId: result.id,
      };
    }),

  listSubmissions: protectedProcedure
    .input(
      z.object({
        formId: z.string(),
        page: z.number().default(1),
        limit: z.number().default(10),
      })
    )
    .query(async ({ input, ctx }) => {
      const creatorId = ctx.user.id;
      const form = await db.query.formsTable.findFirst({
        where: eq(formsTable.id, input.formId),
      });

      if (!form || form.creatorId !== creatorId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Unauthorized access" });
      }

      const offset = (input.page - 1) * input.limit;

      const responses = await db.query.responsesTable.findMany({
        where: eq(responsesTable.formId, form.id),
        orderBy: [desc(responsesTable.createdAt)],
        limit: input.limit,
        offset: offset,
      });

      const fields = await db.query.formFieldsTable.findMany({
        where: eq(formFieldsTable.formId, form.id),
        orderBy: [formFieldsTable.orderIndex],
      });

      // Align answers for each response
      const submissions = await Promise.all(
        responses.map(async (resp) => {
          const answers = await db.query.responseAnswersTable.findMany({
            where: eq(responseAnswersTable.responseId, resp.id),
          });

          const answersMap: Record<string, any> = {};
          answers.forEach((ans) => {
            answersMap[ans.fieldId] = ans.answer;
          });

          return {
            id: resp.id,
            respondentEmail: resp.respondentEmail,
            completionTimeSeconds: resp.completionTimeSeconds,
            createdAt: resp.createdAt,
            browser: resp.browser,
            deviceType: resp.deviceType,
            answers: answersMap,
          };
        })
      );

      return {
        submissions,
        fields,
        page: input.page,
        limit: input.limit,
      };
    }),
});
