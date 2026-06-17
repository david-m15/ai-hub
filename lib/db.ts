import Database from "better-sqlite3";

const db = new Database("chat.db");

db.exec(`
CREATE TABLE IF NOT EXISTS chats (
  id TEXT PRIMARY KEY,
  title TEXT
);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chatId TEXT,
  role TEXT,
  content TEXT
);
`);

export function createChat(id: string, title: string) {
    db.prepare(
        "INSERT OR IGNORE INTO chats (id, title) VALUES (?, ?)"
    ).run(id, title);
}

export function addMessage(
    chatId: string,
    role: string,
    content: string
) {
    db.prepare(
        "INSERT INTO messages (chatId, role, content) VALUES (?, ?, ?)"
    ).run(chatId, role, content);
}

export function getChats() {
    return db.prepare("SELECT * FROM chats").all();
}

export function getMessages(chatId: string) {
    return db
        .prepare(
            "SELECT role, content FROM messages WHERE chatId = ?"
        )
        .all(chatId);
}