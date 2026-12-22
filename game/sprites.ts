import {
  BoulderTrap,
  GateTile,
  Idol,
  PlayerState,
  SwitchPlate,
  TokyoCar,
  TokyoNpc,
} from "./types";
import { TILE_SIZE } from "./maps";

const P = 2;

function rect(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(ox + x * P), Math.round(oy + y * P), w * P, h * P);
}

// ==================== TEMPLE TILES ====================

export interface TemplePalette {
  floorA: string;
  floorB: string;
  floorLine: string;
  floorHi: string;
  top: string;
  topHi: string;
  brick: string;
  brickHi: string;
  brickLine: string;
  leaf: string;
  leafHi: string;
  glyph: string;
}

export function drawTempleFloor(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  c: TemplePalette
): void {
  const ox = tx * TILE_SIZE;
  const oy = ty * TILE_SIZE;
  const hash = (tx * 73 + ty * 31) % 9;

  rect(ctx, ox, oy, 0, 0, 16, 16, hash % 2 === 0 ? c.floorA : c.floorB);
  rect(ctx, ox, oy, 0, 0, 16, 1, c.floorLine);
  rect(ctx, ox, oy, 0, 0, 1, 16, c.floorLine);
  rect(ctx, ox, oy, 1, 1, 14, 1, c.floorHi);
  if (hash % 4 === 1) rect(ctx, ox, oy, 8, 1, 1, 15, c.floorLine);

  if (hash === 1) {
    rect(ctx, ox, oy, 3, 5, 4, 1, c.floorLine);
    rect(ctx, ox, oy, 6, 6, 1, 3, c.floorLine);
  } else if (hash === 5) {
    rect(ctx, ox, oy, 10, 4, 3, 2, c.leaf);
    rect(ctx, ox, oy, 11, 5, 1, 1, c.leafHi);
    rect(ctx, ox, oy, 2, 11, 2, 1, c.leaf);
  } else if (hash === 7) {
    // Carved compass inlay
    rect(ctx, ox, oy, 7, 4, 2, 8, c.floorHi);
    rect(ctx, ox, oy, 4, 7, 8, 2, c.floorHi);
    rect(ctx, ox, oy, 7, 7, 2, 2, c.glyph);
  }
}

export function drawTempleWall(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  hasFloorBelow: boolean,
  c: TemplePalette
): void {
  const ox = tx * TILE_SIZE;
  const oy = ty * TILE_SIZE;
  const hash = (tx * 53 + ty * 19) % 6;

  // Dark cap of the wall
  rect(ctx, ox, oy, 0, 0, 16, 16, c.top);
  if (hash % 2) rect(ctx, ox, oy, 3, 4, 5, 1, c.topHi);
  if (hash === 2) rect(ctx, ox, oy, 9, 9, 4, 1, c.topHi);
  if (!hasFloorBelow) return;

  // Lit brick face toward the viewer
  rect(ctx, ox, oy, 0, 5, 16, 11, c.brick);
  rect(ctx, ox, oy, 0, 4, 16, 2, c.brickHi);
  rect(ctx, ox, oy, 0, 10, 16, 1, c.brickLine);
  rect(ctx, ox, oy, 5, 6, 1, 4, c.brickLine);
  rect(ctx, ox, oy, 12, 6, 1, 4, c.brickLine);
  rect(ctx, ox, oy, 9, 11, 1, 4, c.brickLine);
  rect(ctx, ox, oy, 0, 15, 16, 1, "#0b0910");

  if (hash === 4) {
    // Glowing glyph
    rect(ctx, ox, oy, 6, 7, 5, 1, c.glyph);
    rect(ctx, ox, oy, 6, 7, 1, 5, c.glyph);
    rect(ctx, ox, oy, 10, 7, 1, 5, c.glyph);
    rect(ctx, ox, oy, 8, 9, 1, 2, c.glyph);
  } else if (hash === 0 || hash === 3) {
    // Hanging vines
    rect(ctx, ox, oy, 2, 3, 5, 2, c.leaf);
    rect(ctx, ox, oy, 3, 5, 1, 6, c.leaf);
    rect(ctx, ox, oy, 5, 5, 1, 4, c.leafHi);
    rect(ctx, ox, oy, 2, 8, 1, 1, c.leafHi);
  }
}

