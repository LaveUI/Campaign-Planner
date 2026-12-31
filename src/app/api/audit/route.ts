import { NextResponse } from "next/server";
import { requireMarketingUser } from "@/lib/auth";
import { handleApiError } from "@/lib/http";
import { listAuditLogs } from "@/lib/service";

export async function GET(request: Request) {
  try {
    await requireMarketingUser(request);
    const url = new URL(request.url);
    const campaignId = url.searchParams.get("campaignId") || undefined;
    const logs = await listAuditLogs(campaignId);
    return NextResponse.json({ auditLogs: logs });
  } catch (err) {
    return handleApiError(err);
  }
}
