import { RetroAudio } from "./audio";
import { TILE_SIZE } from "./maps";
import { findPath } from "./path";
import { loadSave, SaveData, writeSave } from "./save";
import { drawPlayer, drawRelicIcon } from "./sprites";
import { TempleScene } from "./temple";
import { RELIC_IDS } from "./temple-map";
import { TokyoScene } from "./tokyo";
import { TOKYO_SPAWN } from "./tokyo-map";
import { View } from "./tokyo-world";
import {
  Direction,
  FloatingPop,
  GameCallbacks,
  Particle,
  PlayerState,
  SceneId,
} from "./types";

const TEMPLE_SPEED = 132;
const CITY_SPEED = 180;
const PLAYER_RADIUS = 10;
const DASH_TIME = 0.17;
const DASH_SPEED = 400;
const DASH_COOLDOWN = 0.65;
const WARP_TIME = 2.4;
const DEATH_TIME = 0.7;
const FADE_TIME = 0.32;

const MOVE_KEYS = ["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"];

export class PixelGameEngine {
  public audio = new RetroAudio();
  public player: PlayerState;
  public save: SaveData;
  public scene: SceneId = "temple";
  public time = 0;
  /** Seen from afar, people and labels are drawn larger so they stay readable. */
  public peopleScale = 1;
  public labelScale = 1;

  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: GameCallbacks;
  private temple: TempleScene;
  private tokyo: TokyoScene;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private paused = false;
  private calm = false;
  private touch = false;

  // Camera
  private dpr = 1;
  private zoom = 2;
  private cssW = 1280;
  private cssH = 720;
  private pixelRatio = 1;
  private whole = false; // the entire scene is on screen, camera fixed
  private camX = 0;
  private camY = 0;
  private focus: { x: number; y: number; time: number } | null = null;
  private shakeTime = 0;
  private shakePower = 0;

  // Input
  private keys: Record<string, boolean> = {};
  private stick = { x: 0, y: 0 };

  // Moments
  private freezeTime = 0;
  private deathTime = 0;
  private onDeath: (() => void) | null = null;
  private fade = 0;
  private fadeDir = 0;
  private onFade: (() => void) | null = null;

  // Wormhole
  private warpTimer = 0;
  private warpTarget: "tokyo" | "temple" = "tokyo";
  private warpStars: Array<{ angle: number; dist: number; speed: number; color: string }> = [];

  // Effects
  private particles: Particle[] = [];
  private pops: FloatingPop[] = [];
  private trail: Array<{ x: number; y: number; life: number; facing: Direction }> = [];

  // Run + HUD
  private runTime = 0;
  private runStarted = false; // the clock waits for the first step
  private hintAlpha = 0;
  private runResult: { time: number; record: boolean } | null = null;
  private bannerText = "";
  private bannerSub = "";
  private bannerTime = 0;
  private lastHudKey = "";

