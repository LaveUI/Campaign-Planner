import {
  sqliteTable,
  text,
  integer,
  real,
} from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  role: text("role", { enum: ["marketing", "admissions_advisor"] }).notNull(),
});

export const campaigns = sqliteTable("campaigns", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  eventType: text("event_type").notNull(),
  program: text("program").notNull(),
  eventDateTime: text("event_date_time").notNull(),
  audience: text("audience").notNull(),
  registrationGoal: integer("registration_goal").notNull(),
  paidBudget: real("paid_budget").notNull(),
  status: text("status", {
    enum: [
      "brief_draft",
      "plan_ready",
      "plan_approved",
      "drafts_ready",
      "launched",
    ],
  })
    .notNull()
    .default("brief_draft"),
  createdBy: text("created_by").notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
  launchedAt: text("launched_at"),
});

export const campaignOptions = sqliteTable("campaign_options", {
  id: text("id").primaryKey(),
  campaignId: text("campaign_id")
    .notNull()
    .references(() => campaigns.id, { onDelete: "cascade" }),
  channel: text("channel", {
    enum: [
      "meta",
      "linkedin",
      "google_search",
      "retargeting",
      "organic",
      "email",
    ],
  }).notNull(),
  label: text("label").notNull(),
  audience: text("audience").notNull(),
  rationale: text("rationale").notNull(),
  isPaid: integer("is_paid", { mode: "boolean" }).notNull(),
  cpr: real("cpr").notNull(),
  allocatedBudget: real("allocated_budget").notNull(),
  estimatedRegistrations: integer("estimated_registrations").notNull(),
  selected: integer("selected", { mode: "boolean" }).notNull().default(true),
  approved: integer("approved", { mode: "boolean" }).notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const assets = sqliteTable("assets", {
  id: text("id").primaryKey(),
  campaignId: text("campaign_id")
    .notNull()
    .references(() => campaigns.id, { onDelete: "cascade" }),
  optionId: text("option_id").references(() => campaignOptions.id, {
    onDelete: "cascade",
  }),
  type: text("type", {
    enum: ["ad_copy", "landing_page", "registration_form"],
  }).notNull(),
  channel: text("channel", {
    enum: [
      "meta",
      "linkedin",
      "google_search",
      "retargeting",
      "organic",
      "email",
    ],
  }),
  title: text("title").notNull(),
  contentJson: text("content_json").notNull(),
  status: text("status", { enum: ["draft", "approved"] })
    .notNull()
    .default("draft"),
  checksJson: text("checks_json").notNull(),
  version: integer("version").notNull().default(1),
  generatorSource: text("generator_source", { enum: ["template", "gemini"] })
    .notNull()
    .default("template"),
  updatedBy: text("updated_by").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const auditLogs = sqliteTable("audit_logs", {
  id: text("id").primaryKey(),
  campaignId: text("campaign_id").references(() => campaigns.id, {
    onDelete: "set null",
  }),
  actorEmail: text("actor_email").notNull(),
  actorRole: text("actor_role", {
    enum: ["marketing", "admissions_advisor"],
  }).notNull(),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id").notNull(),
  detailsJson: text("details_json").notNull(),
  createdAt: text("created_at").notNull(),
});

export const launchRecords = sqliteTable("launch_records", {
  id: text("id").primaryKey(),
  campaignId: text("campaign_id")
    .notNull()
    .references(() => campaigns.id, { onDelete: "cascade" }),
  launchedBy: text("launched_by").notNull(),
  launchedAt: text("launched_at").notNull(),
  summaryJson: text("summary_json").notNull(),
});
