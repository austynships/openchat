"use client";
import { useState } from "react";
import { markdownToHtml } from "@/lib/markdown";
import type { Message } from "@/lib/ollama";

interface Props {
  message: Message;
  isLast: boolean;
  streaming: boolean;
  onSpeak: (text: string) => void;
  onRetry: () => void;
}

export default function MessageView({ message: m, isLast, streaming, onSpeak, onRetry }: Props) {
  const [copied, setCopied] = useState(false);

  if (m.role === "user") {
    return (
      <div className="msg user">
        <div className="who">You</div>
        <div className="bubble">{m.content}</div>
      </div>
    );
  }

  const html = m.content ? markdownToHtml(m.content) : streaming ? "" : "<i>(no reply)</i>";
  return (
    <div className="msg assistant">
      <div className="who">AI</div>
      <div className={`bubble ${streaming ? "cursor" : ""}`}>
        <div dangerouslySetInnerHTML={{ __html: html }} />
        {m.error && <p className="error">⚠ {m.error}</p>}
      </div>
      {!streaming && (
        <div className="meta">
          <span>
            {m.model}
            {m.stats ? ` · ${m.stats}` : ""}
          </span>
          <button
            onClick={() => {
              navigator.clipboard.writeText(m.content);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            {copied ? "Copied" : "Copy"}
          </button>
          <button onClick={() => onSpeak(m.content)}>Read aloud</button>
          {isLast && <button onClick={onRetry}>Retry</button>}
        </div>
      )}
    </div>
  );
}
