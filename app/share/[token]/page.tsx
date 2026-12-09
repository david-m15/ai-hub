import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";

export default async function SharedChatPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const shared = await prisma.sharedChat.findUnique({ where: { token }, include: { chat: { include: { messages: { orderBy: { createdAt: "asc" } } } } } });
  if (!shared || shared.revokedAt) notFound();
  return <main style={{ minHeight: "100vh", background: "#0d0f14", color: "#f4f5f8", padding: "40px 20px", fontFamily: "system-ui, sans-serif" }}><article style={{ maxWidth: 820, margin: "0 auto" }}><p style={{ color: "#a9a5ff", fontWeight: 700 }}>AI.com shared conversation</p><h1>{shared.chat.title}</h1>{shared.chat.messages.map((message) => <section key={message.id} style={{ margin: "22px 0", padding: 16, borderRadius: 12, background: message.role === "user" ? "#3730a3" : "#1b1e27" }}><strong style={{ display: "block", marginBottom: 8, fontSize: 12, textTransform: "uppercase", opacity: .7 }}>{message.role === "user" ? "You" : "AI.com"}</strong><div style={{ whiteSpace: "pre-wrap", lineHeight: 1.55 }}>{message.content}</div></section>)}</article></main>;
}
