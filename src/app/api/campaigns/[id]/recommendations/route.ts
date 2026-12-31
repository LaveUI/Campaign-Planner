import { NextResponse } from "next/server";
import { requireMarketingUser } from "@/lib/auth";
import { handleApiError } from "@/lib/http";
import { generateRecommendations } from "@/lib/service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireMarketingUser(request);
    const { id } = await context.params;
    const detail = await generateRecommendations(id, user);
    return NextResponse.json(detail);
  } catch (err) {
    return handleApiError(err);
  }
}
