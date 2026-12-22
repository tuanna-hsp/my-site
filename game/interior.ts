import { Exhibit, GITHUB_USER, InteriorContent, INTERIORS } from "./content";
import { PixelGameEngine } from "./engine";
import { TILE_SIZE } from "./maps";
import { formatTime } from "./save";
import { drawPlayer, drawRelicIcon, drawTokyoNpc } from "./sprites";
import { RELIC_IDS } from "./temple-map";
import { noise } from "./tokyo-scenery";
import { drawBubble } from "./tokyo";
import { drawPrompt, halo, View } from "./tokyo-world";
import { BuildingIcon, TokyoNpc } from "./types";

const COLS = 13;
const ROWS = 9;
const WALL_ROWS = 3;
const DOOR_TX = 6;

interface Placed extends Exhibit {
  tx: number;
  ty: number;
}

interface Repo {
  name: string;
  description: string | null;
  html_url: string;
  language: string | null;
  fork: boolean;
}

let repoCache: Exhibit[] | null = null;

/** Real projects, straight from GitHub. Falls back to a link when offline. */
async function loadRepos(): Promise<Exhibit[]> {
  if (repoCache) return repoCache;
  const fallback: Exhibit[] = [
    {
      look: "cabinet",
      title: "ALL PROJECTS",
      text: "Every public repository, one click away.",
      linkUrl: `https://github.com/${GITHUB_USER}`,
      linkLabel: "Open GitHub",
    },
  ];
  try {
    const res = await fetch(
      `https://api.github.com/users/${GITHUB_USER}/repos?sort=pushed&per_page=30`
    );
    if (!res.ok) return fallback;
    const repos: Repo[] = await res.json();
    repoCache = repos
      .filter((r) => !r.fork)
      .slice(0, 5)
      .map((r): Exhibit => ({
        look: "cabinet",
        title: r.name,
        text: (r.description || "No description yet.") + (r.language ? `\n\nBuilt with ${r.language}.` : ""),
        linkUrl: r.html_url,
        linkLabel: "View code",
      }))
      .concat(fallback);
    return repoCache;
  } catch (e) {
    return fallback;
  }
}

export class InteriorScene {
  private game: PixelGameEngine;
  private id: BuildingIcon = "ramen";
  private content: InteriorContent = INTERIORS.ramen;
  private exhibits: Placed[] = [];
  private host!: TokyoNpc;
  private near: Placed | "host" | null = null;
  /** The doormat only works once the visitor has stepped off it. */
  private armed = false;

  constructor(game: PixelGameEngine) {
    this.game = game;
  }

  public enter(id: BuildingIcon): void {
    this.id = id;
    this.content = INTERIORS[id];
    this.armed = false;
    this.place(this.content.exhibits);
    if (id === "github") {
      loadRepos().then((list) => {
        if (this.id === "github") this.place(list);
      });
    }
    this.host = {
      id: "host",
      x: 6 * TILE_SIZE + 16,
      y: 3 * TILE_SIZE + 12,
      homeX: 0,
      homeY: 0,
      vx: 0,
      vy: 0,
      facing: "right",
      walkFrame: 0,
      walkTimer: 0,
      pauseTimer: 0,
      type: "pedestrian",
      color: this.content.accent,
      accentColor: "#ffffff",
      heartTimer: 0,
      say: this.content.greeting,
      sayTimer: 6,
      nextLine: 0,
    };
    this.game.placePlayer(DOOR_TX * TILE_SIZE + 16, (ROWS - 2) * TILE_SIZE + 10, "up");
  }

  private place(list: Exhibit[]): void {
    // Alternate left and right of the counter, along the back wall first
    const spots: Array<[number, number]> = [[3, 3], [9, 3], [1, 3], [11, 3], [1, 6], [11, 6]];
    this.exhibits = list.slice(0, spots.length).map((e, i) => ({ ...e, tx: spots[i][0], ty: spots[i][1] }));
  }

  public size(): { w: number; h: number } {
    return { w: COLS * TILE_SIZE, h: ROWS * TILE_SIZE };
  }

  public isSolid(tx: number, ty: number): boolean {
    if (tx < 0 || tx >= COLS || ty < WALL_ROWS || ty >= ROWS - 1) return true;
    if (ty <= 4 && tx >= 5 && tx <= 7) return true; // counter
    return this.exhibits.some((e) => e.tx === tx && e.ty === ty);
  }

  public hasNearby(): boolean {
    return this.near !== null;
  }

