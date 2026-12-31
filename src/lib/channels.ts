import type { ChannelId } from "./types";

export interface ChannelSpec {
  id: ChannelId;
  label: string;
  shortLabel: string;
  isPaid: boolean;
  defaultCpr: number;
  /** Default share of paid budget (sum of paid shares ≈ 1.0) */
  defaultBudgetShare: number;
  /** Estimated operational/tooling cost for owned channels when computing registrations */
  defaultOwnedAllowance: number;
  limits: {
    headlineMax: number;
    headlineCount: number;
    descriptionMax: number;
    descriptionCount: number;
  };
  ctaOptions: string[];
  description: string;
}

export const CHANNEL_SPECS: Record<ChannelId, ChannelSpec> = {
  google_search: {
    id: "google_search",
    label: "Google Search Ads",
    shortLabel: "Google Search",
    isPaid: true,
    defaultCpr: 42,
    defaultBudgetShare: 0.35,
    defaultOwnedAllowance: 0,
    limits: {
      headlineMax: 30,
      headlineCount: 3,
      descriptionMax: 90,
      descriptionCount: 2,
    },
    ctaOptions: ["Register Now", "Save Your Seat", "Join Live Session"],
    description: "High-intent prospective students actively searching for degree programs.",
  },
  meta: {
    id: "meta",
    label: "Meta (Instagram & Facebook)",
    shortLabel: "Meta",
    isPaid: true,
    defaultCpr: 28,
    defaultBudgetShare: 0.28,
    defaultOwnedAllowance: 0,
    limits: {
      headlineMax: 40,
      headlineCount: 2,
      descriptionMax: 125,
      descriptionCount: 1,
    },
    ctaOptions: ["Sign Up", "Learn More", "Reserve Spot"],
    description: "Visual storytelling and lookalike targeting for discovery and awareness.",
  },
  linkedin: {
    id: "linkedin",
    label: "LinkedIn Sponsored Content",
    shortLabel: "LinkedIn",
    isPaid: true,
    defaultCpr: 55,
    defaultBudgetShare: 0.22,
    defaultOwnedAllowance: 0,
    limits: {
      headlineMax: 70,
      headlineCount: 2,
      descriptionMax: 150,
      descriptionCount: 1,
    },
    ctaOptions: ["Register", "Attend Event", "Explore Program"],
    description: "Role, industry, and seniority targeting ideal for working professionals.",
  },
  retargeting: {
    id: "retargeting",
    label: "Display & Social Retargeting",
    shortLabel: "Retargeting",
    isPaid: true,
    defaultCpr: 18,
    defaultBudgetShare: 0.15,
    defaultOwnedAllowance: 0,
    limits: {
      headlineMax: 30,
      headlineCount: 2,
      descriptionMax: 100,
      descriptionCount: 1,
    },
    ctaOptions: ["Complete RSVP", "Save Your Seat", "Join Us"],
    description: "Re-engages past program page visitors who have not yet registered.",
  },
  email: {
    id: "email",
    label: "Email Nurture Sequence",
    shortLabel: "Email",
    isPaid: false,
    defaultCpr: 6,
    defaultBudgetShare: 0,
    defaultOwnedAllowance: 180,
    limits: {
      headlineMax: 60,
      headlineCount: 1,
      descriptionMax: 90,
      descriptionCount: 2,
    },
    ctaOptions: ["RSVP Today", "Reserve My Seat"],
    description: "Owned CRM outreach to opted-in inquiries and past event attendees.",
  },
  organic: {
    id: "organic",
    label: "Organic Social & Alumni Share",
    shortLabel: "Organic",
    isPaid: false,
    defaultCpr: 8,
    defaultBudgetShare: 0,
    defaultOwnedAllowance: 120,
    limits: {
      headlineMax: 70,
      headlineCount: 1,
      descriptionMax: 280,
      descriptionCount: 1,
    },
    ctaOptions: ["Register via Link", "Share with a Peer"],
    description: "University brand channels, faculty posts, and alumni ambassador shares.",
  },
};

export const CHANNEL_ORDER: ChannelId[] = [
  "google_search",
  "meta",
  "linkedin",
  "retargeting",
  "email",
  "organic",
];

/**
 * Safe registration estimator: guards against division by zero, negative
 * budgets, or invalid CPR values.
 */
export function computeEstimatedRegistrations(
  allocatedBudget: number,
  cpr: number,
  isPaid: boolean,
  ownedBaselineAllowance = 0
): number {
  if (!Number.isFinite(cpr) || cpr <= 0) return 0;
  const effectiveBudget = isPaid
    ? Math.max(0, allocatedBudget)
    : Math.max(0, allocatedBudget > 0 ? allocatedBudget : ownedBaselineAllowance);
  return Math.floor(effectiveBudget / cpr);
}
