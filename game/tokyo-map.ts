import { TILE_SIZE } from "./maps";
import {
  BuildingStyle,
  TokyoBuilding,
  TokyoCar,
  TokyoNpc,
  TokyoProp,
  TokyoPropType,
} from "./types";

// ==================== TOKYO BAY CITY ====================
// One waterfront street, sized to fit a desktop screen: 54 columns x 30 rows.
//   0..8    Sky, Mt. Fuji and the far shore
//   9..11   Tokyo Bay
//   12..14  Bayfront promenade (spawn + telescopes)
//   15      Hedge and cherry trees
//   16..22  Buildings         -> doors on row 23
//   24..27  Boulevard
//   28..29  Far pavement and hedge
export const TOKYO_COLS = 54;
export const TOKYO_ROWS = 30;
export const HORIZON_Y = 9 * TILE_SIZE;
export const SHORE_Y = 12 * TILE_SIZE;
export const ROAD_TOP = 24;
export const ROAD_BOTTOM = 28;

export const TOKYO_SPAWN = { tx: 29, ty: 13 };

/** The walkway from the promenade down to the street: [first col, width]. */
export const PASSAGE: [number, number] = [27, 5];

const SIGNS: Partial<Record<BuildingStyle, { text: string; relic: string }>> = {
  denki: { text: "DENKI", relic: "crystal" },
  kissa: { text: "KISSA", relic: "monkey" },
  tower: { text: "SKYLINE", relic: "sun" },
  arcade: { text: "ARCADE", relic: "scarab" },
};

const LINES: Record<BuildingStyle, string> = {
  denki: "Ten floors of cables",
  kissa: "Coffee's on",
  tower: "Lift goes to the stars",
  arcade: "New high score!",
  konbini: "Irasshaimase!",
  zakkyo: "Six bars, no seats",
  karaoke: "Someone's off-key",
};

const NEON = ["#22d3ee", "#f472b6", "#fbbf24", "#a3e635", "#fb7185", "#a78bfa"];

type Plot = [BuildingStyle, number, number];

function block(ty: number, th: number, plots: Plot[]): TokyoBuilding[] {
  return plots.map(([style, tx, rise]) => {
    const tw = WIDTHS[style];
    return {
      id: `${style}-${tx}`,
      style,
      tx,
      ty,
      tw,
      th,
      rise,
      doorTx: tx + Math.floor(tw / 2),
      doorTy: ty + th,
      neonColor: BRAND[style] || NEON[(tx * 5 + ty) % NEON.length],
      accentColor: NEON[(tx * 3 + ty + 2) % NEON.length],
      sign: SIGNS[style],
      line: LINES[style],
    };
  });
}

const BRAND: Partial<Record<BuildingStyle, string>> = {
  denki: "#22d3ee",
  tower: "#38bdf8",
  arcade: "#f472b6",
  kissa: "#fbbf24",
};

const WIDTHS: Record<BuildingStyle, number> = {
  denki: 8,
  tower: 7,
  arcade: 9,
  kissa: 8,
  konbini: 6,
  zakkyo: 3,
  karaoke: 4,
};

export const TOKYO_BUILDINGS: TokyoBuilding[] = block(16, 7, [
  ["zakkyo", 2, 6],
  ["denki", 5, 18],
  ["konbini", 13, 0],
  ["kissa", 19, 0],
  ["tower", 32, 30],
  ["arcade", 39, 8],
  ["karaoke", 48, 0],
]);

function props(type: TokyoPropType, spots: Array<[number, number]>): TokyoProp[] {
  return spots.map(([tx, ty]) => ({ id: `${type}-${tx}-${ty}`, tx, ty, type }));
}

function inPassage(tx: number): boolean {
  return tx >= PASSAGE[0] && tx < PASSAGE[0] + PASSAGE[1];
}

function hedgeTrees(): Array<[number, number]> {
  const spots: Array<[number, number]> = [];
  for (let tx = 3; tx < TOKYO_COLS - 3; tx += 3) {
    if (!inPassage(tx) && !inPassage(tx + 1)) spots.push([tx, 15]);
  }
  return spots;
}

export const TOKYO_PROPS: TokyoProp[] = [
  ...props("telescope", [
    [18, 12],
    [26, 12],
    [33, 12],
  ]),
  ...props("vending", [
    [27, 23],
    [45, 28],
  ]),
  ...props("portal", [[49, 13]]),
  ...props("pagoda", [[4, 13]]),
  ...props("sakura", [...hedgeTrees(), [12, 28], [36, 28]] as Array<[number, number]>),
  ...props("lamp", [
    [13, 12],
    [22, 12],
    [37, 12],
    [45, 12],
    [4, 23],
    [18, 23],
    [32, 23],
    [47, 23],
    [7, 28],
    [20, 28],
    [41, 28],
  ]),
  ...props("bench", [
    [15, 14],
    [35, 14],
    [42, 14],
  ]),
  ...props("bikes", [
    [11, 23],
    [31, 28],
  ]),
];

