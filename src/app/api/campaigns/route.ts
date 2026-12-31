import { NextResponse } from "next/server";
import { requireMarketingUser } from "@/lib/auth";
import { handleApiError } from "@/lib/http";
import { createCampaignBrief, listCampaigns } from "@/lib/service";
import { campaignBriefSchema } from "@/lib/validation";

export async function GET(request: Request) {
  try {
    await requireMarketingUser(request);
    const items = await listCampaigns();
    return NextResponse.json({ campaigns: items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireMarketingUser(request);
    const body = await request.json();
    const input = campaignBriefSchema.parse(body);
    const detail = await createCampaignBrief(input, user);
    return NextResponse.json(detail, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
