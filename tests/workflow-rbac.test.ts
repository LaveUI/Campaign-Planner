import { beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tempDbPath = path.join(os.tmpdir(), `edmo-test-${process.pid}.db`);
process.env.DATABASE_URL = `file:${tempDbPath}`;
process.env.SESSION_SECRET = "test-secret-key-for-vitest-123456";
process.env.GENERATOR_PROVIDER = "template";

import { DEMO_USERS, resetDbForTests } from "@/db";
import {
  AuthError,
  requireMarketingUser,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from "@/lib/auth";
import {
  approveAsset,
  approveCampaignPlan,
  createCampaignBrief,
  editAsset,
  generateCampaignDrafts,
  generateRecommendations,
  launchCampaign,
  listAuditLogs,
  ServiceError,
} from "@/lib/service";
import type { CampaignBriefInput } from "@/lib/types";

const marketingUser = DEMO_USERS[0];
const advisorUser = DEMO_USERS[1];

const sampleBrief: CampaignBriefInput = {
  title: "Spring Online MBA Webinar",
  eventType: "Webinar",
  program: "Online MBA",
  eventDateTime: "2027-01-14T18:00",
  audience: "Mid-career professionals",
  registrationGoal: 120,
  paidBudget: 4000,
};

describe("Approval gates, RBAC, and audit trail", () => {
  beforeEach(async () => {
    await resetDbForTests();
  });

  it("blocks unauthenticated requests with 401 and spoofed x-user-role headers", async () => {
    const req = new Request("http://localhost/api/campaigns", {
      headers: { "x-user-role": "marketing" },
    });
    await expect(requireMarketingUser(req)).rejects.toThrowError(AuthError);
    try {
      await requireMarketingUser(req);
    } catch (err) {
      expect((err as AuthError).status).toBe(401);
    }
  });

  it("blocks Admissions Advisor role with 403 Forbidden", async () => {
    const advisorToken = signSessionToken(advisorUser);
    const req = new Request("http://localhost/api/campaigns", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${advisorToken}` },
    });
    try {
      await requireMarketingUser(req);
      throw new Error("Should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(AuthError);
      expect((err as AuthError).status).toBe(403);
    }
  });

  it("allows authenticated Marketing user with valid signed cookie", async () => {
    const token = signSessionToken(marketingUser);
    const req = new Request("http://localhost/api/campaigns", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
    });
    const resolved = await requireMarketingUser(req);
    expect(resolved.email).toBe("maya.chen@example.edu");
    expect(resolved.role).toBe("marketing");
  });

  it("blocks draft generation before plan approval", async () => {
    const created = await createCampaignBrief(sampleBrief, marketingUser);
    await generateRecommendations(created.campaign.id, marketingUser);
    try {
      await generateCampaignDrafts(created.campaign.id, marketingUser);
      throw new Error("Should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(ServiceError);
      expect((err as ServiceError).status).toBe(409);
    }
  });

  it("blocks asset approval when edited to violate compliance rules", async () => {
    const created = await createCampaignBrief(sampleBrief, marketingUser);
    await generateRecommendations(created.campaign.id, marketingUser);
    await approveCampaignPlan(created.campaign.id, marketingUser);
    const drafted = await generateCampaignDrafts(
      created.campaign.id,
      marketingUser
    );

    const googleAd = drafted.assets.find((a) => a.channel === "google_search")!;
    if (googleAd.content.kind !== "ad_copy") throw new Error("Unexpected kind");

    await editAsset(
      googleAd.id,
      {
        ...googleAd.content,
        descriptions: ["Guaranteed admission and 100% job placement for every applicant!"],
      },
      marketingUser
    );

    try {
      await approveAsset(googleAd.id, marketingUser);
      throw new Error("Should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(ServiceError);
      expect((err as ServiceError).status).toBe(422);
    }
  });

  it("blocks launch until every asset is approved, and resets approval on edit", async () => {
    const created = await createCampaignBrief(sampleBrief, marketingUser);
    await generateRecommendations(created.campaign.id, marketingUser);
    await approveCampaignPlan(created.campaign.id, marketingUser);
    const drafted = await generateCampaignDrafts(
      created.campaign.id,
      marketingUser
    );

    // Launch blocked when assets are still drafts
    await expect(
      launchCampaign(created.campaign.id, marketingUser)
    ).rejects.toMatchObject({ status: 409 });

    // Approve all assets
    for (const asset of drafted.assets) {
      await approveAsset(asset.id, marketingUser);
    }

    // Editing an approved asset resets it to draft and blocks launch again
    const landing = drafted.assets.find((a) => a.type === "landing_page")!;
    if (landing.content.kind !== "landing_page") throw new Error("Unexpected");
    const edited = await editAsset(
      landing.id,
      { ...landing.content, heroHeadline: "Updated Spring Online MBA Session" },
      marketingUser
    );
    expect(edited.asset.status).toBe("draft");

    await expect(
      launchCampaign(created.campaign.id, marketingUser)
    ).rejects.toMatchObject({ status: 409 });

    // Re-approve landing page and launch successfully
    await approveAsset(landing.id, marketingUser);
    const launched = await launchCampaign(created.campaign.id, marketingUser);
    expect(launched.campaign.status).toBe("launched");
    expect(launched.launchRecord).not.toBeNull();

    // Verify audit trail records brief, plan, drafts, edit, approvals, and launch
    const logs = await listAuditLogs(created.campaign.id);
    const actions = logs.map((l) => l.action);
    expect(actions).toContain("brief.create");
    expect(actions).toContain("plan.approve");
    expect(actions).toContain("asset.edit");
    expect(actions).toContain("asset.approve");
    expect(actions).toContain("campaign.launch");
    expect(logs.every((l) => l.actorEmail === marketingUser.email)).toBe(true);
  });
});

// Clean up temp DB file when possible after module teardown
process.on("exit", () => {
  try {
    if (fs.existsSync(tempDbPath)) fs.unlinkSync(tempDbPath);
  } catch {
    // ignore cleanup errors on exit
  }
});
