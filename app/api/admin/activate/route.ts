import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/auth";
import { createAdminToken } from "@/lib/admin";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ error: "Sign in before activating admin mode." }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const configuredCode = process.env.ADMIN_ACTIVATION_CODE;
  if (!configuredCode || body.code !== configuredCode) {
    return NextResponse.json({ error: "That admin activation code is not correct." }, { status: 403 });
  }

  return NextResponse.json({ ok: true, token: createAdminToken(session.user.email) });
}
