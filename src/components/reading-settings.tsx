"use client";

import { useEffect, useState } from "react";
import { loadSettings, saveSettings } from "@/lib/db/settings";
import { defaultSettings, type ReadingSettings as Settings } from "@/lib/db/schema";

export function ReadingSettings() {
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    loadSettings().then(setSettings);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
    document.documentElement.style.setProperty("--reader-font-size", `${settings.fontSize}px`);
    document.documentElement.style.setProperty("--letter-spacing", `${settings.letterSpacing}em`);
    document.documentElement.style.setProperty("--word-spacing", `${settings.wordSpacing}em`);
    document.documentElement.style.setProperty("--line-height", `${settings.lineHeight}`);
    document.documentElement.style.setProperty("--reader-font", {
      atkinson: "var(--font-atkinson)",
      verdana: "Verdana",
      arial: "Arial",
    }[settings.font]);
  }, [settings]);

  async function update(next: Settings) {
    setSettings(next);
    setSaved(false);
    await saveSettings(next);
    setSaved(true);
  }

  function setSpacing(value: number) {
    update({ ...settings, letterSpacing: value, wordSpacing: value * 3.5 });
  }

  return (
    <div className="settings-grid">
      <section className="settings-controls" aria-labelledby="settings-heading">
        <h1 id="settings-heading">Reading settings</h1>
        <label>
          Font
          <select value={settings.font} onChange={(event) => update({ ...settings, font: event.target.value as Settings["font"] })}>
            <option value="atkinson">Atkinson Hyperlegible</option>
            <option value="verdana">Verdana</option>
            <option value="arial">Arial</option>
          </select>
        </label>
        <label>
          Text size: {settings.fontSize}px
          <input type="range" min="16" max="32" value={settings.fontSize} onChange={(event) => update({ ...settings, fontSize: Number(event.target.value) })} />
        </label>
        <label>
          Spacing: {settings.letterSpacing.toFixed(2)}em
          <input type="range" min="0" max="0.18" step="0.01" value={settings.letterSpacing} onChange={(event) => setSpacing(Number(event.target.value))} />
        </label>
        <label>
          Line height: {settings.lineHeight.toFixed(1)}
          <input type="range" min="1.5" max="2" step="0.1" value={settings.lineHeight} onChange={(event) => update({ ...settings, lineHeight: Number(event.target.value) })} />
        </label>
        <fieldset>
          <legend>Theme</legend>
          {(["cream", "blue", "green", "dark"] as const).map((theme) => (
            <label className="radio-label" key={theme}>
              <input type="radio" name="theme" value={theme} checked={settings.theme === theme} onChange={() => update({ ...settings, theme })} />
              {theme[0].toUpperCase() + theme.slice(1)}
            </label>
          ))}
        </fieldset>
        <p role="status" aria-live="polite">{saved ? "Saved on this device." : "Changes save as you move."}</p>
      </section>
      <section className="preview" aria-labelledby="preview-heading">
        <h2 id="preview-heading">Live preview</h2>
        <p>Reading can feel calm. Words may be easier to follow when the text fits your needs.</p>
        <p>Try a short line. A friend may read this text with you.</p>
      </section>
    </div>
  );
}