  constructor(canvas: HTMLCanvasElement, callbacks: GameCallbacks) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not initialize 2D canvas context");
    this.ctx = ctx;
    this.callbacks = callbacks;
    this.save = loadSave();
    this.calm = Boolean(
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
    this.touch = Boolean(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
    this.player = {
      x: 0,
      y: 0,
      facing: "up",
      walkFrame: 0,
      walkTimer: 0,
      moving: false,
      invulnTimer: 0,
      path: [],
      dashTimer: 0,
      dashCooldown: 0,
      dashX: 0,
      dashY: 0,
    };
    this.temple = new TempleScene(this);
    this.tokyo = new TokyoScene(this);

    const colors = ["#22d3ee", "#f472b6", "#fde047", "#ffffff", "#a855f7"];
    for (let i = 0; i < 110; i++) {
      this.warpStars.push({
        angle: Math.random() * Math.PI * 2,
        dist: Math.random(),
        speed: 0.55 + Math.random() * 1.2,
        color: colors[i % colors.length],
      });
    }

    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleKeyUp = this.handleKeyUp.bind(this);
    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handleBlur = this.handleBlur.bind(this);
    this.handleVisibility = this.handleVisibility.bind(this);
    this.loop = this.loop.bind(this);
  }

  // ==================== LIFECYCLE ====================

  public start(): void {
    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
    window.addEventListener("blur", this.handleBlur);
    document.addEventListener("visibilitychange", this.handleVisibility);
    this.canvas.addEventListener("pointerdown", this.handlePointerDown);
    this.lastTimestamp = performance.now();
    // Newcomers wake up in the maze; Tokyo is theirs to find
    if (this.save.seenTokyo) this.openTokyo();
    else this.openTemple();
    this.emitHud();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public destroy(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    window.removeEventListener("keydown", this.handleKeyDown);
    window.removeEventListener("keyup", this.handleKeyUp);
    window.removeEventListener("blur", this.handleBlur);
    document.removeEventListener("visibilitychange", this.handleVisibility);
    this.canvas.removeEventListener("pointerdown", this.handlePointerDown);
    this.audio.destroy();
  }

  public resize(width: number, height: number, dpr: number): void {
    this.cssW = Math.max(320, width);
    this.cssH = Math.max(240, height);
    this.pixelRatio = Math.max(1, Math.min(3, dpr || 1));
    this.snapCamera();
  }

  /**
   * Desktop screens show the whole maze, or the whole waterfront, at once.
   * Phones keep a close camera that follows along.
   */
  private layout(): void {
    const { cssW, cssH, pixelRatio } = this;
    this.whole =
      cssW >= 900 &&
      cssH >= 480 &&
      cssW > cssH &&
      this.scene !== "wormhole";

    let width = Math.floor(cssW * pixelRatio);
    let height = Math.floor(cssH * pixelRatio);
    this.peopleScale = 1;
    this.labelScale = 1;
    if (this.whole) {
      const world = this.worldSize();
      const fit = Math.min(cssW / world.w, (cssH - this.hudMargin()) / world.h);
      // Draw at a whole-number zoom, then let the browser scale the picture
      // to fit. Rounding up stays sharp; huge canvases round down instead.
      const exact = fit * pixelRatio;
      let zoom = Math.max(1, Math.ceil(exact - 0.12));
      if (zoom > 1 && ((cssW * cssH) / (fit * fit)) * zoom * zoom > 9e6) zoom--;
      this.zoom = zoom;
      width = Math.round((cssW / fit) * zoom);
      height = Math.round((cssH / fit) * zoom);
      if (this.scene === "tokyo") this.peopleScale = 1.25;
      this.labelScale = Math.max(1, 1.35 / fit);
    } else {
      // Whole-number zoom keeps every art pixel the same size on screen
      const fit = Math.min(width / (height > width ? 304 : 640), height / 368);
      this.zoom = Math.max(1, Math.round(fit));
    }
    this.dpr = width / cssW;
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
      this.canvas.style.imageRendering = this.whole ? "auto" : "pixelated";
    }
  }

  /** Space kept clear above the maze for the buttons, in CSS pixels. */
  private hudMargin(): number {
    return this.scene === "temple" ? 48 : 0;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) this.releaseInput();
  }

  // ==================== SCENE FLOW ====================

  public warpToTokyoNow(): void {
    this.audio.unlock();
    if (this.scene !== "temple" || this.fadeDir !== 0) return;
    this.runResult = null;
    this.startWormhole("tokyo");
  }

  public replayTempleNow(): void {
    this.audio.unlock();
    if (this.scene !== "tokyo") return;
    this.startWormhole("temple");
  }

  public finishRun(): void {
    const record = this.save.best === null || this.runTime < this.save.best;
    if (record) {
      this.save.best = this.runTime;
      writeSave(this.save);
    }
    this.runResult = { time: this.runTime, record };
    this.startWormhole("tokyo");
  }

  private openTemple(): void {
    this.scene = "temple";
    this.runTime = 0;
    this.runStarted = false;
    this.audio.setScene("temple");
    this.temple.startRun();
    this.snapCamera();
  }

  private openTokyo(): void {
    this.scene = "tokyo";
    this.placePlayer(TOKYO_SPAWN.tx * TILE_SIZE + 16, TOKYO_SPAWN.ty * TILE_SIZE + 16, "up");
    this.audio.setScene("tokyo");
    this.snapCamera();
  }

  private startWormhole(target: "tokyo" | "temple"): void {
    this.scene = "wormhole";
    this.warpTarget = target;
    this.warpTimer = 0;
    this.focus = null;
    this.deathTime = 0;
    this.player.path = [];
    this.particles = [];
    this.pops = [];
    this.bannerTime = 0;
    this.audio.setScene("wormhole");
    this.audio.playWarp();
  }

