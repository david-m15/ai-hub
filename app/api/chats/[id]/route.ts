import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const chat = await prisma.chat.findFirst({
    where: { id, user: { email: session.user.email } },
    select: { id: true },
  });
  if (!chat) return NextResponse.json({ error: "Chat not found" }, { status: 404 });

  await prisma.chat.delete({ where: { id: chat.id } });
  return NextResponse.json({ ok: true });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as { title?: unknown; pinned?: unknown; archived?: unknown };
  const rawTitle = typeof body.title === "string" ? body.title : undefined;
  const hasTitle = rawTitle !== undefined;
  const title = rawTitle?.trim();
  const pinned = typeof body.pinned === "boolean" ? body.pinned : undefined;
  const hasPinned = pinned !== undefined;
  const archived = typeof body.archived === "boolean" ? body.archived : undefined;
  const hasArchived = archived !== undefined;
  if (!hasTitle && !hasPinned && !hasArchived) return NextResponse.json({ error: "No chat changes were provided." }, { status: 400 });
  if (hasTitle && !title) return NextResponse.json({ error: "Enter a chat name." }, { status: 400 });
  if (title && title.length > 80) return NextResponse.json({ error: "Chat names must be 80 characters or fewer." }, { status: 400 });

  const { id } = await params;
  const chat = await prisma.chat.findFirst({
    where: { id, user: { email: session.user.email } },
    select: { id: true },
  });
  if (!chat) return NextResponse.json({ error: "Chat not found" }, { status: 404 });

  const updatedChat = await prisma.chat.update({
    where: { id: chat.id },
    data: { ...(hasTitle ? { title } : {}), ...(hasPinned ? { pinned } : {}), ...(hasArchived ? { archived } : {}) },
    select: { id: true, title: true, pinned: true, archived: true },
  });
  return NextResponse.json({ chat: updatedChat });
}
