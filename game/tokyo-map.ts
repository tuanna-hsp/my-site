import { TILE_SIZE } from "./maps";
import {
  BuildingStyle,
  TokyoBuilding,
  TokyoCar,
  TokyoLandmark,
  TokyoNpc,
  TokyoProp,
  TokyoPropType,
} from "./types";

// ==================== TOKYO BAY CITY ====================
// 84 columns x 48 rows. Every facade faces south, onto its own street:
//   0..8    Sky, Mt. Fuji and the far shore (parallax)
//   9..11   Tokyo Bay
//   12..14  Bayfront promenade (spawn + telescopes)
//   15      Hedge and cherry trees
//   16..22  Uptown block      -> doors on row 23
//   24..27  Boulevard
//   29..35  Midtown block     -> doors on row 36
//   36..38  Shopping lane
//   39..44  Old town (east) / shrine garden (west) -> doors on row 45
//   45..46  Back lane
export const TOKYO_COLS = 84;
export const TOKYO_ROWS = 48;
export const HORIZON_Y = 9 * TILE_SIZE;
export const SHORE_Y = 12 * TILE_SIZE;
export const ROAD_TOP = 24;
export const ROAD_BOTTOM = 28;
export const GARDEN_COLS = 34;

export const TOKYO_SPAWN = { tx: 42, ty: 13 };

/** North-south passages cutting through the blocks: [first col, width]. */
export const PASSAGES: Array<[number, number]> = [
  [20, 2],
  [40, 4],
  [62, 2],
];

export const POND = { tx: 14, ty: 41, tw: 7, th: 3 };

const LANDMARKS: Record<string, TokyoLandmark> = {
  github: {
    title: "Akihabara Tech Tower",
    sign: "GITHUB",
    subtitle: "GITHUB • @tuanna-hsp",
    icon: "github",
    linkUrl: "https://github.com/tuanna-hsp",
    linkLabel: "Open GitHub",
    flavorText:
      "Humming servers, open-source repositories, and late-night commits glow behind Akihabara's neon glass.",
  },
  linkedin: {
    title: "Marunouchi HQ",
    sign: "LINKEDIN",
    subtitle: "LINKEDIN • tuanna-dev",
    icon: "linkedin",
    linkUrl: "https://www.linkedin.com/in/tuanna-dev",
    linkLabel: "Open LinkedIn",
    flavorText:
      "A sleek glass tower overlooking the scramble crossing. Connect professionally with Anh Tuan.",
  },
  x: {
    title: "Shibuya Neon Arcade",
    sign: "X",
    subtitle: "X • @tuanna_dev",
    icon: "x",
    linkUrl: "https://x.com/tuanna_dev",
    linkLabel: "Open X",
    flavorText:
      "Flashing arcade marquees, thoughts, tech threads, and digital sparks across the Shibuya skyline.",
  },
  gmail: {
    title: "Tokyo Post & Kissa",
    sign: "GMAIL",
    subtitle: "GMAIL • email@tuanna.dev",
    icon: "gmail",
    linkUrl: "mailto:email@tuanna.dev",
    linkLabel: "Send Email",
    flavorText:
      "A warm Showa-era kissaten beside a crimson postbox. Send a direct message to Anh Tuan's inbox.",
  },
  ramen: {
    title: "Day Dreamer's Ramen",
    sign: "RAMEN",
    subtitle: "ANH TUAN",
    icon: "ramen",
    isEasterEgg: true,
    flavorText:
      "Anh Tuan — software engineer, day dreamer, and builder of playful corners on the web.",
  },
};

const LINES: Record<BuildingStyle, string> = {
  github: "",
  linkedin: "",
  x: "",
  gmail: "",
  ramen: "",
  office: "Everyone went home",
  zakkyo: "Six bars, no seats",
  mansion: "Smells like curry",
  capsule: "Occupied. Zzz...",
  konbini: "Irasshaimase!",
  machiya: "Reservations only",
  sento: "Hot water's on",
  karaoke: "Someone's off-key",
  pachinko: "LOUD in there",
  depato: "Opens at 10:00",
};

