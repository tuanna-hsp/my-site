import { HORIZON_Y, SHORE_Y } from "./tokyo-map";

// The view across Tokyo Bay: dusk sky, Mt. Fuji, the far city and the water.
// Everything here is drawn in camera space so each layer can drift at its own
// speed. Heavy shapes are painted once onto offscreen canvases.

const FUJI_W = 620;
const FUJI_H = 226;
const CITY_W = 1500;
const CITY_H = 190;

interface Layers {
  sky: HTMLCanvasElement;
  fuji: HTMLCanvasElement;
  city: HTMLCanvasElement;
  water: HTMLCanvasElement;
  clouds: HTMLCanvasElement[];
}

export interface SceneryView {
  /** Left edge of the view in world pixels, and its width. */
  camX: number;
  viewW: number;
  /** Extra sky to paint above the scene on tall screens. */
  above?: number;
  /** 0..1 position of the camera along the shore. */
  progress: number;
  time: number;
  trainX: number;
}

let layers: Layers | null = null;

export function makeCanvas(
  w: number,
  h: number
): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Could not create an offscreen canvas");
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

export function noise(a: number, b = 0): number {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** Vertical gradient through a small palette with ordered pixel dithering. */
function ditherGradient(w: number, h: number, palette: string[]): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(w, h);
  for (let y = 0; y < h; y += 2) {
    const t = (y / h) * (palette.length - 1);
    const i = Math.min(palette.length - 2, Math.floor(t));
    for (let x = 0; x < w; x += 2) {
      const threshold = (BAYER[((y / 2) % 4) * 4 + ((x / 2) % 4)] + 0.5) / 16;
      ctx.fillStyle = t - i > threshold ? palette[i + 1] : palette[i];
      ctx.fillRect(x, y, 2, 2);
    }
  }
  return c;
}

function fujiHeight(x: number): number {
  const d = Math.abs(x - FUJI_W / 2);
  const crater = 24;
  if (d < crater) return FUJI_H - 5 - Math.round(noise(Math.floor(x / 6)) * 4);
  const k = (d - crater) / (FUJI_W / 2 - crater);
  // Long concave volcano slopes
  return Math.max(0, FUJI_H * (Math.exp(-k * 2.5) - Math.exp(-2.5) * k) * 0.97);
}

function paintFuji(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(FUJI_W, FUJI_H);
  const mid = FUJI_W / 2;
  for (let x = 0; x < FUJI_W; x += 2) {
    const h = fujiHeight(x);
    // Snow runs further down the gullies than along the ridges
    const angle = Math.floor((x - mid) / 7);
    const gully = noise(angle, 3) * 46 + noise(Math.floor(x / 2), 9) * 9;
    for (let y = 0; y < h; y += 2) {
      const top = FUJI_H - Math.floor(y / 2) * 2 - 2;
      const ridge = (x - mid) / Math.max(18, FUJI_H - y);
      const streak = noise(Math.floor(ridge * 9), Math.floor(y / 26));
      const lit = x - mid > (noise(Math.floor(y / 8), 5) - 0.5) * 34;
      const snow = y > FUJI_H * 0.5 + gully;
      let color: string;
      if (snow) {
        color = lit
          ? streak > 0.72 ? "#ffc9b9" : "#fff1e6"
          : streak > 0.6 ? "#a99be0" : "#cfc4f5";
      } else if (y < 34 + noise(Math.floor(x / 10)) * 14) {
        color = lit ? "#8a4a7c" : "#603a78";
      } else {
        color = lit
          ? streak > 0.55 ? "#6d3d78" : "#7d4680"
          : streak > 0.55 ? "#3f2c68" : "#4a3272";
      }
      ctx.fillStyle = color;
      ctx.fillRect(x, top, 2, 2);
    }
  }
  // Evening mist pooling at the foot
  for (let y = 0; y < 44; y += 2) {
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = `rgba(255,158,128,${((1 - y / 44) * 0.62).toFixed(2)})`;
    ctx.fillRect(0, FUJI_H - y - 2, FUJI_W, 2);
  }
  return c;
}