  public update(dt: number): void {
    const p = this.game.player;
    this.host.sayTimer = Math.max(0, this.host.sayTimer - dt);
    this.near = null;
    let best = 44;
    for (const e of this.exhibits) {
      const d = Math.hypot(p.x - (e.tx * TILE_SIZE + 16), p.y - (e.ty * TILE_SIZE + 24));
      if (d < best) {
        best = d;
        this.near = e;
      }
    }
    if (Math.hypot(p.x - this.host.x, p.y - 5 * TILE_SIZE) < Math.min(best, 38)) this.near = "host";
    const onMat = p.y > (ROWS - 2) * TILE_SIZE + 4 && Math.abs(p.x - (DOOR_TX * TILE_SIZE + 16)) < 20;
    if (!onMat) this.armed = true;
    if (onMat && this.armed) {
      this.armed = false;
      this.game.leaveInterior();
    }
  }

  public interact(): void {
    const g = this.game;
    if (this.near === "host") {
      g.audio.playTalk();
      this.host.say = this.content.greeting;
      this.host.sayTimer = 5;
    } else if (this.near) {
      g.audio.playInteract();
      let text = this.near.text;
      if (text === "BEST_TIME") {
        text = g.save.best === null
          ? "No high score yet. Clear the temple to set one."
          : `HIGH SCORE  ${formatTime(g.save.best)}`;
      } else if (text === "RELICS") {
        const n = g.save.relics.length;
        text = n >= RELIC_IDS.length
          ? "All four relics! The chef points at the bay: \"Look up tonight. That's for you.\""
          : `${n} of ${RELIC_IDS.length} relics on the shelf. Each one brings a dark sign back to life.`;
      }
      g.openDialog({
        title: this.near.title,
        badge: this.content.host,
        text,
        accentColor: this.content.accent,
        linkUrl: this.near.linkUrl,
        linkLabel: this.near.linkLabel,
      });
    }
  }

  public render(ctx: CanvasRenderingContext2D, v: View): void {
    const g = this.game;
    const time = g.time;
    const { w, h } = this.size();
    const c = this.content;
    const box = (x: number, y: number, bw: number, bh: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(bw), Math.round(bh));
    };

    // Shell
    box(-6, -6, w + 12, h - 20, "#1c1530");
    box(0, 0, w, WALL_ROWS * TILE_SIZE, c.wall);
    for (let x = 0; x < w; x += 16) box(x, 0, 1, 72, "rgba(255,255,255,0.05)");
    box(0, 70, w, 26, "rgba(0,0,0,0.28)");
    box(0, 70, w, 3, c.accent);
    box(0, WALL_ROWS * TILE_SIZE, w, (ROWS - WALL_ROWS - 1) * TILE_SIZE, c.floor);
    for (let y = WALL_ROWS * TILE_SIZE, r = 0; y < (ROWS - 1) * TILE_SIZE; y += 16, r++) {
      box(0, y, w, 1, "rgba(0,0,0,0.2)");
      for (let x = (r % 2) * 32; x < w; x += 64) {
        box(x, y, 1, 16, "rgba(0,0,0,0.2)");
        if (noise(x, y) > 0.6) box(x + 1, y + 1, Math.min(62, w - x - 1), 15, "rgba(255,255,255,0.04)");
      }
    }
    // Windows with the dusk outside
    for (const x of [18, w - 74]) {
      box(x - 3, 13, 62, 42, "#1c1530");
      box(x, 16, 56, 36, "#a83f83");
      box(x, 28, 56, 14, "#e2607a");
      box(x, 40, 56, 12, "#ffb27d");
      for (let i = 0; i < 18; i += 2) box(x + 28 - i, 28 + i, i * 2, 2, i < 7 ? "#fff1e6" : "#5b3a7c");
      box(x + 27, 16, 2, 36, "#1c1530");
    }
    // Doormat
    box(DOOR_TX * TILE_SIZE - 4, (ROWS - 1) * TILE_SIZE - 12, 40, 12, c.accent);
    box(DOOR_TX * TILE_SIZE, (ROWS - 1) * TILE_SIZE - 9, 32, 6, "#1c1530");

    for (const e of this.exhibits) this.renderExhibit(ctx, e, time);

    // Relics brought home sit on the wall behind the counter
    box(5 * TILE_SIZE - 6, 44, 108, 4, "#1c1530");
    RELIC_IDS.forEach((id, i) => {
      if (g.save.relics.includes(id)) drawRelicIcon(ctx, id, 5 * TILE_SIZE + i * 26, 26, 2);
      else box(5 * TILE_SIZE + 6 + i * 26, 38, 6, 6, "rgba(0,0,0,0.35)");
    });

