import { PixelGameEngine } from "./engine";
import { TILE_SIZE } from "./maps";
import { drawPlayer, drawTokyoCar, drawTokyoNpc } from "./sprites";
import { facadeOf } from "./tokyo-buildings";
import {
  createTokyoCars,
  createTokyoNpcs,
  isTokyoTileSolid,
  SHORE_Y,
  TOKYO_BUILDINGS,
  TOKYO_COLS,
  TOKYO_PROPS,
  TOKYO_ROWS,
  VENDING_DRINKS,
} from "./tokyo-map";
import { drawBay, drawFireworks, drawScenery } from "./tokyo-scenery";
import {
  drawPrompt as drawPromptAt,
  drawTokyoBuildingLife,
  drawTokyoGround,
  drawTokyoLight,
  drawTokyoProp,
  drawTowerTops,
  propBase,
  View,
  visibleProps,
} from "./tokyo-world";
import { TokyoBuilding, TokyoCar, TokyoNpc, TokyoProp } from "./types";

const REACH = 40;
const SCOPE_TIME = 7;
const FUJI_SPOT = 860;

export class TokyoScene {
  private game: PixelGameEngine;
  private npcs: TokyoNpc[] = createTokyoNpcs();
  private cars: TokyoCar[] = createTokyoCars();
  private trainX = -200;
  private scope = 0;
  private catFollowing = false;
  private nearBuilding: TokyoBuilding | null = null;
  private nearProp: TokyoProp | null = null;
  private nearNpc: TokyoNpc | null = null;

  constructor(game: PixelGameEngine) {
    this.game = game;
  }

  public size(): { w: number; h: number } {
    return { w: TOKYO_COLS * TILE_SIZE, h: TOKYO_ROWS * TILE_SIZE };
  }

  public isSolid(tx: number, ty: number): boolean {
    return isTokyoTileSolid(tx, ty);
  }

  public hasNearby(): boolean {
    return this.scope > 0 || Boolean(this.nearBuilding || this.nearProp || this.nearNpc);
  }

  public inScope(): boolean {
    return this.scope > 0;
  }

  public closeScope(): void {
    this.scope = 0;
  }

  public isLit = (b: TokyoBuilding): boolean => {
    return !b.sign || this.game.save.relics.includes(b.sign.relic);
  };

  /** Building under a tapped point, if any. */
  public buildingAt(x: number, y: number): TokyoBuilding | null {
    for (const b of TOKYO_BUILDINGS) {
      const f = facadeOf(b);
      if (x >= f.x && x <= f.x + f.w && y >= f.top && y <= f.base) return b;
    }
    return null;
  }

  // ==================== INTERACTION ====================

  public interact(): void {
    const g = this.game;
    if (this.scope > 0) {
      this.scope = 0;
      return;
    }
    if (this.nearNpc) this.talk(this.nearNpc);
    else if (this.nearBuilding) this.knock(this.nearBuilding);
    else if (this.nearProp) {
      const x = this.nearProp.tx * TILE_SIZE + 16;
      const y = this.nearProp.ty * TILE_SIZE;
      if (this.nearProp.type === "telescope") {
        this.scope = SCOPE_TIME;
        g.audio.playInteract();
      } else {
        g.audio.playVending();
        g.spawnBurst(x, y + 12, "#facc15", 12);
        g.spawnPop(x, y - 22, VENDING_DRINKS[Math.floor(Math.random() * VENDING_DRINKS.length)], "#fde047");
      }
    }
  }

  public knock(b: TokyoBuilding): void {
    const g = this.game;
    g.audio.playInteract();
    const line = this.isLit(b) ? b.line : "Sign's out. Needs a relic";
    g.spawnPop(b.doorTx * TILE_SIZE + 16, b.doorTy * TILE_SIZE - 50, line, "#fff4e0");
  }

