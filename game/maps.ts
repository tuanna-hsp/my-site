import {
  BoulderTrap,
  GateTile,
  Idol,
  SpikeTile,
  SwitchPlate,
  TokyoBuilding,
  TokyoCar,
  TokyoNpc,
  TokyoProp,
  TorchSconce,
} from "./types";

export const TILE_SIZE = 32;

// 23 columns x 17 rows Temple Labyrinth
// '#' = carved stone wall, '.' = temple floor, 'G' = sealed ancient stone gate
export const TEMPLE_GRID: string[] = [
  "#######################", // 0
  "#.......#.....#.......#", // 1
  "#.#####.#.###.#.......#", // 2  Wormhole at (19, 2)
  "#.#...#...#.#.#.......#", // 3
  "#.#.#.#####.#.####.####", // 4
  "#...#.....#.#....#.#..#", // 5
  "###.#####.#.######.#..#", // 6
  "#...#...#.#......#.#..#", // 7
  "#.###.#.#.###.#..G....#", // 8  Gate at (17, 8)
  "#...............#####.#", // 9  Boulder corridor
  "#.#####.#####.#.##....#", // 10
  "#.#...#.#...#...#####.#", // 11
  "#.#.#.#.#.#.#####...#.#", // 12
  "#...#.....#.....#.#.#.#", // 13
  "###.#####.#####.#.#...#", // 14
  "#...#...........#.....#", // 15 Start at (1, 15)
  "#######################", // 16
];

export const TEMPLE_COLS = TEMPLE_GRID[0].length;
export const TEMPLE_ROWS = TEMPLE_GRID.length;

export const TEMPLE_START = { tx: 1, ty: 15 };
export const TEMPLE_WORMHOLE = { tx: 19, ty: 2 };

export function createTempleIdols(): Idol[] {
  return [
    { id: "monkey", tx: 3, ty: 3, name: "Golden Idol", color: "#ffd54f", collected: false },
    { id: "scarab", tx: 13, ty: 1, name: "Emerald Scarab", color: "#4ade80", collected: false },
    { id: "crystal", tx: 15, ty: 15, name: "Crystal Relic", color: "#38bdf8", collected: false },
    { id: "sun", tx: 19, ty: 15, name: "Sun Medallion", color: "#fb923c", collected: false },
  ];
}

export function createTempleSwitches(): SwitchPlate[] {
  return [{ id: "main-switch", tx: 9, ty: 1, gateId: "east-gate", pressed: false }];
}

export function createTempleGates(): GateTile[] {
  return [{ gateId: "east-gate", tx: 17, ty: 8, open: false, openProgress: 0 }];
}

export function createTempleSpikes(): SpikeTile[] {
  return [
    { tx: 7, ty: 15, phaseOffset: 0 },
    { tx: 10, ty: 15, phaseOffset: 1.4 },
    { tx: 5, ty: 5, phaseOffset: 0.7 },
    { tx: 19, ty: 5, phaseOffset: 0.4 },
  ];
}

export function createTempleTorches(): TorchSconce[] {
  return [
    { tx: 1, ty: 14, phase: 0.2 },
    { tx: 5, ty: 14, phase: 1.5 },
    { tx: 1, ty: 8, phase: 2.3 },
    { tx: 6, ty: 8, phase: 0.8 },
    { tx: 12, ty: 8, phase: 3.1 },
    { tx: 8, ty: 0, phase: 1.1 },
    { tx: 14, ty: 4, phase: 2.7 },
    { tx: 17, ty: 1, phase: 0.5 },
    { tx: 21, ty: 1, phase: 1.9 },
    { tx: 21, ty: 13, phase: 2.4 },
  ];
}

export function createBoulderTrap(): BoulderTrap {
  const rowY = 9 * TILE_SIZE + TILE_SIZE / 2;
  return {
    active: false,
    triggered: false,
    startX: 15 * TILE_SIZE + TILE_SIZE / 2,
    startY: rowY,
    endX: 2 * TILE_SIZE + TILE_SIZE / 2,
    endY: rowY,
    x: 15 * TILE_SIZE + TILE_SIZE / 2,
    y: rowY,
    speed: 144,
    radius: 13,
    rotation: 0,
    triggerMinTx: 6,
    triggerMaxTx: 13,
    triggerMinTy: 9,
    triggerMaxTy: 9,
    cooldown: 0,
  };
}