const NEON = ["#22d3ee", "#f472b6", "#fbbf24", "#a3e635", "#fb7185", "#a78bfa"];

type Plot = [BuildingStyle, number, number];

function block(ty: number, th: number, plots: Plot[]): TokyoBuilding[] {
  return plots.map(([style, tx, rise]) => {
    const tw = WIDTHS[style];
    return {
      id: LANDMARKS[style] ? style : `${style}-${tx}-${ty}`,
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
      landmark: LANDMARKS[style],
      line: LINES[style],
    };
  });
}

const BRAND: Partial<Record<BuildingStyle, string>> = {
  github: "#22d3ee",
  linkedin: "#38bdf8",
  x: "#f472b6",
  gmail: "#fb7185",
  ramen: "#fbbf24",
};

const WIDTHS: Record<BuildingStyle, number> = {
  github: 8,
  linkedin: 7,
  x: 9,
  gmail: 8,
  ramen: 8,
  office: 5,
  zakkyo: 3,
  mansion: 5,
  capsule: 4,
  konbini: 6,
  machiya: 5,
  sento: 7,
  karaoke: 4,
  pachinko: 7,
  depato: 7,
};

export const TOKYO_BUILDINGS: TokyoBuilding[] = [
  // Uptown: tall towers along the boulevard
  ...block(16, 7, [
    ["capsule", 2, 6],
    ["zakkyo", 6, 0],
    ["mansion", 9, 14],
    ["konbini", 14, 0],
    ["github", 22, 18],
    ["zakkyo", 30, 0],
    ["linkedin", 33, 30],
    ["x", 44, 8],
    ["karaoke", 53, 0],
    ["office", 57, 26],
    ["depato", 64, 20],
    ["zakkyo", 71, 4],
    ["capsule", 74, 16],
    ["karaoke", 78, 0],
  ]),
  // Midtown: mixed-use blocks over the shopping lane
  ...block(29, 7, [
    ["sento", 2, 0],
    ["zakkyo", 9, 12],
    ["capsule", 12, 0],
    ["karaoke", 16, 8],
    ["gmail", 22, 0],
    ["office", 30, 18],
    ["mansion", 35, 0],
    ["zakkyo", 44, 10],
    ["pachinko", 47, 0],
    ["capsule", 54, 14],
    ["karaoke", 58, 0],
    ["konbini", 64, 0],
    ["mansion", 70, 16],
    ["pachinko", 75, 0],
  ]),
  // Old town: low wooden houses under tiled roofs
  ...block(39, 6, [
    ["machiya", 34, 0],
    ["ramen", 44, 0],
    ["machiya", 52, 0],
    ["machiya", 57, 0],
    ["machiya", 64, 0],
    ["sento", 69, 0],
    ["machiya", 76, 0],
  ]),
];

function props(type: TokyoPropType, spots: Array<[number, number]>): TokyoProp[] {
  return spots.map(([tx, ty]) => ({ id: `${type}-${tx}-${ty}`, tx, ty, type }));
}

