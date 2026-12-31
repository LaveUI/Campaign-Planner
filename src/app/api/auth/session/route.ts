import { NextResponse } from "next/server";
import {
  attachSessionCookie,
  clearSessionCookie,
  findDemoUserByRole,
  getSessionUser,
} from "@/lib/auth";
import { handleApiError } from "@/lib/http";
import { sessionLoginSchema } from "@/lib/validation";

export async function GET() {
  try {
    const user = await getSessionUser();
    return NextResponse.json({
      user,
      provider:
        (process.env.GENERATOR_PROVIDER || "template").toLowerCase() === "gemini" &&
        Boolean(process.env.GEMINI_API_KEY?.trim())
          ? "gemini"
          : "template",
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { role } = sessionLoginSchema.parse(body);
    const user = await findDemoUserByRole(role);
    const response = NextResponse.json({ user });
    return attachSessionCookie(response, user);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  return clearSessionCookie(response);
}