// ==================== NEON TOKYO HUB ====================
// 28 columns x 19 rows
// Rows 0..3: Parallax Skyline + Elevated Shinkansen Viaduct
// Rows 4..7: North Neon District (GitHub, LinkedIn, X)
// Row 8: North Sidewalk + Streetlamps + Reflections
// Rows 9..12: Wet Shibuya Boulevard + Scramble Crosswalk + Live Taxis
// Row 13: South Sidewalk
// Rows 14..17: South Cozy District (Gmail Kissaten, Vending Alley, Ramen Yatai, Shrine Torii Portal)
export const TOKYO_COLS = 28;
export const TOKYO_ROWS = 19;
export const TOKYO_SPAWN = { tx: 14, ty: 11 };

export const TOKYO_BUILDINGS: TokyoBuilding[] = [
  {
    id: "github",
    title: "Akihabara Tech Tower",
    jpSign: "秋葉原コード",
    sideJp: "電脳",
    subtitle: "GITHUB • @tuanna-hsp",
    neonColor: "#22d3ee",
    accentColor: "#34d399",
    bodyColor: "#111b30",
    tx: 2,
    ty: 4,
    tw: 7,
    th: 4,
    doorTx: 5,
    doorTy: 8,
    linkUrl: "https://github.com/tuanna-hsp",
    linkLabel: "Open GitHub",
    icon: "github",
    flavorText:
      "Humming servers, open-source repositories, and late-night commits glow behind Akihabara's neon glass.",
  },
  {
    id: "linkedin",
    title: "Marunouchi HQ",
    jpSign: "丸の内タワー",
    sideJp: "未来",
    subtitle: "LINKEDIN • tuanna-dev",
    neonColor: "#38bdf8",
    accentColor: "#818cf8",
    bodyColor: "#13203d",
    tx: 11,
    ty: 4,
    tw: 6,
    th: 4,
    doorTx: 14,
    doorTy: 8,
    linkUrl: "https://www.linkedin.com/in/tuanna-dev",
    linkLabel: "Open LinkedIn",
    icon: "linkedin",
    flavorText:
      "A sleek glass tower overlooking the scramble crossing. Connect professionally with Anh Tuan.",
  },
  {
    id: "x",
    title: "Shibuya Neon Arcade",
    jpSign: "渋谷ゲーム",
    sideJp: "渋谷",
    subtitle: "X • @tuanna_dev",
    neonColor: "#f472b6",
    accentColor: "#e879f9",
    bodyColor: "#231136",
    tx: 19,
    ty: 4,
    tw: 7,
    th: 4,
    doorTx: 22,
    doorTy: 8,
    linkUrl: "https://x.com/tuanna_dev",
    linkLabel: "Open X",
    icon: "x",
    flavorText:
      "Flashing arcade marquees, thoughts, tech threads, and digital sparks across the Shibuya skyline.",
  },
  {
    id: "gmail",
    title: "Tokyo Post & Kissa",
    jpSign: "東京郵便喫茶",
    sideJp: "珈琲",
    subtitle: "GMAIL • email@tuanna.dev",
    neonColor: "#fb7185",
    accentColor: "#fbbf24",
    bodyColor: "#2a151f",
    tx: 3,
    ty: 14,
    tw: 7,
    th: 4,
    doorTx: 6,
    doorTy: 13,
    linkUrl: "mailto:email@tuanna.dev",
    linkLabel: "Send Email",
    icon: "gmail",
    flavorText:
      "A warm Showa-era kissaten beside a crimson postbox. Send a direct message to Anh Tuan's inbox.",
  },
  {
    id: "ramen",
    title: "Day Dreamer's Ramen",
    jpSign: "夢想家ラーメン",
    sideJp: "拉麺",
    subtitle: "ANH TUAN",
    neonColor: "#fbbf24",
    accentColor: "#f97316",
    bodyColor: "#291810",
    tx: 15,
    ty: 14,
    tw: 7,
    th: 4,
    doorTx: 18,
    doorTy: 13,
    icon: "ramen",
    isEasterEgg: true,
    flavorText:
      "Anh Tuan — software engineer, day dreamer, and builder of playful corners on the web.",
  },
];