  private finishWormhole(): void {
    if (this.warpTarget === "temple") {
      this.openTemple();
      return;
    }
    this.openTokyo();
    this.save.seenTokyo = true;
    writeSave(this.save);
    this.spawnBurst(this.player.x, this.player.y, "#22d3ee", 26);
    this.spawnBurst(this.player.x, this.player.y, "#f472b6", 22);
    this.audio.playTokyoArrive();
    if (this.runResult) {
      const { time, record } = this.runResult;
      const m = Math.floor(time / 60);
      const s = Math.floor(time % 60);
      this.banner(
        record ? "NEW BEST TIME" : "TEMPLE CLEARED",
        `${m}:${s < 10 ? "0" : ""}${s}  -  ${this.temple.relics.length}/${RELIC_IDS.length} relics`
      );
      this.runResult = null;
    }
  }

  // ==================== SERVICES FOR SCENES ====================

  public placePlayer(x: number, y: number, facing: Direction): void {
    this.player.x = x;
    this.player.y = y;
    this.player.facing = facing;
    this.player.path = [];
    this.player.dashTimer = 0;
    this.trail = [];
  }

  private banner(title: string, sub: string): void {
    this.bannerText = title;
    this.bannerSub = sub;
    this.bannerTime = 4;
  }

  public freeze(seconds: number): void {
    this.freezeTime = seconds;
  }

  public shake(seconds: number, power: number): void {
    this.shakeTime = seconds;
    this.shakePower = this.calm ? 0 : power;
  }

  public lookAt(x: number, y: number, seconds: number): void {
    // No need to hold the player while the camera travels if all is in view
    this.focus = { x, y, time: this.whole ? 0.5 : seconds };
    this.player.path = [];
  }

  public fadeTo(then: () => void): void {
    if (this.fadeDir !== 0) return;
    this.fadeDir = 1;
    this.onFade = then;
  }

  public isDying(): boolean {
    return this.deathTime > 0;
  }

  public killPlayer(respawn: () => void): void {
    if (this.isDying()) return;
    this.deathTime = DEATH_TIME;
    this.onDeath = respawn;
    this.player.path = [];
    this.freeze(0.09);
    this.shake(0.35, 6);
    this.audio.playBump();
    this.spawnBurst(this.player.x, this.player.y, "#ffd98a", 22);
    this.spawnBurst(this.player.x, this.player.y, "#ff5d5d", 14);
  }

  public keepRelic(id: string): void {
    if (this.save.relics.includes(id)) return;
    this.save.relics.push(id);
    writeSave(this.save);
  }

  public keepCat(): void {
    this.save.catHome = true;
    writeSave(this.save);
  }

  public viewWidth(): number {
    return this.canvas.width / this.zoom;
  }