  private talk(n: TokyoNpc): void {
    const g = this.game;
    const p = g.player;
    if (n.type === "pedestrian") n.facing = p.x < n.x ? "left" : "right";
    n.vx = 0;
    n.vy = 0;
    n.pauseTimer = 4;

    if (n.role === "owner") {
      g.audio.playTalk();
      if (g.save.catHome) say(n, "Mochi says thank you. So do I!");
      else if (this.catFollowing) {
        say(n, "MOCHI! You found her! Thank you!");
        this.catFollowing = false;
        g.keepCat();
        const cat = this.npcs.find((k) => k.role === "mochi");
        if (cat) {
          cat.homeX = n.homeX + 24;
          cat.homeY = n.homeY;
          cat.heartTimer = 4;
          g.spawnBurst(cat.x, cat.y, "#fb7185", 30);
        }
        g.audio.playFanfare();
      } else say(n, "My cat Mochi ran off... She likes the pagoda. Red collar!");
      return;
    }
    if (n.type === "pedestrian") {
      g.audio.playTalk();
      const lines = n.lines || ["..."];
      say(n, lines[n.nextLine % lines.length]);
      n.nextLine++;
      return;
    }
    g.audio.playBark();
    n.heartTimer = 2;
    g.spawnBurst(n.x, n.y - 8, "#fb7185", 8);
    if (n.role === "mochi" && !g.save.catHome && !this.catFollowing) {
      this.catFollowing = true;
      say(n, "Nya! (Mochi is following you)");
    } else {
      g.spawnPop(n.x, n.y - 18, n.type === "cat" ? "NYA" : "WAN", "#fb7185");
    }
  }

  // ==================== UPDATE ====================

  public update(dt: number): void {
    const g = this.game;
    this.trainX += 150 * dt;
    if (this.trainX > g.viewWidth() + 1200) this.trainX = -60;
    this.scope = Math.max(0, this.scope - dt);
    this.updateCars(dt);
    for (const n of this.npcs) this.updateNpc(n, dt);
    if (g.scene === "tokyo") this.findNearby();
  }

  private updateCars(dt: number): void {
    const { w } = this.size();
    const p = this.game.player;
    const off = 100 + Math.max(0, (this.game.viewWidth() - w) / 2);
    for (const car of this.cars) {
      const ahead = (p.x - car.x) * car.dir;
      const playerInWay = Math.abs(p.y - car.y) < 34 && ahead > -20 && ahead < 125;
      const queue = this.cars.some((o) => {
        const gap = (o.x - car.x) * car.dir;
        return o !== car && o.dir === car.dir && gap > 0 && gap < 115;
      });
      const goal = playerInWay || queue ? 0 : car.maxSpeed;
      car.speed += (goal - car.speed) * Math.min(1, dt * 7);
      car.x += car.dir * car.speed * dt;
      if (car.dir === 1 && car.x > w + off) car.x = -off;
      if (car.dir === -1 && car.x < -off) car.x = w + off;
    }
  }

