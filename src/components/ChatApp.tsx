"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Sidebar from "./Sidebar";
import MessageView from "./MessageView";
import SettingsDialog from "./SettingsDialog";
import ConnectHelp from "./ConnectHelp";
import ModelsDialog, { SuggestedModels, type PullState } from "./ModelsDialog";
import { usePersistentState } from "@/lib/usePersistentState";
import { speakableText } from "@/lib/markdown";
import {
  DEFAULT_OLLAMA_URL,
  DEFAULT_SYSTEM,
  deleteModel,
  setOllamaUrl,
  listModels,
  pullModel,
  streamChat,
  type Chat,
  type Message,
  type OllamaModel,
  type Settings,
} from "@/lib/ollama";

const STARTERS = [
  "Tell me a fun fact",
  "Help me plan a family dinner this week",
  "Explain how AI models work, simply",
  "Write a short bedtime story",
];

// Minimal typing for the browser speech-recognition API (Chrome/Edge).
interface SpeechRec {
  lang: string;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onend: () => void;
  onerror: () => void;
}

function speak(text: string) {
  speechSynthesis.cancel();
  speechSynthesis.speak(new SpeechSynthesisUtterance(speakableText(text)));
}

export default function ChatApp() {
  const [chats, setChats] = usePersistentState<Chat[]>("chats", []);
  const [currentId, setCurrentId] = usePersistentState<string | null>("currentId", null);
  const [settings, setSettings] = usePersistentState<Settings>("settings", {
    system: DEFAULT_SYSTEM,
    temperature: 0.7,
    model: "",
    speak: false,
    ollamaUrl: DEFAULT_OLLAMA_URL,
  });
  const [models, setModels] = useState<OllamaModel[]>([]);
  const [status, setStatus] = useState<{ ok: boolean | null; text: string }>({ ok: null, text: "Checking Ollama…" });
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [listening, setListening] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showModels, setShowModels] = useState(false);
  const [pull, setPull] = useState<PullState>({ active: false, text: "", percent: null });

  const abortRef = useRef<AbortController | null>(null);
  const recRef = useRef<SpeechRec | null>(null);
  const messagesRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const chat = chats.find((c) => c.id === currentId);

  // ----- Models -----
  const refreshModels = useCallback(async () => {
    try {
      const list = await listModels();
      setModels(list);
      setStatus({ ok: true, text: `Ollama running · ${list.length} model${list.length === 1 ? "" : "s"}` });
      setSettings((s) => (list.some((m) => m.name === s.model) ? s : { ...s, model: list[0]?.name ?? "" }));
    } catch {
      setModels([]);
      setStatus({ ok: false, text: "Can't reach Ollama on this computer" });
    }
  }, [setSettings]);

  useEffect(() => {
    setOllamaUrl(settings.ollamaUrl);
    refreshModels();
    const t = setInterval(() => {
      if (!abortRef.current) refreshModels();
    }, 15000);
    return () => clearInterval(t);
  }, [refreshModels, settings.ollamaUrl]);

  async function handlePull(name: string) {
    setShowModels(true);
    setPull({ active: true, text: `Downloading ${name}…`, percent: 0 });
    try {
      await pullModel(name, (ev) => {
        if (ev.total && ev.completed) {
          const pct = Math.round((ev.completed / ev.total) * 100);
          setPull({ active: true, percent: pct, text: `${ev.status} — ${pct}% of ${(ev.total / 1e9).toFixed(2)} GB` });
        } else {
          setPull((p) => ({ ...p, text: ev.status ?? p.text }));
        }
      });
      setPull({ active: false, text: `✓ ${name} is ready.`, percent: null });
      setSettings((s) => ({ ...s, model: name }));
    } catch (e) {
      setPull({ active: false, text: `Download failed: ${(e as Error).message}`, percent: null, error: true });
    }
    refreshModels();
  }

  async function handleDeleteModel(name: string) {
    await deleteModel(name).catch(() => {});
    refreshModels();
  }

  // ----- Chats -----
  function newChat(): Chat {
    const c: Chat = { id: crypto.randomUUID(), title: "New chat", messages: [], created: Date.now() };
    setChats((cs) => [c, ...cs]);
    setCurrentId(c.id);
    inputRef.current?.focus();
    return c;
  }

  function deleteChat(id: string) {
    const rest = chats.filter((c) => c.id !== id);
    setChats(rest);
    if (currentId === id) setCurrentId(rest[0]?.id ?? null);
  }

  const patchLastMessage = (chatId: string, patch: (m: Message) => Message) =>
    setChats((cs) =>
      cs.map((c) => (c.id === chatId ? { ...c, messages: [...c.messages.slice(0, -1), patch(c.messages.at(-1)!)] } : c)),
    );

  async function send(text: string, base?: Chat) {
    text = text.trim();
    if (!text || abortRef.current) return;
    const s = settingsRef.current;
    if (!s.model) {
      setShowModels(true);
      return;
    }
    const target = base ?? chat ?? newChat();
    const history: Message[] = [...target.messages, { role: "user", content: text }];
    const updated: Chat = {
      ...target,
      title: target.title === "New chat" ? text.slice(0, 40) : target.title,
      messages: [...history, { role: "assistant", content: "", model: s.model }],
    };
    setChats((cs) => (cs.some((c) => c.id === updated.id) ? cs.map((c) => (c.id === updated.id ? updated : c)) : [updated, ...cs]));
    setCurrentId(updated.id);

    const controller = new AbortController();
    abortRef.current = controller;
    setStreamingId(updated.id);
    let full = "";
    try {
      const { tokensPerSec } = await streamChat(
        {
          model: s.model,
          temperature: s.temperature,
          signal: controller.signal,
          messages: [{ role: "system", content: s.system }, ...history.map(({ role, content }) => ({ role, content }))],
        },
        (tok) => {
          full += tok;
          patchLastMessage(updated.id, (m) => ({ ...m, content: full }));
        },
      );
      if (tokensPerSec) patchLastMessage(updated.id, (m) => ({ ...m, stats: `${tokensPerSec.toFixed(1)} tokens/s` }));
      if (settingsRef.current.speak && full) speak(full);
    } catch (e) {
      if ((e as Error).name !== "AbortError") patchLastMessage(updated.id, (m) => ({ ...m, error: (e as Error).message }));
    } finally {
      abortRef.current = null;
      setStreamingId(null);
    }
  }

  function retry() {
    if (!chat || abortRef.current) return;
    const msgs = chat.messages.slice(0, -2);
    const lastUser = chat.messages.at(-2);
    if (lastUser?.role !== "user") return;
    send(lastUser.content, { ...chat, messages: msgs });
  }

  function submit() {
    if (abortRef.current) {
      abortRef.current.abort();
      return;
    }
    send(input);
    setInput("");
  }

  // Keep the newest tokens in view if the user is near the bottom.
  useEffect(() => {
    const box = messagesRef.current;
    if (box && box.scrollHeight - box.scrollTop - box.clientHeight < 120) box.scrollTop = box.scrollHeight;
  }, [chat?.messages]);
  useEffect(() => {
    const box = messagesRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [currentId]);

  // Auto-grow the textarea.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 200) + "px";
  }, [input]);

  // ----- Voice input -----
  function toggleMic() {
    const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const SR = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!SR) {
      alert("Speech input isn't supported in this browser. Try Chrome or Edge.");
      return;
    }
    if (recRef.current) {
      recRef.current.stop();
      return;
    }
    const rec = new SR();
    rec.lang = navigator.language || "en-US";
    rec.interimResults = true;
    const base = input;
    let heard = base;
    rec.onresult = (e) => {
      heard = base + Array.from(e.results).map((r) => r[0].transcript).join("");
      setInput(heard);
    };
    rec.onend = () => {
      recRef.current = null;
      setListening(false);
      if (heard.trim()) {
        send(heard);
        setInput("");
      }
    };
    rec.onerror = () => {};
    recRef.current = rec;
    setListening(true);
    rec.start();
  }

  // ----- Render -----
  return (
    <div className="app">
      <Sidebar
        chats={chats}
        currentId={currentId}
        status={status}
        onNew={newChat}
        onSelect={setCurrentId}
        onDelete={deleteChat}
      />
      <main>
        <div className="topbar">
          <select
            title="Model"
            value={settings.model}
            onChange={(e) => setSettings((s) => ({ ...s, model: e.target.value }))}
          >
            {models.length ? models.map((m) => <option key={m.name}>{m.name}</option>) : <option value="">No models yet</option>}
          </select>
          <button onClick={() => setShowModels(true)}>Models</button>
          <span className="spacer" />
          <button
            className={`icon ${settings.speak ? "on" : ""}`}
            title="Read replies aloud"
            onClick={() => {
              if (settings.speak) speechSynthesis.cancel();
              setSettings((s) => ({ ...s, speak: !s.speak }));
            }}
          >
            {settings.speak ? "🔊" : "🔈"}
          </button>
          <button onClick={() => setShowSettings(true)}>Settings</button>
        </div>

        <div className="messages" ref={messagesRef}>
          {chat && chat.messages.length ? (
            chat.messages.map((m, i) => {
              const isLast = i === chat.messages.length - 1;
              return (
                <MessageView
                  key={i}
                  message={m}
                  isLast={isLast}
                  streaming={isLast && streamingId === chat.id}
                  onSpeak={speak}
                  onRetry={retry}
                />
              );
            })
          ) : models.length ? (
            <div className="empty">
              <h2>What&apos;s on your mind?</h2>
              <p>
                You&apos;re chatting with <b>{settings.model}</b>, running locally. Nothing leaves your computer.
              </p>
              <div className="suggest">
                {STARTERS.map((s) => (
                  <button key={s} onClick={() => send(s)}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : status.ok === null ? (
            <div className="empty">
              <p>Connecting to Ollama…</p>
            </div>
          ) : status.ok === false ? (
            <div className="empty">
              <h2>Connect to Ollama</h2>
              <ConnectHelp ollamaUrl={settings.ollamaUrl} />
              <button className="primary" onClick={refreshModels}>
                Try again
              </button>
            </div>
          ) : (
            <div className="empty">
              <h2>Pick a free model to download</h2>
              <p>It downloads once, then runs offline on your computer.</p>
              <div className="suggest">
                <SuggestedModels onPull={handlePull} disabled={pull.active} />
              </div>
            </div>
          )}
        </div>

        <div className="composer">
          <div className="composer-box">
            <button className={`icon ${listening ? "on" : ""}`} title="Talk (speech to text)" onClick={toggleMic}>
              🎤
            </button>
            <textarea
              ref={inputRef}
              rows={1}
              placeholder="Message your AI…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  if (!streamingId) submit();
                }
              }}
            />
            <button className={streamingId ? "" : "primary"} onClick={submit}>
              {streamingId ? "Stop" : "Send"}
            </button>
          </div>
          <div className="hint">Runs entirely on your computer with Ollama. Enter to send · Shift+Enter for a new line</div>
        </div>
      </main>

      <SettingsDialog
        open={showSettings}
        settings={settings}
        onClose={() => setShowSettings(false)}
        onSave={(patch) => setSettings((s) => ({ ...s, ...patch }))}
      />
      <ModelsDialog
        open={showModels}
        models={models}
        pull={pull}
        onClose={() => setShowModels(false)}
        onPull={handlePull}
        onDelete={handleDeleteModel}
      />
    </div>
  );
}
