import { RetroAudio } from "./audio";
import {
  createBoulderTrap,
  createTempleGates,
  createTempleIdols,
  createTempleSpikes,
  createTempleSwitches,
  createTempleTorches,
  createTokyoCars,
  createTokyoNpcs,
  isTokyoTileSolid,
  TEMPLE_COLS,
  TEMPLE_GRID,
  TEMPLE_ROWS,
  TEMPLE_START,
  TEMPLE_WORMHOLE,
  TILE_SIZE,
  TOKYO_BUILDINGS,
  TOKYO_COLS,
  TOKYO_PROPS,
  TOKYO_ROWS,
  TOKYO_SPAWN,
  VENDING_DRINKS,
} from "./maps";
import {
  drawBoulder,
  drawGate,
  drawIdol,
  drawPlayer,
  drawSpikeTile,
  drawSwitchPlate,
  drawTempleFloor,
  drawTempleWall,
  drawTokyoBuilding,
  drawTokyoCar,
  drawTokyoGround,
  drawTokyoNeonBloom,
  drawTokyoNpc,
  drawTokyoProp,
  drawTokyoSkyline,
  drawTorchSconce,
  drawWormhole,
} from "./sprites";
import {
  BoulderTrap,
  Direction,
  FloatingPop,
  GameCallbacks,
  GateTile,
  Idol,
  Particle,
  PlayerState,
  RainDrop,
  SakuraPetal,
  SceneId,
  SpikeTile,
  SwitchPlate,
  TokyoBuilding,
  TokyoCar,
  TokyoNpc,
  TokyoProp,
  TorchSconce,
} from "./types";

const PLAYER_SPEED = 132;
const PLAYER_RADIUS = 10;
const FOG_REVEAL_RADIUS = 108;

