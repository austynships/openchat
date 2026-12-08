export type Role = "user" | "assistant" | "system";

export interface Message {
  role: Role;
  content: string;
  model?: string;
  stats?: string;
  error?: string;
}

export interface Chat {
  id: string;
  title: string;
  messages: Message[];
  created: number;
}

export interface OllamaModel {
  name: string;
  size: number;
}

export interface Settings {
  system: string;
  temperature: number;
  model: string;
  speak: boolean;
}

export const DEFAULT_SYSTEM = "You are a friendly, helpful assistant. Keep answers clear and conversational.";

export const SUGGESTED_MODELS = [
  { name: "gemma3:1b", note: "Fastest, lighter replies · 0.8 GB" },
  { name: "llama3.2:3b", note: "Good all-rounder · 2 GB" },
  { name: "qwen2.5:3b", note: "Strong at reasoning & code · 1.9 GB" },
  { name: "phi4-mini", note: "Smart for its size · 2.5 GB" },
];

const API = "/api/ollama";

async function errorFrom(r: Response): Promise<Error> {
  const data = await r.json().catch(() => ({}));
  return new Error(data.error || r.statusText);
}

/** Reads an NDJSON stream from Ollama, calling onEvent for each JSON line. */
export async function readStream<T = Record<string, unknown>>(resp: Response, onEvent: (ev: T) => void) {
  const reader = resp.body!.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (line) onEvent(JSON.parse(line));
    }
  }
  if (buf.trim()) onEvent(JSON.parse(buf));
}

export async function listModels(): Promise<OllamaModel[]> {
  const r = await fetch(`${API}/tags`, { cache: "no-store" });
  if (!r.ok) throw await errorFrom(r);
  return (await r.json()).models ?? [];
}

export async function deleteModel(name: string) {
  const r = await fetch(`${API}/delete`, { method: "DELETE", body: JSON.stringify({ name }) });
  if (!r.ok) throw await errorFrom(r);
}

interface PullEvent { status?: string; total?: number; completed?: number; error?: string }

export async function pullModel(name: string, onProgress: (ev: PullEvent) => void) {
  const r = await fetch(`${API}/pull`, { method: "POST", body: JSON.stringify({ name, stream: true }) });
  if (!r.ok) throw await errorFrom(r);
  await readStream<PullEvent>(r, (ev) => {
    if (ev.error) throw new Error(ev.error);
    onProgress(ev);
  });
}

interface ChatEvent {
  message?: { content?: string };
  done?: boolean;
  eval_count?: number;
  eval_duration?: number;
  error?: string;
}

export async function streamChat(
  opts: { model: string; messages: { role: Role; content: string }[]; temperature: number; signal: AbortSignal },
  onToken: (text: string) => void,
): Promise<{ tokensPerSec?: number }> {
  const r = await fetch(`${API}/chat`, {
    method: "POST",
    signal: opts.signal,
    body: JSON.stringify({
      model: opts.model,
      stream: true,
      messages: opts.messages,
      options: { temperature: opts.temperature },
    }),
  });
  if (!r.ok) throw await errorFrom(r);
  let tokensPerSec: number | undefined;
  await readStream<ChatEvent>(r, (ev) => {
    if (ev.error) throw new Error(ev.error);
    if (ev.message?.content) onToken(ev.message.content);
    if (ev.done && ev.eval_count && ev.eval_duration) tokensPerSec = ev.eval_count / (ev.eval_duration / 1e9);
  });
  return { tokensPerSec };
}
