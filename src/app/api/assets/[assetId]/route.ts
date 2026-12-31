import { NextResponse } from "next/server";
import { requireMarketingUser } from "@/lib/auth";
import { handleApiError } from "@/lib/http";
import { editAsset } from "@/lib/service";
import { assetContentSchema } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ assetId: string }> }
) {
  try {
    const user = await requireMarketingUser(request);
    const { assetId } = await context.params;
    const body = await request.json();
    const content = assetContentSchema.parse(body.content ?? body);
    const result = await editAsset(assetId, content, user);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
