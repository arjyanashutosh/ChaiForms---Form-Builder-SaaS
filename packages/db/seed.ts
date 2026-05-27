import { drizzle } from "drizzle-orm/node-postgres";
import { eq } from "drizzle-orm";
import * as schema from "./schema";
import { usersTable, formsTable, formFieldsTable, responsesTable, responseAnswersTable, analyticsEventsTable } from "./schema";
import bcrypt from "bcrypt";
import pg from "pg";
import { generateRandomString, generateUUID } from "@repo/utils";

// Connection pooling
const client = new pg.Pool({
  connectionString: process.env.DATABASE_URL || "postgresql://postgres:postgres@localhost:5433/dev",
});

const db = drizzle(client, { schema });

async function main() {
  console.log("☕ Brewing database seed data...");

  // 1. Create a default creator account
  const passwordHash = await bcrypt.hash("password123", 10);
  const [creator] = await db
    .insert(usersTable)
    .values({
      fullName: "Master Brewer",
      email: "creator@chaiforms.com",
      passwordHash,
      role: "ADMIN",
    })
    .onConflictDoNothing()
    .returning();

  let creatorId = creator?.id;
  if (!creatorId) {
    const existingCreator = await db.query.usersTable.findFirst({
      where: eq(usersTable.email, "creator@chaiforms.com"),
    });
    creatorId = existingCreator?.id;
  }

  if (!creatorId) {
    throw new Error("Failed to find or create Master Brewer account");
  }

  console.log(`👤 Creator verified (ID: ${creatorId})`);

  // Clean existing data for idempotent seed runs
  console.log("🧹 Wiping previous seed data to ensure idempotency...");
  await db.delete(analyticsEventsTable);
  await db.delete(responseAnswersTable);
  await db.delete(responsesTable);
  await db.delete(formFieldsTable);
  await db.delete(formsTable);

  // 2. Form 1: Anime Preferences Survey
  const [animeForm] = await db
    .insert(formsTable)
    .values({
      creatorId,
      title: "Anime Preferences Survey",
      description: "Exploring popular anime metrics and viewer demographics",
      slug: "anime-survey",
      isPublished: true,
      visibility: "PUBLIC",
      theme: {
        primaryColor: "#a855f7", // Light purple
        backgroundColor: "#090514", // Purple-tinted dark background
        textColor: "#e9d5ff", // Faint purple text
        welcomeTitle: "Welcome, Otaku!",
        welcomeDescription: "We look forward to hearing your favorite anime choices.",
        thankyouTitle: "Arigatou!",
        thankyouDescription: "Your answers have been safely captured.",
      },
    })
    .returning();

  console.log("📝 Form Created: Anime Preferences Survey");

  // Add Fields for Form 1
  const [q1, q2, q3, q4] = await db
    .insert(formFieldsTable)
    .values([
      {
        formId: animeForm.id,
        type: "short_text",
        label: "What is your favorite anime of all time?",
        placeholder: "e.g., Fullmetal Alchemist, Naruto",
        isRequired: true,
        orderIndex: 0,
      },
      {
        formId: animeForm.id,
        type: "single_select",
        label: "How many hours of anime do you watch per week?",
        options: ["Less than 2 hours", "2 - 5 hours", "5 - 10 hours", "More than 10 hours"],
        isRequired: true,
        orderIndex: 1,
      },
      {
        formId: animeForm.id,
        type: "rating",
        label: "How would you rate the current season's anime releases?",
        isRequired: false,
        orderIndex: 2,
      },
      {
        formId: animeForm.id,
        type: "email",
        label: "Join our mailing list to receive anime news updates",
        placeholder: "you@domain.com",
        isRequired: false,
        orderIndex: 3,
      },
    ])
    .returning();

  // 3. Form 2: Cinephile Quiz (Unlisted)
  const [cinephileForm] = await db
    .insert(formsTable)
    .values({
      creatorId,
      title: "Cinephile Trivia Quiz",
      description: "An unlisted trivia questionnaire for movie enthusiasts",
      slug: "cinephile-quiz",
      isPublished: true,
      visibility: "UNLISTED",
      theme: {
        primaryColor: "#f97316", // Orange
        backgroundColor: "#0c0a09", // Warm charcoal
        textColor: "#fed7aa", // Light orange
      },
    })
    .returning();

  console.log("📝 Form Created: Cinephile Trivia Quiz (Unlisted)");

  // Fields for Form 2
  const [cq1, cq2] = await db
    .insert(formFieldsTable)
    .values([
      {
        formId: cinephileForm.id,
        type: "single_select",
        label: "Which film won the Oscar for Best Picture in 2020?",
        options: ["1917", "Parasite", "Joker", "Once Upon a Time in Hollywood"],
        isRequired: true,
        orderIndex: 0,
      },
      {
        formId: cinephileForm.id,
        type: "short_text",
        label: "Who directed the legendary sci-fi movie 'Interstellar'?",
        placeholder: "Christopher ...",
        isRequired: true,
        orderIndex: 1,
      },
    ])
    .returning();

  // 4. Generate Simulated Response Traffic for Anime Survey over last 30 days
  const now = new Date();
  const browsers = ["Chrome", "Safari", "Firefox", "Edge"];
  const devices = ["Desktop", "Mobile", "Tablet"];
  const animeChoices = ["Attack on Titan", "Demon Slayer", "Death Note", "Jujutsu Kaisen", "One Piece"];
  
  console.log("🚀 Generating simulated response and views logs...");

  for (let i = 0; i < 30; i++) {
    const dayDate = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const dayViews = Math.floor(Math.random() * 8) + 3; // 3 to 10 views daily
    const dayStarts = Math.floor(dayViews * 0.7); // 70% start rate
    const daySubmissions = Math.floor(dayStarts * 0.6); // 60% completion rate

    // Create Views
    for (let v = 0; v < dayViews; v++) {
      const sessId = generateUUID();
      await db.insert(analyticsEventsTable).values({
        formId: animeForm.id,
        eventType: "VIEW",
        sessionId: sessId,
        createdAt: dayDate,
      });

      // Create Start
      if (v < dayStarts) {
        await db.insert(analyticsEventsTable).values({
          formId: animeForm.id,
          eventType: "START",
          sessionId: sessId,
          createdAt: dayDate,
        });

        // Create Submission
        if (v < daySubmissions) {
          const browser = browsers[Math.floor(Math.random() * browsers.length)];
          const deviceType = devices[Math.floor(Math.random() * devices.length)];
          const hoursOption = ["Less than 2 hours", "2 - 5 hours", "5 - 10 hours", "More than 10 hours"][Math.floor(Math.random() * 4)];
          const ratingVal = Math.floor(Math.random() * 3) + 3; // 3 to 5 stars
          const animeChoice = animeChoices[Math.floor(Math.random() * animeChoices.length)];

          const [response] = await db
            .insert(responsesTable)
            .values({
              formId: animeForm.id,
              sessionId: sessId,
              respondentEmail: `user-${generateRandomString(4)}@test.com`,
              completionTimeSeconds: Math.floor(Math.random() * 45) + 15,
              ipAddress: "127.0.0.1",
              deviceType,
              browser,
              createdAt: dayDate,
            })
            .returning();

          await db.insert(responseAnswersTable).values([
            {
              responseId: response.id,
              fieldId: q1.id,
              answer: animeChoice,
            },
            {
              responseId: response.id,
              fieldId: q2.id,
              answer: hoursOption,
            },
            {
              responseId: response.id,
              fieldId: q3.id,
              answer: ratingVal,
            },
          ]);

          await db.insert(analyticsEventsTable).values({
            formId: animeForm.id,
            eventType: "SUBMIT",
            sessionId: sessId,
            createdAt: dayDate,
          });
        } else {
          // Drop off at question 2
          await db.insert(analyticsEventsTable).values({
            formId: animeForm.id,
            eventType: "DROP_OFF",
            fieldId: q2.id,
            sessionId: sessId,
            createdAt: dayDate,
          });
        }
      }
    }
  }

  console.log("🎉 Database seed operation completed! Your dashboard is primed with rich data charts.");
  process.exit(0);
}

// Helpers
main().catch((err) => {
  console.error("❌ Seed failed:", err);
  process.exit(1);
});
