import { NextResponse } from "next/server";
import { requireMarketingUser } from "@/lib/auth";
import { handleApiError } from "@/lib/http";
import { launchCampaign } from "@/lib/service";
import { launchConfirmSchema } from "@/lib/validation";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireMarketingUser(request);
    const { id } = await context.params;
    const body = await request.json();
    launchConfirmSchema.parse(body);
    const detail = await launchCampaign(id, user);
    return NextResponse.json(detail);
  } catch (err) {
    return handleApiError(err);
  }
}