function paintTower(ctx: CanvasRenderingContext2D, x: number, base: number): void {
  // Tokyo Tower: tapering lattice, red-orange with white bands
  const h = 168;
  for (let y = 0; y < h; y += 2) {
    const k = 1 - y / h;
    const half = Math.max(1, Math.round((k * k * k * 30 + k * 5) / 2) * 2);
    const band = Math.floor(y / 22) % 3 === 2;
    ctx.fillStyle = band ? "#ffe8d6" : "#ff6b35";
    ctx.fillRect(x - half, base - y, 3, 2);
    ctx.fillRect(x + half - 2, base - y, 3, 2);
    if (y % 8 === 0) ctx.fillRect(x - half, base - y, half * 2, 1);
    if (half < 5) ctx.fillRect(x - half, base - y, half * 2, 2);
  }
  ctx.fillStyle = "#ffd9a0";
  ctx.fillRect(x - 13, base - 68, 26, 8);
  ctx.fillRect(x - 6, base - 116, 12, 6);
  ctx.fillStyle = "#c2410c";
  ctx.fillRect(x - 13, base - 60, 26, 2);
}

function paintSkytree(ctx: CanvasRenderingContext2D, x: number, base: number): void {
  for (let y = 0; y < 186; y += 2) {
    const half = y > 150 ? 1 : y > 110 ? 3 : 4 + Math.round((1 - y / 110) * 8);
    ctx.fillStyle = y % 6 === 0 ? "#8fb4e8" : "#5d6fb0";
    ctx.fillRect(x - half, base - y, half * 2, 2);
  }
  ctx.fillStyle = "#bfe9ff";
  ctx.fillRect(x - 10, base - 112, 20, 8);
  ctx.fillRect(x - 7, base - 142, 14, 5);
}

function paintCity(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(CITY_W, CITY_H);
  const rows: Array<[number, number, string, number]> = [
    [26, 26, "#6b3a72", 1],
    [14, 30, "#43265f", 2],
  ];
  for (const [min, range, color, seed] of rows) {
    let x = 0;
    while (x < CITY_W) {
      const w = 14 + Math.floor(noise(x, seed) * 13) * 2;
      const h = min + Math.floor((noise(x, seed + 4) * range) / 2) * 2;
      ctx.fillStyle = color;
      ctx.fillRect(x, CITY_H - h, w, h);
      if (noise(x, 8) > 0.7) ctx.fillRect(x + w / 2, CITY_H - h - 8, 2, 8);
      for (let wy = CITY_H - h + 4; wy < CITY_H - 4; wy += 6) {
        for (let wx = x + 3; wx < x + w - 3; wx += 5) {
          const n = noise(wx, wy);
          if (n > 0.45) continue;
          ctx.fillStyle = n < 0.3 ? "#ffd28a" : n < 0.38 ? "#ff9ec4" : "#9be7ff";
          ctx.fillRect(wx, wy, 2, 2);
        }
      }
      x += w + (noise(x, 6) > 0.6 ? 4 : 0);
    }
  }
  paintTower(ctx, 474, CITY_H - 6);
  paintSkytree(ctx, 1250, CITY_H - 6);
  return c;
}

function paintCloud(seed: number, w: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(w, 26);
  for (let row = 0; row < 5; row++) {
    const inset = Math.floor((Math.abs(row - 3) * w * (0.1 + noise(seed, row) * 0.09)) / 2) * 2;
    ctx.fillStyle = row < 2 ? "#a3568f" : row < 4 ? "#e27d92" : "#ffb38a";
    ctx.fillRect(inset, row * 4 + 2, w - inset * 2 - Math.floor(noise(seed, row + 9) * 12) * 2, 4);
  }
  return c;
}

