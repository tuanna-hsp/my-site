import { TILE_SIZE } from "./maps";
import { noise } from "./tokyo-scenery";
import { TokyoBuilding } from "./types";

// Building art. `paintBuilding` bakes the unchanging parts once; blinking
// signs, screens and steam are drawn live by `drawBuildingLife`.

type Ctx = CanvasRenderingContext2D;

export interface Facade {
  x: number;
  /** Top of the front wall. */
  y: number;
  w: number;
  h: number;
  /** Top of the roof, and street level. */
  top: number;
  base: number;
  doorX: number;
}

const WARM = ["#ffd98a", "#ffc05e", "#fff0c2", "#ffa95c"];
const DARK_GLASS = "#2a2547";

function box(ctx: Ctx, x: number, y: number, w: number, h: number, c: string): void {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** Front wall height for squat buildings; towers use the whole footprint. */
const LOW: Partial<Record<TokyoBuilding["style"], number>> = {
  konbini: 92,
  machiya: 84,
  sento: 104,
  ramen: 92,
  gmail: 158,
  pachinko: 142,
};

export function facadeOf(b: TokyoBuilding): Facade {
  const base = (b.ty + b.th) * TILE_SIZE;
  const top = b.ty * TILE_SIZE - b.rise;
  const h = LOW[b.style] || base - top - 20;
  return {
    x: b.tx * TILE_SIZE + 2,
    y: base - h,
    w: b.tw * TILE_SIZE - 4,
    h,
    top,
    base,
    doorX: b.doorTx * TILE_SIZE,
  };
}

function wall(ctx: Ctx, f: Facade, body: string, light: string, dark: string, roof: string): void {
  box(ctx, f.x + f.w, f.y + 14, 6, f.h - 14, "rgba(12,8,30,0.4)");
  box(ctx, f.x, f.top, f.w, f.y - f.top + 2, roof);
  box(ctx, f.x, f.top, f.w, 3, light);
  box(ctx, f.x + 4, f.top + 6, f.w - 8, Math.max(0, f.y - f.top - 8), "rgba(0,0,0,0.16)");
  box(ctx, f.x, f.y, f.w, f.h, body);
  box(ctx, f.x, f.y, f.w, 3, light);
  box(ctx, f.x, f.y, 3, f.h, light);
  box(ctx, f.x + f.w - 5, f.y + 3, 5, f.h - 3, dark);
  box(ctx, f.x, f.base - 5, f.w, 5, dark);
}

function rooftopClutter(ctx: Ctx, b: TokyoBuilding, f: Facade): void {
  const y = f.y - 4;
  // Water tank, AC units and an aerial, arranged per building
  if (noise(b.tx, 1) > 0.4) {
    const x = f.x + 10 + noise(b.tx, 2) * (f.w - 50);
    box(ctx, x, y - 20, 22, 14, "#8d86ad");
    box(ctx, x, y - 20, 22, 3, "#c0b9dc");
    box(ctx, x + 3, y - 6, 3, 6, "#3a3358");
    box(ctx, x + 16, y - 6, 3, 6, "#3a3358");
  }
  for (let i = 0; i < 2; i++) {
    const x = f.x + 8 + noise(b.tx, 5 + i) * (f.w - 30);
    box(ctx, x, y - 9, 15, 9, "#a9a3c4");
    box(ctx, x + 4, y - 7, 6, 5, "#514a72");
  }
  const ax = f.x + f.w - 16;
  box(ctx, ax, y - 26, 2, 26, "#6c6490");
  box(ctx, ax - 6, y - 22, 14, 2, "#6c6490");
  box(ctx, ax - 4, y - 17, 10, 2, "#6c6490");
}

function litWindow(ctx: Ctx, x: number, y: number, w: number, h: number, odds: number): void {
  const n = noise(x, y);
  box(ctx, x, y, w, h, n < odds ? WARM[Math.floor(n * 997) % WARM.length] : DARK_GLASS);
  if (n < odds) {
    if (n * 10 % 1 > 0.55) box(ctx, x, y, w * 0.4, h, "rgba(140,60,60,0.45)");
  } else {
    box(ctx, x, y, w, 2, "#5b4c86");
  }
}

function door(ctx: Ctx, f: Facade, color: string, w = 30, h = 36): void {
  const x = f.doorX + (TILE_SIZE - w) / 2;
  box(ctx, x - 3, f.base - h - 3, w + 6, h + 3, "#1c1530");
  box(ctx, x, f.base - h, w, h, color);
  box(ctx, x + w / 2 - 1, f.base - h, 2, h, "#1c1530");
  box(ctx, x + 3, f.base - h + 3, 5, h - 8, "rgba(255,255,255,0.35)");
  box(ctx, x - 4, f.base - 2, w + 8, 4, "#e8c06a");
}

function awning(ctx: Ctx, x: number, y: number, w: number, a: string, b: string): void {
  for (let i = 0; i * 10 < w; i++) {
    const sw = Math.min(10, w - i * 10);
    box(ctx, x + i * 10, y, sw, 10, i % 2 ? b : a);
    box(ctx, x + i * 10 + 1, y + 10, Math.max(0, sw - 2), 3, i % 2 ? b : a);
  }
  box(ctx, x, y, w, 2, "rgba(255,255,255,0.35)");
  box(ctx, x, y + 13, w, 3, "rgba(0,0,0,0.3)");
}

function tiledRoof(ctx: Ctx, f: Facade, tile: string, hi: string, ridge: string): void {
  const x = f.x - 8;
  const w = f.w + 16;
  const h = f.y - f.top + 10;
  for (let row = 0; row < h; row += 7) {
    const inset = Math.max(0, Math.round((1 - row / h) * 12));
    box(ctx, x + inset, f.top + row, w - inset * 2, 7, tile);
    box(ctx, x + inset, f.top + row + 5, w - inset * 2, 2, "rgba(10,8,30,0.35)");
    for (let c = inset + ((row / 7) % 2) * 5; c < w - inset - 3; c += 10) {
      box(ctx, x + c, f.top + row, 3, 5, hi);
    }
  }
  box(ctx, x + 8, f.top - 5, w - 16, 7, ridge);
  box(ctx, x + 4, f.top - 9, 9, 9, ridge);
  box(ctx, x + w - 13, f.top - 9, 9, 9, ridge);
  box(ctx, x, f.top + h - 2, w, 4, ridge);
}

function lattice(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  box(ctx, x, y, w, h, "#ffcf7d");
  box(ctx, x, y, w, h * 0.3, "#ffe4a8");
  for (let i = 0; i <= w; i += 6) box(ctx, x + i, y, 2, h, "#3c1f1c");
  box(ctx, x, y + h * 0.45, w, 2, "#3c1f1c");
  box(ctx, x - 2, y - 2, w + 4, 3, "#28130f");
  box(ctx, x - 2, y + h, w + 4, 3, "#28130f");
}

function shopWindows(ctx: Ctx, f: Facade, y: number, h: number, c: string): void {
  box(ctx, f.x + 6, y, f.w - 14, h, c);
  box(ctx, f.x + 6, y, f.w - 14, 3, "rgba(255,255,255,0.6)");
  for (let x = f.x + 28; x < f.x + f.w - 12; x += 24) box(ctx, x, y, 3, h, "#231a3a");
}

export function paintBuilding(ctx: Ctx, b: TokyoBuilding): void {
  const f = facadeOf(b);
  const { x, y, w, h, base } = f;
  const upper = base - 50;

  switch (b.style) {
    case "office": {
      wall(ctx, f, "#4a5685", "#8fa3dc", "#2b3158", "#5d6699");
      rooftopClutter(ctx, b, f);
      for (let wy = y + 12; wy < upper - 8; wy += 16) {
        box(ctx, x + 6, wy - 3, w - 14, 2, "#6b7ab4");
        for (let wx = x + 8; wx < x + w - 16; wx += 13) litWindow(ctx, wx, wy, 10, 10, 0.55);
      }
      box(ctx, x + 3, upper, w - 8, 45, "#2b3158");
      shopWindows(ctx, f, upper + 8, 34, "#cfe9ff");
      door(ctx, f, "#7fd4ff");
      break;
    }
    case "zakkyo": {
      const tones = [["#8a4b5e", "#c77b86", "#55293f"], ["#6b5a86", "#a18fc4", "#3e3259"], ["#8c6b52", "#c9a27c", "#573f35"]];
      const [body, light, dark] = tones[(b.tx + b.ty) % 3];
      wall(ctx, f, body, light, dark, "#5a4a6c");
      rooftopClutter(ctx, b, f);
      for (let wy = y + 12, i = 0; wy < upper - 20; wy += 32, i++) {
        litWindow(ctx, x + 8, wy, 24, 18, 0.7);
        litWindow(ctx, x + 35, wy, 18, 18, 0.7);
        box(ctx, x + 5, wy + 22, w - 30, 3, dark);
        box(ctx, x + 36, wy + 13, 14, 9, "#b9b2cf");
        box(ctx, x + 40, wy + 15, 6, 5, "#514a72");
      }
      awning(ctx, x + 2, upper + 2, w - 6, b.neonColor, "#fff4e0");
      door(ctx, f, "#ffcf7d", 28, 30);
      break;
    }
    case "mansion": {
      wall(ctx, f, "#c08a76", "#ecc0a0", "#7d5156", "#96707a");
      rooftopClutter(ctx, b, f);
      for (let wy = y + 12; wy < upper - 24; wy += 34) {
        for (let i = 0; i < 3; i++) {
          const wx = x + 7 + i * 49;
          litWindow(ctx, wx, wy, 40, 22, 0.6);
          box(ctx, wx + 19, wy, 2, 22, "#5e3a48");
          box(ctx, wx - 3, wy + 17, 46, 11, "#e3b79c");
          for (let r = 0; r < 46; r += 5) box(ctx, wx - 3 + r, wy + 19, 2, 7, "#9b6a66");
          if (noise(wx, wy + 1) > 0.5) {
            // Laundry drying on the balcony
            ["#f8fafc", "#7dd3fc", "#fda4af"].forEach((c, k) => box(ctx, wx + 4 + k * 10, wy + 6, 7, 10, c));
          }
        }
      }
      box(ctx, x + 3, upper + 4, w - 8, 41, "#7d5156");
      lattice(ctx, x + 10, upper + 12, 40, 26);
      door(ctx, f, "#ffd98a");
      break;
    }
    case "capsule": {
      // Nakagin-style stacked living pods
      wall(ctx, f, "#57506f", "#8f87ad", "#332d4b", "#6d6588");
      rooftopClutter(ctx, b, f);
      for (let r = 0, wy = y + 5; wy < upper - 22; r++, wy += 29) {
        for (let i = 0; i < 4; i++) {
          const wx = x + 3 + i * 30 - (r % 2) * 3;
          box(ctx, wx, wy, 28, 26, "#d8d2e6");
          box(ctx, wx, wy, 28, 3, "#ffffff");
          box(ctx, wx + 25, wy, 3, 26, "#9a92b4");
          box(ctx, wx, wy + 23, 28, 3, "#7f779b");
          const lit = noise(wx, wy) < 0.6;
          const c = lit ? WARM[(i + r) % 4] : DARK_GLASS;
          box(ctx, wx + 8, wy + 6, 12, 14, c);
          box(ctx, wx + 7, wy + 8, 14, 10, c);
          box(ctx, wx + 9, wy + 7, 4, 4, lit ? "#ffffff" : "#5b4c86");
        }
      }
      box(ctx, x + 3, upper + 8, w - 8, 37, "#332d4b");
      door(ctx, f, "#7fd4ff");
      break;
    }
    case "konbini": {
      wall(ctx, f, "#f4f1fb", "#ffffff", "#a9a2c4", "#8f88ad");
      for (let i = 0; i < 4; i++) {
        const ux = x + 14 + i * 44;
        box(ctx, ux, f.top + 28 + (i % 2) * 34, 28, 18, "#c4bedb");
        box(ctx, ux + 8, f.top + 32 + (i % 2) * 34, 12, 10, "#514a72");
      }
      box(ctx, x, y + 4, w, 26, "#ffffff");
      box(ctx, x, y + 4, w, 5, "#16a34a");
      box(ctx, x, y + 10, w, 4, "#f97316");
      box(ctx, x, y + 26, w, 4, "#16a34a");
      shopWindows(ctx, f, y + 36, 50, "#fdfbe8");
      // Shelves full of snacks
      const goods = ["#ef4444", "#22c55e", "#facc15", "#38bdf8", "#f472b6"];
      for (let gx = x + 11; gx < x + w - 14; gx += 6) {
        for (let r = 0; r < 3; r++) box(ctx, gx, y + 48 + r * 12, 4, 7, goods[Math.floor(noise(gx, r) * 5)]);
      }
      door(ctx, f, "#d8f3ff", 34, 42);
      break;
    }
    case "karaoke": {
      wall(ctx, f, "#7c2f7f", "#d865c4", "#46194f", "#8d4a8f");
      rooftopClutter(ctx, b, f);
      for (let wy = y + 14, r = 0; wy < upper - 18; wy += 26, r++) {
        const c = ["#ff7ac6", "#7ae7ff", "#ffe27a"][r % 3];
        box(ctx, x + 8, wy, w - 46, 16, "#2a1030");
        box(ctx, x + 10, wy + 2, w - 50, 12, c);
        // Singers silhouetted against the blinds
        const sx = x + 18 + noise(b.tx, r) * 40;
        box(ctx, sx, wy + 7, 6, 7, "#46194f");
        box(ctx, sx + 1, wy + 3, 4, 4, "#46194f");
      }
      box(ctx, x + 3, upper + 4, w - 8, 41, "#46194f");
      door(ctx, f, "#ffd1f0");
      break;
    }
    case "pachinko": {
      wall(ctx, f, "#a3283f", "#ff7a6b", "#5e1530", "#7a3a55");
      rooftopClutter(ctx, b, f);
      box(ctx, x + 8, y + 10, w - 18, 48, "#ffcb3d");
      box(ctx, x + 12, y + 14, w - 26, 40, "#5e1530");
      for (let i = 0; i < 12; i++) {
        // Sunburst fins
        box(ctx, x + 8 + i * 17, y + 64, 11, 24, i % 2 ? "#ffcb3d" : "#ff5d5d");
        box(ctx, x + 8 + i * 17, y + 64, 11, 3, "#fff0c2");
      }
      shopWindows(ctx, f, base - 46, 40, "#fff0c2");
      for (let gx = x + 12; gx < x + w - 14; gx += 12) {
        box(ctx, gx, base - 34, 8, 20, ["#38bdf8", "#f472b6", "#a3e635"][Math.floor(gx / 12) % 3]);
        box(ctx, gx + 2, base - 31, 4, 6, "#ffffff");
      }
      door(ctx, f, "#ffe9a8", 34, 40);
      break;
    }
    case "depato": {
      wall(ctx, f, "#c9c1dc", "#ffffff", "#7e7699", "#9d95b8");
      rooftopClutter(ctx, b, f);
      // Rounded corner tower
      box(ctx, x, f.top - 8, 62, base - f.top + 8, "#e5dff2");
      box(ctx, x, f.top - 8, 6, base - f.top + 8, "#ffffff");
      box(ctx, x + 50, f.top - 8, 12, base - f.top + 8, "#a59dbf");
      box(ctx, x - 2, f.top - 12, 66, 6, "#ff5d8f");
      for (let wy = f.top + 60; wy < upper - 6; wy += 18) box(ctx, x + 6, wy, 44, 6, "#9bdcff");
      for (let wy = y + 104; wy < upper - 10; wy += 20) {
        for (let wx = x + 72; wx < x + w - 24; wx += 24) litWindow(ctx, wx, wy, 18, 12, 0.85);
      }
      awning(ctx, x + 64, upper + 2, w - 70, "#ff5d8f", "#ffffff");
      shopWindows(ctx, f, base - 34, 30, "#fff0d8");
      door(ctx, f, "#ffffff", 34, 38);
      break;
    }
    case "machiya": {
      box(ctx, x + w, y + 10, 6, h - 10, "rgba(12,8,30,0.4)");
      box(ctx, x, y, w, h, "#6b3a2e");
      box(ctx, x, y + 6, w, 14, "#e8d5b7");
      for (let i = 0; i < w; i += 26) box(ctx, x + i, y + 6, 4, h - 6, "#3c1f1c");
      box(ctx, x + w - 4, y + 6, 4, h - 6, "#3c1f1c");
      lattice(ctx, x + 8, y + 34, 42, 36);
      lattice(ctx, x + w - 48, y + 34, 38, 36);
      box(ctx, x, base - 6, w, 6, "#54505f");
      door(ctx, f, "#ffcf7d", 32, 40);
      const tones = [["#3f4a78", "#6d7bb5", "#28305a"], ["#6d3f4d", "#a3667a", "#452734"], ["#35605f", "#5f9690", "#20403f"]];
      const [t, hi, ridge] = tones[b.tx % 3];
      tiledRoof(ctx, f, t, hi, ridge);
      break;
    }
    case "ramen": {
      box(ctx, x + w, y + 10, 6, h - 10, "rgba(12,8,30,0.4)");
      box(ctx, x, y, w, h, "#8a3b1f");
      box(ctx, x, y + 6, w, 28, "#3a130c");
      lattice(ctx, x + 10, y + 42, 78, 34);
      lattice(ctx, x + w - 74, y + 42, 64, 34);
      box(ctx, x, base - 6, w, 6, "#54505f");
      door(ctx, f, "#ffe0a3", 34, 42);
      tiledRoof(ctx, f, "#b23a2e", "#e8694f", "#5c1a1a");
      break;
    }
    case "sento": {
      // Bathhouse with a temple-like gable and a tall chimney
      box(ctx, x + w - 46, f.top - 46, 22, 90, "#c9b3a6");
      box(ctx, x + w - 46, f.top - 46, 6, 90, "#f0ddcf");
      box(ctx, x + w - 48, f.top - 50, 26, 8, "#a3283f");
      box(ctx, x + w, y + 10, 6, h - 10, "rgba(12,8,30,0.4)");
      box(ctx, x, y, w, h, "#e6d6bd");
      box(ctx, x, y + h - 40, w, 34, "#4a6fa3");
      for (let tx = 0; tx < w; tx += 12) box(ctx, x + tx, y + h - 40, 1, 34, "#7fa3cf");
      box(ctx, x, y + h - 24, w, 1, "#7fa3cf");
      for (let i = 0; i < 3; i++) litWindow(ctx, x + 12 + i * 22, y + 24, 16, 18, 1);
      for (let i = 0; i < 3; i++) litWindow(ctx, x + w - 72 + i * 22, y + 24, 16, 18, 1);
      box(ctx, x, base - 6, w, 6, "#54505f");
      tiledRoof(ctx, f, "#3c5a68", "#668c96", "#213842");
      const c = f.doorX + 16;
      for (let r = 0; r < 26; r += 2) {
        const half = 14 + Math.round(Math.pow(r / 26, 0.6) * 46);
        box(ctx, c - half, y - 22 + r, half * 2, 2, r < 6 ? "#213842" : "#4d7480");
      }
      box(ctx, c - 62, y + 4, 124, 5, "#213842");
      box(ctx, c - 36, y - 6, 72, 10, "#e8c06a");
      door(ctx, f, "#ffcf7d", 40, 44);
      break;
    }
    case "github": {
      wall(ctx, f, "#1d2b4d", "#3f6fa3", "#101a33", "#34436b");
      rooftopClutter(ctx, b, f);
      for (let wy = y + 70; wy < upper - 16; wy += 30) {
        for (let i = 0; i < 5; i++) {
          const wx = x + 12 + i * 47;
          box(ctx, wx, wy, 38, 22, "#0a1224");
          box(ctx, wx, wy, 38, 2, "#3f6fa3");
        }
      }
      // Anime billboard on the tower's flank, a nod to Akihabara
      box(ctx, x + 8, upper + 6, 64, 36, "#0a1224");
      ["#22d3ee", "#34d399", "#f472b6"].forEach((c, i) => {
        box(ctx, x + 13 + i * 19, upper + 14, 14, 20, c);
        box(ctx, x + 16 + i * 19, upper + 18, 8, 6, "#0a1224");
      });
      shopWindows(ctx, { ...f, x: x + 160, w: w - 164 }, upper + 8, 34, "#a5f3fc");
      door(ctx, f, "#a5f3fc", 34, 40);
      break;
    }
    case "linkedin": {
      wall(ctx, f, "#2c5f9e", "#a5dcff", "#17335f", "#4f7fb8");
      // Glass curtain wall catching the sunset
      for (let wy = y + 6, r = 0; wy < upper; wy += 13, r++) {
        for (let wx = x + 5, i = 0; wx < x + w - 14; wx += 17, i++) {
          const glare = (i + Math.floor(r / 2)) % 9 < 2;
          const n = noise(wx, wy);
          box(ctx, wx, wy, 15, 11, glare ? "#ffc9a3" : n < 0.35 ? "#ffe3a0" : n < 0.7 ? "#4f92d1" : "#3b76b5");
          box(ctx, wx, wy, 15, 2, glare ? "#fff0e0" : "#8cc8f5");
        }
      }
      box(ctx, x + 12, f.top - 10, w - 24, 14, "#3a6fae");
      box(ctx, x + w / 2 - 1, f.top - 44, 3, 36, "#a5dcff");
      box(ctx, x + 3, upper, w - 8, 45, "#17335f");
      shopWindows(ctx, f, upper + 8, 34, "#e0f2fe");
      door(ctx, f, "#ffffff", 36, 40);
      break;
    }
    case "x": {
      wall(ctx, f, "#3b1c5c", "#a855f7", "#210e38", "#55357a");
      rooftopClutter(ctx, b, f);
      for (let i = 0; i < 6; i++) {
        const cx = x + 14 + i * 44;
        if (Math.abs(cx + 16 - (f.doorX + 16)) < 34) continue;
        // Arcade cabinets in the window
        box(ctx, cx, base - 48, 30, 42, "#12061f");
        box(ctx, cx + 3, base - 44, 24, 6, i % 2 ? "#22d3ee" : "#f472b6");
        box(ctx, cx + 5, base - 35, 20, 13, i % 2 ? "#f9a8d4" : "#a5f3fc");
        box(ctx, cx + 3, base - 19, 24, 4, "#facc15");
      }
      box(ctx, x + 4, base - 62, w - 10, 8, "#701a75");
      door(ctx, f, "#ffd1f0", 36, 42);
      break;
    }
    case "gmail": {
      // Red-brick post office with a clock gable
      wall(ctx, f, "#a94a41", "#e58a6d", "#6b2932", "#7b4b5c");
      for (let wy = y + 6; wy < base - 8; wy += 6) {
        for (let wx = x + ((wy / 6) % 2) * 6 + 4; wx < x + w - 10; wx += 12) box(ctx, wx, wy, 9, 1, "#c96a56");
      }
      const c = x + w / 2;
      for (let r = 0; r < 34; r += 2) box(ctx, c - 6 - r, y - 32 + r, 12 + r * 2, 2, r < 4 ? "#ffe9cf" : "#b85a4b");
      box(ctx, c - 13, y - 10, 26, 26, "#ffe9cf");
      box(ctx, c - 10, y - 7, 20, 20, "#fffaf0");
      box(ctx, c - 1, y - 4, 2, 8, "#3a1520");
      box(ctx, c, y + 2, 6, 2, "#3a1520");
      for (let i = 0; i < 5; i++) {
        const wx = x + 14 + i * 48;
        box(ctx, wx - 3, y + 56, 34, 38, "#ffe9cf");
        litWindow(ctx, wx, y + 59, 28, 32, 1);
        box(ctx, wx + 13, y + 59, 2, 32, "#6b2932");
        box(ctx, wx, y + 73, 28, 2, "#6b2932");
      }
      awning(ctx, x + 6, base - 58, w - 14, "#e11d48", "#fff4e0");
      shopWindows(ctx, f, base - 41, 36, "#ffe3a0");
      door(ctx, f, "#fff0c2", 36, 40);
      // Crimson pillar postbox
      box(ctx, x + 22, base - 24, 16, 26, "#dc2626");
      box(ctx, x + 20, base - 28, 20, 5, "#991b1b");
      box(ctx, x + 25, base - 18, 10, 2, "#fff4e0");
      box(ctx, x + 25, base - 14, 10, 2, "#fff4e0");
      box(ctx, x + 29, base - 14, 2, 7, "#fff4e0");
      break;
    }
  }
}

// ==================== LIVE SIGNS & MOTION ====================

const LATIN = '"Press Start 2P", "Courier New", monospace';
const KANJI = 'bold 14px "Hiragino Sans", "Noto Sans JP", "Yu Gothic", sans-serif';

function plate(ctx: Ctx, x: number, y: number, w: number, h: number, neon: string): void {
  box(ctx, x, y, w, h, neon);
  box(ctx, x + 2, y + 2, w - 4, h - 4, "#0d0820");
}

function text(ctx: Ctx, s: string, x: number, y: number, c: string, font: string): void {
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = c;
  ctx.fillText(s, x, y);
}

function blade(ctx: Ctx, x: number, y: number, s: string, neon: string, on: boolean): void {
  plate(ctx, x, y, 22, s.length * 17 + 8, neon);
  for (let i = 0; i < s.length; i++) {
    text(ctx, s[i], x + 11, y + 13 + i * 17, on ? neon : "#5b4c86", KANJI);
  }
}

function bulbs(ctx: Ctx, x: number, y: number, w: number, time: number): void {
  for (let i = 0; i * 10 < w; i++) {
    box(ctx, x + i * 10, y, 4, 4, (Math.floor(time * 7) + i) % 3 === 0 ? "#fff6c2" : "#b4531f");
  }
}

function noren(ctx: Ctx, f: Facade, s: string, c: string, time: number): void {
  const n = s.length;
  const w = 20;
  const x = f.doorX + 16 - (n * w) / 2;
  box(ctx, x - 3, f.base - 47, n * w + 6, 3, "#28130f");
  for (let i = 0; i < n; i++) {
    const sway = Math.round(Math.sin(time * 2.2 + i * 0.8));
    box(ctx, x + i * w + sway, f.base - 44, w - 2, 20, c);
    text(ctx, s[i], x + i * w + 9 + sway, f.base - 34, "#fff4e0", KANJI);
  }
}

function chochin(ctx: Ctx, x: number, y: number, time: number): void {
  const bob = Math.round(Math.sin(time * 2 + x));
  box(ctx, x + 4, y - 3 + bob, 6, 3, "#1c1530");
  box(ctx, x, y + bob, 14, 18, "#e5383b");
  box(ctx, x - 1, y + 3 + bob, 16, 12, "#ff5d4a");
  box(ctx, x + 3, y + 3 + bob, 6, 12, "#ffc06b");
  box(ctx, x + 4, y + 18 + bob, 6, 3, "#1c1530");
}

function smoke(ctx: Ctx, x: number, y: number, time: number): void {
  for (let i = 0; i < 5; i++) {
    const k = (time * 0.22 + i / 5) % 1;
    ctx.globalAlpha = 0.45 * (1 - k);
    box(ctx, x + Math.sin(time + i) * 5 + k * 16, y - k * 50, 6 + k * 8, 6 + k * 6, "#f5e1ea");
  }
  ctx.globalAlpha = 1;
}

/** `dim` landmarks have not been lit by a relic yet. */
export function drawBuildingLife(ctx: Ctx, b: TokyoBuilding, time: number, lit: boolean): void {
  const f = facadeOf(b);
  const { x, y, w } = f;
  const flicker = Math.sin(time * 9 + b.tx) > -0.97;

  switch (b.style) {
    case "zakkyo": {
      const words = [["酒", "場"], ["歯", "科"], ["麻", "雀"], ["占", "い"]];
      const colors = ["#ff5d8f", "#6ee7ff", "#ffd166"];
      for (let i = 0; i < 3; i++) {
        blade(ctx, x + w - 25, y + 8 + i * 46, words[(b.tx + i) % 4].join(""), colors[(b.tx + i) % 3], i > 0 || flicker);
      }
      break;
    }
    case "karaoke":
      blade(ctx, x + w - 32, y + 10, "カラオケ", "#ffe27a", flicker);
      bulbs(ctx, x + 8, f.base - 48, w - 18, time);
      break;
    case "pachinko":
      text(ctx, "パチンコ", x + w / 2, y + 35, Math.floor(time * 2) % 2 ? "#ffcb3d" : "#ff7ac6", KANJI.replace("14px", "30px"));
      bulbs(ctx, x + 10, y + 11, w - 22, time);
      bulbs(ctx, x + 10, y + 52, w - 22, time + 0.4);
      break;
    case "konbini":
      text(ctx, "KONBINI 24", x + w / 2, y + 21, "#166534", `8px ${LATIN}`);
      break;
    case "depato": {
      // Jumbo screen cycling through little scenes
      const sx = x + 72;
      const sy = y + 12;
      const sw = w - 86;
      plate(ctx, sx, sy, sw, 78, "#ff5d8f");
      const scene = Math.floor(time / 4) % 3;
      if (scene === 0) {
        box(ctx, sx + 4, sy + 4, sw - 8, 70, "#ffb38a");
        for (let i = 0; i < 40; i += 2) box(ctx, sx + sw / 2 - i, sy + 24 + i, i * 2, 2, i < 14 ? "#ffffff" : "#5b4bb0");
        box(ctx, sx + 4, sy + 62, sw - 8, 12, "#3d6fb0");
      } else if (scene === 1) {
        for (let i = 0; i < 12; i++) {
          const bh = 8 + Math.abs(Math.sin(time * 5 + i)) * 50;
          box(ctx, sx + 8 + i * 10, sy + 72 - bh, 7, bh, i % 2 ? "#6ee7ff" : "#ff5d8f");
        }
      } else {
        text(ctx, "東京", sx + sw / 2, sy + 40, "#ffe27a", KANJI.replace("14px", "38px"));
      }
      break;
    }
    case "machiya": {
      const names = ["そば", "寿司", "居酒屋", "茶屋"];
      noren(ctx, f, names[b.tx % 4], b.tx % 2 ? "#28408a" : "#9b2335", time);
      chochin(ctx, x + 1, y + 28, time);
      chochin(ctx, x + w - 17, y + 28, time);
      break;
    }
    case "sento":
      noren(ctx, f, "ゆ", "#28408a", time);
      smoke(ctx, x + w - 40, f.top - 54, time);
      break;
    case "ramen":
      plate(ctx, x + 12, y + 8, w - 24, 24, lit ? "#fbbf24" : "#6b4a2a");
      noren(ctx, f, "ラーメン", "#c1272d", time);
      for (let i = 0; i < 2; i++) {
        chochin(ctx, x + 6 + i * 18, y + 38, time);
        chochin(ctx, x + w - 38 + i * 18, y + 38, time);
      }
      smoke(ctx, x + w / 2 + 40, f.top + 6, time);
      break;
    case "github":
      for (let r = 0, wy = y + 70; wy < f.base - 66; wy += 30, r++) {
        for (let i = 0; i < 5; i++) {
          for (let led = 0; led < 2; led++) {
            const on = Math.sin(time * 5 + i * 1.9 + r * 2.3 + led * 4) > -0.1;
            box(ctx, x + 16 + i * 47, wy + 6 + led * 8, 20, 4, on ? "#34d399" : "#155e63");
            box(ctx, x + 40 + i * 47, wy + 6 + led * 8, 6, 4, on ? "#22d3ee" : "#155e63");
          }
        }
      }
      break;
    case "linkedin": {
      const sx = x + w - 30;
      const range = f.base - 90 - y;
      box(ctx, sx, y + 8, 16, f.base - 58 - y, "#17335f");
      box(ctx, sx + 2, y + 12 + ((Math.sin(time * 0.7) + 1) / 2) * range, 12, 16, "#fff0b0");
      break;
    }
    case "x": {
      const sw = 150;
      const sx = x + w / 2 - sw / 2;
      plate(ctx, sx, y + 66, sw, 66, "#6ee7ff");
      for (let i = 0; i < 17; i++) {
        const bh = 6 + Math.abs(Math.sin(time * 4 + i * 0.7)) * 46;
        box(ctx, sx + 7 + i * 8, y + 126 - bh, 6, bh, i % 2 ? "#ff5d8f" : "#6ee7ff");
      }
      bulbs(ctx, x + 6, f.base - 60, w - 14, time);
      break;
    }
  }

  if (b.landmark) {
    const small = b.style === "ramen";
    const sw = Math.min(w - 24, Math.max(110, b.landmark.sign.length * 18 + 30));
    const sx = x + w / 2 - sw / 2;
    const sy = small ? y + 8 : y + (b.style === "gmail" ? 20 : 14);
    if (!small) plate(ctx, sx, sy, sw, 34, lit ? b.neonColor : "#54497a");
    text(
      ctx,
      b.landmark.sign,
      x + w / 2,
      sy + (small ? 13 : 18),
      lit ? "#ffffff" : "#9d91c4",
      `${small ? 14 : 18}px ${LATIN}`
    );
  }
}
