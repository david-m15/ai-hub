import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "../auth/[...nextauth]/route";

export const runtime = "nodejs";

export async function POST(req: Request) {
    try {
        const session = await getServerSession(authOptions);

        if (!session?.user?.email) {
            return new Response("Unauthorized", { status: 401 });
        }

        const user = await prisma.user.findUnique({
            where: { email: session.user.email },
            include: { subscription: true },
        });

        if (!user) {
            return new Response("User not found", { status: 404 });
        }

        const { messages, model = "llama3.1", chatId } = await req.json();

        if (!messages?.length) {
            return new Response("No messages provided", { status: 400 });
        }

        // 💳 USAGE LIMIT CHECK (SAAS CORE)
        const sub = user.subscription;

        if (sub?.plan === "free" && sub.messagesUsed >= sub.limit) {
            return new Response(
                "Usage limit reached. Upgrade to Pro.",
                { status: 403 }
            );
        }

        const lastMessage = messages[messages.length - 1];

        // 💾 Save user message
        if (chatId && lastMessage?.role === "user") {
            await prisma.message.create({
                data: {
                    role: "user",
                    content: lastMessage.content,
                    chatId,
                },
            });
        }

        // 🧠 Build prompt (light context window)
        const prompt =
            messages
                .slice(-12)
                .map((m: any) =>
                    m.role === "user"
                        ? `User: ${m.content}`
                        : `Assistant: ${m.content}`
                )
                .join("\n") + "\nAssistant:";

        // 🤖 Call Ollama
        const ollamaRes = await const aiRes = await fetch("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
            },
            body: JSON.stringify({
                model: "gpt-4o-mini",
                messages: messages.map((m: any) => ({
                    role: m.role,
                    content: m.content,
                })),
                stream: true,
            }),
        });
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    model,
                    prompt,
                    stream: true,
                }),
            }
        );

        if (!ollamaRes.body) {
            return new Response("No response from AI", { status: 500 });
        }

        const encoder = new TextEncoder();
        const decoder = new TextDecoder();

        let fullResponse = "";

        // 🌊 STREAM RESPONSE (ChatGPT feel)
        const stream = new ReadableStream({
            async start(controller) {
                const reader = ollamaRes.body!.getReader();
                let buffer = "";

                while (true) {
                    const { value, done } = await reader.read();
                    if (done) break;

                    buffer += decoder.decode(value, { stream: true });

                    const lines = buffer.split("\n");
                    buffer = lines.pop() || "";

                    for (const line of lines) {
                        if (!line.trim()) continue;

                        try {
                            const json = JSON.parse(line);

                            if (json.response) {
                                fullResponse += json.response;
                                controller.enqueue(encoder.encode(json.response));
                            }
                        } catch {
                            // ignore bad chunks
                        }
                    }
                }

                // 💾 Save assistant message
                if (chatId && fullResponse.trim()) {
                    await prisma.message.create({
                        data: {
                            role: "assistant",
                            content: fullResponse,
                            chatId,
                        },
                    });

                    // 📊 increase usage (SAAS BILLING CORE)
                    if (user.subscription) {
                        await prisma.subscription.update({
                            where: { userId: user.id },
                            data: {
                                messagesUsed: {
                                    increment: 1,
                                },
                            },
                        });
                    }
                }

                controller.close();
            },
        });

        return new Response(stream, {
            headers: {
                "Content-Type": "text/plain; charset=utf-8",
                "Cache-Control": "no-cache",
            },
        });
    } catch (err: any) {
        console.error("CHAT API ERROR:", err);

        return new Response(
            "Server error: " + (err?.message || "unknown"),
            { status: 500 }
        );
    }
}