export const TOKYO_PROPS: TokyoProp[] = [
  { id: "vending", tx: 12, ty: 14, type: "vending", label: "Vending Machine" },
  { id: "return-portal", tx: 24, ty: 15, type: "portal", label: "Temple Portal" },
];

export const VENDING_DRINKS = [
  "Boss Coffee",
  "Melon Soda",
  "Matcha Latte",
  "Yuzu Fizz",
];

export function createTokyoNpcs(): TokyoNpc[] {
  return [
    {
      id: "shiba",
      x: 11 * TILE_SIZE,
      y: 13 * TILE_SIZE + 14,
      homeX: 11 * TILE_SIZE,
      homeY: 13 * TILE_SIZE + 14,
      vx: 0,
      vy: 0,
      facing: "right",
      walkFrame: 0,
      walkTimer: 0,
      pauseTimer: 0.9,
      type: "shiba",
      color: "#f59e0b",
      accentColor: "#fef3c7",
      heartTimer: 0,
    },
    {
      id: "cat",
      x: 10 * TILE_SIZE + 16,
      y: 8 * TILE_SIZE + 16,
      homeX: 10 * TILE_SIZE + 16,
      homeY: 8 * TILE_SIZE + 16,
      vx: 0,
      vy: 0,
      facing: "left",
      walkFrame: 0,
      walkTimer: 0,
      pauseTimer: 1.5,
      type: "cat",
      color: "#f8fafc",
      accentColor: "#fb923c",
      heartTimer: 0,
    },
    {
      id: "ped-1",
      x: 7 * TILE_SIZE,
      y: 8 * TILE_SIZE + 14,
      homeX: 8 * TILE_SIZE,
      homeY: 8 * TILE_SIZE + 14,
      vx: 0,
      vy: 0,
      facing: "right",
      walkFrame: 0,
      walkTimer: 0,
      pauseTimer: 0.4,
      type: "pedestrian",
      color: "#ec4899",
      accentColor: "#38bdf8",
      hasUmbrella: true,
      heartTimer: 0,
    },
    {
      id: "ped-2",
      x: 20 * TILE_SIZE,
      y: 8 * TILE_SIZE + 16,
      homeX: 20 * TILE_SIZE,
      homeY: 8 * TILE_SIZE + 16,
      vx: 0,
      vy: 0,
      facing: "left",
      walkFrame: 0,
      walkTimer: 0,
      pauseTimer: 0.7,
      type: "pedestrian",
      color: "#38bdf8",
      accentColor: "#f472b6",
      hasUmbrella: true,
      heartTimer: 0,
    },
    {
      id: "ped-3",
      x: 16 * TILE_SIZE,
      y: 13 * TILE_SIZE + 16,
      homeX: 16 * TILE_SIZE,
      homeY: 13 * TILE_SIZE + 16,
      vx: 0,
      vy: 0,
      facing: "left",
      walkFrame: 0,
      walkTimer: 0,
      pauseTimer: 1.1,
      type: "pedestrian",
      color: "#a855f7",
      accentColor: "#fde047",
      hasUmbrella: false,
      heartTimer: 0,
    },
  ];
}

export function createTokyoCars(): TokyoCar[] {
  return [
    {
      x: 3 * TILE_SIZE,
      y: 9 * TILE_SIZE + 26,
      dir: 1,
      speed: 78,
      maxSpeed: 78,
      bodyColor: "#facc15",
      stripeColor: "#ef4444",
      isTaxi: true,
    },
    {
      x: 24 * TILE_SIZE,
      y: 11 * TILE_SIZE + 22,
      dir: -1,
      speed: 88,
      maxSpeed: 88,
      bodyColor: "#1e293b",
      stripeColor: "#22d3ee",
      isTaxi: false,
    },
  ];
}

export function isTokyoTileSolid(tx: number, ty: number): boolean {
  if (tx < 1 || tx >= TOKYO_COLS - 1 || ty < 4 || ty >= TOKYO_ROWS - 1) {
    return true;
  }
  for (const b of TOKYO_BUILDINGS) {
    if (tx >= b.tx && tx < b.tx + b.tw && ty >= b.ty && ty < b.ty + b.th) {
      return true;
    }
  }
  for (const p of TOKYO_PROPS) {
    if (p.type === "vending" && tx === p.tx && ty === p.ty) {
      return true;
    }
  }
  return false;
}
