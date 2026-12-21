import {
  BoulderTrap,
  GateTile,
  Idol,
  PlayerState,
  SwitchPlate,
  TokyoBuilding,
  TokyoCar,
  TokyoNpc,
  TokyoProp,
} from "./types";
import { TILE_SIZE, TOKYO_BUILDINGS, TOKYO_COLS, TOKYO_PROPS } from "./maps";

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

export function drawTempleFloor(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number
): void {
  const ox = tx * TILE_SIZE;
  const oy = ty * TILE_SIZE;
  const hash = (tx * 73 + ty * 31) % 9;

  ctx.fillStyle = hash % 2 === 0 ? "#2d241c" : "#271f18";
  ctx.fillRect(ox, oy, TILE_SIZE, TILE_SIZE);

  // Carved stone slab bevel
  ctx.fillStyle = "#1d1610";
  ctx.fillRect(ox, oy, TILE_SIZE, 2);
  ctx.fillRect(ox, oy, 2, TILE_SIZE);
  ctx.fillStyle = "#362b21";
  ctx.fillRect(ox + 2, oy + 2, TILE_SIZE - 4, 2);

  if (hash === 1) {
    rect(ctx, ox, oy, 4, 5, 3, 1, "#3d3126");
    rect(ctx, ox, oy, 6, 6, 1, 2, "#1a140f");
  } else if (hash === 3) {
    rect(ctx, ox, oy, 9, 9, 3, 2, "#382d22");
    rect(ctx, ox, oy, 3, 12, 2, 1, "#18120d");
  } else if (hash === 5) {
    rect(ctx, ox, oy, 10, 4, 3, 2, "#2f4725"); // temple moss
    rect(ctx, ox, oy, 11, 5, 1, 1, "#4d7c0f");
  } else if (hash === 7) {
    // Ancient faded gold inlay corner
    rect(ctx, ox, oy, 7, 7, 2, 2, "#4a3b22");
  }
}