  private updateNpc(n: TokyoNpc, dt: number): void {
    n.heartTimer = Math.max(0, n.heartTimer - dt);
    n.sayTimer = Math.max(0, n.sayTimer - dt);

    if (n.role === "mochi" && this.catFollowing) {
      const p = this.game.player;
      const dx = p.x - n.x;
      const dy = p.y - n.y;
      const d = Math.hypot(dx, dy);
      if (d > 34) {
        // Trot after the player; catch up in a blink if left far behind
        const v = Math.min(d, (d > 90 ? 260 : 170) * dt);
        n.x += (dx / d) * v;
        n.y += (dy / d) * v;
        n.facing = dx < 0 ? "left" : "right";
        this.stepLegs(n, dt);
      }
      return;
    }

    if (n.pauseTimer > 0) {
      n.pauseTimer -= dt;
      if (n.pauseTimer <= 0) {
        const homesick = Math.hypot(n.homeX - n.x, n.homeY - n.y) > 60;
        const a = homesick
          ? Math.atan2(n.homeY - n.y, n.homeX - n.x)
          : Math.random() * Math.PI * 2;
        n.vx = Math.cos(a) * 34;
        n.vy = Math.sin(a) * 34 * (homesick ? 1 : 0.3);
        n.facing = n.vx >= 0 ? "right" : "left";
      }
      return;
    }
    const nx = n.x + n.vx * dt;
    const ny = n.y + n.vy * dt;
    const far = Math.hypot(nx - n.homeX, ny - n.homeY);
    const wandering = far > 90 && far > Math.hypot(n.x - n.homeX, n.y - n.homeY);
    const tx = Math.floor((nx + Math.sign(n.vx) * 9) / TILE_SIZE);
    const ty = Math.floor((ny + Math.sign(n.vy) * 9) / TILE_SIZE);
    if (wandering || isTokyoTileSolid(tx, ty) || Math.random() < 0.006) {
      n.vx = 0;
      n.vy = 0;
      n.pauseTimer = 0.8 + Math.random() * 1.8;
      return;
    }
    n.x = nx;
    n.y = ny;
    this.stepLegs(n, dt);
  }

  private stepLegs(n: TokyoNpc, dt: number): void {
    n.walkTimer += dt;
    if (n.walkTimer > 0.18) {
      n.walkTimer = 0;
      n.walkFrame = (n.walkFrame + 1) % 2;
    }
  }

  private findNearby(): void {
    const p = this.game.player;
    const dist = (x: number, y: number) => Math.hypot(p.x - x, p.y - y);
    let best = REACH;
    this.nearBuilding = null;
    this.nearProp = null;
    this.nearNpc = null;

    for (const b of TOKYO_BUILDINGS) {
      const d = dist(b.doorTx * TILE_SIZE + 16, b.doorTy * TILE_SIZE + 16);
      if (d < best) {
        best = d;
        this.nearBuilding = b;
      }
    }
    for (const prop of TOKYO_PROPS) {
      const d = dist(prop.tx * TILE_SIZE + 16, prop.ty * TILE_SIZE + 16);
      if (prop.type === "portal" && d < 18) {
        this.game.replayTempleNow();
        return;
      }
      if (prop.type !== "telescope" && prop.type !== "vending") continue;
      if (d < best) {
        best = d;
        this.nearBuilding = null;
        this.nearProp = prop;
      }
    }
    for (const n of this.npcs) {
      if (n.role === "mochi" && this.catFollowing) continue;
      const d = dist(n.x, n.y);
      if (d < best) {
        best = d;
        this.nearBuilding = null;
        this.nearProp = null;
        this.nearNpc = n;
      }
    }
  }

  // ==================== RENDER ====================

  public render(ctx: CanvasRenderingContext2D, v: View): void {
    const g = this.game;
    const time = g.time;
    if (this.scope > 0) {
      this.renderScope(ctx, v);
      return;
    }

    if (v.y < SHORE_Y) {
      this.renderScenery(ctx, v);
      drawBay(ctx, time);
    }
    drawTokyoGround(ctx, v, time);
    drawTokyoBuildingLife(ctx, v, time, this.isLit);

    // Everyone and everything standing on the street, back to front
    const p = g.player;
    const size = g.peopleScale;
    const actors: Array<{ y: number; draw: () => void }> = [
      {
        y: p.y + 12,
        draw: () => {
          grown(ctx, p.x, p.y + 12, size, () => {
            g.drawTrail(ctx, true);
            drawPlayer(ctx, p, true, time);
          });
        },
      },
    ];
    for (const n of this.npcs) {
      actors.push({ y: n.y + 12, draw: () => grown(ctx, n.x, n.y + 12, size, () => drawTokyoNpc(ctx, n, time)) });
    }
    for (const c of this.cars) {
      if (c.x > v.x - 100 && c.x < v.x + v.w + 100) {
        actors.push({ y: c.y + 8, draw: () => grown(ctx, c.x, c.y + 8, Math.min(size, 1.25), () => drawTokyoCar(ctx, c)) });
      }
    }
    for (const prop of visibleProps(v)) {
      const base = propBase(prop);
      // Foliage turns see-through while the player is behind it
      const hides =
        prop.type === "sakura" &&
        p.y + 12 < base &&
        p.y > base - 74 &&
        Math.abs(prop.tx * TILE_SIZE + 16 - p.x) < 38;
      actors.push({
        y: base,
        draw: () => {
          ctx.globalAlpha = hides ? 0.45 : 1;
          drawTokyoProp(ctx, prop, time);
          ctx.globalAlpha = 1;
        },
      });
    }
    actors.sort((a, b) => a.y - b.y);
    for (const a of actors) a.draw();

    drawTowerTops(ctx, v);
    drawTokyoLight(ctx, v, time, this.isLit);
    this.renderPetals(ctx, v);
    if (g.scene === "tokyo") this.renderPrompt(ctx);
    for (const n of this.npcs) {
      const inView = n.x > v.x && n.x < v.x + v.w && n.y > v.y && n.y < v.y + v.h + 20;
      if (inView && n.sayTimer > 0 && n.say) drawBubble(ctx, n.x, n.y + 12 - 36 * size, n.say, v, g.labelScale);
    }
  }

