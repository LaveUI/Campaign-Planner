import { NextResponse } from "next/server";
import { requireMarketingUser } from "@/lib/auth";
import { handleApiError } from "@/lib/http";
import { updateCampaignOption } from "@/lib/service";
import { optionUpdateSchema } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; optionId: string }> }
) {
  try {
    const user = await requireMarketingUser(request);
    const { id, optionId } = await context.params;
    const body = await request.json();
    const patch = optionUpdateSchema.parse(body);
    const detail = await updateCampaignOption(id, optionId, patch, user);
    return NextResponse.json(detail);
  } catch (err) {
    return handleApiError(err);
  }
}
