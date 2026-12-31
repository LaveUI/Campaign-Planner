import { GeminiGenerator } from "./gemini";
import type { TextGenerator } from "./interface";
import { TemplateGenerator } from "./template";

export function getTextGenerator(): TextGenerator {
  const provider = (process.env.GENERATOR_PROVIDER || "template").toLowerCase();
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (provider === "gemini" && apiKey) {
    return new GeminiGenerator(
      apiKey,
      process.env.GEMINI_MODEL?.trim() || "gemini-2.0-flash"
    );
  }

  return new TemplateGenerator();
}

export type { TextGenerator, GeneratedRecommendation } from "./interface";
