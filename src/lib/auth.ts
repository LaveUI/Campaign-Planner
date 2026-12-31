import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { DEMO_USERS, ensureDbReady } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import type { SessionUser, UserRole } from "./types";

export const SESSION_COOKIE_NAME = "edmo_session";

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET;
  if (configured && configured.length >= 16) return configured;
  // Deterministic dev/test fallback derived per-process only when unset.
  // Production deployments should always set SESSION_SECRET.
  return "edmo-360-dev-fallback-secret-change-in-production";
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function base64UrlDecode(input: string): string {
  const padded = input + "=".repeat((4 - (input.length % 4)) % 4);
  return Buffer.from(
    padded.replace(/-/g, "+").replace(/_/g, "/"),
    "base64"
  ).toString("utf8");
}

interface TokenPayload {
  userId: string;
  email: string;
  role: UserRole;
  exp: number;
}

export function signSessionToken(user: SessionUser): string {
  const payload: TokenPayload = {
    userId: user.id,
    email: user.email,
    role: user.role,
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7, // 7 days
  };
  const body = base64UrlEncode(JSON.stringify(payload));
  const sig = base64UrlEncode(
    crypto.createHmac("sha256", getSessionSecret()).update(body).digest()
  );
  return `${body}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): TokenPayload | null {
  if (!token || !token.includes(".")) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = base64UrlEncode(
    crypto.createHmac("sha256", getSessionSecret()).update(body).digest()
  );
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(base64UrlDecode(body)) as TokenPayload;
    if (!parsed.userId || !parsed.email || !parsed.role || !parsed.exp) return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return resolveSessionUserFromToken(raw);
}

export async function resolveSessionUserFromToken(
  token: string | undefined | null
): Promise<SessionUser | null> {
  const payload = verifySessionToken(token);
  if (!payload) return null;
  const db = await ensureDbReady();
  const rows = await db
    .select()
    .from(users)
    .where(eq(users.id, payload.userId))
    .limit(1);
  if (rows.length === 0) return null;
  const row = rows[0];
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
  };
}

export function extractCookieToken(request: Request, name: string): string | null {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const eqIdx = pair.indexOf("=");
    if (eqIdx === -1) continue;
    const key = pair.slice(0, eqIdx).trim();
    if (key === name) {
      return decodeURIComponent(pair.slice(eqIdx + 1).trim());
    }
  }
  return null;
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/**
 * Strictly reads ONLY the signed session cookie (never trusts x-user-role headers).
 * Throws 401 when unauthenticated, 403 when role is not marketing.
 */
export async function requireMarketingUser(request?: Request): Promise<SessionUser> {
  let user: SessionUser | null = null;
  if (request) {
    const token = extractCookieToken(request, SESSION_COOKIE_NAME);
    user = await resolveSessionUserFromToken(token);
  } else {
    user = await getSessionUser();
  }

  if (!user) {
    throw new AuthError("Authentication required. Please sign in.", 401);
  }
  if (user.role !== "marketing") {
    throw new AuthError(
      "Forbidden: Admissions advisors do not have access to the Campaign Planner.",
      403
    );
  }
  return user;
}

export async function findDemoUserByRole(role: UserRole): Promise<SessionUser> {
  await ensureDbReady();
  const demo = DEMO_USERS.find((u) => u.role === role);
  if (!demo) {
    throw new Error(`Unknown role: ${role}`);
  }
  return demo;
}

export function attachSessionCookie(response: NextResponse, user: SessionUser): NextResponse {
  const token = signSessionToken(user);
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return response;
}

export function clearSessionCookie(response: NextResponse): NextResponse {
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
