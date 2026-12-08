"use client";
import type { Chat } from "@/lib/ollama";

interface Props {
  chats: Chat[];
  currentId: string | null;
  status: { ok: boolean | null; text: string };
  onNew: () => void;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
}

export default function Sidebar({ chats, currentId, status, onNew, onSelect, onDelete }: Props) {
  const dot = status.ok === null ? "#999" : status.ok ? "#3c9a5f" : "#c0392b";
  return (
    <aside>
      <header>
        <h1>Local AI Chat</h1>
        <button className="icon" title="New chat" onClick={onNew}>＋</button>
      </header>
      <div className="chats">
        {chats.map((c) => (
          <div
            key={c.id}
            className={`chat-item ${c.id === currentId ? "active" : ""}`}
            onClick={() => onSelect(c.id)}
          >
            <span>{c.title}</span>
            <button
              title="Delete"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(c.id);
              }}
            >
              ✕
            </button>
          </div>
        ))}
      </div>
      <footer>
        <span className="status-dot" style={{ background: dot }} />
        {status.text}
      </footer>
    </aside>
  );
}
