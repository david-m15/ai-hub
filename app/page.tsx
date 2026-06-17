"use client";

import { useEffect, useRef, useState } from "react";
import { signIn, signOut, useSession } from "next-auth/react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type Message = {
  role: "user" | "assistant";
  content: string;
};

type Chat = {
  id: string;
  title: string;
  messages: Message[];
};

export default function Home() {
  const { data: session } = useSession();

  const [chats, setChats] = useState<Chat[]>([]);
  const [activeChat, setActiveChat] = useState("");
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);

  const current = chats.find((c) => c.id === activeChat);

  // 🔄 Auto scroll like ChatGPT
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chats, activeChat]);

  // 📥 Load chats
  useEffect(() => {
    if (!session) return;

    fetch("/api/chats")
      .then((r) => r.json())
      .then((data) => {
        setChats(data.chats || []);
        if (data.chats?.length) setActiveChat(data.chats[0].id);
      });
  }, [session]);

  // ➕ New chat
  async function newChat() {
    const res = await fetch("/api/chat/new", { method: "POST" });
    const data = await res.json();

    setChats((prev) => [data.chat, ...prev]);
    setActiveChat(data.chat.id);
  }

  // 🧠 Auto title generator (lightweight SaaS feel)
  function updateChatTitle(chatId: string, text: string) {
    setChats((prev) =>
      prev.map((c) =>
        c.id === chatId && c.title === "New Chat"
          ? { ...c, title: text.slice(0, 24) }
          : c
      )
    );
  }

  // 💬 Send message (STREAMING)
  async function sendMessage() {
    if (!input.trim() || !current) return;

    const userMsg: Message = { role: "user", content: input };
    const assistantMsg: Message = { role: "assistant", content: "" };

    const chatId = activeChat;

    setChats((prev) =>
      prev.map((c) =>
        c.id === chatId
          ? { ...c, messages: [...c.messages, userMsg, assistantMsg] }
          : c
      )
    );

    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: current.messages,
          chatId,
        }),
      });

      if (!res.body) throw new Error("No stream");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      let text = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        text += decoder.decode(value);

        // 🧠 update title once we have enough context
        if (text.length > 60) {
          updateChatTitle(chatId, text);
        }

        setChats((prev) =>
          prev.map((c) =>
            c.id === chatId
              ? {
                ...c,
                messages: c.messages.map((m, i) =>
                  i === c.messages.length - 1
                    ? { role: "assistant", content: text }
                    : m
                ),
              }
              : c
          )
        );
      }
    } catch {
      setChats((prev) =>
        prev.map((c) =>
          c.id === chatId
            ? {
              ...c,
              messages: [
                ...c.messages,
                {
                  role: "assistant",
                  content: "Error connecting to AI 😢",
                },
              ],
            }
            : c
        )
      );
    }

    setLoading(false);
  }

  // 🔐 Login screen
  if (!session) {
    return (
      <div style={styles.login}>
        <h1>🧠 AI SaaS</h1>
        <button onClick={() => signIn("github")} style={styles.btn}>
          Continue with GitHub
        </button>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      {/* SIDEBAR */}
      <div style={styles.sidebar}>
        <button onClick={newChat} style={styles.newChat}>
          + New chat
        </button>

        <div style={styles.chatList}>
          {chats.map((c) => (
            <div
              key={c.id}
              onClick={() => setActiveChat(c.id)}
              style={{
                ...styles.chatItem,
                background: c.id === activeChat ? "#2a2a2a" : "transparent",
              }}
            >
              {c.title}
            </div>
          ))}
        </div>

        <button onClick={() => signOut()} style={styles.logout}>
          Logout
        </button>
      </div>

      {/* MAIN */}
      <div style={styles.main}>
        <div style={styles.header}>🤖 AI SaaS Chat</div>

        {/* CHAT */}
        <div style={styles.chat}>
          {current?.messages.map((m, i) => (
            <div
              key={i}
              style={{
                ...styles.msg,
                alignSelf: m.role === "user" ? "flex-end" : "flex-start",
                background: m.role === "user" ? "#4f46e5" : "#1f1f1f",
              }}
            >
              {/* ✨ Markdown rendering = ChatGPT feel */}
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {m.content}
              </ReactMarkdown>
            </div>
          ))}

          {loading && <div style={styles.typing}>AI is thinking...</div>}

          <div ref={bottomRef} />
        </div>

        {/* INPUT */}
        <div style={styles.inputBar}>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && sendMessage()}
            style={styles.input}
            placeholder="Message AI..."
          />

          <button onClick={sendMessage} style={styles.send}>
            Send
          </button>
        </div>
      </div>
    </div>
  );
}

// 🎨 FINAL POLISH STYLES
const styles: any = {
  container: {
    display: "flex",
    height: "100vh",
    background: "#0a0a0a",
    color: "white",
    fontFamily: "system-ui",
  },

  sidebar: {
    width: 280,
    background: "#111",
    display: "flex",
    flexDirection: "column",
    padding: 10,
    borderRight: "1px solid #222",
  },

  newChat: {
    padding: 10,
    background: "#4f46e5",
    border: "none",
    borderRadius: 8,
    color: "white",
  },

  chatList: {
    flex: 1,
    overflowY: "auto",
    marginTop: 10,
  },

  chatItem: {
    padding: 10,
    borderRadius: 8,
    cursor: "pointer",
    marginBottom: 5,
  },

  logout: {
    padding: 10,
    background: "#333",
    border: "none",
    borderRadius: 8,
    color: "white",
  },

  main: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
  },

  header: {
    padding: 12,
    borderBottom: "1px solid #222",
    fontWeight: 600,
  },

  chat: {
    flex: 1,
    padding: 20,
    display: "flex",
    flexDirection: "column",
    gap: 10,
    overflowY: "auto",
  },

  msg: {
    padding: 12,
    borderRadius: 12,
    maxWidth: "75%",
    lineHeight: "1.5",
  },

  typing: {
    opacity: 0.6,
    fontSize: 14,
  },

  inputBar: {
    display: "flex",
    padding: 10,
    borderTop: "1px solid #222",
  },

  input: {
    flex: 1,
    padding: 12,
    borderRadius: 10,
    border: "none",
    background: "#1a1a1a",
    color: "white",
  },

  send: {
    marginLeft: 10,
    padding: "10px 16px",
    background: "#4f46e5",
    border: "none",
    borderRadius: 10,
    color: "white",
  },

  login: {
    height: "100vh",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "column",
    gap: 10,
    background: "#0a0a0a",
    color: "white",
  },

  btn: {
    padding: 12,
    background: "#333",
    border: "none",
    borderRadius: 8,
    color: "white",
  },
};