export type SceneId = "title" | "temple" | "wormhole" | "tokyo" | "interior";

export type Direction = "up" | "down" | "left" | "right";

export interface PlayerState {
  x: number;
  y: number;
  facing: Direction;
  walkFrame: number;
  walkTimer: number;
  moving: boolean;
  invulnTimer: number;
  /** Remaining waypoints of a tap-to-move walk. */
  path: Array<{ x: number; y: number }>;
  dashTimer: number;
  dashCooldown: number;
  dashX: number;
  dashY: number;
}

export interface Idol {
  id: string;
  tx: number;
  ty: number;
  name: string;
  color: string;
  collected: boolean;
}

export interface SwitchPlate {
  id: string;
  tx: number;
  ty: number;
  gateId: string;
  pressed: boolean;
}

export interface GateTile {
  gateId: string;
  tx: number;
  ty: number;
  open: boolean;
  openProgress: number;
}

export interface SpikeTile {
  tx: number;
  ty: number;
  phaseOffset: number;
}

export interface TorchSconce {
  tx: number;
  ty: number;
  phase: number;
}

export interface BoulderTrap {
  active: boolean;
  /** Seconds of rumbling and falling dust left before it drops. */
  warning: number;
  /** Route it rolls along, in world pixels, and the leg it is on. */
  route: Array<{ x: number; y: number }>;
  leg: number;
  x: number;
  y: number;
  speed: number;
  radius: number;
  rotation: number;
  triggerTx: number;
  triggerTy: number;
}

export type BuildingIcon = "github" | "linkedin" | "x" | "gmail" | "ramen";

export type BuildingStyle =
  | BuildingIcon
  | "office"
  | "zakkyo"
  | "mansion"
  | "capsule"
  | "konbini"
  | "machiya"
  | "sento"
  | "karaoke"
  | "pachinko"
  | "depato";

/** The five buildings that carry Anh Tuan's links and story. */
export interface TokyoLandmark {
  title: string;
  sign: string;
  subtitle: string;
  icon: BuildingIcon;
  flavorText: string;
  linkUrl?: string;
  linkLabel?: string;
  isEasterEgg?: boolean;
}

export interface TokyoBuilding {
  id: string;
  style: BuildingStyle;
  /** Footprint in tiles. The door is always on the south face. */
  tx: number;
  ty: number;
  tw: number;
  th: number;
  /** Extra pixels the building towers above its footprint. */
  rise: number;
  doorTx: number;
  doorTy: number;
  neonColor: string;
  accentColor: string;
  landmark?: TokyoLandmark;
  /** One-liner shown when a passer-by tries the door. */
  line: string;
}

export type TokyoPropType =
  | "vending"
  | "portal"
  | "telescope"
  | "sakura"
  | "pine"
  | "lamp"
  | "pole"
  | "bench"
  | "lantern"
  | "bikes"
  | "pagoda"
  | "shrine";

export interface TokyoProp {
  id: string;
  tx: number;
  ty: number;
  type: TokyoPropType;
}

export interface TokyoNpc {
  id: string;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  vx: number;
  vy: number;
  facing: Direction;
  walkFrame: number;
  walkTimer: number;
  pauseTimer: number;
  type: "shiba" | "cat" | "pedestrian";
  color: string;
  accentColor: string;
  heartTimer: number;
  /** Speech bubble. */
  say?: string;
  sayTimer: number;
  lines?: string[];
  nextLine: number;
  role?: "mochi" | "owner";
}

export interface TokyoCar {
  x: number;
  y: number;
  dir: 1 | -1;
  speed: number;
  maxSpeed: number;
  bodyColor: string;
  stripeColor: string;
  kind: "taxi" | "sedan" | "bus" | "truck";
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface FloatingPop {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface DialogPayload {
  title: string;
  badge: string;
  text: string;
  accentColor: string;
  linkUrl?: string;
  linkLabel?: string;
  /** Set when the building can be explored. */
  enterId?: BuildingIcon;
}

export interface HudState {
  scene: SceneId;
  relics: number;
  relicsTotal: number;
  /** Relics found on any run, saved between visits. */
  relicsEver: number;
  nearbyInteractive: boolean;
  runTime: number;
  banner: string;
  bannerSub: string;
  best: number | null;
  catHome: boolean;
}

export interface GameCallbacks {
  onHudUpdate: (hud: HudState) => void;
  onDialogOpen: (dialog: DialogPayload) => void;
}
