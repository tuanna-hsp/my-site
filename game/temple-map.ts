import { TILE_SIZE } from "./maps";
import { TemplePalette } from "./sprites";
import { BoulderTrap, GateTile, Idol, SpikeTile, SwitchPlate, TorchSconce } from "./types";

// One hand-made maze. The west half teaches the traps, rune a opens the way
// east, and rune b opens the wormhole chamber in the middle.
//   #  wall     t  wall torch    S  start    E  wormhole
//   R  relic    ^  spikes        a/b switch opening gate A/B
export interface TempleRoom {
  cols: number;
  rows: number;
  walls: boolean[];
  start: { tx: number; ty: number };
  exit: { tx: number; ty: number };
  idols: Idol[];
  switches: SwitchPlate[];
  gates: GateTile[];
  spikes: SpikeTile[];
  torches: TorchSconce[];
  boulder: BoulderTrap;
  palette: TemplePalette;
}

const RELICS: Record<string, { name: string; color: string }> = {
  monkey: { name: "Golden Idol", color: "#ffd54f" },
  scarab: { name: "Emerald Scarab", color: "#4ade80" },
  crystal: { name: "Crystal Relic", color: "#38bdf8" },
  sun: { name: "Sun Medallion", color: "#fb923c" },
};

export const RELIC_IDS = Object.keys(RELICS);

const GRID = [
  "###t######t##########t#######",
  "#.....#.......#.............#",
  "#.....#.#####.#.###########.#",
  "#..S....#R..#.#.#...^.....#.#",
  "#.....#.#t#.#.#.#.###t###.#.#",
  "#.....#...^...A...#R......#.#",
  "###.###.#t####t#######t####.#",
  "#...#.....#.......#.......#.#",
  "#.##t##.#.#...E...B.##t##.#.#",
  "#..^..^.#.#.......#.#R..#.#.#",
  "#.#t#.###.##t####t#.###.#.#.#",
  "#.#a..#.......#b.....^..#.#.#",
  "#.##t##.#####.###########.#.#",
  "#...^.....R.^.###########...#",
  "#############################",
];

/** Relics in reading order of the R tiles. */
const RELIC_ORDER = ["monkey", "crystal", "sun", "scarab"];

const PALETTE: TemplePalette = {
  floorA: "#6b5140", floorB: "#624a3b", floorLine: "#4a372e", floorHi: "#7d6350",
  top: "#2b2533", topHi: "#3b3345", brick: "#a5754d", brickHi: "#d6a26c", brickLine: "#76503a",
  leaf: "#4a7a3c", leafHi: "#86b04f", glyph: "#ffce6b",
};

/** The boulder drops in behind the explorer and chases them down the east wall. */
const BOULDER_TRIGGER = [21, 1];
const BOULDER_ROUTE = [[17, 1], [27, 1], [27, 13], [25, 13], [25, 7], [19, 7]];

const centre = (t: number) => t * TILE_SIZE + TILE_SIZE / 2;

export function createMaze(): TempleRoom {
  const cols = GRID[0].length;
  const start = { x: BOULDER_ROUTE[0][0], y: BOULDER_ROUTE[0][1] };
  const room: TempleRoom = {
    cols,
    rows: GRID.length,
    walls: [],
    start: { tx: 0, ty: 0 },
    exit: { tx: 0, ty: 0 },
    idols: [],
    switches: [],
    gates: [],
    spikes: [],
    torches: [],
    boulder: {
      active: false,
      warning: 0,
      route: BOULDER_ROUTE.map(([tx, ty]) => ({ x: centre(tx), y: centre(ty) })),
      leg: 0,
      x: centre(start.x),
      y: centre(start.y),
      speed: 118, // the explorer runs at 132
      radius: 14,
      rotation: 0,
      triggerTx: BOULDER_TRIGGER[0],
      triggerTy: BOULDER_TRIGGER[1],
    },
    palette: PALETTE,
  };

  GRID.forEach((row, ty) => {
    for (let tx = 0; tx < cols; tx++) {
      const c = row[tx];
      room.walls.push(c === "#" || c === "t");
      if (c === "S") room.start = { tx, ty };
      else if (c === "E") room.exit = { tx, ty };
      else if (c === "t") room.torches.push({ tx, ty, phase: tx * 1.7 + ty });
      else if (c === "^") {
        room.spikes.push({ tx, ty, phaseOffset: ((tx * 7 + ty * 3) % 14) / 5 });
      } else if (c === "R") {
        const id = RELIC_ORDER[room.idols.length];
        room.idols.push({ id, tx, ty, ...RELICS[id], collected: false });
      } else if (c === "a" || c === "b") {
        room.switches.push({ id: c, tx, ty, gateId: c.toUpperCase(), pressed: false });
      } else if (c === "A" || c === "B") {
        room.gates.push({ gateId: c, tx, ty, open: false, openProgress: 0 });
      }
    }
  });

  return room;
}
