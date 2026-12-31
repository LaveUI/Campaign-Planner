import { NextResponse } from "next/server";
import { requireMarketingUser } from "@/lib/auth";
import { handleApiError } from "@/lib/http";
import { regenerateAsset } from "@/lib/service";

export async function POST(
  request: Request,
  context: { params: Promise<{ assetId: string }> }
) {
  try {
    const user = await requireMarketingUser(request);
    const { assetId } = await context.params;
    const result = await regenerateAsset(assetId, user);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
