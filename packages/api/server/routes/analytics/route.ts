import { z } from "zod";
import { router, protectedProcedure } from "../../trpc";
import { db } from "@repo/db";
import {
  formsTable,
  formFieldsTable,
  responsesTable,
  analyticsEventsTable,
} from "@repo/db/schema";
import { eq, and, desc, sql, isNull } from "drizzle-orm";
import { TRPCError } from "@trpc/server";

const TAGS = ["Analytics"];

export const analyticsRouter = router({
  getSummary: protectedProcedure
    .input(z.object({ formId: z.string() }))
    .query(async ({ input, ctx }) => {
      const creatorId = ctx.user.id;
      const form = await db.query.formsTable.findFirst({
        where: and(eq(formsTable.id, input.formId), isNull(formsTable.deletedAt)),
      });

      if (!form || form.creatorId !== creatorId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Unauthorized access" });
      }

      // 1. Total views count
      const [viewsResult] = await db
        .select({ count: sql<number>`count(*)` })
        .from(analyticsEventsTable)
        .where(
          and(
            eq(analyticsEventsTable.formId, form.id),
            eq(analyticsEventsTable.eventType, "VIEW")
          )
        );
      
      const totalViews = viewsResult?.count || 0;

      // 2. Total starts count
      const [startsResult] = await db
        .select({ count: sql<number>`count(*)` })
        .from(analyticsEventsTable)
        .where(
          and(
            eq(analyticsEventsTable.formId, form.id),
            eq(analyticsEventsTable.eventType, "START")
          )
        );
      
      const totalStarts = startsResult?.count || 0;

      // 3. Submissions count
      const [submitsResult] = await db
        .select({ count: sql<number>`count(*)` })
        .from(responsesTable)
        .where(eq(responsesTable.formId, form.id));

      const totalSubmissions = submitsResult?.count || 0;

      // 4. Average completion duration
      const [avgTimeResult] = await db
        .select({ avgTime: sql<number>`avg(${responsesTable.completionTimeSeconds})` })
        .from(responsesTable)
        .where(eq(responsesTable.formId, form.id));
      
      const averageCompletionTimeSeconds = Math.round(avgTimeResult?.avgTime || 0);

      // Calculate completion rate
      const completionRate = totalStarts > 0 ? Math.round((totalSubmissions / totalStarts) * 100) : 0;

      return {
        totalViews,
        totalStarts,
        totalSubmissions,
        completionRate,
        averageCompletionTimeSeconds,
      };
    }),

  getDailyTrends: protectedProcedure
    .input(z.object({ formId: z.string() }))
    .query(async ({ input, ctx }) => {
      const creatorId = ctx.user.id;
      const form = await db.query.formsTable.findFirst({
        where: and(eq(formsTable.id, input.formId), isNull(formsTable.deletedAt)),
      });

      if (!form || form.creatorId !== creatorId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Unauthorized access" });
      }

      // Group views and submissions by day for the last 30 days
      const viewsQuery = await db
        .select({
          day: sql<string>`to_char(${analyticsEventsTable.createdAt}, 'YYYY-MM-DD')`,
          count: sql<number>`count(*)`,
        })
        .from(analyticsEventsTable)
        .where(
          and(
            eq(analyticsEventsTable.formId, form.id),
            eq(analyticsEventsTable.eventType, "VIEW")
          )
        )
        .groupBy(sql`to_char(${analyticsEventsTable.createdAt}, 'YYYY-MM-DD')`)
        .orderBy(desc(sql`to_char(${analyticsEventsTable.createdAt}, 'YYYY-MM-DD')`))
        .limit(30);

      const submissionsQuery = await db
        .select({
          day: sql<string>`to_char(${responsesTable.createdAt}, 'YYYY-MM-DD')`,
          count: sql<number>`count(*)`,
        })
        .from(responsesTable)
        .where(eq(responsesTable.formId, form.id))
        .groupBy(sql`to_char(${responsesTable.createdAt}, 'YYYY-MM-DD')`)
        .orderBy(desc(sql`to_char(${responsesTable.createdAt}, 'YYYY-MM-DD')`))
        .limit(30);

      // Merge results into a cohesive daily trend line
      const trendMap: Record<string, { day: string; views: number; submissions: number }> = {};
      
      viewsQuery.forEach(v => {
        trendMap[v.day] = { day: v.day, views: v.count, submissions: 0 };
      });

      submissionsQuery.forEach(s => {
        if (!trendMap[s.day]) {
          trendMap[s.day] = { day: s.day, views: 0, submissions: s.count };
        } else {
          trendMap[s.day]!.submissions = s.count;
        }
      });

      // Sort chronological
      const trends = Object.values(trendMap).sort((a, b) => a.day.localeCompare(b.day));

      return trends;
    }),

  getBrowserStats: protectedProcedure
    .input(z.object({ formId: z.string() }))
    .query(async ({ input, ctx }) => {
      const creatorId = ctx.user.id;
      const form = await db.query.formsTable.findFirst({
        where: and(eq(formsTable.id, input.formId), isNull(formsTable.deletedAt)),
      });

      if (!form || form.creatorId !== creatorId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Unauthorized access" });
      }

      // Group devices, browsers, OSs
      const devices = await db
        .select({ name: responsesTable.deviceType, value: sql<number>`count(*)` })
        .from(responsesTable)
        .where(eq(responsesTable.formId, form.id))
        .groupBy(responsesTable.deviceType);

      const browsers = await db
        .select({ name: responsesTable.browser, value: sql<number>`count(*)` })
        .from(responsesTable)
        .where(eq(responsesTable.formId, form.id))
        .groupBy(responsesTable.browser);

      return {
        devices: devices.map(d => ({ name: d.name || "Unknown", value: d.value })),
        browsers: browsers.map(b => ({ name: b.name || "Unknown", value: b.value })),
      };
    }),

  getDropOffs: protectedProcedure
    .input(z.object({ formId: z.string() }))
    .query(async ({ input, ctx }) => {
      const creatorId = ctx.user.id;
      const form = await db.query.formsTable.findFirst({
        where: and(eq(formsTable.id, input.formId), isNull(formsTable.deletedAt)),
      });

      if (!form || form.creatorId !== creatorId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Unauthorized access" });
      }

      const fields = await db.query.formFieldsTable.findMany({
        where: eq(formFieldsTable.formId, form.id),
        orderBy: [formFieldsTable.orderIndex],
      });

      // Calculate drop-off events recorded for each field
      const dropoffs = await Promise.all(
        fields.map(async (field) => {
          const [result] = await db
            .select({ count: sql<number>`count(*)` })
            .from(analyticsEventsTable)
            .where(
              and(
                eq(analyticsEventsTable.formId, form.id),
                eq(analyticsEventsTable.eventType, "DROP_OFF"),
                eq(analyticsEventsTable.fieldId, field.id)
              )
            );

          return {
            fieldId: field.id,
            label: field.label,
            count: result?.count || 0,
          };
        })
      );

      return dropoffs;
    }),
});