  public spawnBurst(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 25 + Math.random() * 95;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: 0.4 + Math.random() * 0.4,
        maxLife: 0.8,
        color,
        size: Math.random() > 0.4 ? 4 : 2,
      });
    }
  }

  public spawnDust(x: number, y: number): void {
    this.particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 24,
      vy: 6 + Math.random() * 26,
      life: 0.45,
      maxLife: 0.45,
      color: "#c9ab8e",
      size: 3,
    });
  }

  public spawnPop(x: number, y: number, text: string, color: string): void {
    this.pops.push({ x, y, text, color, life: 1.7, maxLife: 1.7 });
  }

  // ==================== INPUT ====================

  /** Analog stick, each axis -1..1. */
  public setStick(x: number, y: number): void {
    this.audio.unlock();
    this.stick = { x, y };
    if (x !== 0 || y !== 0) this.player.path = [];
  }

  /** The one action button: interact when something is close, dash otherwise. */
  public act(): void {
    this.audio.unlock();
    if (this.paused || this.fadeDir !== 0) return;
    if (this.scene === "tokyo" && this.tokyo.hasNearby()) this.tokyo.interact();
    else this.dash();
  }

  public dash(): void {
    const p = this.player;
    if (this.scene !== "temple" && this.scene !== "tokyo") return;
    if (this.paused || p.dashCooldown > 0 || !this.canControl()) return;
    let { x, y } = this.moveInput();
    if (x === 0 && y === 0) {
      x = p.facing === "left" ? -1 : p.facing === "right" ? 1 : 0;
      y = p.facing === "up" ? -1 : p.facing === "down" ? 1 : 0;
    }
    const len = Math.hypot(x, y);
    p.dashX = x / len;
    p.dashY = y / len;
    p.dashTimer = DASH_TIME;
    p.dashCooldown = DASH_COOLDOWN;
    p.path = [];
    this.audio.playDash();
  }

  private canControl(): boolean {
    return (
      !this.focus &&
      !this.isDying() &&
      this.fadeDir === 0 &&
      !(this.scene === "tokyo" && this.tokyo.inScope())
    );
  }

  private releaseInput(): void {
    this.keys = {};
    this.stick = { x: 0, y: 0 };
    this.player.path = [];
  }

  private handleBlur(): void {
    this.releaseInput();
  }

  private handleVisibility(): void {
    this.audio.setSuspended(document.hidden);
    if (document.hidden) this.releaseInput();
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (this.paused || e.metaKey || e.ctrlKey || e.altKey) return;
    this.audio.unlock();
    // Let focused buttons and links keep their own keys
    const el = e.target as HTMLElement | null;
    const onControl = Boolean(el && el.closest && el.closest("button, a"));
    const k = e.key.toLowerCase();
    if (onControl && (k === " " || k === "enter" || k === "tab")) return;
    if (MOVE_KEYS.includes(k) || k === " ") e.preventDefault();
    this.keys[k] = true;
    if (MOVE_KEYS.includes(k)) this.player.path = [];
    if (e.repeat) return;
    if (k === "shift") this.dash();
    else if (k === " " || k === "e" || k === "enter") this.act();
    else if (k === "escape") this.tokyo.closeScope();
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys[e.key.toLowerCase()] = false;
  }

  private handlePointerDown(e: PointerEvent): void {
    this.audio.unlock();
    if (this.paused || this.scene === "wormhole") return;
    if (this.scene === "tokyo" && this.tokyo.inScope()) {
      this.tokyo.closeScope();
      return;
    }
    if (!this.canControl()) return;
    const rect = this.canvas.getBoundingClientRect();
    const wx = ((e.clientX - rect.left) / rect.width) * this.viewWidth() + this.camX;
    const wy =
      ((e.clientY - rect.top) / rect.height) * (this.canvas.height / this.zoom) + this.camY;
    let tx = Math.floor(wx / TILE_SIZE);
    let ty = Math.floor(wy / TILE_SIZE);
    const p = this.player;

    if (this.scene === "tokyo") {
      const b = this.tokyo.buildingAt(wx, wy);
      if (b) {
        tx = b.doorTx;
        ty = b.doorTy;
        if (Math.hypot(p.x - (tx * TILE_SIZE + 16), p.y - (ty * TILE_SIZE + 16)) < 44) {
          this.tokyo.knock(b);
          return;
        }
      } else if (this.tokyo.hasNearby() && Math.hypot(wx - p.x, wy - p.y) < 56) {
        this.tokyo.interact();
        return;
      }
    }
    this.walkTo(tx, ty);
  }

  private walkTo(tx: number, ty: number): void {
    const p = this.player;
    const solid = (x: number, y: number) =>
      this.scene === "temple" ? this.temple.isUnknown(x, y) : this.isSolid(x, y);
    const path = findPath(
      solid,
      this.worldSize().w / TILE_SIZE,
      Math.floor(p.x / TILE_SIZE),
      Math.floor(p.y / TILE_SIZE),
      tx,
      ty
    );
    // Skip re-centring on the current tile when the first step is a clear line
    if (path.length > 1 && !this.blockedBetween(path[1])) path.shift();
    p.path = path;
  }

  private blockedBetween(to: { x: number; y: number }): boolean {
    const p = this.player;
    for (let i = 1; i <= 6; i++) {
      if (this.collidesAt(p.x + ((to.x - p.x) * i) / 6, p.y + ((to.y - p.y) * i) / 6)) return true;
    }
    return false;
  }

  // ==================== UPDATE ====================

  private loop(timestamp: number): void {
    const dt = Math.min(0.05, (timestamp - this.lastTimestamp) / 1000);
    this.lastTimestamp = timestamp;
    if (this.freezeTime > 0) this.freezeTime -= dt;
    else if (!this.paused) this.update(dt);
    this.render();
    this.emitHud();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private update(dt: number): void {
    this.time += dt;
    this.shakeTime = Math.max(0, this.shakeTime - dt);
    this.bannerTime = Math.max(0, this.bannerTime - dt);
    this.updateFade(dt);
    this.updateEffects(dt);
    const lost = this.scene === "temple" && !this.runStarted && !this.save.seenTokyo && !this.touch;
    this.hintAlpha = Math.max(0, Math.min(1, this.hintAlpha + (lost ? dt : -dt * 3)));

    if (this.scene === "wormhole") {
      this.warpTimer += dt;
      for (const s of this.warpStars) {
        s.dist += s.speed * dt * (1.25 + this.warpTimer * 0.95);
        if (s.dist > 1.35) {
          s.dist = 0.04;
          s.angle = Math.random() * Math.PI * 2;
        }
      }
      if (this.warpTimer >= WARP_TIME) this.finishWormhole();
      return;
    }

    if (this.focus) {
      this.focus.time -= dt;
      if (this.focus.time <= 0) this.focus = null;
    }
    if (this.deathTime > 0) {
      this.deathTime -= dt;
      if (this.deathTime <= 0 && this.onDeath) this.onDeath();
    }

    this.updatePlayer(dt);
    if (this.scene === "temple") {
      if (this.player.moving) this.runStarted = true;
      if (this.runStarted) this.runTime += dt;
      this.temple.update(dt);
    } else if (this.scene === "tokyo") this.tokyo.update(dt);
    this.updateCamera(dt);
  }

  private updateFade(dt: number): void {
    if (this.fadeDir === 0) return;
    this.fade += (this.fadeDir * dt) / FADE_TIME;
    if (this.fade >= 1) {
      this.fade = 1;
      this.fadeDir = -1;
      const then = this.onFade;
      this.onFade = null;
      if (then) then();
    } else if (this.fade <= 0) {
      this.fade = 0;
      this.fadeDir = 0;
    }
  }

  private moveInput(): { x: number; y: number } {
    const k = this.keys;
    let x = this.stick.x;
    let y = this.stick.y;
    if (k.arrowleft || k.a) x -= 1;
    if (k.arrowright || k.d) x += 1;
    if (k.arrowup || k.w) y -= 1;
    if (k.arrowdown || k.s) y += 1;
    const len = Math.hypot(x, y);
    return len > 1 ? { x: x / len, y: y / len } : { x, y };
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.moving = false;
    if (!this.canControl()) {
      p.dashTimer = 0;
      return;
    }

    if (p.dashTimer > 0) {
      p.dashTimer = Math.max(0, p.dashTimer - dt);
      this.trail.push({ x: p.x, y: p.y, life: 0.25, facing: p.facing });
      this.move(p.dashX * DASH_SPEED * dt, p.dashY * DASH_SPEED * dt);
      p.moving = true;
      return;
    }

    let { x: dx, y: dy } = this.moveInput();
    let limit = Infinity;
    if (dx === 0 && dy === 0 && p.path.length > 0) {
      const next = p.path[0];
      const tx = next.x - p.x;
      const ty = next.y - p.y;
      const dist = Math.hypot(tx, ty);
      if (dist < 3) {
        p.path.shift();
        if (p.path.length === 0) return;
      } else if (this.scene === "temple" && !this.temple.mayStep(next.x, next.y)) {
        return;
      } else {
        dx = tx / dist;
        dy = ty / dist;
        limit = dist;
      }
    }
    if (dx === 0 && dy === 0) {
      p.walkFrame = 0;
      return;
    }

    if (Math.abs(dx) >= Math.abs(dy)) p.facing = dx > 0 ? "right" : "left";
    else p.facing = dy > 0 ? "down" : "up";
    const speed = this.scene === "tokyo" ? CITY_SPEED : TEMPLE_SPEED;
    const step = Math.min(speed * dt, limit);
    const moved = this.move(dx * step, dy * step);
    if (!moved && p.path.length > 0) p.path = [];

    p.moving = true;
    p.walkTimer += dt;
    if (p.walkTimer >= 0.13) {
      p.walkTimer = 0;
      p.walkFrame = (p.walkFrame + 1) % 4;
      if (this.scene === "temple" && p.walkFrame % 2 === 0) this.spawnDust(p.x, p.y + 10);
    }
    this.audio.playStep(this.scene !== "temple");
  }

  /** Slide along walls, and ease around corners when nearly lined up. */
  private move(sx: number, sy: number): boolean {
    const p = this.player;
    const x0 = p.x;
    const y0 = p.y;
    const centre = (v: number) => Math.floor(v / TILE_SIZE) * TILE_SIZE + TILE_SIZE / 2;
    const nudge = (v: number, by: number) =>
      Math.sign(centre(v) - v) * Math.min(Math.abs(by), Math.abs(centre(v) - v));

    if (!this.collidesAt(p.x + sx, p.y)) p.x += sx;
    else if (Math.abs(sx) > Math.abs(sy) * 2) {
      const n = nudge(p.y, sx);
      if (!this.collidesAt(p.x, p.y + n)) p.y += n;
    }
    if (!this.collidesAt(p.x, p.y + sy)) p.y += sy;
    else if (Math.abs(sy) > Math.abs(sx) * 2) {
      const n = nudge(p.x, sy);
      if (!this.collidesAt(p.x + n, p.y)) p.x += n;
    }
    return Math.hypot(p.x - x0, p.y - y0) > 0.01;
  }

  private collidesAt(x: number, y: number): boolean {
    const r = PLAYER_RADIUS;
    for (const px of [x - r, x + r]) {
      for (const py of [y - r, y + r]) {
        if (this.isSolid(Math.floor(px / TILE_SIZE), Math.floor(py / TILE_SIZE))) return true;
      }
    }
    return false;
  }

  private isSolid(tx: number, ty: number): boolean {
    if (this.scene === "temple") return this.temple.isSolid(tx, ty);
    return this.tokyo.isSolid(tx, ty);
  }

  private updateEffects(dt: number): void {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const p of this.pops) {
      p.y -= 16 * dt;
      p.life -= dt;
    }
    this.pops = this.pops.filter((p) => p.life > 0);
    for (const t of this.trail) t.life -= dt;
    this.trail = this.trail.filter((t) => t.life > 0);
  }

  // ==================== CAMERA ====================

  private worldSize(): { w: number; h: number } {
    if (this.scene === "temple") return this.temple.size();
    return this.tokyo.size();
  }

  private cameraGoal(): { x: number; y: number } {
    const { w, h } = this.worldSize();
    const vw = this.viewWidth();
    const vh = this.canvas.height / this.zoom;
    if (this.whole) {
      const top = (this.hudMargin() * this.dpr) / this.zoom;
      // Tokyo stands on the bottom edge: a taller screen shows more sky
      return { x: (w - vw) / 2, y: this.scene === "tokyo" ? h - vh : (h - vh - top) / 2 };
    }
    const at = this.focus || this.player;
    let y = at.y;
    if (this.scene === "tokyo") {
      // On the promenade the camera tilts up toward Fuji
      const k = Math.max(0, Math.min(1, (18 * TILE_SIZE - at.y) / (4 * TILE_SIZE)));
      y -= vh * 0.34 * k;
    }
    const clamp = (v: number, size: number, view: number) =>
      size <= view ? (size - view) / 2 : Math.max(0, Math.min(size - view, v - view / 2));
    return { x: clamp(at.x, w, vw), y: clamp(y, h, vh) };
  }

  private snapCamera(): void {
    this.layout();
    const goal = this.cameraGoal();
    this.camX = goal.x;
    this.camY = goal.y;
  }

  private updateCamera(dt: number): void {
    if (this.whole) {
      this.snapCamera();
      return;
    }
    const goal = this.cameraGoal();
    const t = 1 - Math.exp(-dt * (this.focus ? 5 : 7));
    this.camX += (goal.x - this.camX) * t;
    this.camY += (goal.y - this.camY) * t;
  }

  // ==================== RENDER ====================

  private emitHud(): void {
    const nearby = this.scene === "tokyo" && this.tokyo.hasNearby();
    const showBanner = this.bannerTime > 0;
    const hud = {
      scene: this.scene,
      relics: this.temple.relics.length,
      relicsTotal: RELIC_IDS.length,
      relicsEver: this.save.relics.length,
      nearbyInteractive: nearby,
      runTime: Math.floor(this.runTime),
      banner: showBanner ? this.bannerText : "",
      bannerSub: showBanner ? this.bannerSub : "",
      best: this.save.best,
      catHome: this.save.catHome,
    };
    const key = JSON.stringify(hud);
    if (key === this.lastHudKey) return;
    this.lastHudKey = key;
    this.callbacks.onHudUpdate(hud);
  }

  public drawTrail(ctx: CanvasRenderingContext2D, inTokyo: boolean): void {
    for (const t of this.trail) {
      ctx.globalAlpha = t.life * 1.8;
      drawPlayer(ctx, { ...this.player, x: t.x, y: t.y, invulnTimer: 0 }, inTokyo, this.time);
    }
    ctx.globalAlpha = 1;
  }

  private render(): void {
    this.layout();
    const ctx = this.ctx;
    const { width, height } = this.canvas;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = false;

    if (this.scene === "wormhole") {
      this.renderWormhole();
      return;
    }

    ctx.fillStyle = "#090618";
    ctx.fillRect(0, 0, width, height);

    // Snap the camera to device pixels so nothing shimmers while scrolling
    const z = this.zoom;
    const jolt = this.shakeTime > 0 ? this.shakePower : 0;
    const ox = Math.round((this.camX + (Math.random() - 0.5) * jolt) * z);
    const oy = Math.round((this.camY + (Math.random() - 0.5) * jolt) * z);
    ctx.setTransform(z, 0, 0, z, -ox, -oy);
    const view: View = { x: ox / z, y: oy / z, w: width / z, h: height / z };

    if (this.scene === "temple") this.temple.render(ctx);
    else this.tokyo.render(ctx, view);

    if (this.isDying()) this.renderDeath(ctx);
    if (this.hintAlpha > 0) this.renderKeysHint(ctx);
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.font = 'bold 11px "Courier New", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    for (const pop of this.pops) {
      ctx.globalAlpha = Math.min(1, (pop.life / pop.maxLife) * 2);
      ctx.save();
      ctx.translate(Math.round(pop.x), Math.round(pop.y));
      ctx.scale(this.labelScale, this.labelScale);
      ctx.fillStyle = "#120a24";
      const half = ctx.measureText(pop.text).width / 2 + 5;
      ctx.fillRect(Math.round(-half), -11, Math.round(half * 2), 15);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, 0, 0);
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.renderHud(ctx);
    if (this.fade > 0) {
      ctx.globalAlpha = this.fade;
      ctx.fillStyle = "#090618";
      ctx.fillRect(0, 0, width, height);
      ctx.globalAlpha = 1;
    }
  }

  /** The only instruction in the game: four arrow keys, until the first step. */
  private renderKeysHint(ctx: CanvasRenderingContext2D): void {
    const { x, y } = this.player;
    ctx.globalAlpha = this.hintAlpha * (0.65 + 0.2 * Math.sin(this.time * 3));
    const keys = [[0, -1], [-1, 0], [0, 0], [1, 0]];
    keys.forEach(([kx, ky], i) => {
      const cx = Math.round(x + kx * 18);
      const cy = Math.round(y - 36 + ky * 18);
      ctx.fillStyle = "#fff4e0";
      ctx.fillRect(cx - 8, cy - 8, 16, 16);
      ctx.fillStyle = "#1c1530";
      ctx.fillRect(cx - 7, cy - 7, 14, 12);
      ctx.fillStyle = "#fff4e0";
      // A stepped triangle pointing up, left, down or right
      for (let r = 0; r < 3; r++) {
        const wide = 2 + r * 2;
        if (i === 0) ctx.fillRect(cx - wide / 2, cy - 4 + r * 2, wide, 2);
        else if (i === 2) ctx.fillRect(cx - wide / 2, cy + 1 - r * 2, wide, 2);
        else ctx.fillRect(i === 1 ? cx - 3 + r * 2 : cx + 1 - r * 2, cy - 1 - wide / 2, 2, wide);
      }
    });
    ctx.globalAlpha = 1;
  }

  private renderDeath(ctx: CanvasRenderingContext2D): void {
    // The hat flies off while the explorer spins away
    const k = 1 - this.deathTime / DEATH_TIME;
    const { x, y } = this.player;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(k * 9);
    ctx.scale(1 - k, 1 - k);
    drawPlayer(ctx, { ...this.player, x: 0, y: 0, invulnTimer: 0 }, false, this.time);
    ctx.restore();
    const hy = y - 14 - Math.sin(k * Math.PI) * 34 + k * 24;
    ctx.fillStyle = "#7c4722";
    ctx.fillRect(Math.round(x + k * 26 - 6), Math.round(hy - 4), 12, 4);
    ctx.fillStyle = "#5c3317";
    ctx.fillRect(Math.round(x + k * 26 - 10), Math.round(hy), 20, 2);
  }

  private renderHud(ctx: CanvasRenderingContext2D): void {
    const s = this.dpr;
    if (this.scene !== "temple" && this.scene !== "tokyo") return;
    if (this.scene === "tokyo" && this.tokyo.inScope()) return;
    const y = 14;
    ctx.fillStyle = "rgba(9,6,24,0.7)";
    ctx.fillRect(12 * s, (y - 2) * s, 104 * s, 26 * s);
    const have = this.scene === "tokyo" ? this.save.relics : this.temple.relics;
    RELIC_IDS.forEach((id, i) => {
      const x = (18 + i * 24) * s;
      ctx.globalAlpha = have.includes(id) ? 1 : 0.2;
      drawRelicIcon(ctx, id, x, (y + 2) * s, 2 * s);
    });
    ctx.globalAlpha = 1;
  }

  private renderWormhole(): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const progress = Math.min(1, this.warpTimer / WARP_TIME);

    ctx.fillStyle = "#040310";
    ctx.fillRect(0, 0, w, h);

    // Expanding chromatic cosmic vortex rings
    const maxR = Math.hypot(cx, cy);
    for (let i = 0; i < 12; i++) {
      const r = ((i / 12 + this.time * 0.95) % 1) * maxR;
      ctx.strokeStyle =
        i % 3 === 0 ? "#22d3ee" : i % 3 === 1 ? "#f472b6" : "#a855f7";
      ctx.lineWidth = 3 * this.dpr;
      ctx.globalAlpha = 0.25 + (r / maxR) * 0.6;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Hyper-speed neon star streaks
    for (const s of this.warpStars) {
      const x1 = cx + Math.cos(s.angle) * s.dist * maxR * 0.88;
      const y1 = cy + Math.sin(s.angle) * s.dist * maxR * 0.88;
      const x2 = cx + Math.cos(s.angle) * (s.dist + 0.09) * maxR * 0.88;
      const y2 = cy + Math.sin(s.angle) * (s.dist + 0.09) * maxR * 0.88;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 3 * this.dpr;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    // Emerging Torii silhouette when warping into Tokyo (zero timeline/years!)
    if (this.warpTarget === "tokyo" && progress > 0.35) {
      const tProg = (progress - 0.35) / 0.65;
      const sc = (0.4 + tProg * 2.8) * this.dpr;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(sc, sc);
      ctx.globalAlpha = Math.min(0.85, tProg * 1.1);
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(-34, -26, 68, 7);
      ctx.fillRect(-26, -15, 52, 4);
      ctx.fillRect(-22, -22, 7, 48);
      ctx.fillRect(15, -22, 7, 48);
      ctx.restore();
    }

    // Spinning explorer pulled through the wormhole
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.warpTimer * 8.5);
    const scale = Math.max(0.25, 1.8 - progress * 1.3);
    ctx.scale(scale * this.dpr, scale * this.dpr);
    drawPlayer(
      ctx,
      {
        ...this.player,
        x: 0,
        y: 0,
        moving: true,
        walkFrame: Math.floor(this.time * 12) % 4,
      },
      this.warpTarget === "tokyo" && progress > 0.5,
      this.time
    );
    ctx.restore();

    // Arrival white-hot flash
    if (progress > 0.8 && !this.calm) {
      const flash = (progress - 0.8) / 0.2;
      ctx.fillStyle = `rgba(255, 255, 255, ${flash.toFixed(2)})`;
      ctx.fillRect(0, 0, w, h);
    }
  }
}
