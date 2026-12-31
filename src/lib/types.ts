export type UserRole = "marketing" | "admissions_advisor";

export type ChannelId =
  | "meta"
  | "linkedin"
  | "google_search"
  | "retargeting"
  | "organic"
  | "email";

export type CampaignStatus =
  | "brief_draft"
  | "plan_ready"
  | "plan_approved"
  | "drafts_ready"
  | "launched";

export type AssetType = "ad_copy" | "landing_page" | "registration_form";
export type AssetStatus = "draft" | "approved";
export type GeneratorSource = "template" | "gemini";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export interface CampaignBriefInput {
  title: string;
  eventType: string;
  program: string;
  eventDateTime: string;
  audience: string;
  registrationGoal: number;
  paidBudget: number;
}

export interface AdCopyContent {
  kind: "ad_copy";
  channel: ChannelId;
  headlines: string[];
  descriptions: string[];
  cta: string;
}

export interface LandingPageContent {
  kind: "landing_page";
  heroHeadline: string;
  heroSubheadline: string;
  eventSummary: string;
  highlights: string[];
  ctaLabel: string;
  slug: string;
}

export interface FormField {
  key: string;
  label: string;
  type: "text" | "email" | "select" | "consent";
  required: boolean;
  options?: string[];
}

export interface RegistrationFormContent {
  kind: "registration_form";
  title: string;
  description: string;
  submitLabel: string;
  privacyNote: string;
  fields: FormField[];
}

export type AssetContent =
  | AdCopyContent
  | LandingPageContent
  | RegistrationFormContent;

export type CheckSeverity = "error" | "warning";

export interface ComplianceIssue {
  ruleId: string;
  severity: CheckSeverity;
  field: string;
  message: string;
  matched?: string;
  suggestion: string;
}

export interface ComplianceResult {
  passed: boolean;
  errors: ComplianceIssue[];
  warnings: ComplianceIssue[];
  checkedAt: string;
}

export interface CampaignOptionDTO {
  id: string;
  campaignId: string;
  channel: ChannelId;
  label: string;
  audience: string;
  rationale: string;
  isPaid: boolean;
  cpr: number;
  allocatedBudget: number;
  estimatedRegistrations: number;
  selected: boolean;
  approved: boolean;
  sortOrder: number;
}

export interface AssetDTO {
  id: string;
  campaignId: string;
  optionId: string | null;
  type: AssetType;
  channel: ChannelId | null;
  title: string;
  content: AssetContent;
  status: AssetStatus;
  checks: ComplianceResult;
  version: number;
  generatorSource: GeneratorSource;
  updatedBy: string;
  updatedAt: string;
}

export interface AuditLogDTO {
  id: string;
  campaignId: string | null;
  actorEmail: string;
  actorRole: UserRole;
  action: string;
  entityType: string;
  entityId: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface LaunchLiveItem {
  type: AssetType | "channel";
  label: string;
  channel?: ChannelId;
  budget?: number;
  estimatedRegistrations?: number;
  url?: string;
}

export interface LaunchRecordDTO {
  id: string;
  campaignId: string;
  launchedBy: string;
  launchedAt: string;
  summary: {
    totalPaidBudget: number;
    totalEstimatedRegistrations: number;
    goal: number;
    channelsCount: number;
    assetsCount: number;
    items: LaunchLiveItem[];
  };
}

export interface CampaignDTO {
  id: string;
  title: string;
  eventType: string;
  program: string;
  eventDateTime: string;
  audience: string;
  registrationGoal: number;
  paidBudget: number;
  status: CampaignStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  launchedAt: string | null;
}

export interface CampaignDetailDTO {
  campaign: CampaignDTO;
  options: CampaignOptionDTO[];
  assets: AssetDTO[];
  launchRecord: LaunchRecordDTO | null;
  auditLogs: AuditLogDTO[];
}
