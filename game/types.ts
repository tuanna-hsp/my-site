export type SceneId = "temple" | "wormhole" | "tokyo";

export type Direction = "up" | "down" | "left" | "right";

export interface PlayerState {
  x: number;
  y: number;
  facing: Direction;
  walkFrame: number;
  walkTimer: number;
  moving: boolean;
  invulnTimer: number;
  targetX: number | null;
  targetY: number | null;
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
  triggered: boolean;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  x: number;
  y: number;
  speed: number;
  radius: number;
  rotation: number;
  triggerMinTx: number;
  triggerMaxTx: number;
  triggerMinTy: number;
  triggerMaxTy: number;
  cooldown: number;
}

export type BuildingIcon = "github" | "linkedin" | "x" | "gmail" | "ramen";

export interface TokyoBuilding {
  id: string;
  title: string;
  jpSign: string;
  sideJp: string;
  subtitle: string;
  neonColor: string;
  accentColor: string;
  bodyColor: string;
  tx: number;
  ty: number;
  tw: number;
  th: number;
  doorTx: number;
  doorTy: number;
  linkUrl?: string;
  linkLabel?: string;
  icon: BuildingIcon;
  flavorText: string;
  isEasterEgg?: boolean;
}

export interface TokyoProp {
  id: string;
  tx: number;
  ty: number;
  type: "vending" | "portal";
  label: string;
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
  hasUmbrella?: boolean;
  heartTimer: number;
}

export interface TokyoCar {
  x: number;
  y: number;
  dir: 1 | -1;
  speed: number;
  maxSpeed: number;
  bodyColor: string;
  stripeColor: string;
  isTaxi: boolean;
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

export interface SakuraPetal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  swayPhase: number;
  size: number;
  alpha: number;
}

export interface RainDrop {
  x: number;
  y: number;
  speed: number;
  len: number;
  alpha: number;
}

export interface DialogPayload {
  title: string;
  badge: string;
  text: string;
  accentColor: string;
  linkUrl?: string;
  linkLabel?: string;
  icon?: BuildingIcon;
}

export interface HudState {
  scene: SceneId;
  idolsFound: number;
  idolsTotal: number;
  nearbyInteractive: boolean;
}

export interface GameCallbacks {
  onHudUpdate: (hud: HudState) => void;
  onDialogOpen: (dialog: DialogPayload) => void;
}
