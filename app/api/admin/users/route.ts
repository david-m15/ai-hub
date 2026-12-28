import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/auth";
import { prisma } from "@/lib/prisma";
import { verifyAdminToken } from "@/lib/admin";

export const runtime = "nodejs";

async function getAdminSession(request: Request) {
  const session = await getServerSession(authOptions);
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!session?.user?.email || !token || !verifyAdminToken(token, session.user.email)) return null;
  const allowedEmails = (process.env.ADMIN_EMAILS || "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean);
  if (allowedEmails.length && !allowedEmails.includes(session.user.email.toLowerCase())) return null;
  return session;
}

export async function GET(request: Request) {
  const session = await getAdminSession(request);
  if (!session) return NextResponse.json({ error: "Admin mode is not active." }, { status: 403 });

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      email: true,
      name: true,
      createdAt: true,
      passwordHash: true,
      accounts: { select: { provider: true } },
      _count: { select: { chats: true } },
    },
  });

  return NextResponse.json({
    users: users.map((user) => ({
      id: user.id,
      email: user.email,
      name: user.name,
      createdAt: user.createdAt,
      hasPassword: Boolean(user.passwordHash),
      providers: [...new Set(user.accounts.map((account) => account.provider))],
      chatCount: user._count.chats,
    })),
  });
}

export async function DELETE(request: Request) {
  const session = await getAdminSession(request);
  if (!session?.user?.email) return NextResponse.json({ error: "Admin mode is not active." }, { status: 403 });

  const body = await request.json().catch(() => ({}));
  if (typeof body.userId !== "string") return NextResponse.json({ error: "A user is required." }, { status: 400 });

  const currentUser = await prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true } });
  if (currentUser?.id === body.userId) return NextResponse.json({ error: "Use your account settings to delete your own account." }, { status: 400 });

  const user = await prisma.user.findUnique({ where: { id: body.userId }, select: { id: true } });
  if (!user) return NextResponse.json({ error: "User not found." }, { status: 404 });
  await prisma.user.delete({ where: { id: user.id } });
  return NextResponse.json({ ok: true });
}
