import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/auth";
import { prisma } from "@/lib/prisma";

function fallbackTitle(text: string) {
  const cleaned = text.replace(/\s+/g, " ").trim();
  return cleaned.length > 52 ? `${cleaned.slice(0, 49).trimEnd()}…` : cleaned || "New Chat";
}

function cleanTitle(value: string, original: string) {
  const firstLine = value.split("\n")[0]
    .replace(/^\s*(title|name)\s*:\s*/i, "")
    .replace(/^['"`]+|['"`]+$/g, "")
    .replace(/[.!?]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return firstLine ? firstLine.slice(0, 80) : fallbackTitle(original);
}

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const chat = await prisma.chat.findFirst({
    where: { id, user: { email: session.user.email } },
    include: { messages: { where: { role: "user" }, orderBy: { createdAt: "asc" }, take: 1 } },
  });
  const original = chat?.messages[0]?.content || "";
  if (!chat) return NextResponse.json({ error: "Chat not found" }, { status: 404 });
  if (chat.title !== "New Chat" || !original) return NextResponse.json({ chat: { id: chat.id, title: chat.title, pinned: chat.pinned, archived: chat.archived } });

  const ollamaBaseUrl = (process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434").replace(/\/$/, "");
  let title = fallbackTitle(original);
  try {
    const response = await fetch(`${ollamaBaseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.OLLAMA_MODEL || "llama3.1",
        messages: [
          { role: "system", content: "Create a short chat title. Return only 2 to 6 words, no quotes, no punctuation, and no explanation." },
          { role: "user", content: original.slice(0, 1_000) },
        ],
        stream: false,
        options: { num_ctx: 512, temperature: 0.2 },
      }),
      signal: AbortSignal.timeout(12_000),
    });
    if (response.ok) {
      const data = await response.json().catch(() => ({})) as { message?: { content?: string } };
      if (typeof data.message?.content === "string") title = cleanTitle(data.message.content, original);
    }
  } catch {
    // The fallback title still gives every chat a useful name if Ollama is busy.
  }

  const updatedChat = await prisma.chat.update({
    where: { id: chat.id },
    data: { title },
    select: { id: true, title: true, pinned: true, archived: true },
  });
  return NextResponse.json({ chat: updatedChat });
}