export function drawTorchSconce(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  time: number,
  phase: number
): void {
  const ox = tx * TILE_SIZE;
  const oy = ty * TILE_SIZE;
  const flick = Math.sin(time * 13 + phase) > 0 ? 1 : 0;

  rect(ctx, ox, oy, 7, 10, 2, 5, "#1f2937");
  rect(ctx, ox, oy, 6, 9, 4, 2, "#6b7280");
  rect(ctx, ox, oy, 6, 6 - flick, 4, 3 + flick, "#f97316");
  rect(ctx, ox, oy, 7, 5 - flick, 2, 3, "#facc15");
  rect(ctx, ox, oy, 7, 7, 2, 2, "#fef9c3");
}

// 9x9 relic sprites; each letter indexes RELIC_COLORS
const RELIC_ART: Record<string, string[]> = {
  monkey: ["..ggggg..", ".gGGGGGg.", "gGkGGGkGg", "gGGGGGGGg", ".gGkkkGg.", "..gGGGg..", ".ggGGGgg.", "gG.gGg.Gg", ".g.ggg.g."],
  scarab: ["e..kkk..e", ".e.kEk.e.", "..eEEEe..", "eeEeEeEee", ".eEeEeEe.", "eeEeEeEee", ".eEeEeEe.", "e.eEEEe.e", "...eee..."],
  crystal: ["....w....", "...wcC...", "..wcccC..", "..wccCC..", ".wcccCCC.", ".wccCCCb.", "..ccCCb..", "..cCCbb..", "...bbb..."],
  sun: ["o...o...o", ".o.ooo.o.", "..oyyyo..", ".oyykyyo.", "ooykwkyoo", ".oyykyyo.", "..oyyyo..", ".o.ooo.o.", "o...o...o"],
};

const RELIC_COLORS: Record<string, string> = {
  g: "#d99a1c", G: "#ffd54f", k: "#5c2d0c", e: "#0f8a5f", E: "#4ade80", w: "#f0fbff",
  c: "#9be7ff", C: "#38bdf8", b: "#1d6fb8", o: "#f0702a", y: "#ffc04d",
};

export function drawRelicIcon(
  ctx: CanvasRenderingContext2D,
  id: string,
  x: number,
  y: number,
  px: number
): void {
  RELIC_ART[id].forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      const color = RELIC_COLORS[row[c]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x + c * px, y + r * px, px, px);
    }
  });
}

export function drawIdol(
  ctx: CanvasRenderingContext2D,
  idol: Idol,
  time: number
): void {
  if (idol.collected) return;
  const ox = idol.tx * TILE_SIZE;
  const oy = idol.ty * TILE_SIZE;
  const bob = Math.round(Math.sin(time * 3 + idol.tx) * 2);

  rect(ctx, ox, oy, 3, 12, 10, 3, "#6b6472");
  rect(ctx, ox, oy, 4, 11, 8, 1, "#a79fae");
  rect(ctx, ox, oy, 3, 15, 10, 1, "#17131f");
  drawRelicIcon(ctx, idol.id, ox + 7, oy + 1 + bob, P);

  if (Math.sin(time * 5 + idol.ty) > 0.4) {
    rect(ctx, ox, oy, 13, 1, 1, 3, "#ffffff");
    rect(ctx, ox, oy, 12, 2, 3, 1, "#ffffff");
  }
}

