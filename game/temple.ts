import { PixelGameEngine } from "./engine";
import { TILE_SIZE } from "./maps";
import { createRoom, ROOM_COUNT, TempleRoom } from "./temple-map";
import {
  drawBoulder,
  drawGate,
  drawIdol,
  drawPlayer,
  drawSpikeTile,
  drawSwitchPlate,
  drawTempleFloor,
  drawTempleWall,
  drawTorchSconce,
  drawWormhole,
} from "./sprites";
import { makeCanvas, noise } from "./tokyo-scenery";
import { halo } from "./tokyo-world";
import { SpikeTile } from "./types";

const SPIKE_PERIOD = 2.8;
const SPIKE_WARN = 1.3;
const SPIKE_UP = 1.8;
const SPIKE_DOWN = 2.6;
const SIGHT = 6.5;

const mid = (t: number) => t * TILE_SIZE + TILE_SIZE / 2;

export class TempleScene {
  public room: TempleRoom;
  public roomIndex = 0;
  public relics: string[] = [];

  private game: PixelGameEngine;
  private baked!: HTMLCanvasElement;
  private dark!: HTMLCanvasElement;
  private darkCtx!: CanvasRenderingContext2D;
  private light: number[] = [];
  private torchLight: number[] = [];
  private seen: boolean[] = [];
  private visible: boolean[] = [];
  private visibleKey = "";
  private checkpoint = { x: 0, y: 0 };
  private leaving = false;

  constructor(game: PixelGameEngine) {
    this.game = game;
    this.room = createRoom(0);
  }

  public startRun(): void {
    this.relics = [];
    this.enterRoom(0);
  }

  public enterRoom(index: number): void {
    const room = createRoom(index);
    this.room = room;
    this.roomIndex = index;
    this.leaving = false;
    this.checkpoint = { x: mid(room.start.tx), y: mid(room.start.ty) };
    this.game.placePlayer(this.checkpoint.x, this.checkpoint.y, "down");

    const n = room.cols * room.rows;
    this.light = new Array(n).fill(0);
    this.seen = new Array(n).fill(false);
    this.visibleKey = "";
    [this.dark, this.darkCtx] = makeCanvas(room.cols, room.rows);

    const [baked, ctx] = makeCanvas(room.cols * TILE_SIZE, room.rows * TILE_SIZE);
    for (let ty = 0; ty < room.rows; ty++) {
      for (let tx = 0; tx < room.cols; tx++) {
        if (this.isWall(tx, ty)) {
          drawTempleWall(ctx, tx, ty, ty + 1 < room.rows && !this.isWall(tx, ty + 1), room.palette);
        } else {
          drawTempleFloor(ctx, tx, ty, room.palette);
          // Contact shadow under the wall above
          if (this.isWall(tx, ty - 1)) {
            ctx.fillStyle = "rgba(8,5,18,0.38)";
            ctx.fillRect(tx * TILE_SIZE, ty * TILE_SIZE, TILE_SIZE, 7);
          }
        }
      }
    }
    this.baked = baked;

    this.torchLight = new Array(n).fill(0);
    for (const t of room.torches) {
      const sight = this.castSight(t.tx, t.ty + 1, 4.5);
      sight.forEach((on, i) => {
        if (!on) return;
        const d = Math.hypot((i % room.cols) - t.tx, Math.floor(i / room.cols) - t.ty - 0.5);
        this.torchLight[i] = Math.max(this.torchLight[i], 0.95 - d / 4.6);
      });
    }
    this.game.banner(`${index + 1}/${ROOM_COUNT} ${room.name}`, room.hint);
  }

  // ==================== QUERIES ====================

  public size(): { w: number; h: number } {
    return { w: this.room.cols * TILE_SIZE, h: this.room.rows * TILE_SIZE };
  }

  private isWall(tx: number, ty: number): boolean {
    if (tx < 0 || ty < 0 || tx >= this.room.cols || ty >= this.room.rows) return true;
    return this.room.walls[ty * this.room.cols + tx];
  }

  public isSolid(tx: number, ty: number): boolean {
    if (this.isWall(tx, ty)) return true;
    return this.room.gates.some((g) => !g.open && g.tx === tx && g.ty === ty);
  }

