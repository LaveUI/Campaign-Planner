import { ensureDbReady, DEMO_USERS } from "./index";
import { campaigns } from "./schema";
import { count } from "drizzle-orm";
import crypto from "node:crypto";

async function seed() {
  const db = await ensureDbReady();
  const [{ value }] = await db.select({ value: count() }).from(campaigns);

  if (value === 0) {
    const now = new Date().toISOString();
    await db.insert(campaigns).values({
      id: `camp-${crypto.randomUUID().slice(0, 8)}`,
      title: "Spring Online MBA Virtual Info Session",
      eventType: "Webinar",
      program: "Online MBA",
      eventDateTime: "2027-01-14T18:00",
      audience: "Mid-career professionals (3-8 years experience) in the US",
      registrationGoal: 120,
      paidBudget: 4000,
      status: "brief_draft",
      createdBy: DEMO_USERS[0].email,
      createdAt: now,
      updatedAt: now,
      launchedAt: null,
    });
    console.log("Seeded Connected University demo campaign and users.");
  } else {
    console.log("Database already seeded. Users verified.");
  }
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