  private renderScenery(ctx: CanvasRenderingContext2D, v: View): void {
    const { x: camX, w: viewW } = v;
    const { w } = this.size();
    let progress = Math.max(0, Math.min(1, camX / Math.max(1, w - viewW)));
    // The title keeps its left side clear for the name
    if (this.game.scene === "title") progress = viewW > 480 ? -0.04 : 0.5;
    // With the whole bay in view, Fuji stands between the two towers
    else if (viewW >= w) progress = (0.72 - (FUJI_SPOT - camX) / viewW) / 0.44;
    drawScenery(ctx, {
      camX,
      viewW,
      above: -v.y,
      progress,
      time: this.game.time,
      trainX: this.trainX,
    });
    if (this.game.save.relics.length >= 4) drawFireworks(ctx, camX, viewW, this.game.time);
  }

  private renderScope(ctx: CanvasRenderingContext2D, v: View): void {
    // Two round lenses onto the bay, panning slowly across Fuji
    ctx.fillStyle = "#07040f";
    ctx.fillRect(v.x, v.y, v.w, v.h);
    if (v.h > 900) {
      // Zoomed out to the whole city: keep the lenses at close-up scale
      grown(ctx, v.x, v.y, v.h / 450, () =>
        this.renderScope(ctx, { x: v.x, y: v.y, w: (v.w * 450) / v.h, h: 450 })
      );
      return;
    }
    const r = Math.min(v.w * 0.3, v.h * 0.42);
    const cx = v.x + v.w / 2;
    const cy = v.y + v.h / 2;
    const pan = Math.sin((this.scope / SCOPE_TIME) * Math.PI * 2) * 50;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx - r * 0.62, cy, r, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.62, cy, r, 0, Math.PI * 2);
    ctx.clip();
    const viewW = 460;
    ctx.translate(cx, cy);
    ctx.scale(1.8, 1.8);
    ctx.translate(-(900 + viewW / 2 + pan), -165);
    drawScenery(ctx, {
      camX: 900,
      viewW,
      progress: 0.5,
      time: this.game.time,
      trainX: this.trainX,
    });
    if (this.game.save.relics.length >= 4) drawFireworks(ctx, 900, viewW, this.game.time);
    ctx.restore();
  }

  private renderPetals(ctx: CanvasRenderingContext2D, v: View): void {
    const time = this.game.time;
    ctx.fillStyle = "#ffd3e2";
    for (let i = 0; i < 54; i++) {
      const seed = i * 137.5;
      const sway = Math.sin(time * 1.6 + i) * 12;
      const wx = seed * 7 - time * (16 + (i % 5) * 5) + sway;
      const wy = seed * 3 + time * (18 + (i % 7) * 4);
      const x = v.x + (((wx - v.x) % v.w) + v.w) % v.w;
      const y = v.y + (((wy - v.y) % v.h) + v.h) % v.h;
      ctx.globalAlpha = 0.5 + (i % 4) * 0.12;
      ctx.fillRect(Math.round(x), Math.round(y), i % 3 ? 2 : 3, 2);
    }
    ctx.globalAlpha = 1;
  }

  private renderPrompt(ctx: CanvasRenderingContext2D): void {
    const time = this.game.time;
    const p = this.game.player;
    const size = this.game.peopleScale;
    const drawPrompt = (_: CanvasRenderingContext2D, x: number, y: number, c: string, t: number) =>
      grown(ctx, x, y + 14, this.game.labelScale, () => drawPromptAt(ctx, x, y, c, t));
    if (size > 1 && !this.hasNearby()) {
      // Seen from afar, a small arrow keeps the player easy to spot
      const y = Math.round(p.y - 24 * size + Math.sin(time * 5) * 3);
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = "#1c1530";
        ctx.fillRect(p.x - 18 + i * 4, y - 14 + i * 4, 36 - i * 8, 8);
      }
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = "#fff4e0";
        ctx.fillRect(p.x - 12 + i * 4, y - 11 + i * 4, 24 - i * 8, 4);
      }
    }
    if (this.nearNpc) {
      if (this.nearNpc.sayTimer <= 0) drawPrompt(ctx, this.nearNpc.x, this.nearNpc.y + 12 - 46 * size, "#ffffff", time);
    } else if (this.nearBuilding) {
      const b = this.nearBuilding;
      drawPrompt(ctx, b.doorTx * TILE_SIZE + 16, b.doorTy * TILE_SIZE - 62, b.neonColor, time);
    } else if (this.nearProp) {
      drawPrompt(ctx, this.nearProp.tx * TILE_SIZE + 16, this.nearProp.ty * TILE_SIZE - 32, "#facc15", time);
    }
  }
}