function getLayers(): Layers {
  if (!layers) {
    layers = {
      sky: ditherGradient(64, HORIZON_Y, [
        "#120c36", "#1f1250", "#3a1c6b", "#6a2c80", "#a83f83", "#e2607a", "#ff8f6b", "#ffc27d",
      ]),
      fuji: paintFuji(),
      city: paintCity(),
      water: ditherGradient(64, SHORE_Y - HORIZON_Y, [
        "#e8836f", "#a84a7c", "#5c2f74", "#34235f", "#211a48",
      ]),
      clouds: [paintCloud(1, 170), paintCloud(2, 230), paintCloud(3, 130)],
    };
  }
  return layers;
}

export function drawScenery(ctx: CanvasRenderingContext2D, v: SceneryView): void {
  const L = getLayers();
  const { camX, viewW, time } = v;
  const left = Math.floor(camX);
  const right = Math.ceil(camX + viewW);

  for (let x = left; x < right; x += 64) ctx.drawImage(L.sky, x, 0);
  const above = Math.ceil(v.above || 0);
  ctx.fillStyle = "#120c36";
  if (above > 0) ctx.fillRect(left, -above, right - left, above);

  // First stars high above the afterglow
  for (let i = 0; i < 46; i++) {
    const sx = left + Math.floor(noise(i, 1) * viewW);
    const sy = Math.floor(noise(i, 2) * (118 + above)) - above;
    ctx.globalAlpha = Math.min(1, 1 - sy / 130) * (0.35 + 0.65 * Math.abs(Math.sin(time * 1.3 + i)));
    ctx.fillStyle = i % 5 === 0 ? "#bfe9ff" : "#ffffff";
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;

  // Fuji barely moves as you stroll, so it stays in frame along the whole shore
  const fujiX = Math.round(camX + viewW * (0.72 - v.progress * 0.44) - FUJI_W / 2);
  const cloudY = [46, 92, 128];
  L.clouds.forEach((c, i) => {
    const span = viewW + 300;
    const drift = (i * 330 + time * (3 + i * 1.5) - camX * 0.06) % span;
    const x = Math.round(left - 260 + (drift + span) % span);
    if (i < 2) ctx.drawImage(c, x, cloudY[i]);
  });
  ctx.drawImage(L.fuji, fujiX, HORIZON_Y - FUJI_H);
  // One thin cloud always crosses in front of the mountain
  ctx.globalAlpha = 0.85;
  ctx.drawImage(L.clouds[2], Math.round(fujiX + 150 + Math.sin(time * 0.05) * 90), 176);
  ctx.globalAlpha = 1;

  const cityX = Math.round(camX - camX * 0.35);
  const skyline = skylineParts(cityX, left, right);
  for (const [sx, w, x] of skyline) {
    ctx.drawImage(L.city, sx, 0, w, CITY_H, x, HORIZON_Y - CITY_H, w, CITY_H);
  }
  if (Math.sin(time * 3) > 0) {
    ctx.fillStyle = "#ff3355";
    ctx.fillRect(cityX + 472, HORIZON_Y - 178, 4, 4);
    ctx.fillRect(cityX + 1248, HORIZON_Y - 194, 4, 4);
  }

  drawShinkansen(ctx, v, left, right);
  drawWater(ctx, L, v, left, right, fujiX, skyline);
}

/** [source x, width, screen x] slices covering the view with a single pair of towers. */
function skylineParts(cityX: number, left: number, right: number): Array<[number, number, number]> {
  const parts: Array<[number, number, number]> = [[0, CITY_W, cityX]];
  // Past either end, repeat the plain stretch between the two towers
  const from = 580;
  const w = 580;
  for (let x = cityX + CITY_W; x < right; x += w) parts.push([from, w, x]);
  for (let x = cityX - w; x > left - w; x -= w) parts.push([from, w, x]);
  return parts;
}

function drawShinkansen(
  ctx: CanvasRenderingContext2D,
  v: SceneryView,
  left: number,
  right: number
): void {
  const y = HORIZON_Y - 12;
  const pier = Math.floor(v.camX * 0.5);
  ctx.fillStyle = "#2a1b48";
  ctx.fillRect(left, y, right - left, 5);
  ctx.fillStyle = "#ff9c7a";
  ctx.fillRect(left, y, right - left, 1);
  ctx.fillStyle = "#2a1b48";
  for (let x = left - ((left - pier) % 44) - 44; x < right; x += 44) {
    ctx.fillRect(x, y + 5, 5, 8);
  }
  const head = v.camX + v.trainX;
  for (let i = 0; i < 6; i++) {
    const cx = Math.round(head - i * 40);
    if (cx > right || cx + 40 < left) continue;
    ctx.fillStyle = "#fff7ed";
    ctx.fillRect(cx, y - 9, 38, 9);
    ctx.fillStyle = "#2563eb";
    ctx.fillRect(cx, y - 4, 38, 2);
    ctx.fillStyle = "#ffe08a";
    for (let wx = 3; wx < 34; wx += 5) ctx.fillRect(cx + wx, y - 8, 3, 2);
    if (i === 0) {
      ctx.fillStyle = "#fff7ed";
      ctx.fillRect(cx + 38, y - 7, 6, 7);
      ctx.fillRect(cx + 44, y - 4, 6, 4);
    }
  }
}

function drawWater(
  ctx: CanvasRenderingContext2D,
  L: Layers,
  v: SceneryView,
  left: number,
  right: number,
  fujiX: number,
  skyline: Array<[number, number, number]>
): void {
  const h = SHORE_Y - HORIZON_Y;
  for (let x = left; x < right; x += 64) ctx.drawImage(L.water, x, HORIZON_Y);

  // Mirror the mountain and skyline in rippling strips
  for (let y = 0; y < h; y += 4) {
    const sway = Math.round(Math.sin(v.time * 1.6 + y * 0.35) * (1 + y / 16));
    ctx.globalAlpha = 0.62 * (1 - (y / h) * 0.55);
    ctx.drawImage(L.fuji, 0, FUJI_H - 10 - y * 2.2, FUJI_W, 8, fujiX + sway, HORIZON_Y + y, FUJI_W, 4);
    ctx.globalAlpha = 0.5 * (1 - y / h);
    for (const [sx, w, x] of skyline) {
      ctx.drawImage(L.city, sx, CITY_H - 8 - y * 1.9, w, 7, x - sway, HORIZON_Y + y, w, 4);
    }
  }
  ctx.globalAlpha = 1;

  // Sun glints
  for (let i = 0; i < 60; i++) {
    const y = Math.floor(noise(i, 21) * (h - 6));
    const blink = Math.sin(v.time * 2 + i * 1.7);
    if (blink < 0.1) continue;
    const span = right - left + 40;
    const x = left + ((Math.floor(noise(i, 22) * span - v.camX * 0.6) % span) + span) % span;
    ctx.globalAlpha = blink * 0.55;
    ctx.fillStyle = y < h * 0.5 ? "#ffd9a8" : "#d88bd0";
    ctx.fillRect(x, HORIZON_Y + y, 6 + (i % 4) * 4, 2);
  }
  ctx.globalAlpha = 1;
}

/** Things anchored in the bay itself: the floating torii and lantern boats. */
export function drawBay(ctx: CanvasRenderingContext2D, time: number): void {
  const tx = 43 * 32;
  const base = SHORE_Y - 34;
  const gate = (flip: boolean) => {
    const Y = (y: number, hh: number) => (flip ? base + y : base - y - hh);
    const box = (x: number, y: number, w: number, hh: number, c: string) => {
      ctx.fillStyle = c;
      ctx.fillRect(tx + x, Y(y, hh), w, hh);
    };
    box(-34, 0, 9, 78, "#d6322b");
    box(25, 0, 9, 78, "#a8242b");
    box(-44, 0, 6, 34, "#a8242b");
    box(38, 0, 6, 34, "#a8242b");
    box(-46, 26, 92, 5, "#d6322b");
    box(-42, 56, 84, 7, "#e8453a");
    box(-52, 78, 104, 8, "#e8453a");
    box(-56, 86, 112, 5, "#2a1b36");
    box(-7, 62, 14, 16, "#ffcf6b");
  };
  ctx.save();
  ctx.beginPath();
  ctx.rect(tx - 60, base, 120, SHORE_Y - base);
  ctx.clip();
  ctx.globalAlpha = 0.35;
  ctx.translate(Math.round(Math.sin(time * 1.8) * 2), 0);
  gate(true);
  ctx.restore();
  gate(false);

  // Yakatabune pleasure boats strung with lanterns
  const boats: Array<[number, number, number]> = [
    [900, 9, SHORE_Y - 46],
    [1500, -7, SHORE_Y - 62],
    [2150, 8, SHORE_Y - 40],
  ];
  for (const [start, speed, y0] of boats) {
    const x = Math.round((((start + time * speed) % 2600) + 2600) % 2600) - 400;
    const y = y0 + Math.round(Math.sin(time * 1.5 + start));
    ctx.fillStyle = "#2a1630";
    ctx.fillRect(x, y, 74, 8);
    ctx.fillRect(x - 6, y - 2, 8, 5);
    ctx.fillRect(x + 72, y - 2, 8, 5);
    ctx.fillStyle = "#5b2a3a";
    ctx.fillRect(x + 6, y - 18, 62, 5);
    ctx.fillStyle = "#ffdf9a";
    ctx.fillRect(x + 9, y - 13, 56, 12);
    ctx.fillStyle = "#7c3a3a";
    for (let i = 1; i < 6; i++) ctx.fillRect(x + 9 + i * 9, y - 13, 2, 12);
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = i % 2 ? "#ff5d5d" : "#ffb347";
      ctx.fillRect(x + 8 + i * 9, y - 12, 4, 5);
    }
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = "#ffb347";
    for (let r = 0; r < 4; r++) {
      ctx.fillRect(x + 8 + Math.round(Math.sin(time * 3 + r) * 3), y + 10 + r * 4, 58 - r * 8, 2);
    }
    ctx.globalAlpha = 1;
  }
}

