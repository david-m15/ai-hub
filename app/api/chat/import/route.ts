import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientKey, rateLimitResponse } from "@/lib/rate-limit";

type ImportedMessage = { role: "user" | "assistant"; content: string };

export async function POST(request: Request) {
  const rate = checkRateLimit(getClientKey(request, "chat-import"), 20, 60_000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds);
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({})) as { title?: unknown; messages?: unknown };
  const title = typeof body.title === "string" ? body.title.trim().slice(0, 80) : "Imported chat";
  const messages = Array.isArray(body.messages)
    ? body.messages.filter((message): message is ImportedMessage => {
      if (!message || typeof message !== "object") return false;
      const candidate = message as Partial<ImportedMessage>;
      return (candidate.role === "user" || candidate.role === "assistant") && typeof candidate.content === "string";
    }).slice(0, 200).map((message) => ({ role: message.role, content: message.content.slice(0, 100_000) }))
    : [];

  if (!messages.length) return NextResponse.json({ error: "At least one valid message is required." }, { status: 400 });
  if (messages.some((message) => message.content.length > 20_000) || messages.reduce((total, message) => total + message.content.length, 0) > 100_000) {
    return NextResponse.json({ error: "That imported chat is too large." }, { status: 413 });
  }
  const user = await prisma.user.findUnique({ where: { email: session.user.email } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const chat = await prisma.chat.create({
    data: {
      userId: user.id,
      title: title || "Imported chat",
      messages: { create: messages },
    },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });

  return NextResponse.json({
    chat: {
      id: chat.id,
      title: chat.title,
      pinned: chat.pinned,
      archived: chat.archived,
      messages: chat.messages.map(({ role, content }) => ({ role, content })),
      createdAt: chat.createdAt.toISOString(),
      updatedAt: chat.updatedAt.toISOString(),
    },
  });
}
