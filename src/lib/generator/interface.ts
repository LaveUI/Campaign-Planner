import type {
  AdCopyContent,
  AssetType,
  CampaignBriefInput,
  ChannelId,
  GeneratorSource,
  LandingPageContent,
  RegistrationFormContent,
} from "../types";

export interface GeneratedRecommendation {
  channel: ChannelId;
  audience: string;
  rationale: string;
  isPaid: boolean;
  cpr: number;
  allocatedBudget: number;
  estimatedRegistrations: number;
}

export interface TextGenerator {
  readonly source: GeneratorSource;
  generateRecommendations(
    brief: CampaignBriefInput
  ): Promise<GeneratedRecommendation[]>;
  generateAdCopy(
    brief: CampaignBriefInput,
    channel: ChannelId,
    variationSeed?: number
  ): Promise<AdCopyContent>;
  generateLandingPage(
    brief: CampaignBriefInput,
    variationSeed?: number
  ): Promise<LandingPageContent>;
  generateRegistrationForm(
    brief: CampaignBriefInput,
    variationSeed?: number
  ): Promise<RegistrationFormContent>;
}
