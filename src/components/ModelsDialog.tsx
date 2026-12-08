"use client";
import { useState } from "react";
import Dialog from "./Dialog";
import { SUGGESTED_MODELS, type OllamaModel } from "@/lib/ollama";

export interface PullState {
  active: boolean;
  text: string;
  percent: number | null;
  error?: boolean;
}

interface Props {
  open: boolean;
  models: OllamaModel[];
  pull: PullState;
  onClose: () => void;
  onPull: (name: string) => void;
  onDelete: (name: string) => void;
}

export function SuggestedModels({ onPull, disabled }: { onPull: (name: string) => void; disabled?: boolean }) {
  return (
    <>
      {SUGGESTED_MODELS.map((s) => (
        <button key={s.name} disabled={disabled} onClick={() => onPull(s.name)}>
          <b>{s.name}</b>
          <small>{s.note}</small>
        </button>
      ))}
    </>
  );
}

export default function ModelsDialog({ open, models, pull, onClose, onPull, onDelete }: Props) {
  const [name, setName] = useState("");
  return (
    <Dialog open={open} onClose={onClose}>
      <h3>Models</h3>
      <p style={{ color: "var(--muted)", fontSize: 14, margin: 0 }}>
        Free models download from the Ollama library and run on your machine. Smaller = faster.
      </p>
      <div className="suggest" style={{ justifyContent: "flex-start" }}>
        <SuggestedModels onPull={onPull} disabled={pull.active} />
      </div>
      <label htmlFor="pull-name">Or type any model name from ollama.com/library</label>
      <div className="row">
        <input id="pull-name" type="text" placeholder="e.g. llama3.2:3b" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="primary" disabled={pull.active || !name.trim()} onClick={() => onPull(name.trim())}>
          Download
        </button>
      </div>
      {pull.text && (
        <div style={{ marginTop: 10, fontSize: 13 }} className={pull.error ? "error" : undefined}>
          {pull.text}
        </div>
      )}
      {pull.active && pull.percent !== null && <progress value={pull.percent} max={100} />}
      <label>Installed</label>
      <div className="models-list">
        {models.length ? (
          models.map((m) => (
            <div key={m.name}>
              <span>{m.name}</span>
              <span>
                {(m.size / 1e9).toFixed(1)} GB{" "}
                <button
                  className="icon"
                  title="Delete"
                  onClick={() => confirm(`Delete ${m.name} from your computer?`) && onDelete(m.name)}
                >
                  🗑
                </button>
              </span>
            </div>
          ))
        ) : (
          <div style={{ color: "var(--muted)" }}>None yet</div>
        )}
      </div>
      <div className="row end">
        <button onClick={onClose}>Close</button>
      </div>
    </Dialog>
  );
}
