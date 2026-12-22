import { TILE_SIZE } from "./maps";
import { drawWormhole } from "./sprites";
import { drawBuildingLife, facadeOf, paintBuilding } from "./tokyo-buildings";
import {
  GARDEN_COLS,
  PASSAGES,
  POND,
  ROAD_BOTTOM,
  ROAD_TOP,
  SHORE_Y,
  TOKYO_BUILDINGS,
  TOKYO_COLS,
  TOKYO_PROPS,
  TOKYO_ROWS,
} from "./tokyo-map";
import { makeCanvas, noise } from "./tokyo-scenery";
import { TokyoBuilding, TokyoProp, TokyoPropType } from "./types";

type Ctx = CanvasRenderingContext2D;

export interface View {
  x: number;
  y: number;
  w: number;
  h: number;
}

const T = TILE_SIZE;
const WORLD_W = TOKYO_COLS * T;
const WORLD_H = TOKYO_ROWS * T;
const LANE_Y = 36 * T;

function box(ctx: Ctx, x: number, y: number, w: number, h: number, c: string): void {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

// ==================== BAKED GROUND + BUILDINGS ====================

let baked: HTMLCanvasElement | null = null;
let minimap: HTMLCanvasElement | null = null;

function paintPaving(ctx: Ctx, x: number, y: number, w: number, h: number, a: string, b: string, line: string): void {
  box(ctx, x, y, w, h, a);
  for (let py = 0; py < h; py += 16) {
    for (let px = 0; px < w; px += 32) {
      const shift = (py / 16) % 2 ? 16 : 0;
      if (noise(x + px + shift, y + py) > 0.6) box(ctx, x + px + shift, y + py, Math.min(32, w - px - shift), 16, b);
      box(ctx, x + px + shift, y + py, 1, 16, line);
    }
    box(ctx, x, y + py, w, 1, line);
  }
}

function paintGround(ctx: Ctx): void {
  // Base pavement
  paintPaving(ctx, 0, SHORE_Y, WORLD_W, WORLD_H - SHORE_Y, "#58476f", "#614e78", "#4b3c62");

  // Promenade: pale stone boards warmed by the sunset
  paintPaving(ctx, 0, SHORE_Y, WORLD_W, 3 * T, "#9a7288", "#a67b8d", "#84607c");
  box(ctx, 0, SHORE_Y, WORLD_W, 5, "#d9a08f");
  box(ctx, 0, SHORE_Y + 5, WORLD_W, 3, "#5d4168");

  // Boulevard
  const rt = ROAD_TOP * T;
  const rh = (ROAD_BOTTOM - ROAD_TOP) * T;
  box(ctx, 0, rt, WORLD_W, rh, "#2d2546");
  for (let i = 0; i < 1500; i++) {
    box(ctx, noise(i, 31) * WORLD_W, rt + noise(i, 32) * rh, 2, 2, i % 2 ? "#372d54" : "#251e3b");
  }
  box(ctx, 0, rt, WORLD_W, 4, "#8d7ba5");
  box(ctx, 0, rt + 4, WORLD_W, 3, "#1c1630");
  box(ctx, 0, rt + rh - 4, WORLD_W, 4, "#8d7ba5");
  const crossing = (x: number) => PASSAGES.some(([c, w]) => x > c * T - 34 && x < (c + w) * T + 10);
  for (let x = 12; x < WORLD_W; x += 44) {
    if (!crossing(x)) box(ctx, x, rt + rh / 2 - 2, 24, 4, "#f2b84b");
  }
  for (const [c, w] of PASSAGES) {
    for (let y = rt + 10; y < rt + rh - 10; y += 18) box(ctx, c * T + 2, y, w * T - 4, 10, "#cfc5dd");
  }
  // Tactile paving along both kerbs
  for (let x = 32; x < WORLD_W - 32; x += 14) {
    box(ctx, x, rt - 9, 10, 4, "#d9a441");
    box(ctx, x, rt + rh + 5, 10, 4, "#d9a441");
  }

  // Shopping lane and back lane: warm brick
  paintPaving(ctx, 0, LANE_Y, WORLD_W, 3 * T, "#7a4c5c", "#865566", "#643d50");
  box(ctx, 0, LANE_Y + 3 * T - 4, WORLD_W, 4, "#543247");
  paintPaving(ctx, GARDEN_COLS * T - 64, 45 * T, WORLD_W, 3 * T, "#6b4660", "#754d68", "#573952");

  // Passages between the blocks
  for (const [c, w] of PASSAGES) {
    for (const [top, bottom] of [[15, 23], [28, 36], [39, 45]]) {
      if (top === 39 && c < GARDEN_COLS) continue;
      paintPaving(ctx, c * T, top * T, w * T, (bottom - top) * T, "#6d5578", "#775d82", "#5b4668");
    }
  }

  // Hedge strip behind the promenade
  for (let tx = 0; tx < TOKYO_COLS; tx++) {
    if (PASSAGES.some(([c, w]) => tx >= c && tx < c + w)) continue;
    paintHedge(ctx, tx * T, 15 * T);
  }

  paintGarden(ctx);

  // City limits: dense hedges on the remaining edges
  for (let ty = 12; ty < TOKYO_ROWS; ty++) {
    if (ty >= ROAD_TOP && ty < ROAD_BOTTOM) continue;
    for (const tx of [0, 1, TOKYO_COLS - 2, TOKYO_COLS - 1]) paintHedge(ctx, tx * T, ty * T);
  }
  for (let tx = 0; tx < TOKYO_COLS; tx++) paintHedge(ctx, tx * T, (TOKYO_ROWS - 1) * T);
}

function paintHedge(ctx: Ctx, x: number, y: number): void {
  box(ctx, x, y, T, T, "#2c4a4f");
  box(ctx, x, y, T, 5, "#5c8668");
  for (let i = 0; i < 9; i++) {
    const hx = x + Math.floor(noise(x + i, y) * 14) * 2;
    const hy = y + 4 + Math.floor(noise(y + i, x) * 11) * 2;
    box(ctx, hx, hy, 4, 3, i % 3 === 0 ? "#7da36f" : "#3d6358");
  }
  if (noise(x, y + 3) > 0.6) box(ctx, x + 10, y + 10, 4, 4, "#ffb3cf");
  box(ctx, x, y + T - 4, T, 4, "#1d3340");
}

function paintGarden(ctx: Ctx): void {
  const w = GARDEN_COLS * T - 64;
  const top = 39 * T;
  box(ctx, 0, top, w, 8 * T, "#4d7058");
  for (let i = 0; i < 900; i++) {
    box(ctx, noise(i, 41) * w, top + noise(i, 42) * 8 * T, 3, 2, ["#5f8562", "#41604f", "#ffb3cf"][i % 7 === 0 ? 2 : i % 2]);
  }
  box(ctx, 0, top, w, 4, "#8fae76");
  // Raked gravel approach to the shrine, and stepping stones to the torii
  paintPaving(ctx, 5 * T, 43 * T, 6 * T, 3 * T, "#b7a0a8", "#c0aab0", "#a18b98");
  for (let i = 0; i < 9; i++) {
    const x = 11 * T + 10 + i * 54;
    box(ctx, x, 45 * T + 6 + (i % 2) * 8, 30, 15, "#8f7f96");
    box(ctx, x, 45 * T + 6 + (i % 2) * 8, 30, 3, "#c9b6c4");
  }
  paintPaving(ctx, 26 * T, 42 * T, 3 * T, 3 * T, "#a98c9e", "#b496a5", "#927689");

  // Koi pond with a stone rim
  const px = POND.tx * T;
  const py = POND.ty * T;
  const pw = POND.tw * T;
  const ph = POND.th * T;
  box(ctx, px + 8, py - 2, pw - 16, ph + 4, "#8f7f96");
  box(ctx, px - 2, py + 8, pw + 4, ph - 16, "#8f7f96");
  box(ctx, px + 10, py + 4, pw - 20, ph - 8, "#3a4a86");
  box(ctx, px + 4, py + 12, pw - 8, ph - 24, "#3a4a86");
  box(ctx, px + 10, py + 4, pw - 20, 8, "#26305f");
  for (const [lx, ly] of [[30, 30], [52, 70], [170, 24], [184, 62], [120, 78]]) {
    box(ctx, px + lx, py + ly, 14, 7, "#7fb069");
    box(ctx, px + lx + 5, py + ly - 3, 5, 4, "#ffc2dd");
  }
}

function bake(): HTMLCanvasElement {
  if (baked) return baked;
  const [c, ctx] = makeCanvas(WORLD_W, WORLD_H);
  paintGround(ctx);
  for (const b of TOKYO_BUILDINGS) {
    // Ground behind squat buildings: service yards with greenery
    for (let tx = b.tx; tx < b.tx + b.tw; tx++) paintHedge(ctx, tx * T, b.ty * T);
  }
  for (const b of TOKYO_BUILDINGS) paintBuilding(ctx, b);
  baked = c;
  return c;
}

function overlaps(v: View, x: number, y: number, w: number, h: number): boolean {
  return x < v.x + v.w && x + w > v.x && y < v.y + v.h && y + h > v.y;
}

export function drawTokyoGround(ctx: Ctx, v: View, time: number): void {
  const sx = Math.max(0, Math.floor(v.x));
  const sy = Math.max(SHORE_Y, Math.floor(v.y));
  const sw = Math.min(WORLD_W - sx, Math.ceil(v.w) + 2);
  const sh = Math.min(WORLD_H - sy, Math.ceil(v.y + v.h) + 1 - sy);
  if (sw > 0 && sh > 0) ctx.drawImage(bake(), sx, sy, sw, sh, sx, sy, sw, sh);

  // Neon smeared across the rain-dark boulevard
  for (const b of TOKYO_BUILDINGS) {
    if (b.ty !== 16 || !overlaps(v, b.tx * T, ROAD_TOP * T, b.tw * T, 90)) continue;
    const cx = (b.tx + b.tw / 2) * T;
    const half = b.tw * T * 0.38;
    for (let s = 0; s < 9; s++) {
      const sway = Math.sin(time * 2.4 + s * 1.3 + b.tx) * 5;
      const len = half * (1 - s * 0.07);
      ctx.globalAlpha = 0.3 * (1 - s / 9);
      box(ctx, cx - len + sway, ROAD_TOP * T + 10 + s * 8, len * 2, 3, s % 3 ? b.neonColor : b.accentColor);
    }
  }
  ctx.globalAlpha = 1;

  // Koi
  const koi = ["#ff7a4d", "#fff4e0", "#ffb347"];
  koi.forEach((c, i) => {
    const a = time * (0.35 + i * 0.08) + i * 2.1;
    const x = (POND.tx + POND.tw / 2) * T + Math.cos(a) * (50 + i * 12);
    const y = (POND.ty + POND.th / 2) * T + Math.sin(a) * 22;
    box(ctx, x - 5, y - 2, 10, 4, c);
    box(ctx, x - Math.sign(-Math.sin(a)) * 8, y - 1, 4, 3, c);
  });
}

export function drawTokyoBuildingLife(
  ctx: Ctx,
  v: View,
  time: number,
  isLit: (b: TokyoBuilding) => boolean
): void {
  for (const b of TOKYO_BUILDINGS) {
    const f = facadeOf(b);
    if (overlaps(v, f.x - 20, f.top - 60, f.w + 40, f.base - f.top + 80)) {
      drawBuildingLife(ctx, b, time, isLit(b));
    }
  }
}

/** Tower tops hang over the pavement behind them: redraw above the walkers. */
export function drawTowerTops(ctx: Ctx, v: View): void {
  for (const b of TOKYO_BUILDINGS) {
    if (b.rise === 0) continue;
    const x = b.tx * T + 2;
    const y = b.ty * T - b.rise;
    if (!overlaps(v, x, y, b.tw * T, b.rise)) continue;
    ctx.drawImage(bake(), x, y, b.tw * T - 4, b.rise, x, y, b.tw * T - 4, b.rise);
  }
}

// ==================== PROPS ====================

const treeCache: Partial<Record<string, HTMLCanvasElement>> = {};

function tree(kind: "sakura" | "pine", variant: number): HTMLCanvasElement {
  const id = `${kind}${variant}`;
  const hit = treeCache[id];
  if (hit) return hit;
  const [c, ctx] = makeCanvas(80, 84);
  if (kind === "sakura") {
    box(ctx, 36, 46, 8, 34, "#5a3040");
    box(ctx, 36, 46, 3, 34, "#83495a");
    box(ctx, 26, 44, 12, 4, "#5a3040");
    box(ctx, 42, 40, 14, 4, "#5a3040");
    const blobs = [[24, 34, 17], [54, 32, 18], [39, 22, 20], [40, 38, 18]];
    const shades = ["#c2528a", "#ec86b0", "#ffb3cf", "#ffe0ec"];
    shades.forEach((color, layer) => {
      ctx.fillStyle = color;
      for (const [bx, by, r] of blobs) {
        const rr = r - layer * 4;
        for (let y = -rr; y <= rr; y += 2) {
          for (let x = -rr; x <= rr; x += 2) {
            const edge = Math.hypot(x, y) + noise(x + bx + variant * 9, y + by) * 7;
            const cut = layer === 0 ? 0 : noise(x * 3 + variant, y + by + layer) * 7;
            if (edge + cut < rr) ctx.fillRect(bx + x - layer, by + y - layer * 2, 2, 2);
          }
        }
      }
    });
  } else {
    box(ctx, 37, 40, 7, 40, "#4b2b38");
    for (const [y, half] of [[62, 24], [48, 28], [34, 22], [20, 14], [10, 7]]) {
      box(ctx, 40 - half, y, half * 2, 8, "#24524c");
      box(ctx, 40 - half + 4, y - 4, half * 2 - 8, 6, "#3b7560");
      box(ctx, 40 - half + 8, y - 5, half, 2, "#79a877");
    }
  }
  treeCache[id] = c;
  return c;
}

function drawPagoda(ctx: Ctx, p: TokyoProp): void {
  const cx = (p.tx + 2.5) * T;
  const base = (p.ty + 1) * T;
  box(ctx, cx - 82, base - 10, 164, 10, "#8d7ba5");
  box(ctx, cx - 82, base - 10, 164, 3, "#c4b4d6");
  let y = base - 10;
  for (let tier = 0; tier < 5; tier++) {
    const half = 52 - tier * 7;
    const wallH = 26 - tier * 2;
    y -= wallH;
    box(ctx, cx - half, y, half * 2, wallH, "#b8322f");
    box(ctx, cx - half, y, 4, wallH, "#e8584a");
    box(ctx, cx + half - 5, y, 5, wallH, "#7c1f2e");
    for (let i = -1; i <= 1; i++) {
      box(ctx, cx + i * half * 0.62 - 7, y + 8, 14, wallH - 10, "#ffd98a");
      box(ctx, cx + i * half * 0.62 - 1, y + 8, 2, wallH - 10, "#7c1f2e");
    }
    // Sweeping eaves with upturned corners
    const eave = half + 24;
    for (let r = 0; r < 16; r += 2) {
      const e = eave - r * 1.6;
      box(ctx, cx - e, y - 2 - r + 6, e * 2, 2, r < 2 ? "#e8b46a" : r % 4 ? "#3a4468" : "#4d5a86");
    }
    box(ctx, cx - eave - 3, y - 2, 8, 5, "#e8b46a");
    box(ctx, cx + eave - 5, y - 2, 8, 5, "#e8b46a");
    y -= 10;
  }
  box(ctx, cx - 2, y - 40, 4, 40, "#e8b46a");
  for (let i = 0; i < 5; i++) box(ctx, cx - 6 + i * 0.6, y - 12 - i * 6, 12 - i * 1.2, 2, "#ffe2a8");
}

function drawShrine(ctx: Ctx, p: TokyoProp, time: number): void {
  const x = p.tx * T;
  const base = (p.ty + 1) * T;
  const w = 4 * T;
  box(ctx, x - 6, base - 12, w + 12, 12, "#8f7f96");
  box(ctx, x - 6, base - 12, w + 12, 3, "#c9b6c4");
  box(ctx, x + 4, base - 58, w - 8, 46, "#e6d6bd");
  for (const px of [4, 38, 82, 116]) box(ctx, x + px, base - 58, 8, 46, "#c1372f");
  box(ctx, x + 48, base - 46, 32, 34, "#4a2530");
  box(ctx, x + 54, base - 40, 20, 28, "#ffcf7d");
  for (let r = 0; r < 34; r += 2) {
    const half = 40 + Math.round(Math.pow(r / 34, 1.6) * 44);
    box(ctx, x + w / 2 - half, base - 92 + r, half * 2, 2, r > 30 ? "#e8b46a" : r % 6 ? "#35586a" : "#4a7486");
  }
  box(ctx, x + w / 2 - 44, base - 97, 88, 6, "#223a4b");
  // Shimenawa rope and bell
  box(ctx, x + 40, base - 56, 48, 5, "#ecd9a0");
  for (let i = 0; i < 4; i++) box(ctx, x + 45 + i * 12, base - 51, 5, 8, "#ffffff");
  box(ctx, x + 60 + Math.round(Math.sin(time * 1.5)), base - 50, 7, 7, "#fbbf24");
}

export function drawPrompt(ctx: Ctx, x: number, y: number, color: string, time: number): void {
  const by = y + Math.round(Math.sin(time * 6) * 2);
  box(ctx, x - 12, by - 11, 24, 21, color);
  box(ctx, x - 10, by - 9, 20, 17, "#0d0820");
  box(ctx, x - 3, by + 10, 6, 3, color);
  ctx.fillStyle = "#ffffff";
  ctx.font = '10px "Press Start 2P", "Courier New", monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("E", x + 1, by);
}

const PROP_HEIGHT: Partial<Record<TokyoPropType, number>> = {
  pagoda: 260,
  shrine: 110,
  pole: 120,
};

export function visibleProps(v: View): TokyoProp[] {
  return TOKYO_PROPS.filter((p) => {
    const h = PROP_HEIGHT[p.type] || 90;
    return overlaps(v, p.tx * T - 30, (p.ty + 1) * T - h, 230, h + 10);
  });
}

/** Feet position, for depth sorting against the walkers. */
export function propBase(p: TokyoProp): number {
  return p.type === "portal" ? p.ty * T : (p.ty + 1) * T - 4;
}

export function drawTokyoProp(ctx: Ctx, p: TokyoProp, time: number): void {
  const x = p.tx * T;
  const y = p.ty * T;
  switch (p.type) {
    case "sakura":
    case "pine": {
      const sway = Math.round(Math.sin(time * 0.9 + p.tx));
      box(ctx, x - 2, y + 25, 36, 6, "rgba(20,10,40,0.35)");
      ctx.drawImage(tree(p.type, p.tx % 3), x - 24 + sway, y - 52);
      break;
    }
    case "lamp":
      box(ctx, x + 9, y + 26, 14, 5, "rgba(20,10,40,0.4)");
      box(ctx, x + 14, y - 28, 4, 56, "#3b3154");
      box(ctx, x + 14, y - 28, 1, 56, "#8d7ba5");
      box(ctx, x + 8, y - 40, 16, 13, "#3b3154");
      box(ctx, x + 10, y - 38, 12, 10, "#ffe7a8");
      box(ctx, x + 7, y - 43, 18, 3, "#6c5d8a");
      break;
    case "pole": {
      box(ctx, x + 13, y - 88, 6, 116, "#6d6078");
      box(ctx, x + 13, y - 88, 2, 116, "#a294b2");
      box(ctx, x - 2, y - 82, 36, 4, "#4c4260");
      box(ctx, x + 4, y - 70, 24, 3, "#4c4260");
      box(ctx, x + 19, y - 66, 12, 18, "#8f86a3");
      break;
    }
    case "vending": {
      const red = p.tx % 2 === 0;
      box(ctx, x + 2, y + 25, 30, 6, "rgba(20,10,40,0.4)");
      box(ctx, x + 3, y - 14, 26, 42, red ? "#e11d48" : "#2563eb");
      box(ctx, x + 3, y - 14, 3, 42, "rgba(255,255,255,0.35)");
      box(ctx, x + 7, y - 10, 18, 22, "#eaf6ff");
      ["#38bdf8", "#22c55e", "#facc15", "#f472b6"].forEach((c, i) => {
        box(ctx, x + 8 + i * 4, y - 8, 3, 6, c);
        box(ctx, x + 8 + i * 4, y + 1, 3, 6, c);
      });
      box(ctx, x + 8, y + 17, 16, 6, "#1c1530");
      break;
    }
    case "telescope":
      box(ctx, x + 10, y + 26, 14, 4, "rgba(20,10,40,0.4)");
      box(ctx, x + 14, y + 6, 4, 22, "#5b5277");
      box(ctx, x + 9, y + 26, 14, 3, "#5b5277");
      box(ctx, x + 6, y - 6, 20, 12, "#4f8fb8");
      box(ctx, x + 6, y - 6, 20, 3, "#a5dcff");
      box(ctx, x + 9, y - 11, 5, 6, "#33607f");
      box(ctx, x + 18, y - 11, 5, 6, "#33607f");
      break;
    case "bench":
      box(ctx, x + 1, y + 26, 32, 4, "rgba(20,10,40,0.35)");
      box(ctx, x, y + 14, 32, 5, "#b06a4f");
      box(ctx, x, y + 14, 32, 2, "#e09a72");
      box(ctx, x, y + 6, 32, 4, "#b06a4f");
      box(ctx, x + 3, y + 19, 3, 8, "#3b3154");
      box(ctx, x + 26, y + 19, 3, 8, "#3b3154");
      break;
    case "lantern":
      box(ctx, x + 6, y + 24, 20, 5, "#7d6f88");
      box(ctx, x + 12, y + 8, 8, 17, "#9d8fa8");
      box(ctx, x + 7, y - 4, 18, 12, "#9d8fa8");
      box(ctx, x + 11, y - 2, 10, 8, Math.sin(time * 8 + x) > -0.8 ? "#ffd27a" : "#ffb84d");
      box(ctx, x + 3, y - 9, 26, 5, "#7d6f88");
      box(ctx, x + 12, y - 13, 8, 4, "#9d8fa8");
      break;
    case "bikes":
      for (let i = 0; i < 2; i++) {
        const bx = x + 1 + i * 13;
        ctx.strokeStyle = "#1c1530";
        ctx.lineWidth = 2;
        ctx.strokeRect(bx + 1, y + 18, 7, 8);
        ctx.strokeRect(bx + 11, y + 18, 7, 8);
        box(ctx, bx + 5, y + 14, 10, 2, i ? "#22d3ee" : "#fb923c");
        box(ctx, bx + 4, y + 10, 5, 2, "#1c1530");
        box(ctx, bx + 13, y + 9, 2, 9, "#d8d2e6");
      }
      break;
    case "portal":
      drawWormhole(ctx, p.tx, p.ty, time, true);
      break;
    case "pagoda":
      drawPagoda(ctx, p);
      break;
    case "shrine":
      drawShrine(ctx, p, time);
      break;
  }
}

/** Overhead wires strung between the poles of the shopping lane. */
export function drawWires(ctx: Ctx, v: View): void {
  const poles = TOKYO_PROPS.filter((p) => p.type === "pole");
  ctx.strokeStyle = "rgba(24,14,44,0.75)";
  ctx.lineWidth = 1;
  for (let i = 1; i < poles.length; i++) {
    const a = poles[i - 1];
    const b = poles[i];
    if (!overlaps(v, a.tx * T, a.ty * T - 90, (b.tx - a.tx) * T, 60)) continue;
    for (const [dx, dy] of [[0, -81], [30, -81], [14, -69]]) {
      const x1 = a.tx * T + dx;
      const x2 = b.tx * T + dx;
      const y = a.ty * T + dy;
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.quadraticCurveTo((x1 + x2) / 2, y + 26, x2, y);
      ctx.stroke();
    }
  }
}

// ==================== LIGHT ====================

const halos: Record<string, HTMLCanvasElement> = {};

export function halo(ctx: Ctx, x: number, y: number, r: number, color: string, alpha: number): void {
  if (!halos[color]) {
    const [c, hctx] = makeCanvas(64, 64);
    const g = hctx.createRadialGradient(32, 32, 1, 32, 32, 32);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(0,0,0,0)");
    hctx.fillStyle = g;
    hctx.fillRect(0, 0, 64, 64);
    halos[color] = c;
  }
  ctx.globalAlpha = alpha;
  ctx.drawImage(halos[color], x - r, y - r, r * 2, r * 2);
}

export function drawTokyoLight(ctx: Ctx, v: View, time: number, isLit: (b: TokyoBuilding) => boolean): void {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.imageSmoothingEnabled = true;
  for (const b of TOKYO_BUILDINGS) {
    if (!overlaps(v, b.tx * T - 60, b.ty * T, b.tw * T + 120, b.th * T + 80)) continue;
    const cx = (b.tx + b.tw / 2) * T;
    const base = (b.ty + b.th) * T;
    // Shopfront spill onto the pavement
    halo(ctx, b.doorTx * T + 16, base + 2, 58, "#ffb866", 0.3);
    if (b.landmark && isLit(b)) {
      halo(ctx, cx, b.ty * T + 60, b.tw * 22, b.neonColor, 0.24 + 0.04 * Math.sin(time * 3 + b.tx));
    }
  }
  for (const p of visibleProps(v)) {
    const x = p.tx * T + 16;
    const y = p.ty * T;
    if (p.type === "lamp") {
      halo(ctx, x, y - 32, 62, "#ffcf7d", 0.4);
      halo(ctx, x, y + 26, 44, "#ffb866", 0.24);
    } else if (p.type === "vending") halo(ctx, x, y + 4, 46, "#a5dcff", 0.32);
    else if (p.type === "lantern") halo(ctx, x, y + 2, 40, "#ffb347", 0.42);
    else if (p.type === "portal") halo(ctx, x, y + 16, 80, "#e879f9", 0.35);
  }
  ctx.restore();
}

// ==================== MINIMAP ====================

const MAP_SCALE = 1 / 16;

/** Drawn in screen space; `s` is the device scale. */
export function drawMinimap(
  ctx: Ctx,
  x: number,
  y: number,
  s: number,
  px: number,
  py: number,
  time: number,
  isLit: (b: TokyoBuilding) => boolean
): void {
  const top = SHORE_Y - 3 * T;
  const w = WORLD_W * MAP_SCALE;
  const h = (WORLD_H - top) * MAP_SCALE;
  if (!minimap) {
    const [c, mctx] = makeCanvas(w * 2, h * 2);
    mctx.imageSmoothingEnabled = true;
    mctx.fillStyle = "#4a5aa8";
    mctx.fillRect(0, 0, w * 2, h * 2);
    mctx.drawImage(bake(), 0, SHORE_Y, WORLD_W, WORLD_H - SHORE_Y, 0, 12, w * 2, h * 2 - 12);
    minimap = c;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  box(ctx, -2, -2, w + 4, h + 4, "#f2b8a0");
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(minimap, 0, 0, w, h);
  const dot = (wx: number, wy: number, r: number, c: string) => {
    const dx = wx * MAP_SCALE;
    const dy = (wy - top) * MAP_SCALE;
    box(ctx, dx - r - 1, dy - r - 1, r * 2 + 2, r * 2 + 2, "#0d0820");
    box(ctx, dx - r, dy - r, r * 2, r * 2, c);
  };
  for (const b of TOKYO_BUILDINGS) {
    if (b.landmark) dot((b.tx + b.tw / 2) * T, (b.ty + b.th / 2) * T, 3, isLit(b) ? b.neonColor : "#a99bc4");
  }
  for (const p of TOKYO_PROPS) {
    if (p.type === "portal") dot(p.tx * T, p.ty * T, 2, "#e879f9");
  }
  if (Math.sin(time * 6) > -0.5) dot(px, py, 2, "#ffffff");
  ctx.restore();
}