export function drawSwitchPlate(
  ctx: CanvasRenderingContext2D,
  sw: SwitchPlate,
  time: number
): void {
  const ox = sw.tx * TILE_SIZE;
  const oy = sw.ty * TILE_SIZE;
  const pulse = 0.6 + 0.4 * Math.sin(time * 5);

  rect(ctx, ox, oy, 2, 2, 12, 12, "#44403c");
  rect(ctx, ox, oy, 3, 3, 10, 10, sw.pressed ? "#164e63" : "#57534e");

  ctx.fillStyle = sw.pressed
    ? "#22d3ee"
    : `rgba(251, 191, 36, ${pulse.toFixed(2)})`;
  ctx.fillRect(ox + 10, oy + 10, 12, 12);
  rect(ctx, ox, oy, 6, 6, 4, 4, sw.pressed ? "#a5f3fc" : "#fef08a");
}

export function drawGate(ctx: CanvasRenderingContext2D, gate: GateTile): void {
  const ox = gate.tx * TILE_SIZE;
  const oy = gate.ty * TILE_SIZE;
  const slidePx = Math.round(gate.openProgress * (TILE_SIZE - 4));

  if (gate.openProgress >= 0.99) {
    rect(ctx, ox, oy, 7, 0, 2, 16, "#1c1917");
    return;
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(ox, oy, TILE_SIZE, TILE_SIZE);
  ctx.clip();

  const gy = oy - slidePx;
  ctx.fillStyle = "#57534e";
  ctx.fillRect(ox + 2, gy, TILE_SIZE - 4, TILE_SIZE);
  ctx.fillStyle = "#78716c";
  ctx.fillRect(ox + 4, gy + 2, TILE_SIZE - 8, 4);
  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(ox + 12, gy + 10, 8, 12);
  ctx.fillStyle = "#451a03";
  ctx.fillRect(ox + 14, gy + 13, 4, 6);

  ctx.restore();
}

export function drawSpikeTile(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  active: boolean,
  warning: boolean
): void {
  const ox = tx * TILE_SIZE;
  const oy = ty * TILE_SIZE;

  rect(ctx, ox, oy, 2, 2, 12, 12, "#292524");
  const holes = [
    [4, 4],
    [10, 4],
    [4, 10],
    [10, 10],
  ];

  for (const [hx, hy] of holes) {
    rect(ctx, ox, oy, hx, hy, 2, 2, "#0c0a09");
    if (warning && !active) {
      rect(ctx, ox, oy, hx, hy, 2, 1, "#f59e0b");
    }
    if (active) {
      rect(ctx, ox, oy, hx, hy - 2, 2, 4, "#cbd5e1");
      rect(ctx, ox, oy, hx, hy - 3, 1, 2, "#f8fafc");
    }
  }
}

export function drawBoulder(
  ctx: CanvasRenderingContext2D,
  boulder: BoulderTrap
): void {
  if (!boulder.active) return;

  ctx.save();
  ctx.translate(Math.round(boulder.x), Math.round(boulder.y));

  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.ellipse(0, boulder.radius - 2, boulder.radius, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(boulder.rotation);

  const r = boulder.radius;
  ctx.fillStyle = "#57534e";
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#78716c";
  ctx.beginPath();
  ctx.arc(-3, -3, r * 0.72, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#292524";
  ctx.fillRect(-6, -2, 12, 3);
  ctx.fillRect(-1, -8, 3, 14);
  ctx.fillStyle = "#a8a29e";
  ctx.fillRect(-7, -7, 4, 4);

  ctx.restore();
}

export function drawWormhole(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  time: number,
  inTokyoTorii = false
): void {
  const cx = tx * TILE_SIZE + TILE_SIZE / 2;
  const cy = ty * TILE_SIZE + TILE_SIZE / 2;
  const maxR = inTokyoTorii ? 16 : 21;

  if (!inTokyoTorii) {
    // Ancient stone archway
    const ox = tx * TILE_SIZE - 8;
    const oy = ty * TILE_SIZE - 10;
    ctx.fillStyle = "#57534e";
    ctx.fillRect(ox, oy, 48, 8);
    ctx.fillRect(ox, oy, 8, 46);
    ctx.fillRect(ox + 40, oy, 8, 46);
    ctx.fillStyle = "#22d3ee";
    ctx.fillRect(ox + 16, oy + 2, 16, 4);
  } else {
    // Iconic Crimson Japanese Shrine Torii Gate framing the portal!
    const ox = tx * TILE_SIZE - 14;
    const oy = ty * TILE_SIZE - 18;
    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.fillRect(ox + 4, oy + 46, 52, 8);
    // Pillars
    ctx.fillStyle = "#dc2626";
    ctx.fillRect(ox + 8, oy + 12, 7, 38);
    ctx.fillRect(ox + 45, oy + 12, 7, 38);
    // Stone pillar bases
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(ox + 6, oy + 44, 11, 6);
    ctx.fillRect(ox + 43, oy + 44, 11, 6);
    // Lower tie beam (nuki)
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(ox + 4, oy + 18, 52, 5);
    // Top curved lintel (kasagi)
    ctx.fillStyle = "#b91c1c";
    ctx.fillRect(ox, oy + 6, 60, 7);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(ox - 2, oy + 3, 64, 4);
    // Center shrine plaque
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(ox + 26, oy + 11, 8, 11);
  }

  // Swirling cosmic vortex
  const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, maxR + 12);
  grad.addColorStop(0, "rgba(255,255,255,0.95)");
  grad.addColorStop(0.35, "rgba(34,211,238,0.85)");
  grad.addColorStop(0.7, "rgba(192,38,211,0.55)");
  grad.addColorStop(1, "rgba(192,38,211,0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, maxR + 12, 0, Math.PI * 2);
  ctx.fill();

  const colors = ["#e879f9", "#22d3ee", "#fde047", "#ffffff"];
  for (let i = 0; i < 12; i++) {
    const angle = time * 3.8 + (i * Math.PI * 2) / 12;
    const r = ((i % 3) + 1) * (maxR / 3.2);
    const px = Math.round(cx + Math.cos(angle) * r);
    const py = Math.round(cy + Math.sin(angle) * r);
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(px - 2, py - 2, 4, 4);
  }
}

// ==================== PLAYER EXPLORER ====================

export function drawPlayer(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  inTokyo: boolean,
  time: number
): void {
  if (player.invulnTimer > 0 && Math.floor(time * 16) % 2 === 0) {
    return;
  }

  const ox = Math.round(player.x - TILE_SIZE / 2);
  const oy = Math.round(player.y - TILE_SIZE / 2);
  const step = player.moving ? (player.walkFrame % 2 === 0 ? 1 : -1) : 0;

  // Ground blob shadow
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.ellipse(ox + 16, oy + 29, 10, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Boots
  rect(ctx, ox, oy, 5, 13 + (step > 0 ? -1 : 0), 2, 2, "#3b2314");
  rect(ctx, ox, oy, 9, 13 + (step < 0 ? -1 : 0), 2, 2, "#3b2314");

  // Pants
  rect(ctx, ox, oy, 5, 11, 6, 2, inTokyo ? "#1e293b" : "#5c4033");

  // Jacket (Khaki Indy -> Neon Tokyo Techwear)
  const jacket = inTokyo ? "#312e81" : "#b48a5a";
  const jacketHi = inTokyo ? "#22d3ee" : "#d6b084";
  rect(ctx, ox, oy, 4, 7, 8, 5, jacket);
  rect(ctx, ox, oy, 5, 7, 6, 1, jacketHi);

  if (!inTokyo) {
    rect(ctx, ox, oy, 5, 8, 2, 1, "#5c2d0c");
    rect(ctx, ox, oy, 7, 9, 2, 1, "#5c2d0c");
    rect(ctx, ox, oy, 9, 10, 2, 2, "#7c3f14");
  } else {
    rect(ctx, ox, oy, 4, 7, 1, 4, "#f472b6");
    rect(ctx, ox, oy, 11, 7, 1, 4, "#22d3ee");
  }

  // Head
  rect(ctx, ox, oy, 5, 4, 6, 3, "#f6c9a0");
  if (player.facing !== "up") {
    const eyeShift =
      player.facing === "left" ? -1 : player.facing === "right" ? 1 : 0;
    rect(ctx, ox, oy, 6 + eyeShift, 5, 1, 1, "#1e1b18");
    rect(ctx, ox, oy, 9 + eyeShift, 5, 1, 1, "#1e1b18");
  }

  // Iconic Fedora Hat
  rect(ctx, ox, oy, 3, 3, 10, 1, "#5c3317");
  rect(ctx, ox, oy, 5, 1, 6, 2, "#7c4722");
  rect(ctx, ox, oy, 5, 2, 6, 1, inTokyo ? "#22d3ee" : "#3b1f0e");

  // Flickering torch in Temple
  if (!inTokyo) {
    const txOff = player.facing === "left" ? 2 : 12;
    const flick = Math.sin(time * 16) > 0 ? 1 : 0;
    rect(ctx, ox, oy, txOff, 8, 1, 4, "#78350f");
    rect(ctx, ox, oy, txOff - 1, 6 - flick, 3, 2 + flick, "#f97316");
    rect(ctx, ox, oy, txOff, 5 - flick, 1, 2, "#fef08a");
  }
}

// ==================== TOKYO ACTORS ====================

export function drawTokyoCar(
  ctx: CanvasRenderingContext2D,
  car: TokyoCar
): void {
  const x = Math.round(car.x);
  const y = Math.round(car.y);
  const w = car.kind === "bus" ? 92 : car.kind === "truck" ? 52 : 46;
  const h = 22;

  // Ground shadow
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fillRect(x - w / 2 + 2, y + 6, w, 8);

  // Car body
  ctx.fillStyle = car.bodyColor;
  ctx.fillRect(x - w / 2, y - h / 2 + 4, w, h - 6);
  if (car.kind === "bus") {
    // Tall city bus body with a lit window band
    ctx.fillStyle = car.bodyColor;
    ctx.fillRect(x - w / 2, y - 26, w, 34);
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(x - w / 2, y - 28, w, 3);
    ctx.fillStyle = "#fde9a8";
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(x - w / 2 + 6 + i * 14, y - 20, 11, 12);
    }
  } else if (car.kind === "truck") {
    // Boxy kei delivery truck
    const cab = car.dir === 1 ? x + w / 2 - 14 : x - w / 2;
    const box = car.dir === 1 ? x - w / 2 : x - w / 2 + 16;
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(box, y - 24, w - 16, 28);
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(box, y - 24, w - 16, 3);
    ctx.fillStyle = car.bodyColor;
    ctx.fillRect(cab, y - 16, 14, 18);
    ctx.fillStyle = "#7dd3fc";
    ctx.fillRect(cab + 3, y - 13, 9, 7);
  } else {
    // Roof cabin
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(x - 12, y - h / 2, 24, 9);
    ctx.fillStyle = "#38bdf8";
    ctx.globalAlpha = 0.65;
    ctx.fillRect(x - 9, y - h / 2 + 2, 18, 5);
    ctx.globalAlpha = 1;
  }
  // Side stripe
  ctx.fillStyle = car.stripeColor;
  ctx.fillRect(x - w / 2, y + 1, w, 3);
  // Taxi rooftop lantern
  if (car.kind === "taxi") {
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(x - 3, y - h / 2 - 4, 6, 4);
  }

  // Headlights & Taillights
  const frontX = car.dir === 1 ? x + w / 2 - 2 : x - w / 2 - 2;
  const backX = car.dir === 1 ? x - w / 2 - 1 : x + w / 2 - 2;
  ctx.fillStyle = "#fef08a";
  ctx.fillRect(frontX, y - 3, 4, 4);
  ctx.fillRect(frontX, y + 3, 4, 4);
  ctx.fillStyle = "#ff2e63";
  ctx.fillRect(backX, y - 3, 3, 4);
  ctx.fillRect(backX, y + 3, 3, 4);

  // Volumetric headlight cone on wet asphalt
  ctx.save();
  const beamLen = 78;
  const grad = ctx.createLinearGradient(
    frontX,
    y,
    frontX + car.dir * beamLen,
    y
  );
  grad.addColorStop(0, "rgba(254, 240, 138, 0.32)");
  grad.addColorStop(1, "rgba(254, 240, 138, 0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(frontX, y - 4);
  ctx.lineTo(frontX + car.dir * beamLen, y - 16);
  ctx.lineTo(frontX + car.dir * beamLen, y + 18);
  ctx.lineTo(frontX, y + 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawTokyoNpc(
  ctx: CanvasRenderingContext2D,
  npc: TokyoNpc,
  time: number
): void {
  const ox = Math.round(npc.x - TILE_SIZE / 2);
  const oy = Math.round(npc.y - TILE_SIZE / 2);
  const bounce = npc.walkFrame % 2 === 0 ? 0 : -1;

  if (npc.type === "shiba") {
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(ox + 7, oy + 24, 18, 5);
    rect(ctx, ox, oy, 5, 9 + bounce, 6, 4, "#f59e0b");
    rect(ctx, ox, oy, 6, 11 + bounce, 4, 2, "#fef3c7");
    const headX = npc.facing === "left" ? 3 : 9;
    rect(ctx, ox, oy, headX, 6 + bounce, 4, 4, "#f59e0b");
    rect(ctx, ox, oy, headX + 1, 8 + bounce, 2, 2, "#fef3c7");
    rect(ctx, ox, oy, headX, 5 + bounce, 1, 1, "#d97706");
    rect(ctx, ox, oy, headX + 3, 5 + bounce, 1, 1, "#d97706");
    rect(ctx, ox, oy, headX + 1, 7 + bounce, 1, 1, "#1e1b18");
    const tailX = npc.facing === "left" ? 11 : 4;
    rect(ctx, ox, oy, tailX, 8 + bounce, 2, 2, "#fde68a");
    rect(ctx, ox, oy, 5, 13, 1, 2, "#fef3c7");
    rect(ctx, ox, oy, 10, 13, 1, 2, "#fef3c7");

    if (npc.heartTimer > 0) {
      const hy = Math.round(Math.sin(time * 8) * 2);
      ctx.fillStyle = "#fb7185";
      ctx.fillRect(ox + 12, oy + 1 + hy, 6, 6);
      ctx.fillRect(ox + 14, oy + 7 + hy, 2, 2);
    }
  } else if (npc.type === "cat") {
    // Tiny Tokyo calico stray cat
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.fillRect(ox + 9, oy + 24, 14, 4);
    rect(ctx, ox, oy, 6, 10 + bounce, 5, 3, "#f8fafc");
    rect(ctx, ox, oy, 8, 10 + bounce, 2, 2, "#fb923c");
    const hx = npc.facing === "left" ? 4 : 9;
    rect(ctx, ox, oy, hx, 8 + bounce, 3, 3, "#f8fafc");
    rect(ctx, ox, oy, hx, 7 + bounce, 1, 1, "#1e293b");
    rect(ctx, ox, oy, hx + 2, 7 + bounce, 1, 1, "#fb923c");
    if (npc.role === "mochi") rect(ctx, ox, oy, hx, 11 + bounce, 3, 1, "#ef4444");
  } else {
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(ox + 8, oy + 26, 16, 5);
    rect(ctx, ox, oy, 6, 12, 4, 3, "#1e293b");
    rect(ctx, ox, oy, 5, 7 + bounce, 6, 5, npc.color);
    rect(ctx, ox, oy, 6, 4 + bounce, 4, 3, "#f6c9a0");
    rect(ctx, ox, oy, 6, 3 + bounce, 4, 1, "#0f172a");

  }
}
