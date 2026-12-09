import crypto from "node:crypto";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email;
  if (!email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => ({})) as { chatId?: string };
  if (!body.chatId) return NextResponse.json({ error: "Chat id is required." }, { status: 400 });
  const chat = await prisma.chat.findFirst({ where: { id: body.chatId, user: { email } }, select: { id: true } });
  if (!chat) return NextResponse.json({ error: "Chat not found." }, { status: 404 });
  const share = await prisma.sharedChat.create({ data: { chatId: chat.id, token: crypto.randomBytes(32).toString("hex") } });
  return NextResponse.json({ url: new URL(`/share/${share.token}`, request.url).toString(), token: share.token });
}

export async function DELETE(request: Request) {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email;
  if (!email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => ({})) as { token?: string };
  const share = body.token ? await prisma.sharedChat.findFirst({ where: { token: body.token, chat: { user: { email } }, revokedAt: null } }) : null;
  if (!share) return NextResponse.json({ error: "Share link not found." }, { status: 404 });
  await prisma.sharedChat.update({ where: { id: share.id }, data: { revokedAt: new Date() } });
  return NextResponse.json({ ok: true });
}