    drawTokyoNpc(ctx, this.host, time);
    const cy = 4 * TILE_SIZE - 8;
    box(5 * TILE_SIZE - 6, cy, 108, 40, "#4a2530");
    box(5 * TILE_SIZE - 6, cy, 108, 8, "#e0a06a");
    box(5 * TILE_SIZE - 6, cy + 8, 108, 3, "#6b3a34");
    for (let i = 0; i < 4; i++) box(5 * TILE_SIZE + 2 + i * 26, cy + 16, 18, 18, "#5c303a");

    drawPlayer(ctx, g.player, true, time);

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    halo(ctx, w / 2, 90, 170, "#ffb866", 0.32);
    for (const e of this.exhibits) halo(ctx, e.tx * TILE_SIZE + 16, e.ty * TILE_SIZE, 50, c.accent, 0.3);
    ctx.restore();

    if (this.host.sayTimer > 0 && this.host.say) {
      drawBubble(ctx, this.host.x, this.host.y - 22, this.host.say, v);
    } else if (this.near === "host") {
      drawPrompt(ctx, this.host.x, this.host.y - 32, c.accent, time);
    }
    if (this.near && this.near !== "host") {
      drawPrompt(ctx, this.near.tx * TILE_SIZE + 16, this.near.ty * TILE_SIZE - 42, c.accent, time);
    }
  }

  private renderExhibit(ctx: CanvasRenderingContext2D, e: Placed, time: number): void {
    const x = e.tx * TILE_SIZE;
    const y = e.ty * TILE_SIZE;
    const box = (bx: number, by: number, w: number, h: number, c: string) => {
      ctx.fillStyle = c;
      ctx.fillRect(x + bx, y + by, w, h);
    };
    box(0, 27, 34, 6, "rgba(0,0,0,0.35)");
    if (e.look === "cabinet") {
      const c = ["#22d3ee", "#f472b6", "#a3e635", "#fbbf24", "#a78bfa", "#fb7185"][(e.tx + e.ty) % 6];
      box(2, -28, 28, 58, "#241338");
      box(2, -28, 3, 58, c);
      box(27, -28, 3, 58, c);
      box(6, -25, 20, 8, c);
      box(6, -14, 20, 18, "#0d0820");
      for (let i = 0; i < 4; i++) {
        const on = Math.sin(time * 4 + i * 2 + e.tx) > 0;
        box(8 + i * 4, on ? -10 : -4, 3, 4, i % 2 ? c : "#ffffff");
      }
      box(4, 7, 24, 7, "#3d2458");
      box(8, 5, 3, 5, "#ff5d5d");
      box(18, 9, 3, 2, "#ffe27a");
      box(23, 9, 3, 2, "#6ee7ff");
    } else if (e.look === "desk") {
      box(-4, 2, 40, 8, "#e0a06a");
      box(-4, 10, 40, 18, "#8a4a38");
      box(0, 13, 14, 12, "#6b3a34");
      box(18, 13, 14, 12, "#6b3a34");
      box(4, -4, 14, 8, "#fffaf0");
      box(6, -2, 10, 1, "#8f7f96");
      box(24, -12, 3, 14, "#fbbf24");
      box(20, -16, 11, 6, "#fff0b0");
    } else if (e.look === "jukebox") {
      box(3, -22, 26, 50, "#9b2335");
      box(6, -26, 20, 6, "#ffcf7d");
      box(7, -18, 18, 14, "#ffe9a8");
      box(8 + (Math.floor(time * 3) % 3) * 5, -14, 4, 7, "#22d3ee");
      box(7, 0, 18, 22, "#5e1530");
      for (let i = 0; i < 4; i++) box(9 + i * 4, 3, 2, 16, "#ffcf7d");
    } else if (e.look === "shelf") {
      box(0, -26, 34, 54, "#5c303a");
      for (let i = 0; i < 3; i++) {
        box(3, -22 + i * 17, 28, 13, "#2a1526");
        box(6, -16 + i * 17, 6, 7, "#4ade80");
        box(15, -18 + i * 17, 5, 9, "#ffd54f");
        box(23, -15 + i * 17, 6, 6, "#38bdf8");
      }
    } else {
      box(6, 6, 20, 6, "#d6453d");
      box(6, 6, 20, 2, "#ff8a6b");
      box(14, 12, 4, 14, "#c9b6c4");
      box(9, 25, 14, 3, "#8f7f96");
    }
  }
}
