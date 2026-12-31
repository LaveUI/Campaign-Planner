import { z } from "zod";

export const campaignBriefSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(120),
  eventType: z.string().trim().min(2, "Event type is required").max(60),
  program: z.string().trim().min(2, "Program is required").max(100),
  eventDateTime: z.string().trim().min(4, "Date and time is required").max(60),
  audience: z.string().trim().min(3, "Audience description is required").max(200),
  registrationGoal: z.coerce
    .number()
    .int()
    .min(1, "Goal must be at least 1")
    .max(50000, "Goal must be realistic (<= 50,000)"),
  paidBudget: z.coerce
    .number()
    .min(0, "Paid budget cannot be negative")
    .max(1000000, "Paid budget exceeds maximum"),
});

export const optionUpdateSchema = z.object({
  selected: z.boolean().optional(),
  allocatedBudget: z.coerce.number().min(0).max(1000000).optional(),
});

export const adCopySchema = z.object({
  kind: z.literal("ad_copy"),
  channel: z.enum([
    "meta",
    "linkedin",
    "google_search",
    "retargeting",
    "organic",
    "email",
  ]),
  headlines: z.array(z.string()).min(1).max(5),
  descriptions: z.array(z.string()).min(1).max(4),
  cta: z.string().trim().min(1).max(40),
});

export const landingPageSchema = z.object({
  kind: z.literal("landing_page"),
  heroHeadline: z.string().min(1).max(200),
  heroSubheadline: z.string().min(1).max(400),
  eventSummary: z.string().min(1).max(1500),
  highlights: z.array(z.string()).min(1).max(8),
  ctaLabel: z.string().min(1).max(50),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9-]+$/, "Slug must contain lowercase letters, numbers, or hyphens"),
});

export const formFieldSchema = z.object({
  key: z.string().trim().min(1).max(60),
  label: z.string().trim().min(1).max(160),
  type: z.enum(["text", "email", "select", "consent"]),
  required: z.boolean(),
  options: z.array(z.string()).optional(),
});

export const registrationFormSchema = z.object({
  kind: z.literal("registration_form"),
  title: z.string().min(1).max(150),
  description: z.string().min(1).max(500),
  submitLabel: z.string().min(1).max(50),
  privacyNote: z.string().min(1).max(500),
  fields: z.array(formFieldSchema).min(1).max(20),
});

export const assetContentSchema = z.discriminatedUnion("kind", [
  adCopySchema,
  landingPageSchema,
  registrationFormSchema,
]);

export const sessionLoginSchema = z.object({
  role: z.enum(["marketing", "admissions_advisor"]),
});

export const launchConfirmSchema = z.object({
  confirmed: z.literal(true, {
    errorMap: () => ({ message: "Explicit launch confirmation is required." }),
  }),
});