export function drawTempleWall(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  hasFloorBelow: boolean
): void {
  const ox = tx * TILE_SIZE;
  const oy = ty * TILE_SIZE;
  const hash = (tx * 53 + ty * 19) % 6;

  // Top face of carved limestone block
  ctx.fillStyle = "#4d4337";
  ctx.fillRect(ox, oy, TILE_SIZE, TILE_SIZE);

  rect(ctx, ox, oy, 0, 0, 16, 1, "#695d4c");
  rect(ctx, ox, oy, 0, 0, 1, 16, "#5b5042");
  rect(ctx, ox, oy, 0, 15, 16, 1, "#262019");

  // Masonry seams
  rect(ctx, ox, oy, 0, 7, 16, 1, "#352d24");
  rect(ctx, ox, oy, 8, 0, 1, 7, "#352d24");
  rect(ctx, ox, oy, 4, 8, 1, 7, "#352d24");
  rect(ctx, ox, oy, 12, 8, 1, 7, "#352d24");

  if (hasFloorBelow) {
    rect(ctx, ox, oy, 0, 10, 16, 6, "#322a22");
    rect(ctx, ox, oy, 0, 10, 16, 1, "#221c16");
    rect(ctx, ox, oy, 6, 11, 1, 5, "#221c16");
    rect(ctx, ox, oy, 13, 11, 1, 5, "#221c16");

    // Occasional carved Mayan/temple glyph relief on south wall face
    if (hash === 4) {
      rect(ctx, ox, oy, 8, 12, 3, 2, "#594a36");
      rect(ctx, ox, oy, 9, 12, 1, 1, "#856c46");
    }
  }

  // Hanging jungle vines & moss
  if (hash === 0 || hash === 3) {
    rect(ctx, ox, oy, 2, 1, 4, 2, "#365314");
    rect(ctx, ox, oy, 3, 3, 2, 2, "#4d7c0f");
    if (hasFloorBelow) {
      rect(ctx, ox, oy, 11, 9, 3, 2, "#3f6212");
      rect(ctx, ox, oy, 12, 11, 1, 4, "#65a30d");
    }
  } else if (hash === 2) {
    rect(ctx, ox, oy, 10, 2, 3, 2, "#365314");
    rect(ctx, ox, oy, 11, 4, 2, 1, "#4d7c0f");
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

export function drawIdol(
  ctx: CanvasRenderingContext2D,
  idol: Idol,
  time: number
): void {
  if (idol.collected) return;
  const ox = idol.tx * TILE_SIZE;
  const oy = idol.ty * TILE_SIZE;
  const bob = Math.round(Math.sin(time * 4 + idol.tx) * 2);
  const yOff = bob / P;

  rect(ctx, ox, oy, 4, 11, 8, 4, "#57534e");
  rect(ctx, ox, oy, 5, 10, 6, 1, "#78716c");
  rect(ctx, ox, oy, 5, 14, 6, 1, "#1c1917");

  rect(ctx, ox, oy, 5, 4 + yOff, 6, 6, idol.color);
  rect(ctx, ox, oy, 6, 3 + yOff, 4, 2, "#fef08a");
  rect(ctx, ox, oy, 6, 5 + yOff, 1, 1, "#451a03");
  rect(ctx, ox, oy, 9, 5 + yOff, 1, 1, "#451a03");
  rect(ctx, ox, oy, 6, 8 + yOff, 4, 1, "#b45309");

  if (Math.sin(time * 7 + idol.ty) > 0.3) {
    rect(ctx, ox, oy, 11, 2 + yOff, 1, 3, "#ffffff");
    rect(ctx, ox, oy, 10, 3 + yOff, 3, 1, "#ffffff");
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

// ==================== WOW NEON TOKYO WORLD ====================

export function drawTokyoSkyline(
  ctx: CanvasRenderingContext2D,
  time: number,
  trainX: number
): void {
  const width = TOKYO_COLS * TILE_SIZE;
  const skyHeight = 4 * TILE_SIZE;

  // Lush Tokyo cyber-twilight sky gradient
  const grad = ctx.createLinearGradient(0, 0, 0, skyHeight);
  grad.addColorStop(0, "#050414");
  grad.addColorStop(0.45, "#150b34");
  grad.addColorStop(0.78, "#33124d");
  grad.addColorStop(1, "#5c1b5c");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, skyHeight);

  // Horizon magenta-cyan atmospheric haze
  const haze = ctx.createLinearGradient(0, skyHeight - 40, 0, skyHeight);
  haze.addColorStop(0, "rgba(244,114,182,0)");
  haze.addColorStop(1, "rgba(244,114,182,0.28)");
  ctx.fillStyle = haze;
  ctx.fillRect(0, skyHeight - 40, width, 40);

  // Twinkling pixel stars
  for (let i = 0; i < 42; i++) {
    const sx = (i * 89 + 17) % width;
    const sy = (i * 31 + 9) % (skyHeight - 54);
    const alpha = 0.25 + 0.75 * Math.abs(Math.sin(time * 1.8 + i));
    ctx.fillStyle = i % 5 === 0 ? `rgba(165,243,252,${alpha.toFixed(2)})` : `rgba(255,255,255,${alpha.toFixed(2)})`;
    ctx.fillRect(sx, sy, i % 7 === 0 ? 3 : 2, i % 7 === 0 ? 3 : 2);
  }

  // Glowing Crescent Moon + soft halo
  const moonX = 116;
  const moonY = 24;
  const moonGlow = ctx.createRadialGradient(moonX + 6, moonY + 6, 4, moonX + 6, moonY + 6, 36);
  moonGlow.addColorStop(0, "rgba(254,240,138,0.4)");
  moonGlow.addColorStop(1, "rgba(254,240,138,0)");
  ctx.fillStyle = moonGlow;
  ctx.beginPath();
  ctx.arc(moonX + 6, moonY + 6, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fef08a";
  ctx.fillRect(moonX, moonY, 16, 16);
  ctx.fillStyle = "#100828";
  ctx.fillRect(moonX + 6, moonY - 2, 12, 14);

  // Drifting pixel night clouds
  const cloudShift = (time * 5) % (width + 180);
  const drawCloud = (cx: number, cy: number, cw: number) => {
    const x = ((cx + cloudShift) % (width + 180)) - 90;
    ctx.fillStyle = "rgba(88, 28, 135, 0.35)";
    ctx.fillRect(Math.round(x), cy, cw, 8);
    ctx.fillRect(Math.round(x + 12), cy - 6, cw - 24, 6);
    ctx.fillStyle = "rgba(244, 114, 182, 0.22)";
    ctx.fillRect(Math.round(x + 4), cy + 6, cw - 8, 2);
  };
  drawCloud(40, 34, 78);
  drawCloud(310, 22, 92);
  drawCloud(610, 40, 84);

  // Distant Mt. Fuji Silhouette (left horizon!)
  ctx.fillStyle = "#1a0f3b";
  ctx.beginPath();
  ctx.moveTo(20, skyHeight - 16);
  ctx.lineTo(132, skyHeight - 76);
  ctx.lineTo(166, skyHeight - 76);
  ctx.lineTo(278, skyHeight - 16);
  ctx.closePath();
  ctx.fill();
  // Moonlit Mt. Fuji Snowcap
  ctx.fillStyle = "#c4b5fd";
  ctx.beginPath();
  ctx.moveTo(118, skyHeight - 67);
  ctx.lineTo(132, skyHeight - 76);
  ctx.lineTo(166, skyHeight - 76);
  ctx.lineTo(180, skyHeight - 67);
  ctx.lineTo(168, skyHeight - 62);
  ctx.lineTo(156, skyHeight - 66);
  ctx.lineTo(144, skyHeight - 61);
  ctx.lineTo(130, skyHeight - 66);
  ctx.closePath();
  ctx.fill();

  // Far-background city skyline silhouettes
  const farTowers = [
    { x: 10, w: 34, h: 48 },
    { x: 52, w: 42, h: 60 },
    { x: 220, w: 44, h: 66 },
    { x: 274, w: 36, h: 52 },
    { x: 320, w: 54, h: 74 },
    { x: 465, w: 48, h: 68 },
    { x: 522, w: 40, h: 56 },
    { x: 572, w: 58, h: 78 },
    { x: 642, w: 46, h: 62 },
    { x: 700, w: 42, h: 54 },
    { x: 810, w: 54, h: 70 },
  ];
  for (const t of farTowers) {
    ctx.fillStyle = "#120a2a";
    ctx.fillRect(t.x, skyHeight - t.h - 16, t.w, t.h);
    for (let wy = skyHeight - t.h - 10; wy < skyHeight - 24; wy += 7) {
      for (let wx = t.x + 5; wx < t.x + t.w - 6; wx += 7) {
        const seed = (wx * 13 + wy * 7) % 11;
        if (seed < 4) {
          ctx.fillStyle =
            seed === 0 ? "#fde047" : seed === 1 ? "#38bdf8" : "#f472b6";
          ctx.globalAlpha = 0.6;
          ctx.fillRect(wx, wy, 3, 3);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  // Iconic Tokyo Tower (center-left) with warm illumination
  const ttx = 418;
  const ttGlow = ctx.createRadialGradient(ttx, 66, 4, ttx, 66, 52);
  ttGlow.addColorStop(0, "rgba(251, 146, 60, 0.35)");
  ttGlow.addColorStop(1, "rgba(251, 146, 60, 0)");
  ctx.fillStyle = ttGlow;
  ctx.beginPath();
  ctx.arc(ttx, 66, 52, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#f97316";
  ctx.fillRect(ttx - 2, 10, 4, 24);
  ctx.fillRect(ttx - 5, 34, 10, 14);
  ctx.fillRect(ttx - 9, 48, 18, 16);
  ctx.fillRect(ttx - 14, 64, 28, 18);
  ctx.fillRect(ttx - 20, 82, 40, 30);
  // White bands & lit observation deck
  ctx.fillStyle = "#fff7ed";
  ctx.fillRect(ttx - 5, 40, 10, 4);
  ctx.fillRect(ttx - 10, 56, 20, 5);
  ctx.fillRect(ttx - 15, 76, 30, 4);
  ctx.fillStyle = "#fef08a";
  ctx.fillRect(ttx - 11, 66, 22, 4);
  // Base arch
  ctx.fillStyle = "#2b1044";
  ctx.fillRect(ttx - 8, 92, 16, 20);
  // Blinking red aviation beacon
  if (Math.sin(time * 4.5) > 0) {
    ctx.fillStyle = "#ff2e63";
    ctx.fillRect(ttx - 3, 6, 6, 6);
  }

  // Tokyo Skytree Silhouette (far right)
  const skx = 772;
  ctx.fillStyle = "#1e1b4b";
  ctx.fillRect(skx - 1, 6, 2, 22);
  ctx.fillRect(skx - 4, 28, 8, 22);
  ctx.fillRect(skx - 7, 50, 14, 28);
  ctx.fillRect(skx - 11, 78, 22, 34);
  ctx.fillStyle = "#22d3ee";
  ctx.fillRect(skx - 5, 36, 10, 3);
  ctx.fillRect(skx - 8, 56, 16, 4);
  if (Math.sin(time * 4.5 + 1.5) > 0) {
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(skx - 2, 4, 4, 4);
  }

  // Elevated Shinkansen / Yamanote Viaduct Track (bottom of skyline!)
  const trackY = skyHeight - 20;
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(0, trackY, width, 12);
  ctx.fillStyle = "#334155";
  ctx.fillRect(0, trackY, width, 3);
  ctx.fillStyle = "#0f172a";
  for (let px = 28; px < width; px += 76) {
    ctx.fillRect(px, trackY + 12, 14, 10);
  }

  // Animated Shinkansen Bullet Train gliding across the viaduct!
  const ty = trackY - 11;
  const cars = 4;
  const carW = 46;
  for (let c = 0; c < cars; c++) {
    const cx = Math.round(trainX - c * (carW + 3));
    // Train body
    ctx.fillStyle = "#f1f5f9";
    ctx.fillRect(cx, ty, carW, 11);
    // Iconic Shinkansen blue stripe
    ctx.fillStyle = "#0284c7";
    ctx.fillRect(cx, ty + 7, carW, 2);
    // Aerodynamic nose on lead car
    if (c === 0) {
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(cx + carW, ty + 4, 8, 7);
      ctx.fillRect(cx + carW + 8, ty + 7, 4, 4);
      // Warm headlight beam
      const beam = ctx.createLinearGradient(cx + carW + 10, ty + 8, cx + carW + 64, ty + 8);
      beam.addColorStop(0, "rgba(254, 240, 138, 0.7)");
      beam.addColorStop(1, "rgba(254, 240, 138, 0)");
      ctx.fillStyle = beam;
      ctx.fillRect(cx + carW + 10, ty + 5, 54, 6);
    }
    // Glowing warm passenger windows
    ctx.fillStyle = "#fef08a";
    for (let wx = 4; wx < carW - 6; wx += 7) {
      ctx.fillRect(cx + wx, ty + 2, 4, 4);
    }
  }
}

export function drawTokyoGround(
  ctx: CanvasRenderingContext2D,
  time: number
): void {
  const width = TOKYO_COLS * TILE_SIZE;
  const topY = 4 * TILE_SIZE;

  // Deep twilight wet pavement base
  ctx.fillStyle = "#191c2e";
  ctx.fillRect(0, topY, width, (19 - 4) * TILE_SIZE);

  // Sidewalk tile pattern
  for (let y = 4; y < 19; y++) {
    for (let x = 0; x < TOKYO_COLS; x++) {
      if ((x + y) % 2 === 0) {
        ctx.fillStyle = "#20243a";
        ctx.fillRect(x * TILE_SIZE + 1, y * TILE_SIZE + 1, TILE_SIZE - 2, TILE_SIZE - 2);
      }
    }
  }

  // Iconic Japanese yellow tactile paving strips (Tenji blocks) along both sidewalks!
  ctx.fillStyle = "rgba(250, 204, 21, 0.55)";
  for (let x = 32; x < width - 32; x += 16) {
    ctx.fillRect(x, 8 * TILE_SIZE + 22, 10, 4);
    ctx.fillRect(x, 13 * TILE_SIZE + 6, 10, 4);
  }

  // Main Wet Shibuya Boulevard (rows 9..12)
  const roadTop = 9 * TILE_SIZE;
  const roadH = 4 * TILE_SIZE;
  ctx.fillStyle = "#0e101d";
  ctx.fillRect(0, roadTop, width, roadH);

  // Subtle asphalt grain + curb highlights
  ctx.fillStyle = "#334155";
  ctx.fillRect(0, roadTop, width, 3);
  ctx.fillRect(0, roadTop + roadH - 3, width, 3);

  // Center double golden road dividers
  ctx.fillStyle = "rgba(251, 191, 36, 0.7)";
  for (let x = 16; x < width; x += 48) {
    if (x > 11 * TILE_SIZE && x < 17 * TILE_SIZE) continue; // clear for scramble crossing
    ctx.fillRect(x, 11 * TILE_SIZE - 3, 24, 2);
    ctx.fillRect(x, 11 * TILE_SIZE + 1, 24, 2);
  }

  // Shibuya Scramble Crosswalk (cols 12..16)
  ctx.fillStyle = "rgba(226, 232, 240, 0.82)";
  for (let stripe = 0; stripe < 6; stripe++) {
    ctx.fillRect(
      12 * TILE_SIZE + 6,
      roadTop + 10 + stripe * 19,
      4 * TILE_SIZE - 12,
      10
    );
  }

  // === WET STREET NEON REFLECTIONS (The secret sauce of Neon Tokyo!) ===
  ctx.save();
  for (const b of TOKYO_BUILDINGS) {
    const bx = b.tx * TILE_SIZE;
    const bw = b.tw * TILE_SIZE;
    const doorOnTop = b.doorTy < b.ty;
    const refY = doorOnTop ? 12 * TILE_SIZE - 6 : 9 * TILE_SIZE + 6;
    const refH = 38;

    const shimmer = 0.14 + 0.05 * Math.sin(time * 3 + b.tx);
    const rgrad = ctx.createLinearGradient(0, refY, 0, refY + (doorOnTop ? -refH : refH));
    rgrad.addColorStop(0, b.neonColor);
    rgrad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalAlpha = shimmer;
    ctx.fillStyle = rgrad;
    ctx.fillRect(bx + 16, doorOnTop ? refY - refH : refY, bw - 32, refH);

    // Horizontal ripple breaks in wet puddles
    ctx.globalAlpha = shimmer * 1.4;
    for (let s = 0; s < 5; s++) {
      const sy = doorOnTop ? refY - 6 - s * 7 : refY + 5 + s * 7;
      const sway = Math.round(Math.sin(time * 4 + s + b.tx) * 4);
      ctx.fillStyle = s % 2 === 0 ? b.neonColor : b.accentColor;
      ctx.fillRect(bx + 28 + sway, sy, bw - 56, 2);
    }
  }
  ctx.restore();

  // Pedestrian Traffic Light Poles at Scramble Crossing corners
  const pedGreen = Math.floor(time / 6) % 2 === 0;
  const drawTrafficPole = (tx: number, ty: number) => {
    const px = tx * TILE_SIZE + 12;
    const py = ty * TILE_SIZE;
    ctx.fillStyle = "#475569";
    ctx.fillRect(px, py - 10, 4, 24);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(px - 3, py - 16, 10, 12);
    ctx.fillStyle = pedGreen ? "#22c55e" : "#ef4444";
    ctx.fillRect(px - 1, py - 14, 6, 4);
    ctx.fillStyle = pedGreen ? "#14532d" : "#7f1d1d";
    ctx.fillRect(px - 1, py - 9, 6, 3);
  };
  drawTrafficPole(11, 8);
  drawTrafficPole(16, 13);

  // Night-illuminated Yozakura (Cherry Blossom) Trees along edges
  const trees = [
    { tx: 1, ty: 8 },
    { tx: 26, ty: 8 },
    { tx: 1, ty: 14 },
    { tx: 26, ty: 14 },
  ];
  for (const tr of trees) {
    const ox = tr.tx * TILE_SIZE;
    const oy = tr.ty * TILE_SIZE;
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.fillRect(ox + 6, oy + 26, 20, 6);
    ctx.fillStyle = "#451a03";
    ctx.fillRect(ox + 12, oy + 14, 8, 15);
    ctx.fillStyle = "#db2777";
    ctx.fillRect(ox + 1, oy + 1, 30, 18);
    ctx.fillStyle = "#f472b6";
    ctx.fillRect(ox + 4, oy - 2, 24, 15);
    ctx.fillStyle = "#fbcfe8";
    ctx.fillRect(ox + 8, oy + 1, 14, 8);
  }

  // Warm Streetlamps along the promenade
  const lamps = [
    { x: 10 * TILE_SIZE + 8, y: 8 * TILE_SIZE + 8 },
    { x: 18 * TILE_SIZE + 8, y: 8 * TILE_SIZE + 8 },
    { x: 11 * TILE_SIZE + 8, y: 13 * TILE_SIZE + 8 },
    { x: 23 * TILE_SIZE + 8, y: 13 * TILE_SIZE + 8 },
  ];
  for (const l of lamps) {
    ctx.fillStyle = "#334155";
    ctx.fillRect(l.x, l.y - 26, 3, 28);
    ctx.fillStyle = "#fef08a";
    ctx.fillRect(l.x - 3, l.y - 28, 9, 5);
  }
}

export function drawTokyoBuilding(
  ctx: CanvasRenderingContext2D,
  b: TokyoBuilding,
  time: number,
  isNearby: boolean
): void {
  const ox = b.tx * TILE_SIZE;
  const oy = b.ty * TILE_SIZE;
  const w = b.tw * TILE_SIZE;
  const h = b.th * TILE_SIZE;
  const doorOnTop = b.doorTy < b.ty;

  // Deep shadow
  ctx.fillStyle = "rgba(0,0,0,0.48)";
  ctx.fillRect(ox + 6, oy + 6, w, h);

  // Main building body
  ctx.fillStyle = b.bodyColor;
  ctx.fillRect(ox, oy, w, h);

  // Architectural roof details & neon cornice
  ctx.fillStyle = "#0b1120";
  ctx.fillRect(ox, oy, w, 10);
  ctx.fillStyle = b.neonColor;
  ctx.fillRect(ox, oy + 9, w, 3);

  // Side vertical neon strips
  const pulse = 0.78 + 0.22 * Math.sin(time * 4 + b.tx);
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = b.accentColor;
  ctx.fillRect(ox + 3, oy + 14, 3, h - 18);
  ctx.fillRect(ox + w - 6, oy + 14, 3, h - 18);
  ctx.restore();

  // === BESPOKE ARCHITECTURAL DETAILS PER BUILDING ===
  if (b.icon === "github") {
    // Akihabara Tech Tower: Rooftop antenna + animated server rack LEDs + scrolling cyan wave
    ctx.fillStyle = "#475569";
    ctx.fillRect(ox + 22, oy - 14, 3, 14);
    ctx.fillStyle = "#22d3ee";
    ctx.fillRect(ox + 18, oy - 16, 11, 3);
    // Server LED matrix windows
    for (let c = 0; c < 5; c++) {
      const wx = ox + 16 + c * 38;
      ctx.fillStyle = "#091322";
      ctx.fillRect(wx, oy + 46, 28, 36);
      for (let r = 0; r < 4; r++) {
        const blink = Math.sin(time * 6 + c * 1.7 + r) > 0;
        ctx.fillStyle = blink ? "#34d399" : "#22d3ee";
        ctx.fillRect(wx + 4, oy + 50 + r * 8, 12, 3);
        ctx.fillStyle = blink ? "#22d3ee" : "#0e7490";
        ctx.fillRect(wx + 19, oy + 50 + r * 8, 5, 3);
      }
    }
    // Pixel rooftop cat-ears hologram badge
    ctx.fillStyle = "#22d3ee";
    ctx.fillRect(ox + w - 42, oy - 11, 20, 11);
    ctx.fillRect(ox + w - 42, oy - 15, 5, 4);
    ctx.fillRect(ox + w - 27, oy - 15, 5, 4);
    ctx.fillStyle = "#091322";
    ctx.fillRect(ox + w - 37, oy - 8, 3, 3);
    ctx.fillRect(ox + w - 29, oy - 8, 3, 3);
  } else if (b.icon === "linkedin") {
    // Marunouchi HQ: Sleek glass curtain wall + live moving golden elevator!
    for (let c = 0; c < 4; c++) {
      const wx = ox + 14 + c * 42;
      if (c === 1 || c === 2) continue;
      ctx.fillStyle = "#1e3a5f";
      ctx.fillRect(wx, oy + 46, 30, 56);
      // Warm office glow bands
      ctx.fillStyle = "rgba(253, 224, 71, 0.55)";
      ctx.fillRect(wx + 3, oy + 52, 24, 8);
      ctx.fillRect(wx + 3, oy + 68, 24, 8);
      ctx.fillRect(wx + 3, oy + 84, 24, 8);
    }
    // Central glass elevator shaft
    const shaftX = ox + w / 2 - 14;
    ctx.fillStyle = "#0c192c";
    ctx.fillRect(shaftX, oy + 44, 28, 52);
    const elevY = oy + 48 + Math.round(((Math.sin(time * 1.4) + 1) / 2) * 34);
    ctx.fillStyle = "#fde047";
    ctx.fillRect(shaftX + 4, elevY, 20, 10);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(shaftX + 7, elevY + 2, 14, 5);
  } else if (b.icon === "x") {
    // Shibuya Neon Arcade: Animated rooftop EQ screen + chasing marquee bulbs + arcade cabinets!
    const scrX = ox + w / 2 - 44;
    ctx.fillStyle = "#09061a";
    ctx.fillRect(scrX, oy - 20, 88, 20);
    ctx.strokeStyle = "#f472b6";
    ctx.lineWidth = 2;
    ctx.strokeRect(scrX, oy - 20, 88, 20);
    // Live neon audio spectrum bars on the Shibuya jumbo screen!
    for (let i = 0; i < 12; i++) {
      const barH = 3 + Math.round(Math.abs(Math.sin(time * 5 + i * 0.7)) * 12);
      ctx.fillStyle = i % 2 === 0 ? "#f472b6" : "#22d3ee";
      ctx.fillRect(scrX + 6 + i * 6.5, oy - 3 - barH, 4, barH);
    }
    // Chasing marquee bulbs along fascia
    for (let i = 0; i < 11; i++) {
      const lit = (Math.floor(time * 8) + i) % 3 === 0;
      ctx.fillStyle = lit ? "#fef08a" : "#701a75";
      ctx.fillRect(ox + 12 + i * 19, oy + 41, 5, 4);
    }
    // Glowing arcade cabinets visible in ground windows
    const cabs = [ox + 16, ox + 46, ox + w - 70, ox + w - 40];
    cabs.forEach((cx, i) => {
      ctx.fillStyle = "#140924";
      ctx.fillRect(cx, oy + 52, 24, 44);
      ctx.fillStyle = i % 2 === 0 ? "#22d3ee" : "#f472b6";
      ctx.fillRect(cx + 4, oy + 62, 16, 12);
      ctx.fillStyle = "#fde047";
      ctx.fillRect(cx + 6, oy + 78, 12, 4);
    });
  } else if (b.icon === "gmail") {
    // Tokyo Post & Kissa: Striped crimson-cream awning + cozy café windows + round red JP postbox!
    // Awning along top/door side
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 === 0 ? "#e11d48" : "#fef2f2";
      ctx.fillRect(ox + 10 + i * 20, oy + 12, 20, 10);
    }
    // Warm golden café windows
    for (let c = 0; c < 4; c++) {
      const wx = ox + 16 + c * 50;
      ctx.fillStyle = "#fef08a";
      ctx.globalAlpha = 0.85;
      ctx.fillRect(wx, oy + 68, 34, 34);
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#78350f";
      ctx.fillRect(wx + 16, oy + 68, 2, 34);
      ctx.fillRect(wx, oy + 84, 34, 2);
    }
    // Iconic Red Japanese Postbox (〒) right outside the front left!
    const pbx = ox + 18;
    const pby = oy - 16;
    ctx.fillStyle = "#dc2626";
    ctx.fillRect(pbx, pby, 14, 18);
    ctx.fillStyle = "#991b1b";
    ctx.fillRect(pbx - 1, pby - 2, 16, 4);
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(pbx + 3, pby + 6, 8, 2);
    ctx.fillRect(pbx + 3, pby + 9, 8, 2);
    ctx.fillRect(pbx + 6, pby + 9, 2, 5);
  } else if (b.icon === "ramen") {
    // Day Dreamer's Ramen: Swaying crimson Noren curtains + bobbing Chochin lanterns + rising steam!
    for (let i = 0; i < 6; i++) {
      const sway = Math.round(Math.sin(time * 3 + i) * 1.5);
      ctx.fillStyle = "#b91c1c";
      ctx.fillRect(ox + 16 + i * 32 + sway, oy + 64, 26, 28);
      ctx.fillStyle = "#fef3c7";
      ctx.fillRect(ox + 23 + i * 32 + sway, oy + 73, 12, 8);
    }
    // Glowing paper Chochin lanterns flanking the entrance
    const lanterns = [ox + 22, ox + w - 34];
    for (const lx of lanterns) {
      const bob = Math.round(Math.sin(time * 4 + lx) * 1.5);
      ctx.fillStyle = "#1c1917";
      ctx.fillRect(lx + 4, oy + 2 + bob, 6, 3);
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(lx, oy + 5 + bob, 14, 18);
      ctx.fillStyle = "#fde047";
      ctx.fillRect(lx + 3, oy + 8 + bob, 8, 12);
      ctx.fillStyle = "#1c1917";
      ctx.fillRect(lx + 4, oy + 23 + bob, 6, 3);
    }
    // Animated ramen steam wisps drifting up
    for (let s = 0; s < 4; s++) {
      const prog = ((time * 0.65 + s * 0.25) % 1);
      const sx = ox + w / 2 - 20 + s * 14 + Math.sin(time * 3 + s) * 4;
      const sy = oy + 8 - prog * 22;
      ctx.fillStyle = `rgba(255, 247, 237, ${(0.55 * (1 - prog)).toFixed(2)})`;
      ctx.fillRect(Math.round(sx), Math.round(sy), 5, 5);
    }
  }

  // Hanging Japanese Neon Blade Sign protruding from building side
  const bladeX = b.tx < 12 ? ox + w - 4 : ox - 16;
  const bladeY = oy + 20;
  ctx.fillStyle = "#090d1a";
  ctx.fillRect(bladeX, bladeY, 20, 48);
  ctx.strokeStyle = b.neonColor;
  ctx.lineWidth = 2;
  ctx.strokeRect(bladeX, bladeY, 20, 48);
  ctx.fillStyle = b.neonColor;
  ctx.font = "bold 11px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(b.sideJp[0] || "東", bladeX + 10, bladeY + 15);
  ctx.fillText(b.sideJp[1] || "京", bladeX + 10, bladeY + 33);

  // Main Glowing Neon Signboard (never obscured by doors!)
  const signY = doorOnTop ? oy + 36 : oy + 16;
  ctx.fillStyle = "#070b18";
  ctx.fillRect(ox + 22, signY, w - 44, 22);
  ctx.strokeStyle = b.neonColor;
  ctx.lineWidth = 2;
  ctx.strokeRect(ox + 22, signY, w - 44, 22);

  ctx.fillStyle = "#ffffff";
  ctx.font = 'bold 12px "Courier New", monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const labelMap: Record<string, string> = {
    github: "GITHUB",
    linkedin: "LINKEDIN",
    x: "X",
    gmail: "GMAIL",
    ramen: "RAMEN",
  };
  ctx.fillText(labelMap[b.icon] || b.title, ox + w / 2, signY + 11);

  // Clean Japanese sub-sign inside roof/base edge
  ctx.fillStyle = b.neonColor;
  ctx.font = "bold 9px sans-serif";
  if (doorOnTop) {
    ctx.fillText(b.jpSign, ox + w / 2, oy + h - 8);
  } else {
    ctx.fillText(b.jpSign, ox + w / 2, oy + 5);
  }

  // Glowing Sliding Entrance Door
  const doorX = b.doorTx * TILE_SIZE;
  const doorY = doorOnTop ? oy + 4 : oy + h - 28;
  ctx.fillStyle = "#090d1a";
  ctx.fillRect(doorX, doorY, TILE_SIZE, 24);
  ctx.fillStyle = isNearby ? "#ffffff" : b.neonColor;
  ctx.globalAlpha = isNearby ? 0.92 : 0.48;
  ctx.fillRect(doorX + 4, doorY + 3, TILE_SIZE - 8, 18);
  ctx.globalAlpha = 1;

  // Minimal floating diegetic [E] keycap icon only when player walks right up
  if (isNearby) {
    const bob = Math.round(Math.sin(time * 7) * 3);
    const px = doorX + TILE_SIZE / 2;
    const py = doorOnTop ? oy - 12 + bob : oy + h + 14 + bob;
    ctx.fillStyle = "#090d1a";
    ctx.fillRect(px - 13, py - 11, 26, 20);
    ctx.strokeStyle = b.neonColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(px - 13, py - 11, 26, 20);
    ctx.fillStyle = "#ffffff";
    ctx.font = 'bold 11px "Courier New", monospace';
    ctx.fillText("E", px, py);
  }
}

export function drawTokyoProp(
  ctx: CanvasRenderingContext2D,
  prop: TokyoProp,
  time: number,
  isNearby: boolean
): void {
  const ox = prop.tx * TILE_SIZE;
  const oy = prop.ty * TILE_SIZE;

  if (prop.type === "vending") {
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.fillRect(ox + 6, oy + 26, 24, 6);
    ctx.fillStyle = "#e11d48";
    ctx.fillRect(ox + 4, oy + 1, 24, 29);
    ctx.fillStyle = "#e0f2fe";
    ctx.fillRect(ox + 6, oy + 4, 20, 13);
    const cans = ["#38bdf8", "#22c55e", "#facc15", "#f472b6"];
    cans.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(ox + 8 + i * 4, oy + 6, 3, 4);
      ctx.fillRect(ox + 8 + i * 4, oy + 11, 3, 4);
    });
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(ox + 7, oy + 21, 18, 6);

    if (isNearby) {
      const bob = Math.round(Math.sin(time * 7) * 2);
      ctx.fillStyle = "#090d1a";
      ctx.fillRect(ox + 5, oy - 22 + bob, 22, 18);
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 2;
      ctx.strokeRect(ox + 5, oy - 22 + bob, 22, 18);
      ctx.fillStyle = "#fef08a";
      ctx.font = 'bold 10px "Courier New", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("E", ox + 16, oy - 13 + bob);
    }
  } else if (prop.type === "portal") {
    drawWormhole(ctx, prop.tx, prop.ty, time, true);
  }
}

export function drawTokyoCar(
  ctx: CanvasRenderingContext2D,
  car: TokyoCar
): void {
  const x = Math.round(car.x);
  const y = Math.round(car.y);
  const w = 46;
  const h = 22;

  // Ground shadow
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fillRect(x - w / 2 + 2, y + 6, w, 8);

  // Car body
  ctx.fillStyle = car.bodyColor;
  ctx.fillRect(x - w / 2, y - h / 2 + 4, w, h - 6);
  // Roof cabin
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(x - 12, y - h / 2, 24, 9);
  ctx.fillStyle = "#38bdf8";
  ctx.globalAlpha = 0.65;
  ctx.fillRect(x - 9, y - h / 2 + 2, 18, 5);
  ctx.globalAlpha = 1;
  // Side stripe
  ctx.fillStyle = car.stripeColor;
  ctx.fillRect(x - w / 2, y + 1, w, 3);
  // Taxi rooftop lantern
  if (car.isTaxi) {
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
  } else {
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(ox + 8, oy + 26, 16, 5);
    rect(ctx, ox, oy, 6, 12, 4, 3, "#1e293b");
    rect(ctx, ox, oy, 5, 7 + bounce, 6, 5, npc.color);
    rect(ctx, ox, oy, 6, 4 + bounce, 4, 3, "#f6c9a0");
    rect(ctx, ox, oy, 6, 3 + bounce, 4, 1, "#0f172a");

    // Iconic Japanese translucent vinyl umbrella catching neon light!
    if (npc.hasUmbrella) {
      ctx.fillStyle = "rgba(224, 242, 254, 0.55)";
      ctx.fillRect(ox + 4, oy - 2 + bounce * 2, 24, 7);
      ctx.fillStyle = npc.accentColor;
      ctx.globalAlpha = 0.5;
      ctx.fillRect(ox + 6, oy - 4 + bounce * 2, 20, 3);
      ctx.globalAlpha = 1;
    }
  }
}

// ==================== ADDITIVE NEON BLOOM LIGHTING ====================

export function drawTokyoNeonBloom(
  ctx: CanvasRenderingContext2D,
  time: number
): void {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  const addHalo = (x: number, y: number, r: number, color: string, alpha: number) => {
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };

  for (const b of TOKYO_BUILDINGS) {
    const cx = (b.tx + b.tw / 2) * TILE_SIZE;
    const cy = (b.ty + b.th / 2) * TILE_SIZE;
    const flick = 0.14 + 0.04 * Math.sin(time * 3.5 + b.tx);
    addHalo(cx, cy, 115, b.neonColor, flick);
  }

  for (const p of TOKYO_PROPS) {
    const cx = p.tx * TILE_SIZE + 16;
    const cy = p.ty * TILE_SIZE + 16;
    if (p.type === "vending") {
      addHalo(cx, cy, 55, "#38bdf8", 0.22);
    } else {
      addHalo(cx, cy, 78, "#e879f9", 0.28);
    }
  }

  // Streetlamp warm pools
  const lamps = [
    [10 * TILE_SIZE + 8, 8 * TILE_SIZE - 16],
    [18 * TILE_SIZE + 8, 8 * TILE_SIZE - 16],
    [11 * TILE_SIZE + 8, 13 * TILE_SIZE - 16],
    [23 * TILE_SIZE + 8, 13 * TILE_SIZE - 16],
  ];
  for (const [lx, ly] of lamps) {
    addHalo(lx, ly, 60, "#fde047", 0.16);
  }

  ctx.restore();
}
