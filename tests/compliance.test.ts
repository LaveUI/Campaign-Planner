import { describe, expect, it } from "vitest";
import { computeEstimatedRegistrations } from "@/lib/channels";
import { countChars, runComplianceChecks } from "@/lib/compliance";
import { TemplateGenerator } from "@/lib/generator/template";
import type {
  AdCopyContent,
  CampaignBriefInput,
  RegistrationFormContent,
} from "@/lib/types";

describe("Compliance checks", () => {
  const baseGoogleAd: AdCopyContent = {
    kind: "ad_copy",
    channel: "google_search",
    headlines: [
      "Online MBA Info Session",
      "Live Webinar Jan 14",
      "Connected University",
    ],
    descriptions: [
      "Explore our flexible Online MBA curriculum and join our live faculty Q&A session.",
      "Meet admissions advisors and learn how applications are reviewed. RSVP online today.",
    ],
    cta: "Register Now",
  };

  it("blocks Google Search headline exceeding 30 characters", () => {
    const ad: AdCopyContent = {
      ...baseGoogleAd,
      headlines: ["This Headline Is Definitely Longer Than Thirty Characters"],
    };
    const result = runComplianceChecks(ad);
    expect(result.passed).toBe(false);
    expect(result.errors.some((e) => e.ruleId === "CHANNEL_HEADLINE_LIMIT")).toBe(true);
  });

  it("blocks Google Search description exceeding 90 characters", () => {
    const ad: AdCopyContent = {
      ...baseGoogleAd,
      descriptions: [
        "This description is deliberately written to exceed the ninety character maximum allowed for Google Search ads in EDMO 360.",
      ],
    };
    const result = runComplianceChecks(ad);
    expect(result.passed).toBe(false);
    expect(
      result.errors.some((e) => e.ruleId === "CHANNEL_DESCRIPTION_LIMIT")
    ).toBe(true);
  });

  it("allows exact boundary lengths (30 char headline, 90 char description)", () => {
    const h30 = "A".repeat(30);
    const d90 = "B".repeat(90);
    expect(countChars(h30)).toBe(30);
    expect(countChars(d90)).toBe(90);
    const ad: AdCopyContent = {
      ...baseGoogleAd,
      headlines: [h30],
      descriptions: [d90],
    };
    const result = runComplianceChecks(ad);
    expect(result.passed).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it("blocks copy that promises guaranteed admission", () => {
    const ad: AdCopyContent = {
      ...baseGoogleAd,
      descriptions: ["Apply today for guaranteed admission to our Online MBA."],
    };
    const result = runComplianceChecks(ad);
    expect(result.passed).toBe(false);
    expect(result.errors.some((e) => e.ruleId === "ADMISSION_PROMISE")).toBe(true);
  });

  it("blocks copy that promises job placement or salary outcomes", () => {
    const ad: AdCopyContent = {
      ...baseGoogleAd,
      descriptions: ["Graduate with 100% job placement and guaranteed salary growth."],
    };
    const result = runComplianceChecks(ad);
    expect(result.passed).toBe(false);
    expect(result.errors.some((e) => e.ruleId === "OUTCOME_JOB_PROMISE")).toBe(true);
  });

  it("does not falsely block benign copy mentioning Q&A", () => {
    const ad: AdCopyContent = {
      ...baseGoogleAd,
      descriptions: ["Guaranteed live Q&A time with faculty during our webinar."],
    };
    const result = runComplianceChecks(ad);
    expect(result.passed).toBe(true);
  });

  it("blocks registration form missing an email-consent field", () => {
    const form: RegistrationFormContent = {
      kind: "registration_form",
      title: "Register",
      description: "Join our event.",
      submitLabel: "Submit",
      privacyNote: "Contact privacy@example.edu",
      fields: [
        { key: "first_name", label: "First name", type: "text", required: true },
        { key: "email", label: "Email", type: "email", required: true },
      ],
    };
    const result = runComplianceChecks(form);
    expect(result.passed).toBe(false);
    expect(result.errors.some((e) => e.ruleId === "MISSING_EMAIL_CONSENT")).toBe(true);
  });

  it("passes registration form with email input and email-consent field", () => {
    const form: RegistrationFormContent = {
      kind: "registration_form",
      title: "Register",
      description: "Join our event.",
      submitLabel: "Submit",
      privacyNote: "Contact privacy@example.edu",
      fields: [
        { key: "email", label: "Email", type: "email", required: true },
        {
          key: "email_consent",
          label: "I consent to receive email updates from Connected University.",
          type: "consent",
          required: true,
        },
      ],
    };
    const result = runComplianceChecks(form);
    expect(result.passed).toBe(true);
  });
});

describe("Estimator & offline TemplateGenerator", () => {
  it("guards against division by zero and negative budgets", () => {
    expect(computeEstimatedRegistrations(4000, 0, true)).toBe(0);
    expect(computeEstimatedRegistrations(-500, 40, true)).toBe(0);
    expect(computeEstimatedRegistrations(0, 6, false, 180)).toBe(30);
  });

  it("generates compliant assets offline across all 6 channels", async () => {
    const brief: CampaignBriefInput = {
      title: "Online MBA Virtual Info Session",
      eventType: "Webinar",
      program: "Online MBA",
      eventDateTime: "2027-01-14T18:00",
      audience: "Mid-career professionals",
      registrationGoal: 120,
      paidBudget: 4000,
    };
    const gen = new TemplateGenerator();
    const recs = await gen.generateRecommendations(brief);
    expect(recs.length).toBe(6);

    for (const rec of recs) {
      const ad = await gen.generateAdCopy(brief, rec.channel);
      expect(runComplianceChecks(ad).passed).toBe(true);
    }

    const landing = await gen.generateLandingPage(brief);
    expect(runComplianceChecks(landing).passed).toBe(true);

    const form = await gen.generateRegistrationForm(brief);
    expect(runComplianceChecks(form).passed).toBe(true);
  });
});
