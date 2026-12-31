import {
  CHANNEL_ORDER,
  CHANNEL_SPECS,
  computeEstimatedRegistrations,
} from "../channels";
import { countChars } from "../compliance";
import type {
  AdCopyContent,
  CampaignBriefInput,
  ChannelId,
  LandingPageContent,
  RegistrationFormContent,
} from "../types";
import type { GeneratedRecommendation, TextGenerator } from "./interface";

function truncateToLimit(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (countChars(clean) <= max) return clean;
  const chars = [...clean].slice(0, max);
  const sliced = chars.join("");
  const lastSpace = sliced.lastIndexOf(" ");
  if (lastSpace > Math.floor(max * 0.55)) {
    return sliced.slice(0, lastSpace).trim();
  }
  return sliced.trim();
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

function shortDate(dateTime: string): string {
  const parsed = new Date(dateTime);
  if (Number.isNaN(parsed.getTime())) return dateTime.slice(0, 16);
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function formatReadableDateTime(dateTime: string): string {
  const parsed = new Date(dateTime);
  if (Number.isNaN(parsed.getTime())) return dateTime;
  return parsed.toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function pick<T>(items: T[], seed: number): T {
  return items[Math.abs(seed) % items.length];
}

export class TemplateGenerator implements TextGenerator {
  readonly source = "template" as const;

  async generateRecommendations(
    brief: CampaignBriefInput
  ): Promise<GeneratedRecommendation[]> {
    const budget = Math.max(0, brief.paidBudget);
    const totalPaidShares = CHANNEL_ORDER.reduce(
      (sum, ch) => sum + (CHANNEL_SPECS[ch].isPaid ? CHANNEL_SPECS[ch].defaultBudgetShare : 0),
      0
    );

    const paidAllocations = new Map<ChannelId, number>();
    let assignedPaid = 0;
    const paidChannels = CHANNEL_ORDER.filter((ch) => CHANNEL_SPECS[ch].isPaid);

    paidChannels.forEach((ch, idx) => {
      if (idx === paidChannels.length - 1) {
        paidAllocations.set(ch, Math.max(0, Math.round(budget - assignedPaid)));
      } else {
        const share = CHANNEL_SPECS[ch].defaultBudgetShare / (totalPaidShares || 1);
        const amount = Math.round((budget * share) / 25) * 25;
        paidAllocations.set(ch, amount);
        assignedPaid += amount;
      }
    });

    const rationales: Record<ChannelId, string> = {
      google_search: `Captures high-intent prospective students actively searching for ${brief.program} options ahead of your ${brief.eventType.toLowerCase()}.`,
      meta: `Builds broad awareness among ${brief.audience} with visual event creative and lookalike audiences.`,
      linkedin: `Reaches career-focused professionals matching your ${brief.program} profile by job function and experience.`,
      retargeting: `Converts warm visitors who viewed Connected University's ${brief.program} page back into event registrants.`,
      email: `Re-engages opted-in inquiries and past event attendees with timely reminders from admissions@example.edu.`,
      organic: `Amplifies reach at zero media spend through Connected University social feeds, faculty posts, and alumni shares.`,
    };

    const audiences: Record<ChannelId, string> = {
      google_search: `Active searchers for "${brief.program}" & related ${brief.eventType.toLowerCase()}s`,
      meta: `${brief.audience} (interest & lookalike segments)`,
      linkedin: `Mid-to-senior professionals aligned with ${brief.program}`,
      retargeting: `Program-page visitors from the past 30 days (non-registrants)`,
      email: `Opted-in CRM inquiries for ${brief.program}`,
      organic: `Connected University followers, faculty networks & alumni`,
    };

    return CHANNEL_ORDER.map((channel) => {
      const spec = CHANNEL_SPECS[channel];
      const allocatedBudget = spec.isPaid ? (paidAllocations.get(channel) ?? 0) : 0;
      const estimatedRegistrations = computeEstimatedRegistrations(
        allocatedBudget,
        spec.defaultCpr,
        spec.isPaid,
        spec.defaultOwnedAllowance
      );

      return {
        channel,
        audience: audiences[channel],
        rationale: rationales[channel],
        isPaid: spec.isPaid,
        cpr: spec.defaultCpr,
        allocatedBudget,
        estimatedRegistrations,
      };
    });
  }

  async generateAdCopy(
    brief: CampaignBriefInput,
    channel: ChannelId,
    variationSeed = 0
  ): Promise<AdCopyContent> {
    const spec = CHANNEL_SPECS[channel];
    const dateLabel = shortDate(brief.eventDateTime);
    const shortProg = truncateToLimit(brief.program, 18);

    if (channel === "google_search") {
      const hSets = [
        [
          truncateToLimit(`${shortProg} Info Session`, spec.limits.headlineMax),
          truncateToLimit(`Live ${brief.eventType} ${dateLabel}`, spec.limits.headlineMax),
          truncateToLimit("Connected University", spec.limits.headlineMax),
        ],
        [
          truncateToLimit(`Explore ${shortProg}`, spec.limits.headlineMax),
          truncateToLimit(`Join Faculty ${dateLabel}`, spec.limits.headlineMax),
          truncateToLimit("Register Free Today", spec.limits.headlineMax),
        ],
      ];
      const dSets = [
        [
          truncateToLimit(
            `Explore Connected University's ${brief.program} curriculum & Q&A on ${dateLabel}.`,
            spec.limits.descriptionMax
          ),
          truncateToLimit(
            `Meet faculty and admissions staff. Review application steps and RSVP online.`,
            spec.limits.descriptionMax
          ),
        ],
        [
          truncateToLimit(
            `Join our ${dateLabel} ${brief.eventType.toLowerCase()} for ${brief.program} insights and live Q&A.`,
            spec.limits.descriptionMax
          ),
          truncateToLimit(
            `Built for ${brief.audience}. Reserve your seat with Connected University.`,
            spec.limits.descriptionMax
          ),
        ],
      ];
      return {
        kind: "ad_copy",
        channel,
        headlines: pick(hSets, variationSeed),
        descriptions: pick(dSets, variationSeed),
        cta: pick(spec.ctaOptions, variationSeed),
      };
    }

    if (channel === "retargeting") {
      return {
        kind: "ad_copy",
        channel,
        headlines: [
          truncateToLimit(
            variationSeed % 2 === 0
              ? `Still Exploring ${shortProg}?`
              : `Finish Your RSVP Today`,
            spec.limits.headlineMax
          ),
          truncateToLimit(`Live Event on ${dateLabel}`, spec.limits.headlineMax),
        ],
        descriptions: [
          truncateToLimit(
            `Join Connected University on ${dateLabel} for our ${brief.program} ${brief.eventType.toLowerCase()} and live Q&A.`,
            spec.limits.descriptionMax
          ),
        ],
        cta: pick(spec.ctaOptions, variationSeed),
      };
    }

    if (channel === "email") {
      return {
        kind: "ad_copy",
        channel,
        headlines: [
          truncateToLimit(
            variationSeed % 2 === 0
              ? `You're invited: ${brief.program} ${brief.eventType} (${dateLabel})`
              : `Save your seat: ${brief.title}`,
            spec.limits.headlineMax
          ),
        ],
        descriptions: [
          truncateToLimit(
            `Meet faculty and explore the ${brief.program} curriculum on ${dateLabel}.`,
            spec.limits.descriptionMax
          ),
          truncateToLimit(
            `Questions about eligibility or deadlines? Bring them to our live Q&A.`,
            spec.limits.descriptionMax
          ),
        ],
        cta: pick(spec.ctaOptions, variationSeed),
      };
    }

    if (channel === "organic") {
      return {
        kind: "ad_copy",
        channel,
        headlines: [
          truncateToLimit(
            `${brief.program} ${brief.eventType} — ${dateLabel}`,
            spec.limits.headlineMax
          ),
        ],
        descriptions: [
          truncateToLimit(
            variationSeed % 2 === 0
              ? `Thinking about Connected University's ${brief.program}? Join our live ${brief.eventType.toLowerCase()} on ${dateLabel} to meet faculty, preview courses, and ask admissions questions. Designed for ${brief.audience}.`
              : `Save the date (${dateLabel}) for ${brief.title}. Hear directly from ${brief.program} faculty and current students at Connected University. Register through the link in bio.`,
            spec.limits.descriptionMax
          ),
        ],
        cta: pick(spec.ctaOptions, variationSeed),
      };
    }

    // Meta & LinkedIn
    return {
      kind: "ad_copy",
      channel,
      headlines: [
        truncateToLimit(
          variationSeed % 2 === 0
            ? `${brief.program} ${brief.eventType}`
            : `Inside ${brief.program} at Connected U`,
          spec.limits.headlineMax
        ),
        truncateToLimit(`Live on ${dateLabel}`, spec.limits.headlineMax),
      ],
      descriptions: [
        truncateToLimit(
          `Join Connected University on ${dateLabel} to explore the ${brief.program} curriculum, flexible schedule, and admissions steps. Live Q&A included.`,
          spec.limits.descriptionMax
        ),
      ],
      cta: pick(spec.ctaOptions, variationSeed),
    };
  }

  async generateLandingPage(
    brief: CampaignBriefInput,
    variationSeed = 0
  ): Promise<LandingPageContent> {
    const readableDate = formatReadableDateTime(brief.eventDateTime);
    const slug = `${slugify(brief.program)}-${slugify(brief.eventType)}-${shortDate(brief.eventDateTime)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}`;

    const heroHeadlines = [
      `${brief.title}`,
      `Explore the ${brief.program} at Connected University`,
    ];

    return {
      kind: "landing_page",
      heroHeadline: pick(heroHeadlines, variationSeed),
      heroSubheadline: `Join our live ${brief.eventType.toLowerCase()} on ${readableDate} designed for ${brief.audience}.`,
      eventSummary: `Connected University invites prospective students to an interactive ${brief.eventType.toLowerCase()} showcasing our ${brief.program}. You will hear from program faculty, preview upcoming course modules, and learn how our admissions team reviews applications and answers financial aid questions.`,
      highlights: [
        `Curriculum overview and flexible scheduling for ${brief.program}`,
        `Live Q&A with faculty and enrollment advisors`,
        `Step-by-step admissions timeline and application checklist`,
        `Direct contact with admissions@example.edu for follow-up questions`,
      ],
      ctaLabel: variationSeed % 2 === 0 ? "Reserve Your Seat" : "Register for Free",
      slug,
    };
  }

  async generateRegistrationForm(
    brief: CampaignBriefInput,
    variationSeed = 0
  ): Promise<RegistrationFormContent> {
    const readableDate = formatReadableDateTime(brief.eventDateTime);
    return {
      kind: "registration_form",
      title: `Register for ${brief.title}`,
      description: `Reserve your spot for the ${brief.program} ${brief.eventType.toLowerCase()} on ${readableDate}. Joining details will be sent from events@example.edu.`,
      submitLabel: variationSeed % 2 === 0 ? "Complete Registration" : "Save My Seat",
      privacyNote:
        "Connected University respects your privacy. Your details are used only to coordinate this event and share requested program information. Contact privacy@example.edu anytime.",
      fields: [
        {
          key: "first_name",
          label: "First name",
          type: "text",
          required: true,
        },
        {
          key: "last_name",
          label: "Last name",
          type: "text",
          required: true,
        },
        {
          key: "email",
          label: "Email address",
          type: "email",
          required: true,
        },
        {
          key: "target_term",
          label: "Intended start term",
          type: "select",
          required: false,
          options: ["Fall 2027", "Spring 2028", "Summer 2028", "Exploring options"],
        },
        {
          key: "email_consent",
          label:
            "I consent to receive event reminders and ${brief.program} admissions updates by email from Connected University.".replace(
              "${brief.program}",
              brief.program
            ),
          type: "consent",
          required: true,
        },
      ],
    };
  }
}
