"use client";
import { useEffect, useState } from "react";

/** Explains how to let this site talk to Ollama on the visitor's own computer. */
export default function ConnectHelp({ ollamaUrl }: { ollamaUrl: string }) {
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);

  const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin);
  const win = `setx OLLAMA_ORIGINS "${origin}"`;
  const mac = `launchctl setenv OLLAMA_ORIGINS "${origin}"`;

  const copy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(text);
    setTimeout(() => setCopied(""), 1500);
  };
  const Cmd = ({ text }: { text: string }) => (
    <div className="row" style={{ marginTop: 4 }}>
      <code style={{ flex: 1, padding: "6px 8px", overflowX: "auto", whiteSpace: "nowrap" }}>{text}</code>
      <button onClick={() => copy(text)}>{copied === text ? "Copied" : "Copy"}</button>
    </div>
  );

  return (
    <div className="connect-help">
      <p>
        This app runs the AI on <b>your own computer</b> with Ollama. Your browser connects to it at{" "}
        <code>{ollamaUrl}</code>.
      </p>
      <ol>
        <li>
          Install Ollama from <a href="https://ollama.com/download" target="_blank" rel="noreferrer">ollama.com/download</a>{" "}
          and open it.
        </li>
        {!isLocal && origin && (
          <>
            <li>
              Allow this site to use it. Run this once in a terminal:
              <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 6 }}>Windows (PowerShell or Command Prompt)</div>
              <Cmd text={win} />
              <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 6 }}>Mac</div>
              <Cmd text={mac} />
            </li>
            <li>Quit Ollama (right-click its icon by the clock → Quit) and open it again.</li>
            <li>
              Reload this page. If the browser asks to let this site access devices on your local network, click{" "}
              <b>Allow</b>.
            </li>
          </>
        )}
      </ol>
      <p style={{ fontSize: 13, color: "var(--muted)" }}>
        Works in Chrome, Edge and Firefox. Safari blocks secure sites from talking to your computer.
      </p>
    </div>
  );
}