export class PixelGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private fogCanvas: HTMLCanvasElement;
  private fogCtx: CanvasRenderingContext2D;
  private callbacks: GameCallbacks;
  public audio: RetroAudio;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private time = 0;
  private scene: SceneId = "temple";
  private paused = false;
  private hasMovedOnce = false;

  // Camera + responsive pixel zoom
  private camX = 0;
  private camY = 0;
  private zoom = 1.6;
  private shakeTime = 0;
  private shakeIntensity = 0;

  // Input
  private keys: Record<string, boolean> = {};
  private virtualDir: Direction | null = null;

  // Player
  private player: PlayerState;
  private checkpointX: number;
  private checkpointY: number;

  // Temple state
  private idols: Idol[] = [];
  private switches: SwitchPlate[] = [];
  private gates: GateTile[] = [];
  private spikes: SpikeTile[] = [];
  private torches: TorchSconce[] = [];
  private boulder: BoulderTrap;

  // Wormhole cutscene state (zero timeline/years!)
  private warpTimer = 0;
  private warpDuration = 2.4;
  private warpTarget: "tokyo" | "temple" = "tokyo";
  private warpStars: Array<{
    angle: number;
    dist: number;
    speed: number;
    color: string;
  }> = [];

  // Tokyo state
  private npcs: TokyoNpc[] = [];
  private cars: TokyoCar[] = [];
  private trainX = -120;
  private sakura: SakuraPetal[] = [];
  private rain: RainDrop[] = [];
  private particles: Particle[] = [];
  private pops: FloatingPop[] = [];
  private nearbyBuilding: TokyoBuilding | null = null;
  private nearbyProp: TokyoProp | null = null;
  private nearbyPet: TokyoNpc | null = null;

  // HUD throttle
  private hudTimer = 0;
  private lastHudKey = "";

  constructor(canvas: HTMLCanvasElement, callbacks: GameCallbacks) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not initialize 2D canvas context");
    this.ctx = ctx;
    this.callbacks = callbacks;
    this.audio = new RetroAudio();

    // Persistent world-space fog-of-war mask for the Temple Maze
    this.fogCanvas = document.createElement("canvas");
    this.fogCanvas.width = TEMPLE_COLS * TILE_SIZE;
    this.fogCanvas.height = TEMPLE_ROWS * TILE_SIZE;
    const fctx = this.fogCanvas.getContext("2d");
    if (!fctx) throw new Error("Could not initialize fog canvas");
    this.fogCtx = fctx;

    this.checkpointX = TEMPLE_START.tx * TILE_SIZE + TILE_SIZE / 2;
    this.checkpointY = TEMPLE_START.ty * TILE_SIZE + TILE_SIZE / 2;
    this.player = {
      x: this.checkpointX,
      y: this.checkpointY,
      facing: "right",
      walkFrame: 0,
      walkTimer: 0,
      moving: false,
      invulnTimer: 0,
      targetX: null,
      targetY: null,
    };

    this.boulder = createBoulderTrap();
    this.resetTemple();
    this.initTokyo();
    this.initWarpStars();

    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleKeyUp = this.handleKeyUp.bind(this);
    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.loop = this.loop.bind(this);
  }

  public start(): void {
    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
    this.canvas.addEventListener("pointerdown", this.handlePointerDown);
    this.lastTimestamp = performance.now();
    this.snapCamera();
    this.emitHud(true);
    this.rafId = requestAnimationFrame(this.loop);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener("keydown", this.handleKeyDown);
    window.removeEventListener("keyup", this.handleKeyUp);
    this.canvas.removeEventListener("pointerdown", this.handlePointerDown);
    this.audio.destroy();
  }

  public resize(width: number, height: number): void {
    this.canvas.width = Math.max(320, Math.floor(width));
    this.canvas.height = Math.max(240, Math.floor(height));
    this.ctx.imageSmoothingEnabled = false;
    this.recomputeZoom();
    this.snapCamera();
  }

  private recomputeZoom(): void {
    const { w, h } = this.getWorldSize();
    // Ensure the pixel world fills the viewport cleanly with rich zoomed detail
    const coverScale = Math.max(this.canvas.width / w, this.canvas.height / h);
    const minDetailScale = this.canvas.width < 640 ? 1.25 : 1.55;
    this.zoom = Math.max(coverScale, minDetailScale);
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.keys = {};
      this.virtualDir = null;
      this.player.targetX = null;
      this.player.targetY = null;
    }
  }

  public setVirtualDirection(dir: Direction | null): void {
    this.audio.unlock();
    this.virtualDir = dir;
    if (dir) {
      this.hasMovedOnce = true;
      this.player.targetX = null;
      this.player.targetY = null;
    }
  }

  public triggerInteract(): void {
    this.audio.unlock();
    if (this.paused || this.scene !== "tokyo") return;

    if (this.nearbyBuilding) {
      this.audio.playInteract();
      const b = this.nearbyBuilding;
      let text = b.flavorText;
      if (b.isEasterEgg) {
        const found = this.idols.filter((i) => i.collected).length;
        if (found > 0) {
          text += `\n\n★ Temple Relics: ${found}/${this.idols.length}`;
        }
      }
      this.callbacks.onDialogOpen({
        title: b.title,
        badge: b.subtitle,
        text,
        accentColor: b.neonColor,
        linkUrl: b.linkUrl,
        linkLabel: b.linkLabel,
        icon: b.icon,
      });
      return;
    }

    if (this.nearbyProp) {
      if (this.nearbyProp.type === "vending") {
        this.audio.playVending();
        const drink =
          VENDING_DRINKS[Math.floor(Math.random() * VENDING_DRINKS.length)];
        const px = this.nearbyProp.tx * TILE_SIZE + 16;
        const py = this.nearbyProp.ty * TILE_SIZE;
        this.spawnBurst(px, py + 12, "#facc15", 12);
        this.spawnPop(px, py - 4, drink, "#fde047");
      } else if (this.nearbyProp.type === "portal") {
        this.startWormhole("temple");
      }
      return;
    }

    if (this.nearbyPet) {
      this.audio.playBark();
      this.nearbyPet.heartTimer = 2.0;
      this.spawnBurst(this.nearbyPet.x, this.nearbyPet.y - 8, "#fb7185", 8);
      this.spawnPop(
        this.nearbyPet.x,
        this.nearbyPet.y - 18,
        this.nearbyPet.type === "cat" ? "NYA ♥" : "WAN ♥",
        "#fb7185"
      );
    }
  }

  public warpToTokyoNow(): void {
    this.audio.unlock();
    if (this.scene === "tokyo" || this.scene === "wormhole") return;
    this.startWormhole("tokyo");
  }

  public replayTempleNow(): void {
    this.audio.unlock();
    if (this.scene === "wormhole") return;
    this.resetTemple();
    this.startWormhole("temple");
  }

  private resetFogOfWar(): void {
    this.fogCtx.globalCompositeOperation = "source-over";
    this.fogCtx.fillStyle = "#040305";
    this.fogCtx.fillRect(0, 0, this.fogCanvas.width, this.fogCanvas.height);
    // Reveal initial torchlight circle right where the explorer spawns
    this.revealFogAt(this.checkpointX, this.checkpointY, FOG_REVEAL_RADIUS);
  }

  private revealFogAt(wx: number, wy: number, radius: number): void {
    const fctx = this.fogCtx;
    fctx.save();
    fctx.globalCompositeOperation = "destination-out";
    const grad = fctx.createRadialGradient(wx, wy, radius * 0.42, wx, wy, radius);
    grad.addColorStop(0, "rgba(0,0,0,1)");
    grad.addColorStop(0.75, "rgba(0,0,0,0.85)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    fctx.fillStyle = grad;
    fctx.beginPath();
    fctx.arc(wx, wy, radius, 0, Math.PI * 2);
    fctx.fill();
    fctx.restore();
  }

  private resetTemple(): void {
    this.idols = createTempleIdols();
    this.switches = createTempleSwitches();
    this.gates = createTempleGates();
    this.spikes = createTempleSpikes();
    this.torches = createTempleTorches();
    this.boulder = createBoulderTrap();
    this.checkpointX = TEMPLE_START.tx * TILE_SIZE + TILE_SIZE / 2;
    this.checkpointY = TEMPLE_START.ty * TILE_SIZE + TILE_SIZE / 2;
    this.player.x = this.checkpointX;
    this.player.y = this.checkpointY;
    this.player.facing = "right";
    this.player.targetX = null;
    this.player.targetY = null;
    this.resetFogOfWar();
  }

  private initTokyo(): void {
    this.npcs = createTokyoNpcs();
    this.cars = createTokyoCars();
    this.sakura = [];
    for (let i = 0; i < 42; i++) {
      this.sakura.push({
        x: Math.random() * TOKYO_COLS * TILE_SIZE,
        y: Math.random() * TOKYO_ROWS * TILE_SIZE,
        vx: -14 - Math.random() * 14,
        vy: 14 + Math.random() * 16,
        swayPhase: Math.random() * Math.PI * 2,
        size: Math.random() > 0.5 ? 3 : 2,
        alpha: 0.55 + Math.random() * 0.4,
      });
    }
    this.rain = [];
    for (let i = 0; i < 55; i++) {
      this.rain.push({
        x: Math.random() * TOKYO_COLS * TILE_SIZE,
        y: Math.random() * TOKYO_ROWS * TILE_SIZE,
        speed: 220 + Math.random() * 110,
        len: 7 + Math.random() * 7,
        alpha: 0.12 + Math.random() * 0.14,
      });
    }
  }

  private initWarpStars(): void {
    const colors = ["#22d3ee", "#f472b6", "#fde047", "#ffffff", "#a855f7"];
    this.warpStars = [];
    for (let i = 0; i < 110; i++) {
      this.warpStars.push({
        angle: Math.random() * Math.PI * 2,
        dist: Math.random(),
        speed: 0.55 + Math.random() * 1.2,
        color: colors[i % colors.length],
      });
    }
  }

  private startWormhole(target: "tokyo" | "temple"): void {
    this.scene = "wormhole";
    this.warpTarget = target;
    this.warpTimer = 0;
    this.player.targetX = null;
    this.player.targetY = null;
    this.shakeTime = 0.45;
    this.shakeIntensity = 5;
    this.audio.setScene("wormhole");
    this.audio.playWarp();
    this.emitHud(true);
  }

  private finishWormhole(): void {
    if (this.warpTarget === "tokyo") {
      this.scene = "tokyo";
      this.player.x = TOKYO_SPAWN.tx * TILE_SIZE + TILE_SIZE / 2;
      this.player.y = TOKYO_SPAWN.ty * TILE_SIZE + TILE_SIZE / 2;
      this.player.facing = "down";
      this.recomputeZoom();
      this.snapCamera();
      this.spawnBurst(this.player.x, this.player.y, "#22d3ee", 30);
      this.spawnBurst(this.player.x, this.player.y, "#f472b6", 24);
      this.audio.playTokyoArrive();
      this.audio.setScene("tokyo");
    } else {
      this.scene = "temple";
      this.resetTemple();
      this.recomputeZoom();
      this.snapCamera();
      this.spawnBurst(this.player.x, this.player.y, "#fde047", 20);
      this.audio.setScene("temple");
    }
    this.emitHud(true);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    this.audio.unlock();
    if (this.paused) return;
    const k = e.key.toLowerCase();
    if (
      [
        "arrowup",
        "arrowdown",
        "arrowleft",
        "arrowright",
        "w",
        "a",
        "s",
        "d",
        " ",
      ].includes(k)
    ) {
      e.preventDefault();
    }
    this.keys[k] = true;
    if (
      ["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(
        k
      )
    ) {
      this.hasMovedOnce = true;
      this.player.targetX = null;
      this.player.targetY = null;
    }
    if (k === " " || k === "e" || k === "enter") {
      this.triggerInteract();
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys[e.key.toLowerCase()] = false;
  }

  private handlePointerDown(e: PointerEvent): void {
    this.audio.unlock();
    if (this.paused || this.scene === "wormhole") return;
    const rect = this.canvas.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * this.canvas.width;
    const sy = ((e.clientY - rect.top) / rect.height) * this.canvas.height;
    const wx = sx / this.zoom + this.camX;
    const wy = sy / this.zoom + this.camY;
    this.hasMovedOnce = true;

    if (this.scene === "tokyo") {
      for (const b of TOKYO_BUILDINGS) {
        const bx = b.tx * TILE_SIZE;
        const by = b.ty * TILE_SIZE;
        if (
          wx >= bx &&
          wx <= bx + b.tw * TILE_SIZE &&
          wy >= by &&
          wy <= by + b.th * TILE_SIZE
        ) {
          const doorX = b.doorTx * TILE_SIZE + TILE_SIZE / 2;
          const doorY = b.doorTy * TILE_SIZE + TILE_SIZE / 2;
          const dist = Math.hypot(this.player.x - doorX, this.player.y - doorY);
          if (dist < 62) {
            this.nearbyBuilding = b;
            this.triggerInteract();
          } else {
            this.player.targetX = doorX;
            this.player.targetY = doorY;
          }
          return;
        }
      }
      if (this.nearbyProp) {
        const px = this.nearbyProp.tx * TILE_SIZE + 16;
        const py = this.nearbyProp.ty * TILE_SIZE + 16;
        if (Math.hypot(wx - px, wy - py) < 32) {
          this.triggerInteract();
          return;
        }
      }
    }

    this.player.targetX = wx;
    this.player.targetY = wy;
  }

  private loop(timestamp: number): void {
    const dt = Math.min(0.05, (timestamp - this.lastTimestamp) / 1000);
    this.lastTimestamp = timestamp;
    this.time += dt;

    if (!this.paused) {
      this.update(dt);
    }
    this.render();

    this.rafId = requestAnimationFrame(this.loop);
  }

  private update(dt: number): void {
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }

    this.updateParticles(dt);
    this.updatePops(dt);

    if (this.scene === "wormhole") {
      this.warpTimer += dt;
      for (const s of this.warpStars) {
        s.dist += s.speed * dt * (1.25 + this.warpTimer * 0.95);
        if (s.dist > 1.35) {
          s.dist = 0.04;
          s.angle = Math.random() * Math.PI * 2;
        }
      }
      if (this.warpTimer >= this.warpDuration) {
        this.finishWormhole();
      }
      return;
    }

    this.updatePlayerMovement(dt);

    if (this.scene === "temple") {
      this.updateTemple(dt);
    } else if (this.scene === "tokyo") {
      this.updateTokyo(dt);
    }

    this.updateCamera(dt);

    this.hudTimer += dt;
    if (this.hudTimer >= 0.14) {
      this.hudTimer = 0;
      this.emitHud(false);
    }
  }

  private updatePlayerMovement(dt: number): void {
    if (this.player.invulnTimer > 0) {
      this.player.invulnTimer = Math.max(0, this.player.invulnTimer - dt);
    }

    let dx = 0;
    let dy = 0;

    if (this.keys["arrowleft"] || this.keys["a"] || this.virtualDir === "left") dx -= 1;
    if (this.keys["arrowright"] || this.keys["d"] || this.virtualDir === "right") dx += 1;
    if (this.keys["arrowup"] || this.keys["w"] || this.virtualDir === "up") dy -= 1;
    if (this.keys["arrowdown"] || this.keys["s"] || this.virtualDir === "down") dy += 1;

    if (
      dx === 0 &&
      dy === 0 &&
      this.player.targetX !== null &&
      this.player.targetY !== null
    ) {
      const tdx = this.player.targetX - this.player.x;
      const tdy = this.player.targetY - this.player.y;
      const dist = Math.hypot(tdx, tdy);
      if (dist < 6) {
        this.player.targetX = null;
        this.player.targetY = null;
      } else {
        dx = tdx / dist;
        dy = tdy / dist;
      }
    } else if (dx !== 0 && dy !== 0) {
      const inv = 1 / Math.SQRT2;
      dx *= inv;
      dy *= inv;
    }

    this.player.moving = dx !== 0 || dy !== 0;

    if (this.player.moving) {
      if (Math.abs(dx) >= Math.abs(dy)) {
        this.player.facing = dx > 0 ? "right" : "left";
      } else {
        this.player.facing = dy > 0 ? "down" : "up";
      }

      const stepX = dx * PLAYER_SPEED * dt;
      const stepY = dy * PLAYER_SPEED * dt;

      if (!this.collidesAt(this.player.x + stepX, this.player.y)) {
        this.player.x += stepX;
      } else if (dx !== 0 && dy === 0) {
        const centerY =
          Math.floor(this.player.y / TILE_SIZE) * TILE_SIZE + TILE_SIZE / 2;
        const nudge =
          Math.sign(centerY - this.player.y) *
          Math.min(2, Math.abs(centerY - this.player.y));
        if (!this.collidesAt(this.player.x, this.player.y + nudge)) {
          this.player.y += nudge;
        }
      }

      if (!this.collidesAt(this.player.x, this.player.y + stepY)) {
        this.player.y += stepY;
      } else if (dy !== 0 && dx === 0) {
        const centerX =
          Math.floor(this.player.x / TILE_SIZE) * TILE_SIZE + TILE_SIZE / 2;
        const nudge =
          Math.sign(centerX - this.player.x) *
          Math.min(2, Math.abs(centerX - this.player.x));
        if (!this.collidesAt(this.player.x + nudge, this.player.y)) {
          this.player.x += nudge;
        }
      }

      this.player.walkTimer += dt;
      if (this.player.walkTimer >= 0.14) {
        this.player.walkTimer = 0;
        this.player.walkFrame = (this.player.walkFrame + 1) % 4;
      }
      this.audio.playStep(this.scene === "tokyo");
    } else {
      this.player.walkFrame = 0;
    }
  }

  private collidesAt(wx: number, wy: number): boolean {
    const r = PLAYER_RADIUS;
    const points = [
      [wx - r, wy - r],
      [wx + r, wy - r],
      [wx - r, wy + r],
      [wx + r, wy + r],
    ];

    for (const [px, py] of points) {
      const tx = Math.floor(px / TILE_SIZE);
      const ty = Math.floor(py / TILE_SIZE);
      if (this.scene === "temple") {
        if (this.isTempleTileSolid(tx, ty)) return true;
      } else {
        if (isTokyoTileSolid(tx, ty)) return true;
      }
    }
    return false;
  }

  private isTempleTileSolid(tx: number, ty: number): boolean {
    if (tx < 0 || tx >= TEMPLE_COLS || ty < 0 || ty >= TEMPLE_ROWS) {
      return true;
    }
    const cell = TEMPLE_GRID[ty][tx];
    if (cell === "#") return true;
    if (cell === "G") {
      const gate = this.gates.find((g) => g.tx === tx && g.ty === ty);
      return gate ? !gate.open : true;
    }
    return false;
  }

  private updateTemple(dt: number): void {
    // Permanently clear fog-of-war as the explorer advances with their torch!
    this.revealFogAt(this.player.x, this.player.y, FOG_REVEAL_RADIUS);

    const ptx = Math.floor(this.player.x / TILE_SIZE);
    const pty = Math.floor(this.player.y / TILE_SIZE);

    // 1. Collect Golden Idols
    for (const idol of this.idols) {
      if (idol.collected) continue;
      const ix = idol.tx * TILE_SIZE + TILE_SIZE / 2;
      const iy = idol.ty * TILE_SIZE + TILE_SIZE / 2;
      if (Math.hypot(this.player.x - ix, this.player.y - iy) < 20) {
        idol.collected = true;
        this.audio.playIdol();
        this.spawnBurst(ix, iy, idol.color, 20);
        this.spawnPop(ix, iy - 12, "+★", idol.color);
        this.emitHud(true);
      }
    }

    // 2. Ancient Rune Switch -> opens East Stone Gate
    for (const sw of this.switches) {
      if (sw.pressed) continue;
      const sx = sw.tx * TILE_SIZE + TILE_SIZE / 2;
      const sy = sw.ty * TILE_SIZE + TILE_SIZE / 2;
      if (Math.hypot(this.player.x - sx, this.player.y - sy) < 18) {
        sw.pressed = true;
        this.checkpointX = sx;
        this.checkpointY = sy;
        this.audio.playSwitch();
        this.shakeTime = 0.45;
        this.shakeIntensity = 5;
        this.spawnBurst(sx, sy, "#22d3ee", 24);
        this.spawnPop(sx, sy - 14, "GATE OPEN", "#22d3ee");
        for (const g of this.gates) {
          if (g.gateId === sw.gateId) {
            g.open = true;
            const gx = g.tx * TILE_SIZE + 16;
            const gy = g.ty * TILE_SIZE + 16;
            this.revealFogAt(gx, gy, 56);
            this.spawnBurst(gx, gy, "#22d3ee", 20);
          }
        }
        this.emitHud(true);
      }
    }

    for (const g of this.gates) {
      if (g.open && g.openProgress < 1) {
        g.openProgress = Math.min(1, g.openProgress + dt * 1.8);
      }
    }

    // 3. Floor Spikes
    if (this.player.invulnTimer <= 0) {
      for (const sp of this.spikes) {
        const cycle = (this.time + sp.phaseOffset) % 2.8;
        const active = cycle >= 1.8 && cycle < 2.6;
        if (active && ptx === sp.tx && pty === sp.ty) {
          this.bumpPlayer();
          break;
        }
      }
    }

    // 4. Indiana Jones Rolling Boulder!
    if (this.boulder.cooldown > 0) {
      this.boulder.cooldown = Math.max(0, this.boulder.cooldown - dt);
    }

    if (
      !this.boulder.active &&
      this.boulder.cooldown <= 0 &&
      ptx >= this.boulder.triggerMinTx &&
      ptx <= this.boulder.triggerMaxTx &&
      pty >= this.boulder.triggerMinTy &&
      pty <= this.boulder.triggerMaxTy
    ) {
      this.boulder.active = true;
      this.boulder.x = this.boulder.startX;
      this.boulder.y = this.boulder.startY;
      this.boulder.rotation = 0;
      this.shakeTime = 0.4;
      this.shakeIntensity = 4;
      this.audio.playBoulderRumble();
      this.spawnPop(this.player.x, this.player.y - 18, "!", "#fb923c");
    }

    if (this.boulder.active) {
      this.boulder.x -= this.boulder.speed * dt;
      this.boulder.rotation -= 6.5 * dt;
      if (Math.random() < 0.45) {
        this.particles.push({
          x: this.boulder.x + 8,
          y: this.boulder.y + 8,
          vx: 15 + Math.random() * 20,
          vy: -10 - Math.random() * 15,
          life: 0.35,
          maxLife: 0.35,
          color: "#a8a29e",
          size: 3,
        });
      }

      if (
        this.player.invulnTimer <= 0 &&
        Math.hypot(this.player.x - this.boulder.x, this.player.y - this.boulder.y) <
          this.boulder.radius + PLAYER_RADIUS - 2
      ) {
        this.bumpPlayer();
      }

      if (this.boulder.x <= this.boulder.endX) {
        this.boulder.active = false;
        this.boulder.cooldown = 3.5;
        this.spawnBurst(this.boulder.endX, this.boulder.endY, "#a8a29e", 14);
      }
    }

    // Checkpoint near boulder corridor west entrance
    if (ptx === 1 && pty === 9) {
      this.checkpointX = 1 * TILE_SIZE + TILE_SIZE / 2;
      this.checkpointY = 9 * TILE_SIZE + TILE_SIZE / 2;
    }

    // 5. Wormhole Exit!
    const wx = TEMPLE_WORMHOLE.tx * TILE_SIZE + TILE_SIZE / 2;
    const wy = TEMPLE_WORMHOLE.ty * TILE_SIZE + TILE_SIZE / 2;
    if (Math.hypot(this.player.x - wx, this.player.y - wy) < 22) {
      this.startWormhole("tokyo");
    }
  }

  private bumpPlayer(): void {
    this.audio.playBump();
    this.shakeTime = 0.35;
    this.shakeIntensity = 6;
    this.spawnBurst(this.player.x, this.player.y, "#fde047", 14);
    this.player.x = this.checkpointX;
    this.player.y = this.checkpointY;
    this.player.targetX = null;
    this.player.targetY = null;
    this.player.invulnTimer = 1.4;
  }

  private updateTokyo(dt: number): void {
    const maxW = TOKYO_COLS * TILE_SIZE;
    const maxH = TOKYO_ROWS * TILE_SIZE;

    // Gliding Shinkansen bullet train across the skyline viaduct
    this.trainX += 135 * dt;
    if (this.trainX > maxW + 320) {
      this.trainX = -180;
    }

    // Drifting Sakura petals
    for (const p of this.sakura) {
      p.x += (p.vx + Math.sin(this.time * 2 + p.swayPhase) * 8) * dt;
      p.y += p.vy * dt;
      if (p.x < -10) p.x = maxW + 10;
      if (p.y > maxH + 10) {
        p.y = 4 * TILE_SIZE;
        p.x = Math.random() * maxW;
      }
    }

    // Soft neon night drizzle
    for (const r of this.rain) {
      r.x -= r.speed * 0.14 * dt;
      r.y += r.speed * dt;
      if (r.y > maxH) {
        r.y = 4 * TILE_SIZE;
        r.x = Math.random() * maxW;
      }
      if (r.x < 0) r.x += maxW;
    }

    // Live Tokyo Taxis & Cruisers (politely brake when player is near their path!)
    for (const car of this.cars) {
      const aheadDist = (this.player.x - car.x) * car.dir;
      const sameLane = Math.abs(this.player.y - car.y) < 34;
      const shouldBrake = sameLane && aheadDist > -20 && aheadDist < 95;
      const targetSpeed = shouldBrake ? 0 : car.maxSpeed;
      car.speed += (targetSpeed - car.speed) * Math.min(1, dt * 7);
      car.x += car.dir * car.speed * dt;
      if (car.dir === 1 && car.x > maxW + 90) car.x = -90;
      if (car.dir === -1 && car.x < -90) car.x = maxW + 90;
    }

    // Wandering NPCs (Shiba, Calico Cat, Pedestrians)
    for (const npc of this.npcs) {
      if (npc.heartTimer > 0) {
        npc.heartTimer = Math.max(0, npc.heartTimer - dt);
      }
      if (npc.pauseTimer > 0) {
        npc.pauseTimer -= dt;
        if (npc.pauseTimer <= 0) {
          const angle = Math.random() * Math.PI * 2;
          const speed = npc.type === "pedestrian" ? 32 : 28;
          npc.vx = Math.cos(angle) * speed;
          npc.vy = Math.sin(angle) * speed * 0.25;
          npc.facing = npc.vx >= 0 ? "right" : "left";
        }
      } else {
        const nx = npc.x + npc.vx * dt;
        const ny = npc.y + npc.vy * dt;
        const distFromHome = Math.hypot(nx - npc.homeX, ny - npc.homeY);
        const tx = Math.floor(nx / TILE_SIZE);
        const ty = Math.floor(ny / TILE_SIZE);
        if (distFromHome > 68 || isTokyoTileSolid(tx, ty)) {
          npc.vx = 0;
          npc.vy = 0;
          npc.pauseTimer = 0.8 + Math.random() * 1.5;
        } else {
          npc.x = nx;
          npc.y = ny;
          npc.walkTimer += dt;
          if (npc.walkTimer > 0.18) {
            npc.walkTimer = 0;
            npc.walkFrame = (npc.walkFrame + 1) % 2;
          }
          if (Math.random() < 0.015) {
            npc.vx = 0;
            npc.vy = 0;
            npc.pauseTimer = 0.9 + Math.random() * 1.6;
          }
        }
      }
    }

    // Detect nearby interactive building, prop, or animal
    this.nearbyBuilding = null;
    for (const b of TOKYO_BUILDINGS) {
      const dx = b.doorTx * TILE_SIZE + TILE_SIZE / 2;
      const dy = b.doorTy * TILE_SIZE + TILE_SIZE / 2;
      if (Math.hypot(this.player.x - dx, this.player.y - dy) < 42) {
        this.nearbyBuilding = b;
        break;
      }
    }

    this.nearbyProp = null;
    for (const p of TOKYO_PROPS) {
      const px = p.tx * TILE_SIZE + TILE_SIZE / 2;
      const py = p.ty * TILE_SIZE + TILE_SIZE / 2;
      const dist = Math.hypot(this.player.x - px, this.player.y - py);
      if (p.type === "portal" && dist < 20) {
        this.startWormhole("temple");
        return;
      }
      if (dist < 42) {
        this.nearbyProp = p;
        break;
      }
    }

    this.nearbyPet = null;
    for (const npc of this.npcs) {
      if (npc.type !== "shiba" && npc.type !== "cat") continue;
      if (Math.hypot(this.player.x - npc.x, this.player.y - npc.y) < 36) {
        this.nearbyPet = npc;
        break;
      }
    }
  }

  private spawnBurst(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 25 + Math.random() * 85;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.4 + Math.random() * 0.35,
        maxLife: 0.75,
        color,
        size: Math.random() > 0.4 ? 4 : 2,
      });
    }
  }

  private spawnPop(x: number, y: number, text: string, color: string): void {
    this.pops.push({ x, y, text, color, life: 1.35, maxLife: 1.35 });
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }

  private updatePops(dt: number): void {
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const p = this.pops[i];
      p.y -= 18 * dt;
      p.life -= dt;
      if (p.life <= 0) this.pops.splice(i, 1);
    }
  }

  private getWorldSize(): { w: number; h: number } {
    if (this.scene === "tokyo") {
      return { w: TOKYO_COLS * TILE_SIZE, h: TOKYO_ROWS * TILE_SIZE };
    }
    return { w: TEMPLE_COLS * TILE_SIZE, h: TEMPLE_ROWS * TILE_SIZE };
  }

  private snapCamera(): void {
    const { w, h } = this.getWorldSize();
    const viewW = this.canvas.width / this.zoom;
    const viewH = this.canvas.height / this.zoom;
    this.camX =
      w <= viewW
        ? (w - viewW) / 2
        : Math.max(0, Math.min(w - viewW, this.player.x - viewW / 2));
    this.camY =
      h <= viewH
        ? (h - viewH) / 2
        : Math.max(0, Math.min(h - viewH, this.player.y - viewH / 2));
  }

  private updateCamera(dt: number): void {
    const { w, h } = this.getWorldSize();
    const viewW = this.canvas.width / this.zoom;
    const viewH = this.canvas.height / this.zoom;
    const idealX =
      w <= viewW
        ? (w - viewW) / 2
        : Math.max(0, Math.min(w - viewW, this.player.x - viewW / 2));
    const idealY =
      h <= viewH
        ? (h - viewH) / 2
        : Math.max(0, Math.min(h - viewH, this.player.y - viewH / 2));

    const t = Math.min(1, dt * 7);
    this.camX += (idealX - this.camX) * t;
    this.camY += (idealY - this.camY) * t;
  }

  private emitHud(force: boolean): void {
    const idolsFound = this.idols.filter((i) => i.collected).length;
    const nearbyInteractive = Boolean(
      this.scene === "tokyo" &&
        (this.nearbyBuilding || this.nearbyProp || this.nearbyPet)
    );
    const key = `${this.scene}-${idolsFound}-${nearbyInteractive}`;
    if (!force && key === this.lastHudKey) return;
    this.lastHudKey = key;

    this.callbacks.onHudUpdate({
      scene: this.scene,
      idolsFound,
      idolsTotal: this.idols.length,
      nearbyInteractive,
    });
  }

  // ==================== RENDERING ====================

  private render(): void {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;

    if (this.scene === "wormhole") {
      this.renderWormhole();
      return;
    }

    ctx.fillStyle = this.scene === "temple" ? "#040305" : "#050414";
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTime > 0) {
      shakeX = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      shakeY = (Math.random() - 0.5) * 2 * this.shakeIntensity;
    }

    ctx.save();
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(
      Math.round(-this.camX + shakeX),
      Math.round(-this.camY + shakeY)
    );

    if (this.scene === "temple") {
      this.renderTemple(ctx);
    } else {
      this.renderTokyo(ctx);
    }

    // Particles
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Minimal in-world floating pops
    for (const pop of this.pops) {
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.fillStyle = pop.color;
      ctx.font = 'bold 10px "Courier New", monospace';
      ctx.textAlign = "center";
      ctx.fillText(pop.text, Math.round(pop.x), Math.round(pop.y));
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  private renderTemple(ctx: CanvasRenderingContext2D): void {
    for (let ty = 0; ty < TEMPLE_ROWS; ty++) {
      for (let tx = 0; tx < TEMPLE_COLS; tx++) {
        const cell = TEMPLE_GRID[ty][tx];
        if (cell === "#") {
          const floorBelow =
            ty + 1 < TEMPLE_ROWS && TEMPLE_GRID[ty + 1][tx] !== "#";
          drawTempleWall(ctx, tx, ty, floorBelow);
        } else {
          drawTempleFloor(ctx, tx, ty);
        }
      }
    }

    for (const t of this.torches) {
      drawTorchSconce(ctx, t.tx, t.ty, this.time, t.phase);
    }

    for (const sp of this.spikes) {
      const cycle = (this.time + sp.phaseOffset) % 2.8;
      const warning = cycle >= 1.3 && cycle < 1.8;
      const active = cycle >= 1.8 && cycle < 2.6;
      drawSpikeTile(ctx, sp.tx, sp.ty, active, warning);
    }

    for (const sw of this.switches) {
      drawSwitchPlate(ctx, sw, this.time);
    }
    for (const g of this.gates) {
      drawGate(ctx, g);
    }
    for (const idol of this.idols) {
      drawIdol(ctx, idol, this.time);
    }

    drawWormhole(ctx, TEMPLE_WORMHOLE.tx, TEMPLE_WORMHOLE.ty, this.time, false);
    drawBoulder(ctx, this.boulder);
    drawPlayer(ctx, this.player, false, this.time);

    // Warm flickering additive torch aura around player & torches
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const flick = Math.sin(this.time * 14) * 4;
    const pGrad = ctx.createRadialGradient(
      this.player.x,
      this.player.y,
      6,
      this.player.x,
      this.player.y,
      96 + flick
    );
    pGrad.addColorStop(0, "rgba(255, 185, 70, 0.24)");
    pGrad.addColorStop(0.55, "rgba(249, 115, 22, 0.1)");
    pGrad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(this.player.x, this.player.y, 96 + flick, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // True Fog of War mask: unexplored temple stays 100% pitch black; explored areas stay clear!
    ctx.drawImage(this.fogCanvas, 0, 0);

    // Tiny subtle fading keycap glyph right next to player ONLY before their first move
    if (!this.hasMovedOnce) {
      const alpha = 0.55 + 0.35 * Math.sin(this.time * 4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "#fde68a";
      ctx.font = 'bold 9px "Courier New", monospace';
      ctx.textAlign = "center";
      ctx.fillText("WASD", Math.round(this.player.x), Math.round(this.player.y - 22));
      ctx.restore();
    }
  }

  private renderTokyo(ctx: CanvasRenderingContext2D): void {
    const worldW = TOKYO_COLS * TILE_SIZE;
    const worldH = TOKYO_ROWS * TILE_SIZE;

    drawTokyoSkyline(ctx, this.time, this.trainX);
    drawTokyoGround(ctx, this.time);

    for (const b of TOKYO_BUILDINGS) {
      drawTokyoBuilding(
        ctx,
        b,
        this.time,
        this.nearbyBuilding?.id === b.id
      );
    }

    for (const p of TOKYO_PROPS) {
      drawTokyoProp(ctx, p, this.time, this.nearbyProp?.id === p.id);
    }

    // Depth-sorted actors (player, pedestrians, Shiba, calico cat, live taxis)
    const actors: Array<{ y: number; draw: () => void }> = [
      {
        y: this.player.y,
        draw: () => drawPlayer(ctx, this.player, true, this.time),
      },
      ...this.npcs.map((n) => ({
        y: n.y,
        draw: () => drawTokyoNpc(ctx, n, this.time),
      })),
      ...this.cars.map((c) => ({
        y: c.y,
        draw: () => drawTokyoCar(ctx, c),
      })),
    ];
    actors.sort((a, b) => a.y - b.y);
    for (const a of actors) {
      a.draw();
    }

    // Lush additive neon bloom pass
    drawTokyoNeonBloom(ctx, this.time);

    // Subtle neon rain + drifting sakura petals clipped cleanly inside Tokyo
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, worldW, worldH);
    ctx.clip();

    ctx.strokeStyle = "#a5f3fc";
    ctx.lineWidth = 1;
    for (const r of this.rain) {
      ctx.globalAlpha = r.alpha;
      ctx.beginPath();
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x - r.len * 0.14, r.y + r.len);
      ctx.stroke();
    }

    for (const p of this.sakura) {
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = "#fbcfe8";
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  private renderWormhole(): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const progress = Math.min(1, this.warpTimer / this.warpDuration);

    ctx.fillStyle = "#040310";
    ctx.fillRect(0, 0, w, h);

    // Expanding chromatic cosmic vortex rings
    const maxR = Math.hypot(cx, cy);
    for (let i = 0; i < 12; i++) {
      const r = ((i / 12 + this.time * 0.95) % 1) * maxR;
      ctx.strokeStyle =
        i % 3 === 0 ? "#22d3ee" : i % 3 === 1 ? "#f472b6" : "#a855f7";
      ctx.lineWidth = 3;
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
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    // Emerging Torii silhouette when warping into Tokyo (zero timeline/years!)
    if (this.warpTarget === "tokyo" && progress > 0.35) {
      const tProg = (progress - 0.35) / 0.65;
      const sc = 0.4 + tProg * 2.8;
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
    ctx.scale(scale, scale);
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
    if (progress > 0.8) {
      const flash = (progress - 0.8) / 0.2;
      ctx.fillStyle = `rgba(255, 255, 255, ${flash.toFixed(2)})`;
      ctx.fillRect(0, 0, w, h);
    }
  }
}
