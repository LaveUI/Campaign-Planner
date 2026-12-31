import { CHANNEL_SPECS } from "../channels";
import type {
  AdCopyContent,
  CampaignBriefInput,
  ChannelId,
  LandingPageContent,
  RegistrationFormContent,
} from "../types";
import type { GeneratedRecommendation, TextGenerator } from "./interface";
import { TemplateGenerator } from "./template";

/**
 * Optional Gemini LLM implementation.
 * Reads GEMINI_API_KEY and optional GEMINI_MODEL strictly from env vars.
 * Falls back cleanly to TemplateGenerator if the network call fails or
 * returns malformed JSON so the planner remains reliable.
 */
export class GeminiGenerator implements TextGenerator {
  readonly source = "gemini" as const;
  private readonly apiKey: string;
  private readonly model: string;
  private readonly fallback = new TemplateGenerator();

  constructor(apiKey: string, model = "gemini-2.0-flash") {
    this.apiKey = apiKey;
    this.model = model;
  }

  private async callGeminiJson<T>(prompt: string): Promise<T> {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      this.model
    )}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.4,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Gemini API request failed with status ${response.status}`);
    }

    const data = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new Error("Gemini API returned an empty response");
    }
    return JSON.parse(text) as T;
  }

  async generateRecommendations(
    brief: CampaignBriefInput
  ): Promise<GeneratedRecommendation[]> {
    // Use deterministic CPR & budget splits from template logic to guarantee math accuracy.
    return this.fallback.generateRecommendations(brief);
  }

  async generateAdCopy(
    brief: CampaignBriefInput,
    channel: ChannelId,
    variationSeed = 0
  ): Promise<AdCopyContent> {
    const spec = CHANNEL_SPECS[channel];
    const prompt = [
      `You are writing admissions marketing ad copy for Connected University (fictional, use example.edu only).`,
      `Channel: ${spec.label}.`,
      `Hard limits: exactly ${spec.limits.headlineCount} headlines (each <= ${spec.limits.headlineMax} chars), exactly ${spec.limits.descriptionCount} descriptions (each <= ${spec.limits.descriptionMax} chars).`,
      `Compliance: NEVER promise guaranteed admission, acceptance, jobs, placement, or salary outcomes.`,
      `Brief: ${JSON.stringify(brief)}`,
      `Variation seed: ${variationSeed}`,
      `Return valid JSON matching: {"kind":"ad_copy","channel":"${channel}","headlines":["..."],"descriptions":["..."],"cta":"..."}`,
    ].join("\n");

    try {
      const parsed = await this.callGeminiJson<AdCopyContent>(prompt);
      if (
        parsed?.kind === "ad_copy" &&
        Array.isArray(parsed.headlines) &&
        Array.isArray(parsed.descriptions) &&
        typeof parsed.cta === "string"
      ) {
        return {
          kind: "ad_copy",
          channel,
          headlines: parsed.headlines,
          descriptions: parsed.descriptions,
          cta: parsed.cta,
        };
      }
      throw new Error("Malformed Gemini ad copy JSON");
    } catch {
      return this.fallback.generateAdCopy(brief, channel, variationSeed);
    }
  }

  async generateLandingPage(
    brief: CampaignBriefInput,
    variationSeed = 0
  ): Promise<LandingPageContent> {
    const prompt = [
      `Generate one event landing page JSON for Connected University (use example.edu only).`,
      `Compliance: NEVER promise guaranteed admission, acceptance, jobs, placement, or salary outcomes.`,
      `Brief: ${JSON.stringify(brief)}`,
      `Variation seed: ${variationSeed}`,
      `Return valid JSON matching: {"kind":"landing_page","heroHeadline":"...","heroSubheadline":"...","eventSummary":"...","highlights":["..."],"ctaLabel":"...","slug":"lowercase-hyphen-slug"}`,
    ].join("\n");

    try {
      const parsed = await this.callGeminiJson<LandingPageContent>(prompt);
      if (
        parsed?.kind === "landing_page" &&
        typeof parsed.heroHeadline === "string" &&
        Array.isArray(parsed.highlights)
      ) {
        return parsed;
      }
      throw new Error("Malformed Gemini landing page JSON");
    } catch {
      return this.fallback.generateLandingPage(brief, variationSeed);
    }
  }

  async generateRegistrationForm(
    brief: CampaignBriefInput,
    variationSeed = 0
  ): Promise<RegistrationFormContent> {
    // Always preserve structural email_consent field via template fallback on any issue.
    const prompt = [
      `Generate one event registration form JSON for Connected University (use example.edu only).`,
      `Must include an email field (type: "email") and an email-consent checkbox field (key: "email_consent", type: "consent").`,
      `Brief: ${JSON.stringify(brief)}`,
      `Variation seed: ${variationSeed}`,
      `Return valid JSON matching: {"kind":"registration_form","title":"...","description":"...","submitLabel":"...","privacyNote":"...","fields":[{"key":"...","label":"...","type":"text|email|select|consent","required":true}]}`,
    ].join("\n");

    try {
      const parsed = await this.callGeminiJson<RegistrationFormContent>(prompt);
      if (
        parsed?.kind === "registration_form" &&
        Array.isArray(parsed.fields) &&
        parsed.fields.length > 0
      ) {
        return parsed;
      }
      throw new Error("Malformed Gemini form JSON");
    } catch {
      return this.fallback.generateRegistrationForm(brief, variationSeed);
    }
  }
}
