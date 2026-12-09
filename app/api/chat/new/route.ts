import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { email: session.user.email } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const chat = await prisma.chat.create({ data: { userId: user.id } });
  return NextResponse.json({ chat: { id: chat.id, title: chat.title, pinned: chat.pinned, archived: chat.archived, messages: [], createdAt: chat.createdAt.toISOString(), updatedAt: chat.updatedAt.toISOString() } });
}