  /** Taps only route through places the explorer has already seen. */
  public isUnknown(tx: number, ty: number): boolean {
    return this.isSolid(tx, ty) || !this.seen[ty * this.room.cols + tx];
  }

  private spikeCycle(s: SpikeTile): number {
    return (this.game.time + s.phaseOffset) % SPIKE_PERIOD;
  }

  /** Tap-to-move waits politely in front of spikes that are about to rise. */
  public mayStep(x: number, y: number): boolean {
    const tx = Math.floor(x / TILE_SIZE);
    const ty = Math.floor(y / TILE_SIZE);
    const p = this.game.player;
    if (Math.floor(p.x / TILE_SIZE) === tx && Math.floor(p.y / TILE_SIZE) === ty) return true;
    const s = this.room.spikes.find((k) => k.tx === tx && k.ty === ty);
    if (!s) return true;
    const c = this.spikeCycle(s);
    return c < SPIKE_UP - 0.6 || c >= SPIKE_DOWN;
  }

  /** Which tiles can be seen from a tile, by marching a ray to each one. */
  private castSight(fx: number, fy: number, radius: number): boolean[] {
    const { cols, rows } = this.room;
    const out: boolean[] = new Array(cols * rows).fill(false);
    for (let ty = 0; ty < rows; ty++) {
      for (let tx = 0; tx < cols; tx++) {
        const d = Math.hypot(tx - fx, ty - fy);
        if (d > radius) continue;
        const steps = Math.ceil(d * 4);
        let clear = true;
        for (let i = 1; i < steps && clear; i++) {
          const x = Math.round(fx + ((tx - fx) * i) / steps);
          const y = Math.round(fy + ((ty - fy) * i) / steps);
          if ((x !== tx || y !== ty) && this.isSolid(x, y)) clear = false;
        }
        out[ty * cols + tx] = clear;
      }
    }
    return out;
  }

  // ==================== UPDATE ====================

  private updateLight(dt: number): void {
    const { cols } = this.room;
    const p = this.game.player;
    const ptx = Math.floor(p.x / TILE_SIZE);
    const pty = Math.floor(p.y / TILE_SIZE);
    const key = `${ptx},${pty},${this.room.gates.map((g) => g.open).join()}`;
    if (key !== this.visibleKey) {
      this.visibleKey = key;
      this.visible = this.castSight(ptx, pty, SIGHT);
      this.visible.forEach((on, i) => {
        if (on) this.seen[i] = true;
      });
    }
    const ease = Math.min(1, dt * 9);
    for (let i = 0; i < this.light.length; i++) {
      const tx = i % cols;
      const ty = Math.floor(i / cols);
      const d = Math.hypot(mid(tx) - p.x, mid(ty) - p.y) / TILE_SIZE;
      const own = this.visible[i] ? Math.min(1, 1.3 - d / SIGHT) : 0;
      const goal = Math.max(own, this.torchLight[i], this.seen[i] ? 0.36 : 0.05);
      this.light[i] += (goal - this.light[i]) * ease;
    }
  }

