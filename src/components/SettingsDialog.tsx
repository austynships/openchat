"use client";
import { useEffect, useState } from "react";
import Dialog from "./Dialog";
import { DEFAULT_SYSTEM, type Settings } from "@/lib/ollama";

interface Props {
  open: boolean;
  settings: Settings;
  onClose: () => void;
  onSave: (patch: Partial<Settings>) => void;
}

export default function SettingsDialog({ open, settings, onClose, onSave }: Props) {
  const [system, setSystem] = useState(settings.system);
  const [temperature, setTemperature] = useState(settings.temperature);

  useEffect(() => {
    if (open) {
      setSystem(settings.system);
      setTemperature(settings.temperature);
    }
  }, [open, settings.system, settings.temperature]);

  return (
    <Dialog open={open} onClose={onClose}>
      <h3>Settings</h3>
      <label htmlFor="sys">Personality / system prompt (applies to new and current chat)</label>
      <textarea id="sys" rows={5} value={system} onChange={(e) => setSystem(e.target.value)} />
      <label htmlFor="temp">
        Creativity (temperature): <b>{temperature}</b>
      </label>
      <input
        id="temp"
        type="range"
        min={0}
        max={1.5}
        step={0.05}
        value={temperature}
        style={{ width: "100%" }}
        onChange={(e) => setTemperature(parseFloat(e.target.value))}
      />
      <div className="row end">
        <button onClick={onClose}>Cancel</button>
        <button
          className="primary"
          onClick={() => {
            onSave({ system: system.trim() || DEFAULT_SYSTEM, temperature });
            onClose();
          }}
        >
          Save
        </button>
      </div>
    </Dialog>
  );
}