/** Celebration fireworks over the bay once every relic has been found. */
export function drawFireworks(ctx: CanvasRenderingContext2D, camX: number, viewW: number, time: number): void {
  const colors = ["#ffd166", "#ff5d8f", "#6ee7ff", "#b9fbc0", "#ffffff"];
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 4; i++) {
    const period = 3.2;
    const t = time / period + i * 0.27;
    const shell = Math.floor(t);
    const k = t - shell;
    const cx = camX + viewW * (0.12 + noise(shell, i) * 0.76);
    const cy = 44 + noise(shell, i + 7) * 80;
    const color = colors[(shell + i) % colors.length];
    ctx.fillStyle = color;
    if (k < 0.3) {
      ctx.globalAlpha = 0.9;
      ctx.fillRect(Math.round(cx), Math.round(HORIZON_Y - (HORIZON_Y - cy) * (k / 0.3)), 2, 6);
      continue;
    }
    const burst = (k - 0.3) / 0.7;
    ctx.globalAlpha = 1 - burst;
    for (let s = 0; s < 40; s++) {
      const a = (s / 20) * Math.PI * 2 + (s % 2) * 0.15;
      const r = (s < 20 ? 62 : 36) * Math.pow(burst, 0.45);
      const x = Math.round(cx + Math.cos(a) * r);
      const y = Math.round(cy + Math.sin(a) * r + burst * burst * 18);
      ctx.fillRect(x, y, 3, 3);
    }
  }
  ctx.restore();
}