function inPassage(tx: number): boolean {
  return PASSAGES.some(([x, w]) => tx >= x && tx < x + w);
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
    [13, 12],
    [39, 12],
    [45, 12],
    [70, 12],
  ]),
  ...props("vending", [
    [19, 23],
    [52, 28],
    [38, 36],
    [68, 36],
    [61, 45],
  ]),
  ...props("portal", [[27, 43]]),
  ...props("pagoda", [[4, 13]]),
  ...props("shrine", [[6, 42]]),
  ...props("sakura", [
    ...hedgeTrees(),
    [4, 45],
    [12, 40],
    [13, 45],
    [22, 40],
    [23, 45],
    [31, 40],
    [32, 45],
    [10, 28],
    [32, 28],
    [58, 28],
    [76, 28],
  ] as Array<[number, number]>),
  ...props("pine", [
    [3, 40],
    [16, 45],
    [25, 40],
    [29, 46],
  ]),
  ...props("lamp", [
    [18, 12],
    [27, 12],
    [36, 12],
    [48, 12],
    [57, 12],
    [66, 12],
    [76, 12],
    [5, 23],
    [25, 23],
    [39, 23],
    [44, 23],
    [54, 23],
    [70, 23],
    [15, 28],
    [27, 28],
    [39, 28],
    [44, 28],
    [65, 28],
  ]),
  ...props("pole", [
    [8, 38],
    [18, 38],
    [30, 38],
    [46, 38],
    [57, 38],
    [68, 38],
    [79, 38],
  ]),
  ...props("bench", [
    [23, 14],
    [32, 14],
    [51, 14],
    [60, 14],
    [73, 14],
    [18, 40],
  ]),
  ...props("lantern", [
    [5, 44],
    [10, 44],
    [25, 45],
    [30, 43],
  ]),
  ...props("bikes", [
    [12, 23],
    [60, 28],
    [36, 38],
    [74, 38],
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
    else if (p.type === "shrine") mark(p.tx, p.ty - 2, 4, 3);
    else mark(p.tx, p.ty);
  }
  mark(POND.tx, POND.ty, POND.tw, POND.th);
}
buildSolidity();

export function isTokyoTileSolid(tx: number, ty: number): boolean {
  if (tx < 0 || tx >= TOKYO_COLS || ty < 0 || ty >= TOKYO_ROWS) return true;
  return solid[ty * TOKYO_COLS + tx];
}

/** Which wanderers play the lost-cat quest (indexes into the list below). */
const MOCHI = 1;
const OWNER = 15;

const CHATTER: string[][] = [
  ["Fuji-san is out tonight!", "You only see it this clear a few times a year."],
  ["Try a telescope on the promenade.", "You can count the snow gullies."],
  ["The post office smells of coffee.", "Best kissaten in the city."],
  ["That glass tower? Marunouchi HQ.", "I think the elevator never stops."],
  ["Signs go dark until relics come home.", "The temple still has a few, I hear."],
  ["Hold Shift to dash.", "Taxis brake for you. Mostly."],
  ["The ramen place is down in old town.", "Look for the red roof."],
  ["The shrine garden is quiet at night.", "There is a strange torii in there..."],
];

export function createTokyoNpcs(): TokyoNpc[] {
  const coats = ["#ec4899", "#38bdf8", "#a855f7", "#f97316", "#14b8a6", "#e2e8f0"];
  const spots: Array<[TokyoNpc["type"], number, number]> = [
    ["shiba", 47, 13],
    ["cat", 24, 41],
    ["cat", 56, 45],
    ["shiba", 65, 37],
    ["pedestrian", 30, 13],
    ["pedestrian", 55, 14],
    ["pedestrian", 16, 13],
    ["pedestrian", 68, 13],
    ["pedestrian", 41, 19],
    ["pedestrian", 10, 23],
    ["pedestrian", 29, 23],
    ["pedestrian", 60, 23],
    ["pedestrian", 42, 31],
    ["pedestrian", 14, 37],
    ["pedestrian", 25, 37],
    ["pedestrian", 50, 37],
    ["pedestrian", 59, 37],
    ["pedestrian", 72, 37],
    ["pedestrian", 54, 45],
    ["pedestrian", 22, 43],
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
    make(24, 1, "bus", "#16a34a", "#fef3c7"),
    make(46, 1, "sedan", "#e2e8f0", "#64748b"),
    make(66, 1, "truck", "#38bdf8", "#1e293b"),
    make(12, -1, "sedan", "#1e293b", "#22d3ee"),
    make(34, -1, "truck", "#fb923c", "#7c2d12"),
    make(52, -1, "taxi", "#16a34a", "#facc15"),
    make(74, -1, "sedan", "#be123c", "#fecdd3"),
  ];
}
