import { NextResponse } from "next/server";
import { requireMarketingUser } from "@/lib/auth";
import { handleApiError } from "@/lib/http";
import { getCampaignDetail, updateCampaignBrief } from "@/lib/service";
import { campaignBriefSchema } from "@/lib/validation";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireMarketingUser(request);
    const { id } = await context.params;
    const detail = await getCampaignDetail(id);
    return NextResponse.json(detail);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireMarketingUser(request);
    const { id } = await context.params;
    const body = await request.json();
    const input = campaignBriefSchema.parse(body);
    const detail = await updateCampaignBrief(id, input, user);
    return NextResponse.json(detail);
  } catch (err) {
    return handleApiError(err);
  }
}