  public update(dt: number): void {
    const g = this.game;
    const p = g.player;
    const room = this.room;
    this.updateLight(dt);
    if (g.isDying() || this.leaving) return;

    const ptx = Math.floor(p.x / TILE_SIZE);
    const pty = Math.floor(p.y / TILE_SIZE);

    for (const idol of room.idols) {
      if (idol.collected) continue;
      const x = mid(idol.tx);
      const y = mid(idol.ty);
      if (Math.hypot(p.x - x, p.y - y) < 20) {
        idol.collected = true;
        this.relics.push(idol.id);
        g.keepRelic(idol.id);
        g.audio.playIdol();
        g.freeze(0.08);
        g.spawnBurst(x, y, idol.color, 34);
        g.spawnPop(x, y - 18, idol.name, idol.color);
      }
    }

    for (const sw of room.switches) {
      if (sw.pressed || Math.hypot(p.x - mid(sw.tx), p.y - mid(sw.ty)) > 18) continue;
      sw.pressed = true;
      this.checkpoint = { x: mid(sw.tx), y: mid(sw.ty) };
      g.audio.playSwitch();
      g.shake(0.4, 4);
      g.spawnBurst(mid(sw.tx), mid(sw.ty), "#22d3ee", 24);
      for (const gate of room.gates) {
        if (gate.gateId !== sw.gateId) continue;
        gate.open = true;
        this.seen[gate.ty * room.cols + gate.tx] = true;
        // Show the player what they just opened
        g.lookAt(mid(gate.tx), mid(gate.ty), 1.5);
        g.spawnBurst(mid(gate.tx), mid(gate.ty), "#22d3ee", 26);
      }
    }
    for (const gate of room.gates) {
      if (gate.open) gate.openProgress = Math.min(1, gate.openProgress + dt * 1.1);
    }

    if (p.invulnTimer <= 0 && p.dashTimer <= 0) {
      const hit = room.spikes.some((s) => {
        const c = this.spikeCycle(s);
        return s.tx === ptx && s.ty === pty && c >= SPIKE_UP && c < SPIKE_DOWN;
      });
      if (hit) {
        this.die();
        return;
      }
    }

    this.updateBoulder(dt, ptx, pty);

    if (Math.hypot(p.x - mid(room.exit.tx), p.y - mid(room.exit.ty)) < 20) {
      this.leaving = true;
      if (this.roomIndex + 1 < ROOM_COUNT) {
        g.audio.playStairs();
        g.fadeTo(() => this.enterRoom(this.roomIndex + 1));
      } else {
        g.finishRun();
      }
    }
  }

  private updateBoulder(dt: number, ptx: number, pty: number): void {
    const b = this.room.boulder;
    const g = this.game;
    const p = g.player;
    if (!b) return;

    if (!b.active && b.warning <= 0 && b.leg === 0 && ptx === b.triggerTx && pty === b.triggerTy) {
      b.warning = 0.9;
      g.audio.playBoulderRumble();
      g.shake(0.9, 3);
      g.spawnPop(p.x, p.y - 20, "RUN!", "#ffb347");
    }
    if (b.warning > 0) {
      b.warning -= dt;
      g.spawnDust(b.x + (Math.random() - 0.5) * 30, b.y - 14);
      if (b.warning <= 0) {
        b.active = true;
        b.leg = 1;
        g.audio.playCrash();
        g.shake(0.35, 7);
        g.spawnBurst(b.x, b.y, "#d6b08c", 26);
      }
    }
    if (!b.active) return;

    const goal = b.route[b.leg];
    const dx = goal.x - b.x;
    const dy = goal.y - b.y;
    const dist = Math.hypot(dx, dy);
    const step = b.speed * dt;
    b.rotation += (dx < 0 ? -1 : 1) * 7 * dt;
    if (dist <= step) {
      b.x = goal.x;
      b.y = goal.y;
      b.leg++;
      g.shake(0.18, 3);
      if (b.leg >= b.route.length) {
        b.active = false;
        g.audio.playCrash();
        g.shake(0.5, 8);
        g.spawnBurst(b.x, b.y, "#d6b08c", 40);
        return;
      }
    } else {
      b.x += (dx / dist) * step;
      b.y += (dy / dist) * step;
      if (Math.random() < 0.5) g.spawnDust(b.x, b.y + 10);
    }
    if (
      p.invulnTimer <= 0 &&
      p.dashTimer <= 0 &&
      Math.hypot(p.x - b.x, p.y - b.y) < b.radius + 7
    ) {
      this.die();
    }
  }

  private die(): void {
    this.game.killPlayer(() => {
      const b = this.room.boulder;
      if (b) {
        b.active = false;
        b.warning = 0;
        b.leg = 0;
        b.x = b.route[0].x;
        b.y = b.route[0].y;
      }
      this.game.placePlayer(this.checkpoint.x, this.checkpoint.y, "down");
      this.game.player.invulnTimer = 1.2;
    });
  }

  // ==================== RENDER ====================