function say(n: TokyoNpc, text: string): void {
  n.say = text;
  n.sayTimer = 4;
}

/** Draw something enlarged about a fixed point, such as a walker's feet. */
function grown(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, draw: () => void): void {
  if (s === 1) {
    draw();
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.translate(-x, -y);
  draw();
  ctx.restore();
}

export function drawBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  view: View,
  scale = 1
): void {
  if (scale !== 1) {
    // The same view, measured in the enlarged units
    const v = {
      x: x + (view.x - x) / scale,
      y: y + (view.y - y) / scale,
      w: view.w / scale,
      h: view.h / scale,
    };
    grown(ctx, x, y, scale, () => drawBubble(ctx, x, y, text, v));
    return;
  }
  const v = view;
  ctx.font = 'bold 10px "Courier New", monospace';
  const words = text.split(" ");
  const lines = [""];
  for (const word of words) {
    const next = `${lines[lines.length - 1]} ${word}`.trim();
    if (ctx.measureText(next).width > 150) lines.push(word);
    else lines[lines.length - 1] = next;
  }
  const w = Math.ceil(Math.max(...lines.map((l) => ctx.measureText(l).width))) + 16;
  const h = lines.length * 13 + 10;
  const bx = Math.round(Math.max(v.x + 4, Math.min(v.x + v.w - w - 4, x - w / 2)));
  const by = Math.round(y - h);
  ctx.fillStyle = "#1c1530";
  ctx.fillRect(bx - 2, by - 2, w + 4, h + 4);
  ctx.fillRect(Math.round(x) - 5, by + h, 10, 7);
  ctx.fillStyle = "#fffaf0";
  ctx.fillRect(bx, by, w, h);
  ctx.fillRect(Math.round(x) - 3, by + h, 6, 5);
  ctx.fillStyle = "#1c1530";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  lines.forEach((l, i) => ctx.fillText(l, bx + w / 2, by + 12 + i * 13));
}
