export type TileKind =
  | "solid"
  | "void"
  | "plate"
  | "toggle"
  | "gate"
  | "bridge"
  | "wall_toggle"
  | "cracked_glass"
  | "spikes"
  | "exit"
  | "cage_wall"
  | "glitch_bridge"
  | "undo_ramp";

export interface RecordedFrame {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
}

export interface TileState {
  x: number;
  y: number;
  baseZ: number;
  height: number;
  kind: TileKind;
  initialKind: TileKind;
  initialHeight: number;
  broken: boolean;
  glassStress: number;
  hadStepper: boolean;
  openProgress: number; // 0 = closed/retracted, 1 = open/extended
  pressDepth: number;
  switchActive: boolean;
}

export interface CrateState {
  id: string;
  x: number;
  y: number;
  z: number;
  vz: number;
  locked: boolean;
  initialX: number;
  initialY: number;
  initialZ: number;
}

export interface GhostState {
  id: number;
  frames: RecordedFrame[];
  cursor: number;
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  shattered: boolean;
  holdTimer: number;
  fadeTimer: number;
  opacity: number;
  loopProgress: number;
}

export interface WardenState {
  x: number;
  y: number;
  z: number;
  minX: number;
  maxX: number;
  speed: number;
  dir: 1 | -1;
  angle: number;
  sweepPhase: number;
  cooldown: number;
  laserTimer: number;
}

export interface ExitRunnerState {
  x: number;
  y: number;
  z: number;
  startX: number;
  startY: number;
  startZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  state: "idle" | "running" | "perched";
  progress: number;
  legPhase: number;
}

export interface AiPlayerState {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  squished: boolean;
  escaped: boolean;
}

export interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  kind: "shard" | "glitch" | "spark";
}

export interface BuildStepItem {
  id: string;
  label: string;
  removed: boolean;
}

export interface LevelBlueprintTile {
  x: number;
  y: number;
  baseZ?: number;
  height?: number;
  kind: TileKind;
}

export interface LevelDefinition {
  index: number;
  code: string;
  title: string;
  subtitle: string;
  hint: string;
  deathQuip: string;
  width: number;
  height: number;
  spawn: { x: number; y: number; z: number };
  maxGhosts: number;
  playerIsGhost?: boolean;
  undoStolen?: boolean;
  metaBuilderMode?: boolean;
  bannerText?: string;
  tiles: LevelBlueprintTile[];
  crates?: Array<{ x: number; y: number; z: number; locked: boolean }>;
  warden?: { x: number; y: number; minX: number; maxX: number; speed: number };
  runawayExit?: {
    startX: number;
    startY: number;
    startZ: number;
    targetX: number;
    targetY: number;
    targetZ: number;
  };
  aiPlayer?: { x: number; y: number; z: number };
  buildSteps?: string[];
}

export type StatusTone = "info" | "warn" | "paradox";

export interface HudSnapshot {
  levelIndex: number;
  levelCode: string;
  levelTitle: string;
  subtitle: string;
  hint: string;
  deaths: number;
  undos: number;
  maxGhosts: number;
  activeGhosts: number;
  ghostLoopProgress: number | null;
  undoStolen: boolean;
  undoDetached: boolean;
  undoDropProgress: number;
  playerIsGhost: boolean;
  bannerText: string | null;
  buildHistory: BuildStepItem[];
  autoRedoRemaining: number | null;
  statusMessage: string | null;
  statusTone: StatusTone;
  completedLevels: number[];
  levelWon: boolean;
  gameWon: boolean;
  elapsedSeconds: number;
}