  public render(ctx: CanvasRenderingContext2D): void {
    const g = this.game;
    const room = this.room;
    const time = g.time;
    ctx.drawImage(this.baked, 0, 0);

    for (const s of room.spikes) {
      const c = this.spikeCycle(s);
      drawSpikeTile(ctx, s.tx, s.ty, c >= SPIKE_UP && c < SPIKE_DOWN, c >= SPIKE_WARN && c < SPIKE_UP);
    }
    for (const sw of room.switches) drawSwitchPlate(ctx, sw, time);
    for (const gate of room.gates) drawGate(ctx, gate);
    if (this.roomIndex + 1 < ROOM_COUNT) this.drawStairs(ctx);
    else drawWormhole(ctx, room.exit.tx, room.exit.ty, time, false);
    for (const idol of room.idols) drawIdol(ctx, idol, time);
    for (const t of room.torches) drawTorchSconce(ctx, t.tx, t.ty, time, t.phase);
    if (room.boulder) {
      if (room.boulder.warning > 0) {
        ctx.fillStyle = "rgba(0,0,0,0.5)";
        const r = 16 * (1 - room.boulder.warning / 0.9);
        ctx.fillRect(room.boulder.x - r, room.boulder.y - r / 2, r * 2, r);
      }
      drawBoulder(ctx, room.boulder);
    }
    g.drawTrail(ctx, false);
    if (!g.isDying()) drawPlayer(ctx, g.player, false, time);

    this.renderDarkness(ctx);
    this.renderGlow(ctx);
  }

  private drawStairs(ctx: CanvasRenderingContext2D): void {
    const x = this.room.exit.tx * TILE_SIZE;
    const y = this.room.exit.ty * TILE_SIZE;
    ctx.fillStyle = "#0b0814";
    ctx.fillRect(x + 2, y + 2, 28, 28);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = ["#e0c49a", "#b0957a", "#806a62", "#564754", "#33293f"][i];
      ctx.fillRect(x + 4, y + 24 - i * 5, 24, 3);
    }
  }

  private renderDarkness(ctx: CanvasRenderingContext2D): void {
    const { cols, rows } = this.room;
    const img = this.darkCtx.createImageData(cols, rows);
    const flicker = Math.sin(this.game.time * 11) * 0.02;
    for (let i = 0; i < this.light.length; i++) {
      img.data[i * 4] = 9;
      img.data[i * 4 + 1] = 6;
      img.data[i * 4 + 2] = 24;
      img.data[i * 4 + 3] = Math.max(0, Math.min(1, 1 - this.light[i] + flicker)) * 255;
    }
    this.darkCtx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.dark, 0, 0, cols * TILE_SIZE, rows * TILE_SIZE);
    ctx.imageSmoothingEnabled = false;
  }

  private renderGlow(ctx: CanvasRenderingContext2D): void {
    const time = this.game.time;
    const p = this.game.player;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.imageSmoothingEnabled = true;
    for (const t of this.room.torches) {
      const f = Math.sin(time * 9 + t.phase) * 4;
      halo(ctx, mid(t.tx), mid(t.ty), 92 + f, "#ff8a3c", 0.42);
      halo(ctx, mid(t.tx), mid(t.ty), 26, "#ffe08a", 0.6);
    }
    halo(ctx, p.x, p.y, 118 + Math.sin(time * 12) * 4, "#ff9d4d", 0.34);
    for (const idol of this.room.idols) {
      if (!idol.collected && this.seen[idol.ty * this.room.cols + idol.tx]) {
        halo(ctx, mid(idol.tx), mid(idol.ty), 40, idol.color, 0.5);
      }
    }
    // Fireflies and floating embers
    const { w, h } = this.size();
    ctx.globalAlpha = 1;
    for (let i = 0; i < 26; i++) {
      const x = (noise(i, 3) * w + Math.sin(time * 0.5 + i) * 26 + time * 3) % w;
      const y = noise(i, 4) * h + Math.cos(time * 0.7 + i * 2) * 18;
      ctx.globalAlpha = Math.max(0, Math.sin(time * 1.8 + i * 1.9)) * 0.8;
      ctx.fillStyle = this.roomIndex === 2 ? "#ff9a5c" : "#d9ff8a";
      ctx.fillRect(Math.round(x), Math.round(y), 2, 2);
    }
    ctx.restore();
  }
}
