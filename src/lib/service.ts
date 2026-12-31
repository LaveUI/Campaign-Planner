import crypto from "node:crypto";
import { and, asc, desc, eq } from "drizzle-orm";
import { ensureDbReady } from "@/db";
import {
  assets,
  auditLogs,
  campaignOptions,
  campaigns,
  launchRecords,
} from "@/db/schema";
import { CHANNEL_SPECS, computeEstimatedRegistrations } from "./channels";
import { runComplianceChecks } from "./compliance";
import { getTextGenerator } from "./generator";
import type {
  AssetContent,
  AssetDTO,
  AuditLogDTO,
  CampaignBriefInput,
  CampaignDTO,
  CampaignDetailDTO,
  CampaignOptionDTO,
  ComplianceResult,
  LaunchLiveItem,
  LaunchRecordDTO,
  SessionUser,
} from "./types";

export class ServiceError extends Error {
  status: number;
  details?: Record<string, unknown>;
  constructor(
    message: string,
    status: number,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

function nowIso(): string {
  return new Date().toISOString();
}

function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 10)}`;
}

async function writeAudit(params: {
  campaignId: string | null;
  actor: SessionUser;
  action: string;
  entityType: string;
  entityId: string;
  details?: Record<string, unknown>;
}): Promise<void> {
  const db = await ensureDbReady();
  await db.insert(auditLogs).values({
    id: makeId("aud"),
    campaignId: params.campaignId,
    actorEmail: params.actor.email,
    actorRole: params.actor.role,
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId,
    detailsJson: JSON.stringify(params.details ?? {}),
    createdAt: nowIso(),
  });
}

function toAssetDTO(row: typeof assets.$inferSelect): AssetDTO {
  const content = JSON.parse(row.contentJson) as AssetContent;
  const checks = JSON.parse(row.checksJson) as ComplianceResult;
  return {
    id: row.id,
    campaignId: row.campaignId,
    optionId: row.optionId,
    type: row.type,
    channel: row.channel,
    title: row.title,
    content,
    status: row.status,
    checks,
    version: row.version,
    generatorSource: row.generatorSource,
    updatedBy: row.updatedBy,
    updatedAt: row.updatedAt,
  };
}

function toAuditDTO(row: typeof auditLogs.$inferSelect): AuditLogDTO {
  return {
    id: row.id,
    campaignId: row.campaignId,
    actorEmail: row.actorEmail,
    actorRole: row.actorRole,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    details: JSON.parse(row.detailsJson) as Record<string, unknown>,
    createdAt: row.createdAt,
  };
}

function toLaunchDTO(row: typeof launchRecords.$inferSelect): LaunchRecordDTO {
  return {
    id: row.id,
    campaignId: row.campaignId,
    launchedBy: row.launchedBy,
    launchedAt: row.launchedAt,
    summary: JSON.parse(row.summaryJson) as LaunchRecordDTO["summary"],
  };
}

function toCampaignDTO(row: typeof campaigns.$inferSelect): CampaignDTO {
  return {
    id: row.id,
    title: row.title,
    eventType: row.eventType,
    program: row.program,
    eventDateTime: row.eventDateTime,
    audience: row.audience,
    registrationGoal: row.registrationGoal,
    paidBudget: row.paidBudget,
    status: row.status,
    createdBy: row.createdBy,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    launchedAt: row.launchedAt,
  };
}

function toBriefInput(row: typeof campaigns.$inferSelect): CampaignBriefInput {
  return {
    title: row.title,
    eventType: row.eventType,
    program: row.program,
    eventDateTime: row.eventDateTime,
    audience: row.audience,
    registrationGoal: row.registrationGoal,
    paidBudget: row.paidBudget,
  };
}

export async function listCampaigns(): Promise<CampaignDTO[]> {
  const db = await ensureDbReady();
  const rows = await db
    .select()
    .from(campaigns)
    .orderBy(desc(campaigns.updatedAt));
  return rows.map(toCampaignDTO);
}

export async function getCampaignDetail(
  campaignId: string
): Promise<CampaignDetailDTO> {
  const db = await ensureDbReady();
  const found = await db
    .select()
    .from(campaigns)
    .where(eq(campaigns.id, campaignId))
    .limit(1);

  if (found.length === 0) {
    throw new ServiceError("Campaign not found", 404);
  }

  const [optionRows, assetRows, launchRows, auditRows] = await Promise.all([
    db
      .select()
      .from(campaignOptions)
      .where(eq(campaignOptions.campaignId, campaignId))
      .orderBy(asc(campaignOptions.sortOrder)),
    db
      .select()
      .from(assets)
      .where(eq(assets.campaignId, campaignId))
      .orderBy(asc(assets.type), asc(assets.channel)),
    db
      .select()
      .from(launchRecords)
      .where(eq(launchRecords.campaignId, campaignId))
      .orderBy(desc(launchRecords.launchedAt))
      .limit(1),
    db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.campaignId, campaignId))
      .orderBy(desc(auditLogs.createdAt))
      .limit(100),
  ]);

  return {
    campaign: toCampaignDTO(found[0]),
    options: optionRows as CampaignOptionDTO[],
    assets: assetRows.map(toAssetDTO),
    launchRecord: launchRows[0] ? toLaunchDTO(launchRows[0]) : null,
    auditLogs: auditRows.map(toAuditDTO),
  };
}

export async function createCampaignBrief(
  input: CampaignBriefInput,
  actor: SessionUser
): Promise<CampaignDetailDTO> {
  const db = await ensureDbReady();
  const id = makeId("camp");
  const now = nowIso();

  await db.insert(campaigns).values({
    id,
    title: input.title,
    eventType: input.eventType,
    program: input.program,
    eventDateTime: input.eventDateTime,
    audience: input.audience,
    registrationGoal: input.registrationGoal,
    paidBudget: input.paidBudget,
    status: "brief_draft",
    createdBy: actor.email,
    createdAt: now,
    updatedAt: now,
    launchedAt: null,
  });

  await writeAudit({
    campaignId: id,
    actor,
    action: "brief.create",
    entityType: "campaign",
    entityId: id,
    details: {
      title: input.title,
      program: input.program,
      eventType: input.eventType,
      registrationGoal: input.registrationGoal,
      paidBudget: input.paidBudget,
    },
  });

  return getCampaignDetail(id);
}

export async function updateCampaignBrief(
  campaignId: string,
  input: CampaignBriefInput,
  actor: SessionUser
): Promise<CampaignDetailDTO> {
  const db = await ensureDbReady();
  const found = await db
    .select()
    .from(campaigns)
    .where(eq(campaigns.id, campaignId))
    .limit(1);
  if (found.length === 0) throw new ServiceError("Campaign not found", 404);
  if (found[0].status === "launched") {
    throw new ServiceError("Cannot edit a launched campaign brief.", 409);
  }

  await db
    .update(campaigns)
    .set({
      ...input,
      updatedAt: nowIso(),
    })
    .where(eq(campaigns.id, campaignId));

  await writeAudit({
    campaignId,
    actor,
    action: "brief.update",
    entityType: "campaign",
    entityId: campaignId,
    details: {
      title: input.title,
      paidBudget: input.paidBudget,
      registrationGoal: input.registrationGoal,
    },
  });

  return getCampaignDetail(campaignId);
}

export async function generateRecommendations(
  campaignId: string,
  actor: SessionUser
): Promise<CampaignDetailDTO> {
  const db = await ensureDbReady();
  const found = await db
    .select()
    .from(campaigns)
    .where(eq(campaigns.id, campaignId))
    .limit(1);
  if (found.length === 0) throw new ServiceError("Campaign not found", 404);
  if (found[0].status === "launched") {
    throw new ServiceError(
      "Cannot regenerate recommendations after launch.",
      409
    );
  }

  const generator = getTextGenerator();
  const recs = await generator.generateRecommendations(toBriefInput(found[0]));

  // Reset downstream drafts/options because the plan itself is being refreshed.
  await db.delete(assets).where(eq(assets.campaignId, campaignId));
  await db
    .delete(campaignOptions)
    .where(eq(campaignOptions.campaignId, campaignId));

  for (let i = 0; i < recs.length; i++) {
    const rec = recs[i];
    const spec = CHANNEL_SPECS[rec.channel];
    await db.insert(campaignOptions).values({
      id: makeId("opt"),
      campaignId,
      channel: rec.channel,
      label: spec.label,
      audience: rec.audience,
      rationale: rec.rationale,
      isPaid: rec.isPaid,
      cpr: rec.cpr,
      allocatedBudget: rec.allocatedBudget,
      estimatedRegistrations: rec.estimatedRegistrations,
      selected: true,
      approved: false,
      sortOrder: i,
    });
  }

  await db
    .update(campaigns)
    .set({ status: "plan_ready", updatedAt: nowIso() })
    .where(eq(campaigns.id, campaignId));

  await writeAudit({
    campaignId,
    actor,
    action: "plan.generate",
    entityType: "campaign",
    entityId: campaignId,
    details: { optionsCount: recs.length, provider: generator.source },
  });

  return getCampaignDetail(campaignId);
}

export async function updateCampaignOption(
  campaignId: string,
  optionId: string,
  patch: { selected?: boolean; allocatedBudget?: number },
  actor: SessionUser
): Promise<CampaignDetailDTO> {
  const db = await ensureDbReady();
  const campRows = await db
    .select()
    .from(campaigns)
    .where(eq(campaigns.id, campaignId))
    .limit(1);
  if (campRows.length === 0) throw new ServiceError("Campaign not found", 404);
  if (campRows[0].status === "launched") {
    throw new ServiceError("Cannot modify options after launch.", 409);
  }

  const optRows = await db
    .select()
    .from(campaignOptions)
    .where(
      and(
        eq(campaignOptions.id, optionId),
        eq(campaignOptions.campaignId, campaignId)
      )
    )
    .limit(1);
  if (optRows.length === 0) throw new ServiceError("Option not found", 404);

  const existing = optRows[0];
  const spec = CHANNEL_SPECS[existing.channel];
  const nextSelected =
    typeof patch.selected === "boolean" ? patch.selected : existing.selected;
  const nextBudget =
    typeof patch.allocatedBudget === "number"
      ? Math.max(0, Math.round(patch.allocatedBudget))
      : existing.allocatedBudget;

  const nextEstimated = computeEstimatedRegistrations(
    nextBudget,
    existing.cpr,
    existing.isPaid,
    spec.defaultOwnedAllowance
  );

  await db
    .update(campaignOptions)
    .set({
      selected: nextSelected,
      allocatedBudget: nextBudget,
      estimatedRegistrations: nextEstimated,
      approved: false,
    })
    .where(eq(campaignOptions.id, optionId));

  // If the plan was already approved and options changed, require re-approval.
  if (
    campRows[0].status === "plan_approved" ||
    campRows[0].status === "drafts_ready"
  ) {
    await db
      .update(campaigns)
      .set({ status: "plan_ready", updatedAt: nowIso() })
      .where(eq(campaigns.id, campaignId));
    await db
      .update(campaignOptions)
      .set({ approved: false })
      .where(eq(campaignOptions.campaignId, campaignId));
  } else {
    await db
      .update(campaigns)
      .set({ updatedAt: nowIso() })
      .where(eq(campaigns.id, campaignId));
  }

  await writeAudit({
    campaignId,
    actor,
    action: "plan.edit_option",
    entityType: "campaign_option",
    entityId: optionId,
    details: {
      channel: existing.channel,
      previousBudget: existing.allocatedBudget,
      newBudget: nextBudget,
      previousSelected: existing.selected,
      newSelected: nextSelected,
      estimatedRegistrations: nextEstimated,
    },
  });

  return getCampaignDetail(campaignId);
}

export async function approveCampaignPlan(
  campaignId: string,
  actor: SessionUser
): Promise<CampaignDetailDTO> {
  const db = await ensureDbReady();
  const campRows = await db
    .select()
    .from(campaigns)
    .where(eq(campaigns.id, campaignId))
    .limit(1);
  if (campRows.length === 0) throw new ServiceError("Campaign not found", 404);
  if (campRows[0].status === "launched") {
    throw new ServiceError("Campaign is already launched.", 409);
  }

  const options = await db
    .select()
    .from(campaignOptions)
    .where(eq(campaignOptions.campaignId, campaignId));
  const selected = options.filter((o) => o.selected);

  if (selected.length === 0) {
    throw new ServiceError(
      "Select at least one campaign option before approving the plan.",
      400
    );
  }

  for (const opt of options) {
    await db
      .update(campaignOptions)
      .set({ approved: opt.selected })
      .where(eq(campaignOptions.id, opt.id));
  }

  await db
    .update(campaigns)
    .set({ status: "plan_approved", updatedAt: nowIso() })
    .where(eq(campaigns.id, campaignId));

  await writeAudit({
    campaignId,
    actor,
    action: "plan.approve",
    entityType: "campaign",
    entityId: campaignId,
    details: {
      approvedChannels: selected.map((o) => o.channel),
      totalPaidBudget: selected
        .filter((o) => o.isPaid)
        .reduce((sum, o) => sum + o.allocatedBudget, 0),
      totalEstimatedRegistrations: selected.reduce(
        (sum, o) => sum + o.estimatedRegistrations,
        0
      ),
    },
  });

  return getCampaignDetail(campaignId);
}

export async function generateCampaignDrafts(
  campaignId: string,
  actor: SessionUser
): Promise<CampaignDetailDTO> {
  const db = await ensureDbReady();
  const campRows = await db
    .select()
    .from(campaigns)
    .where(eq(campaigns.id, campaignId))
    .limit(1);
  if (campRows.length === 0) throw new ServiceError("Campaign not found", 404);

  const campaign = campRows[0];
  if (campaign.status === "launched") {
    throw new ServiceError("Cannot regenerate drafts after launch.", 409);
  }
  if (
    campaign.status !== "plan_approved" &&
    campaign.status !== "drafts_ready"
  ) {
    throw new ServiceError(
      "Plan must be approved before generating drafts.",
      409
    );
  }

  const approvedOptions = await db
    .select()
    .from(campaignOptions)
    .where(
      and(
        eq(campaignOptions.campaignId, campaignId),
        eq(campaignOptions.approved, true)
      )
    )
    .orderBy(asc(campaignOptions.sortOrder));

  if (approvedOptions.length === 0) {
    throw new ServiceError(
      "No approved channel options found for this campaign.",
      409
    );
  }

  const generator = getTextGenerator();
  const brief = toBriefInput(campaign);
  const now = nowIso();

  await db.delete(assets).where(eq(assets.campaignId, campaignId));

  // 1. Ad copy per approved channel
  for (const opt of approvedOptions) {
    const content = await generator.generateAdCopy(brief, opt.channel, 0);
    const checks = runComplianceChecks(content);
    await db.insert(assets).values({
      id: makeId("ast"),
      campaignId,
      optionId: opt.id,
      type: "ad_copy",
      channel: opt.channel,
      title: `${CHANNEL_SPECS[opt.channel].shortLabel} Ad Copy`,
      contentJson: JSON.stringify(content),
      status: "draft",
      checksJson: JSON.stringify(checks),
      version: 1,
      generatorSource: generator.source,
      updatedBy: actor.email,
      updatedAt: now,
    });
  }

  // 2. One landing page
  const landingContent = await generator.generateLandingPage(brief, 0);
  await db.insert(assets).values({
    id: makeId("ast"),
    campaignId,
    optionId: null,
    type: "landing_page",
    channel: null,
    title: "Event Landing Page",
    contentJson: JSON.stringify(landingContent),
    status: "draft",
    checksJson: JSON.stringify(runComplianceChecks(landingContent)),
    version: 1,
    generatorSource: generator.source,
    updatedBy: actor.email,
    updatedAt: now,
  });

  // 3. One registration form
  const formContent = await generator.generateRegistrationForm(brief, 0);
  await db.insert(assets).values({
    id: makeId("ast"),
    campaignId,
    optionId: null,
    type: "registration_form",
    channel: null,
    title: "Event Registration Form",
    contentJson: JSON.stringify(formContent),
    status: "draft",
    checksJson: JSON.stringify(runComplianceChecks(formContent)),
    version: 1,
    generatorSource: generator.source,
    updatedBy: actor.email,
    updatedAt: now,
  });

  await db
    .update(campaigns)
    .set({ status: "drafts_ready", updatedAt: now })
    .where(eq(campaigns.id, campaignId));

  await writeAudit({
    campaignId,
    actor,
    action: "drafts.generate",
    entityType: "campaign",
    entityId: campaignId,
    details: {
      provider: generator.source,
      channelsCount: approvedOptions.length,
      assetsCreated: approvedOptions.length + 2,
    },
  });

  return getCampaignDetail(campaignId);
}

export async function editAsset(
  assetId: string,
  content: AssetContent,
  actor: SessionUser
): Promise<{ asset: AssetDTO; campaign: CampaignDetailDTO }> {
  const db = await ensureDbReady();
  const rows = await db
    .select()
    .from(assets)
    .where(eq(assets.id, assetId))
    .limit(1);
  if (rows.length === 0) throw new ServiceError("Asset not found", 404);

  const existing = rows[0];
  const campRows = await db
    .select()
    .from(campaigns)
    .where(eq(campaigns.id, existing.campaignId))
    .limit(1);
  if (campRows[0]?.status === "launched") {
    throw new ServiceError("Cannot edit assets after campaign launch.", 409);
  }

  const expectedKind = existing.type;
  if (content.kind !== expectedKind) {
    throw new ServiceError(
      `Content kind "${content.kind}" does not match asset type "${expectedKind}".`,
      400
    );
  }

  const checks = runComplianceChecks(content);
  const now = nowIso();
  const nextVersion = existing.version + 1;

  // Editing an asset ALWAYS resets approval status back to "draft".
  await db
    .update(assets)
    .set({
      contentJson: JSON.stringify(content),
      checksJson: JSON.stringify(checks),
      status: "draft",
      version: nextVersion,
      updatedBy: actor.email,
      updatedAt: now,
    })
    .where(eq(assets.id, assetId));

  await db
    .update(campaigns)
    .set({ updatedAt: now })
    .where(eq(campaigns.id, existing.campaignId));

  await writeAudit({
    campaignId: existing.campaignId,
    actor,
    action: "asset.edit",
    entityType: "asset",
    entityId: assetId,
    details: {
      title: existing.title,
      previousStatus: existing.status,
      newStatus: "draft",
      version: nextVersion,
      checksPassed: checks.passed,
      errorCount: checks.errors.length,
    },
  });

  const detail = await getCampaignDetail(existing.campaignId);
  const updatedAsset = detail.assets.find((a) => a.id === assetId)!;
  return { asset: updatedAsset, campaign: detail };
}

export async function regenerateAsset(
  assetId: string,
  actor: SessionUser
): Promise<{ asset: AssetDTO; campaign: CampaignDetailDTO }> {
  const db = await ensureDbReady();
  const rows = await db
    .select()
    .from(assets)
    .where(eq(assets.id, assetId))
    .limit(1);
  if (rows.length === 0) throw new ServiceError("Asset not found", 404);

  const existing = rows[0];
  const campRows = await db
    .select()
    .from(campaigns)
    .where(eq(campaigns.id, existing.campaignId))
    .limit(1);
  if (campRows.length === 0) throw new ServiceError("Campaign not found", 404);
  if (campRows[0].status === "launched") {
    throw new ServiceError(
      "Cannot regenerate assets after campaign launch.",
      409
    );
  }

  const generator = getTextGenerator();
  const brief = toBriefInput(campRows[0]);
  const nextVersion = existing.version + 1;

  let content: AssetContent;
  if (existing.type === "ad_copy" && existing.channel) {
    content = await generator.generateAdCopy(
      brief,
      existing.channel,
      nextVersion
    );
  } else if (existing.type === "landing_page") {
    content = await generator.generateLandingPage(brief, nextVersion);
  } else {
    content = await generator.generateRegistrationForm(brief, nextVersion);
  }

  const checks = runComplianceChecks(content);
  const now = nowIso();

  await db
    .update(assets)
    .set({
      contentJson: JSON.stringify(content),
      checksJson: JSON.stringify(checks),
      status: "draft",
      version: nextVersion,
      generatorSource: generator.source,
      updatedBy: actor.email,
      updatedAt: now,
    })
    .where(eq(assets.id, assetId));

  await writeAudit({
    campaignId: existing.campaignId,
    actor,
    action: "asset.regenerate",
    entityType: "asset",
    entityId: assetId,
    details: {
      title: existing.title,
      provider: generator.source,
      version: nextVersion,
      checksPassed: checks.passed,
    },
  });

  const detail = await getCampaignDetail(existing.campaignId);
  const updatedAsset = detail.assets.find((a) => a.id === assetId)!;
  return { asset: updatedAsset, campaign: detail };
}

export async function approveAsset(
  assetId: string,
  actor: SessionUser
): Promise<{ asset: AssetDTO; campaign: CampaignDetailDTO }> {
  const db = await ensureDbReady();
  const rows = await db
    .select()
    .from(assets)
    .where(eq(assets.id, assetId))
    .limit(1);
  if (rows.length === 0) throw new ServiceError("Asset not found", 404);

  const existing = rows[0];
  const campRows = await db
    .select()
    .from(campaigns)
    .where(eq(campaigns.id, existing.campaignId))
    .limit(1);
  if (campRows[0]?.status === "launched") {
    throw new ServiceError("Campaign is already launched.", 409);
  }

  const content = JSON.parse(existing.contentJson) as AssetContent;
  const checks = runComplianceChecks(content);
  const now = nowIso();

  // Persist fresh compliance results regardless of pass/fail.
  await db
    .update(assets)
    .set({ checksJson: JSON.stringify(checks) })
    .where(eq(assets.id, assetId));

  if (!checks.passed) {
    await writeAudit({
      campaignId: existing.campaignId,
      actor,
      action: "asset.approve_blocked",
      entityType: "asset",
      entityId: assetId,
      details: {
        title: existing.title,
        failedRules: checks.errors.map((e) => e.ruleId),
      },
    });

    throw new ServiceError(
      "Approval blocked: resolve compliance check errors before approving.",
      422,
      { checks }
    );
  }

  await db
    .update(assets)
    .set({
      status: "approved",
      checksJson: JSON.stringify(checks),
      updatedBy: actor.email,
      updatedAt: now,
    })
    .where(eq(assets.id, assetId));

  await writeAudit({
    campaignId: existing.campaignId,
    actor,
    action: "asset.approve",
    entityType: "asset",
    entityId: assetId,
    details: {
      title: existing.title,
      version: existing.version,
    },
  });

  const detail = await getCampaignDetail(existing.campaignId);
  const updatedAsset = detail.assets.find((a) => a.id === assetId)!;
  return { asset: updatedAsset, campaign: detail };
}

export async function launchCampaign(
  campaignId: string,
  actor: SessionUser
): Promise<CampaignDetailDTO> {
  const db = await ensureDbReady();
  const detail = await getCampaignDetail(campaignId);
  const { campaign, options, assets: campaignAssets } = detail;

  if (campaign.status === "launched") {
    throw new ServiceError("Campaign has already been launched.", 409);
  }

  if (campaign.status !== "drafts_ready") {
    throw new ServiceError(
      "Cannot launch: plan must be approved and drafts generated first.",
      409
    );
  }

  const approvedOptions = options.filter((o) => o.approved);
  if (approvedOptions.length === 0) {
    throw new ServiceError("Cannot launch: no approved campaign options.", 409);
  }

  const hasLandingPage = campaignAssets.some((a) => a.type === "landing_page");
  const hasRegForm = campaignAssets.some((a) => a.type === "registration_form");
  if (!hasLandingPage || !hasRegForm) {
    throw new ServiceError(
      "Cannot launch: landing page and registration form are both required.",
      409
    );
  }

  const unapproved = campaignAssets.filter((a) => a.status !== "approved");
  if (unapproved.length > 0) {
    throw new ServiceError(
      `Cannot launch: ${unapproved.length} asset(s) are not yet approved.`,
      409,
      { unapprovedTitles: unapproved.map((a) => a.title) }
    );
  }

  // Defense-in-depth: re-run compliance checks across every asset before launching.
  const failingAssets = campaignAssets
    .map((a) => ({ asset: a, checks: runComplianceChecks(a.content) }))
    .filter(({ checks }) => !checks.passed);

  if (failingAssets.length > 0) {
    throw new ServiceError(
      "Cannot launch: one or more assets fail compliance checks.",
      422,
      {
        failingAssets: failingAssets.map(({ asset, checks }) => ({
          id: asset.id,
          title: asset.title,
          errors: checks.errors,
        })),
      }
    );
  }

  const now = nowIso();
  const landing = campaignAssets.find((a) => a.type === "landing_page")!;
  const slug =
    landing.content.kind === "landing_page" ? landing.content.slug : "event";

  const liveItems: LaunchLiveItem[] = [
    ...approvedOptions.map((o) => ({
      type: "channel" as const,
      label: `${o.label} (${o.isPaid ? `$${o.allocatedBudget.toLocaleString()}` : "Owned"})`,
      channel: o.channel,
      budget: o.allocatedBudget,
      estimatedRegistrations: o.estimatedRegistrations,
    })),
    {
      type: "landing_page",
      label: landing.title,
      url: `https://connected.example.edu/events/${slug}`,
    },
    {
      type: "registration_form",
      label: "Event Registration Form (Email Consent Verified)",
      url: `https://connected.example.edu/events/${slug}#register`,
    },
  ];

  const summary: LaunchRecordDTO["summary"] = {
    totalPaidBudget: approvedOptions
      .filter((o) => o.isPaid)
      .reduce((sum, o) => sum + o.allocatedBudget, 0),
    totalEstimatedRegistrations: approvedOptions.reduce(
      (sum, o) => sum + o.estimatedRegistrations,
      0
    ),
    goal: campaign.registrationGoal,
    channelsCount: approvedOptions.length,
    assetsCount: campaignAssets.length,
    items: liveItems,
  };

  await db.insert(launchRecords).values({
    id: makeId("lnch"),
    campaignId,
    launchedBy: actor.email,
    launchedAt: now,
    summaryJson: JSON.stringify(summary),
  });

  await db
    .update(campaigns)
    .set({ status: "launched", launchedAt: now, updatedAt: now })
    .where(eq(campaigns.id, campaignId));

  await writeAudit({
    campaignId,
    actor,
    action: "campaign.launch",
    entityType: "campaign",
    entityId: campaignId,
    details: {
      channelsCount: summary.channelsCount,
      assetsCount: summary.assetsCount,
      totalPaidBudget: summary.totalPaidBudget,
      totalEstimatedRegistrations: summary.totalEstimatedRegistrations,
    },
  });

  return getCampaignDetail(campaignId);
}

export async function listAuditLogs(campaignId?: string): Promise<AuditLogDTO[]> {
  const db = await ensureDbReady();
  const rows = campaignId
    ? await db
        .select()
        .from(auditLogs)
        .where(eq(auditLogs.campaignId, campaignId))
        .orderBy(desc(auditLogs.createdAt))
        .limit(200)
    : await db
        .select()
        .from(auditLogs)
        .orderBy(desc(auditLogs.createdAt))
        .limit(200);
  return rows.map(toAuditDTO);
}