export const VENDING_DRINKS = [
  "Boss Coffee",
  "Melon Soda",
  "Matcha Latte",
  "Yuzu Fizz",
];

const solid: boolean[] = [];

function buildSolidity(): void {
  const mark = (tx: number, ty: number, tw = 1, th = 1) => {
    for (let y = ty; y < ty + th; y++) {
      for (let x = tx; x < tx + tw; x++) solid[y * TOKYO_COLS + x] = true;
    }
  };
  for (let ty = 0; ty < TOKYO_ROWS; ty++) {
    for (let tx = 0; tx < TOKYO_COLS; tx++) {
      const edge =
        tx < 2 || tx >= TOKYO_COLS - 2 || ty < 12 || ty >= TOKYO_ROWS - 1;
      solid.push(edge || (ty === 15 && !inPassage(tx)));
    }
  }
  for (const b of TOKYO_BUILDINGS) mark(b.tx, b.ty, b.tw, b.th);
  for (const p of TOKYO_PROPS) {
    if (p.type === "portal") continue;
    if (p.type === "pagoda") mark(p.tx, p.ty - 1, 5, 2);
    else mark(p.tx, p.ty);
  }
}
buildSolidity();

export function isTokyoTileSolid(tx: number, ty: number): boolean {
  if (tx < 0 || tx >= TOKYO_COLS || ty < 0 || ty >= TOKYO_ROWS) return true;
  return solid[ty * TOKYO_COLS + tx];
}

/** Which wanderers play the lost-cat quest (indexes into the list below). */
const MOCHI = 1;
const OWNER = 7;

const CHATTER: string[][] = [
  ["Fuji-san is out tonight!", "You only see it this clear a few times a year."],
  ["Try a telescope on the promenade.", "You can count the snow gullies."],
  ["That kissa has the best coffee.", "Showa prices, too."],
  ["That glass tower catches the sunset.", "I think the elevator never stops."],
  ["Signs go dark until relics come home.", "The temple still has a few, I hear."],
  ["Hold Shift to dash.", "Taxis brake for you. Mostly."],
  ["Watch the trains cross the bay.", "Every one is on time."],
  ["There is a strange torii down the promenade.", "It hums at night..."],
];

export function createTokyoNpcs(): TokyoNpc[] {
  const coats = ["#ec4899", "#38bdf8", "#a855f7", "#f97316", "#14b8a6", "#e2e8f0"];
  const spots: Array<[TokyoNpc["type"], number, number]> = [
    ["shiba", 35, 13],
    ["cat", 11, 13],
    ["pedestrian", 21, 13],
    ["pedestrian", 40, 13],
    ["pedestrian", 29, 19],
    ["pedestrian", 9, 23],
    ["pedestrian", 22, 23],
    ["pedestrian", 37, 23],
    ["pedestrian", 44, 23],
    ["pedestrian", 25, 28],
  ];
  return spots.map(([type, tx, ty], i) => {
    const x = tx * TILE_SIZE + TILE_SIZE / 2;
    const y = ty * TILE_SIZE + TILE_SIZE / 2;
    return {
      id: `${type}-${i}`,
      x,
      y,
      homeX: x,
      homeY: y,
      vx: 0,
      vy: 0,
      facing: i % 2 ? "left" : "right",
      walkFrame: 0,
      walkTimer: 0,
      pauseTimer: 0.4 + (i % 5) * 0.35,
      type,
      color: coats[i % coats.length],
      accentColor: coats[(i + 2) % coats.length],
      heartTimer: 0,
      sayTimer: 0,
      nextLine: 0,
      role: i === MOCHI ? "mochi" : i === OWNER ? "owner" : undefined,
      lines: type === "pedestrian" ? CHATTER[i % CHATTER.length] : undefined,
    };
  });
}

export function createTokyoCars(): TokyoCar[] {
  const east = 25 * TILE_SIZE;
  const west = 27 * TILE_SIZE;
  const make = (
    col: number,
    dir: 1 | -1,
    kind: TokyoCar["kind"],
    bodyColor: string,
    stripeColor: string
  ): TokyoCar => ({
    x: col * TILE_SIZE,
    y: dir === 1 ? east : west,
    dir,
    speed: dir === 1 ? 92 : 104,
    maxSpeed: dir === 1 ? 92 : 104,
    bodyColor,
    stripeColor,
    kind,
  });
  return [
    make(4, 1, "taxi", "#facc15", "#ef4444"),
    make(20, 1, "bus", "#16a34a", "#fef3c7"),
    make(40, 1, "sedan", "#e2e8f0", "#64748b"),
    make(12, -1, "truck", "#fb923c", "#7c2d12"),
    make(30, -1, "taxi", "#16a34a", "#facc15"),
    make(48, -1, "sedan", "#be123c", "#fecdd3"),
  ];
}
