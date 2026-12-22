// Progress kept between visits. Storage can be blocked, so every access is guarded.

export interface SaveData {
  best: number | null;
  relics: string[];
  catHome: boolean;
}

const KEY = "tuan-quest-v1";

export function loadSave(): SaveData {
  const empty: SaveData = { best: null, relics: [], catHome: false };
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) || "null");
    if (!raw) return empty;
    return {
      best: typeof raw.best === "number" ? raw.best : null,
      relics: Array.isArray(raw.relics) ? raw.relics : [],
      catHome: raw.catHome === true,
    };
  } catch (e) {
    return empty;
  }
}

export function writeSave(data: SaveData): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(data));
  } catch (e) {
    // Private mode: progress simply lasts for this visit
  }
}

export function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s < 10 ? "0" : ""}${s.toFixed(1)}`;
}
