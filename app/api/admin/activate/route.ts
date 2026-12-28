import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/auth";
import { createAdminToken } from "@/lib/admin";
import { checkRateLimit, getClientKey, rateLimitResponse } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ error: "Sign in before activating admin mode." }, { status: 401 });
  const rate = checkRateLimit(getClientKey(request, "admin-activate"), 5, 15 * 60_000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds);

  const body = await request.json().catch(() => ({}));
  const configuredCode = process.env.ADMIN_ACTIVATION_CODE;
  const allowedEmails = (process.env.ADMIN_EMAILS || "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean);
  if ((allowedEmails.length && !allowedEmails.includes(session.user.email.toLowerCase())) || !configuredCode || body.code !== configuredCode) {
    return NextResponse.json({ error: "That admin activation code is not correct." }, { status: 403 });
  }

  return NextResponse.json({ ok: true, token: createAdminToken(session.user.email) });
}
