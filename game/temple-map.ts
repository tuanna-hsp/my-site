import { TILE_SIZE } from "./maps";
import { TemplePalette } from "./sprites";
import { BoulderTrap, GateTile, Idol, SpikeTile, SwitchPlate, TorchSconce } from "./types";

// Three hand-made rooms: teach the traps, combine them, then run for it.
//   #  wall     t  wall torch    S  start    E  exit
//   R  relic    ^  spikes        a/b switch opening gate A/B
interface RoomPlan {
  name: string;
  hint: string;
  grid: string[];
  relics: string[];
  palette: TemplePalette;
  boulder?: { trigger: [number, number]; route: Array<[number, number]> };
}

export interface TempleRoom {
  name: string;
  hint: string;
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
  boulder: BoulderTrap | null;
  palette: TemplePalette;
}

const RELICS: Record<string, { name: string; color: string }> = {
  monkey: { name: "Golden Idol", color: "#ffd54f" },
  scarab: { name: "Emerald Scarab", color: "#4ade80" },
  crystal: { name: "Crystal Relic", color: "#38bdf8" },
  sun: { name: "Sun Medallion", color: "#fb923c" },
};

export const RELIC_IDS = Object.keys(RELICS);

const PLANS: RoomPlan[] = [
  {
    name: "Hall of Teeth",
    hint: "Find the stairs. Mind the floor.",
    relics: ["monkey"],
    grid: [
      "#####t########t######",
      "#.....#.............#",
      "#.....#.###########.#",
      "#..S....#....R....#.#",
      "#.....#.#.#######.#.#",
      "#.....#.#.......#.#^#",
      "####t##.#####.#.#.#.#",
      "#.......#.....#...#.#",
      "#.#######.#########.#",
      "#.........#####...^.#",
      "#####t#########.#####",
      "#E...^...^......#####",
      "#####################",
    ],
    palette: {
      floorA: "#6b5140", floorB: "#624a3b", floorLine: "#4a372e", floorHi: "#7d6350",
      top: "#2b2533", topHi: "#3b3345", brick: "#a5754d", brickHi: "#d6a26c", brickLine: "#76503a",
      leaf: "#4a7a3c", leafHi: "#86b04f", glyph: "#ffce6b",
    },
  },
  {
    name: "Chamber of Runes",
    hint: "Runes open gates. Relics hide in dead ends.",
    relics: ["scarab", "crystal"],
    grid: [
      "####t#####t#####t####",
      "#...^.#.......#.^...#",
      "#.###.#...S...#.###.#",
      "#...#.........A.#...#",
      "###.#.#.......#.#.###",
      "#a..#.#.......#.#..b#",
      "####t#####B#####t####",
      "#...^...........^...#",
      "#.#################.#",
      "#...#.....#.....#...#",
      "###.#.###.#.###.#.###",
      "#R..^...#.E.#...^..R#",
      "#####################",
    ],
    palette: {
      floorA: "#3f5a5b", floorB: "#395253", floorLine: "#293d42", floorHi: "#507071",
      top: "#1c2434", topHi: "#2a3548", brick: "#5b8a7a", brickHi: "#8fc4a5", brickLine: "#3c6160",
      leaf: "#3d8050", leafHi: "#8fd06a", glyph: "#7ff5e0",
    },
  },
  {
    name: "The Long Run",
    hint: "Something heavy is waiting above.",
    relics: ["sun"],
    grid: [
      "###t###########t#########",
      "#....#..................#",
      "#.S..#.################.#",
      "#......#######t#######R.#",
      "#....####...........###.#",
      "#########...........###.#",
      "#########.....E.....###.#",
      "#...................###.#",
      "#.#######...........###.#",
      "#.#####################.#",
      "#.#####################.#",
      "#.#####################.#",
      "#.###t#####.#####t#####.#",
      "#....^.........^........#",
      "#########################",
    ],
    boulder: {
      trigger: [10, 1],
      route: [[6, 1], [23, 1], [23, 13], [1, 13], [1, 7], [8, 7]],
    },
    palette: {
      floorA: "#5d3f4b", floorB: "#553945", floorLine: "#3e2936", floorHi: "#70505b",
      top: "#231a2c", topHi: "#35283f", brick: "#a04f45", brickHi: "#dd8060", brickLine: "#6d333a",
      leaf: "#6a5a33", leafHi: "#b08a45", glyph: "#ff9a5c",
    },
  },
];

export const ROOM_COUNT = PLANS.length;

const centre = (t: number) => t * TILE_SIZE + TILE_SIZE / 2;

export function createRoom(index: number): TempleRoom {
  const plan = PLANS[index];
  const cols = plan.grid[0].length;
  const room: TempleRoom = {
    name: plan.name,
    hint: plan.hint,
    cols,
    rows: plan.grid.length,
    walls: [],
    start: { tx: 0, ty: 0 },
    exit: { tx: 0, ty: 0 },
    idols: [],
    switches: [],
    gates: [],
    spikes: [],
    torches: [],
    boulder: null,
    palette: plan.palette,
  };

  plan.grid.forEach((row, ty) => {
    for (let tx = 0; tx < cols; tx++) {
      const c = row[tx];
      room.walls.push(c === "#" || c === "t");
      if (c === "S") room.start = { tx, ty };
      else if (c === "E") room.exit = { tx, ty };
      else if (c === "t") room.torches.push({ tx, ty, phase: tx * 1.7 + ty });
      else if (c === "^") {
        room.spikes.push({ tx, ty, phaseOffset: ((tx * 7 + ty * 3) % 14) / 5 });
      } else if (c === "R") {
        const id = plan.relics[room.idols.length];
        room.idols.push({ id, tx, ty, ...RELICS[id], collected: false });
      } else if (c === "a" || c === "b") {
        room.switches.push({ id: c, tx, ty, gateId: c.toUpperCase(), pressed: false });
      } else if (c === "A" || c === "B") {
        room.gates.push({ gateId: c, tx, ty, open: false, openProgress: 0 });
      }
    }
  });

  if (plan.boulder) {
    const route = plan.boulder.route.map(([tx, ty]) => ({ x: centre(tx), y: centre(ty) }));
    room.boulder = {
      active: false,
      warning: 0,
      route,
      leg: 0,
      x: route[0].x,
      y: route[0].y,
      speed: 118, // the explorer runs at 132
      radius: 14,
      rotation: 0,
      triggerTx: plan.boulder.trigger[0],
      triggerTy: plan.boulder.trigger[1],
    };
  }
  return room;
}
