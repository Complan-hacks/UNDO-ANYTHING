import { UnplayAudio } from "@/lib/game/audio";
import { UNPLAY_LEVELS } from "@/lib/game/levels";
import type {
  AiPlayerState,
  BuildStepItem,
  CrateState,
  ExitRunnerState,
  GhostState,
  HudSnapshot,
  LevelDefinition,
  Particle,
  RecordedFrame,
  StatusTone,
  TileState,
  WardenState,
} from "@/lib/game/types";

const GRAVITY = 26;
const JUMP_VELOCITY = 8.4;
const MOVE_SPEED = 4.25;
const MOVE_ACCEL = MOVE_SPEED / 0.07; // reaches full speed in ~70ms
const MOVE_FRICTION = MOVE_SPEED / 0.05; // stops cleanly in ~50ms
const PLAYER_RADIUS = 0.27;
const CRATE_RADIUS = 0.38;
const GHOST_HEAD_HEIGHT = 1.05;
const COYOTE_TIME = 0.11;
const JUMP_BUFFER_TIME = 0.12;

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  jump: boolean;
}

export interface RewindTrailState {
  points: Array<{ x: number; y: number; z: number }>;
  timer: number;
  maxTimer: number;
}

export interface EngineRenderState {
  level: LevelDefinition;
  tiles: TileState[];
  crates: CrateState[];
  ghosts: GhostState[];
  player: {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    dx: number;
    dy: number;
    grounded: boolean;
    dead: boolean;
    squintTimer: number;
    walkPhase: number;
    idlePhase: number;
    squashX: number;
    squashY: number;
    blinking: boolean;
    isGhost: boolean;
  };
  warden: WardenState | null;
  runawayExit: ExitRunnerState | null;
  aiPlayer: AiPlayerState | null;
  particles: Particle[];
  currentRecording: RecordedFrame[];
  rewindTrail: RewindTrailState | null;
  vhsTimer: number;
  shakeTimer: number;
  shakeIntensity: number;
  undoDetached: boolean;
  undoDropProgress: number;
  hudSnapshot: HudSnapshot;
}

function tileTopZ(t: TileState): number {
  if (t.kind === "gate") return t.baseZ;
  return t.baseZ + t.height - 1;
}

function isTileWalkable(t: TileState): boolean {
  if (t.broken) return false;
  if (t.kind === "void") return false;
  if (t.kind === "bridge") return t.openProgress >= 0.55;
  if (t.kind === "glitch_bridge") return t.height >= 0.5;
  if (t.kind === "cage_wall") return false;
  if (t.kind === "wall_toggle") return false;
  if (t.kind === "gate") {
    // Passable on top when open, or blocks below when closed
    return t.openProgress >= 0.65;
  }
  return t.height > 0;
}

function getBlockingHeight(t: TileState): number | null {
  if (t.broken) return null;
  if (t.kind === "cage_wall") {
    return t.baseZ + t.height;
  }
  if (t.kind === "wall_toggle" && t.switchActive) {
    return t.baseZ + t.height;
  }
  if (t.kind === "gate" && t.openProgress < 0.65) {
    return t.baseZ + t.height;
  }
  return null;
}

export class UnplayEngine {
  public readonly audio = new UnplayAudio();
  private onHudChange: (snapshot: HudSnapshot) => void;

  private levelIndex = 0;
  private level: LevelDefinition = UNPLAY_LEVELS[0];
  private tiles: TileState[] = [];
  private crates: CrateState[] = [];
  private ghosts: GhostState[] = [];
  private currentRecording: RecordedFrame[] = [];
  private ghostSeq = 1;

  private player = {
    x: 0.8,
    y: 2,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    dx: 1,
    dy: 0,
    grounded: true,
    dead: false,
    squintTimer: 0,
    walkPhase: 0,
    idlePhase: 0,
    squashX: 1,
    squashY: 1,
    blinking: false,
    isGhost: false,
  };

  private warden: WardenState | null = null;
  private runawayExit: ExitRunnerState | null = null;
  private aiPlayer: AiPlayerState | null = null;
  private particles: Particle[] = [];
  private rewindTrail: RewindTrailState | null = null;

  private buildHistory: BuildStepItem[] = [];
  private autoRedoRemaining: number | null = null;

  private deaths = 0;
  private undos = 0;
  private totalTime = 0;
  private completedSet = new Set<number>();

  private levelWon = false;
  private gameWon = false;
  private winDelayTimer = 0;
  private deathResetTimer = 0;
  private paradoxTriggered = false;

  private vhsTimer = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private undoDetached = false;
  private undoDropProgress = 0;

  private statusMessage: string | null = null;
  private statusTone: StatusTone = "info";
  private statusTimer = 0;

  private stepSfxCooldown = 0;
  private jumpHeldLast = false;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private blinkCooldown = 3.2;
  private blinkDuration = 0;
  private lastHudKey = "";
  private toggleLatched = false;

  constructor(onHudChange: (snapshot: HudSnapshot) => void) {
    this.onHudChange = onHudChange;
    this.loadLevel(0, false);
  }

  public getRenderState(): EngineRenderState {
    return {
      level: this.level,
      tiles: this.tiles,
      crates: this.crates,
      ghosts: this.ghosts,
      player: this.player,
      warden: this.warden,
      runawayExit: this.runawayExit,
      aiPlayer: this.aiPlayer,
      particles: this.particles,
      currentRecording: this.currentRecording,
      rewindTrail: this.rewindTrail,
      vhsTimer: this.vhsTimer,
      shakeTimer: this.shakeTimer,
      shakeIntensity: this.shakeIntensity,
      undoDetached: this.undoDetached,
      undoDropProgress: this.undoDropProgress,
      hudSnapshot: this.buildHudSnapshot(),
    };
  }

  public loadLevel(index: number, resetRunStats = false): void {
    const safeIdx = Math.max(0, Math.min(UNPLAY_LEVELS.length - 1, index));
    this.levelIndex = safeIdx;
    this.level = UNPLAY_LEVELS[safeIdx];

    if (resetRunStats) {
      this.deaths = 0;
      this.undos = 0;
      this.totalTime = 0;
      this.completedSet.clear();
      this.gameWon = false;
    }

    this.tiles = this.level.tiles.map((t) => ({
      x: t.x,
      y: t.y,
      baseZ: t.baseZ ?? 0,
      height: t.height ?? 1,
      kind: t.kind,
      initialKind: t.kind,
      initialHeight: t.height ?? 1,
      broken: false,
      glassStress: 0,
      hadStepper: false,
      openProgress: this.level.metaBuilderMode && t.kind === "bridge" ? 1 : 0,
      pressDepth: 0,
      switchActive: false,
    }));

    this.crates = (this.level.crates ?? []).map((c, idx) => ({
      id: `crate-${idx}`,
      x: c.x,
      y: c.y,
      z: c.z,
      vz: 0,
      locked: c.locked,
      initialX: c.x,
      initialY: c.y,
      initialZ: c.z,
    }));

    this.ghosts = [];
    this.currentRecording = [];
    this.particles = [];
    this.rewindTrail = null;
    this.resetPlayerToSpawn();

    this.warden = this.level.warden
      ? {
          x: this.level.warden.x,
          y: this.level.warden.y,
          z: 0.65,
          minX: this.level.warden.minX,
          maxX: this.level.warden.maxX,
          speed: this.level.warden.speed,
          dir: -1,
          angle: -Math.PI * 0.5 + Math.sin(0.8) * 1.15,
          sweepPhase: 0.8,
          cooldown: 0.6,
          laserTimer: 0,
        }
      : null;

    this.runawayExit = this.level.runawayExit
      ? {
          x: this.level.runawayExit.startX,
          y: this.level.runawayExit.startY,
          z: this.level.runawayExit.startZ,
          startX: this.level.runawayExit.startX,
          startY: this.level.runawayExit.startY,
          startZ: this.level.runawayExit.startZ,
          targetX: this.level.runawayExit.targetX,
          targetY: this.level.runawayExit.targetY,
          targetZ: this.level.runawayExit.targetZ,
          state: "idle",
          progress: 0,
          legPhase: 0,
        }
      : null;

    this.aiPlayer = this.level.aiPlayer
      ? {
          x: this.level.aiPlayer.x,
          y: this.level.aiPlayer.y,
          z: this.level.aiPlayer.z,
          dx: 1,
          dy: 0,
          squished: false,
          escaped: false,
        }
      : null;

    this.buildHistory = (this.level.buildSteps ?? []).map((label, i) => ({
      id: `step-${i + 1}`,
      label,
      removed: false,
    }));

    this.autoRedoRemaining = null;
    this.levelWon = false;
    this.winDelayTimer = 0;
    this.deathResetTimer = 0;
    this.paradoxTriggered = false;
    this.vhsTimer = 0;
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this.undoDetached = false;
    this.undoDropProgress = 0;
    this.toggleLatched = false;

    this.setStatus(this.level.subtitle, "info", 4.5);
    this.emitHud(true);
  }

  public resetLevel(): void {
    this.loadLevel(this.levelIndex, false);
  }

  public restartFullGame(): void {
    this.loadLevel(0, true);
  }

  private resetPlayerToSpawn(): void {
    this.player.x = this.level.spawn.x;
    this.player.y = this.level.spawn.y;
    this.player.z = this.level.spawn.z;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.vz = 0;
    this.player.dx = 1;
    this.player.dy = 0;
    this.player.grounded = true;
    this.player.dead = false;
    this.player.squintTimer = 0;
    this.player.walkPhase = 0;
    this.player.idlePhase = 0;
    this.player.squashX = 1;
    this.player.squashY = 1;
    this.player.blinking = false;
    this.player.isGhost = Boolean(this.level.playerIsGhost);
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
  }

  private setStatus(message: string | null, tone: StatusTone = "info", duration = 3.5): void {
    this.statusMessage = message;
    this.statusTone = tone;
    this.statusTimer = message ? duration : 0;
  }

  public triggerUndo(byWarden = false): boolean {
    if (this.levelWon || this.gameWon || this.player.dead) return false;

    if (this.level.undoStolen && !byWarden) {
      this.audio.death();
      this.setStatus("UNDO [Z] STOLEN BY WARDEN. WALK INTO ITS LASER.", "warn", 3.0);
      this.emitHud(true);
      return false;
    }

    if (this.level.playerIsGhost) {
      if (!this.undoDetached) {
        this.audio.death();
        this.setStatus("GHOSTS CANNOT REWIND THEMSELVES. BREAK THE LOOP.", "warn", 3.0);
        this.emitHud(true);
      }
      return false;
    }

    // Level 6: Meta builder undo
    if (this.level.metaBuilderMode) {
      return this.triggerMetaBuilderUndo();
    }

    if (this.level.maxGhosts === 0) return false;

    this.undos += 1;
    this.audio.undo();
    this.vhsTimer = 0.24;
    this.triggerShake(0.16, 4);

    if (this.currentRecording.length > 0) {
      const sampleStep = Math.max(1, Math.floor(this.currentRecording.length / 22));
      const trailPoints: Array<{ x: number; y: number; z: number }> = [];
      for (let i = 0; i < this.currentRecording.length; i += sampleStep) {
        const f = this.currentRecording[i];
        trailPoints.push({ x: f.x, y: f.y, z: f.z });
      }
      trailPoints.push({ x: this.player.x, y: this.player.y, z: this.player.z });
      this.rewindTrail = { points: trailPoints, timer: 0.18, maxTimer: 0.18 };

      const ghost: GhostState = {
        id: this.ghostSeq++,
        frames: [...this.currentRecording],
        cursor: 0,
        x: this.currentRecording[0].x,
        y: this.currentRecording[0].y,
        z: this.currentRecording[0].z,
        dx: this.currentRecording[0].dx,
        dy: this.currentRecording[0].dy,
        shattered: false,
        holdTimer: 0,
        fadeTimer: 0,
        opacity: 1,
        loopProgress: 1,
      };
      this.ghosts = [...this.ghosts.slice(-(this.level.maxGhosts - 1)), ghost];
    }

    this.currentRecording = [];
    this.resetPlayerToSpawn();
    this.toggleLatched = false;
    this.paradoxTriggered = false;

    // Reset non-locked tiles; preserve broken glass & glitch bridges & locked crates
    for (const t of this.tiles) {
      if (t.kind === "cracked_glass") {
        // Broken glass stays broken! Reset stress for intact glass
        if (!t.broken) {
          t.hadStepper = false;
          t.glassStress = 0;
        }
        continue;
      }
      if (t.kind === "glitch_bridge") {
        t.height = t.initialHeight;
        continue;
      }
      t.switchActive = false;
      t.pressDepth = 0;
      t.openProgress = 0;
      if (t.kind === "wall_toggle") {
        t.height = 0;
      }
    }

    // Non-locked crates reset; locked crates remain where they are
    for (const c of this.crates) {
      if (!c.locked) {
        c.x = c.initialX;
        c.y = c.initialY;
        c.z = c.initialZ;
        c.vz = 0;
      }
    }

    // Reset runaway exit only if still idle? No, keep runaway exit state persistent across undo?
    // Wait: on L4, player waits by ledge FIRST, hits Undo, THEN chases exit! Keeping runawayExit persistent is great.
    this.setStatus(
      byWarden ? "FORCED REWIND — GHOST DEPLOYED." : "<< TIMELINE REWOUND",
      byWarden ? "paradox" : "info",
      2.2
    );
    this.emitHud(true);
    return true;
  }

  private triggerMetaBuilderUndo(): boolean {
    const activeSteps = this.buildHistory.filter((s) => !s.removed);
    if (activeSteps.length === 0) return false;

    const target = activeSteps[activeSteps.length - 1];
    target.removed = true;
    this.undos += 1;
    this.audio.undo();
    this.vhsTimer = 0.24;
    this.triggerShake(0.2, 6);

    if (target.label.includes("SPIKES")) {
      for (const t of this.tiles) {
        if (t.kind === "spikes") t.broken = true;
      }
      this.setStatus("UNDID [5. SPIKES]. SAFE TO CROSS.", "info", 2.5);
    } else if (target.label.includes("CAGE WALL")) {
      for (const t of this.tiles) {
        if (t.kind === "cage_wall") {
          t.broken = true;
          this.spawnSparks(t.x, t.y, 0.8, "#F4F4F0", 6);
        }
      }
      this.autoRedoRemaining = 4.0;
      this.setStatus("CAGE UNDONE! RUN BEFORE AUTO-REDO!", "paradox", 3.5);
    } else if (target.label.includes("BRIDGE")) {
      for (const t of this.tiles) {
        if (t.kind === "bridge") {
          t.broken = true;
          t.openProgress = 0;
        }
      }
      this.setStatus("Too far. You deleted your own bridge.", "warn", 4.0);
    } else if (target.label.includes("EXIT")) {
      for (const t of this.tiles) {
        if (t.kind === "exit") t.broken = true;
      }
      this.setStatus("You deleted the Exit. Press R to reset.", "warn", 4.0);
    } else if (target.label.includes("FLOOR")) {
      for (const t of this.tiles) {
        if (t.kind === "solid") t.broken = true;
      }
      this.setStatus("Undo the walls, not the floor.", "warn", 4.0);
    }

    this.emitHud(true);
    return true;
  }

  private triggerAutoRedo(): void {
    this.autoRedoRemaining = null;
    this.audio.gateSlam();
    this.triggerShake(0.25, 7);

    // Restore CAGE WALL and SPIKES
    for (const step of this.buildHistory) {
      if (step.label.includes("CAGE WALL") || step.label.includes("SPIKES")) {
        step.removed = false;
      }
    }
    for (const t of this.tiles) {
      if (t.kind === "cage_wall" || t.kind === "spikes") {
        t.broken = false;
      }
    }
    this.setStatus("AUTO-REDO COMPLETE: CAGE REBUILT.", "warn", 2.8);
    this.emitHud(true);
  }

  public step(dt: number, input: InputState): void {
    const fixedDt = Math.min(dt, 0.05);

    if (!this.gameWon) {
      this.totalTime += fixedDt;
    }

    if (this.vhsTimer > 0) this.vhsTimer = Math.max(0, this.vhsTimer - fixedDt);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - fixedDt);
    if (this.rewindTrail) {
      this.rewindTrail.timer = Math.max(0, this.rewindTrail.timer - fixedDt);
      if (this.rewindTrail.timer === 0) this.rewindTrail = null;
    }
    if (this.statusTimer > 0) {
      this.statusTimer = Math.max(0, this.statusTimer - fixedDt);
      if (this.statusTimer === 0 && !this.player.dead && !this.levelWon) {
        this.statusMessage = null;
      }
    }
    if (this.stepSfxCooldown > 0) this.stepSfxCooldown -= fixedDt;

    this.updateParticles(fixedDt);

    // Level 7 detached UNDO button animation
    if (this.undoDetached && this.undoDropProgress < 1) {
      this.undoDropProgress = Math.min(1, this.undoDropProgress + fixedDt * 1.15);
      if (this.undoDropProgress >= 0.85) {
        this.materializeUndoRamp();
      }
    }

    // Handle win / death transition timers
    if (this.levelWon) {
      this.winDelayTimer -= fixedDt;
      if (this.winDelayTimer <= 0) {
        if (this.levelIndex < UNPLAY_LEVELS.length - 1) {
          this.loadLevel(this.levelIndex + 1, false);
        } else {
          this.gameWon = true;
          this.emitHud(true);
        }
      }
      return;
    }

    if (this.player.dead) {
      this.player.squintTimer = Math.max(0, this.player.squintTimer - fixedDt);
      this.deathResetTimer -= fixedDt;
      const tappedKey = input.up || input.down || input.left || input.right || input.jump;
      if (this.deathResetTimer <= 0 || (this.deathResetTimer <= 0.32 && tappedKey)) {
        this.resetLevel();
      }
      return;
    }

    // Auto-redo countdown in Level 6
    if (this.level.metaBuilderMode && this.autoRedoRemaining !== null) {
      this.autoRedoRemaining -= fixedDt;
      if (this.autoRedoRemaining <= 0) {
        this.triggerAutoRedo();
      }
    }

    // 1. Update player movement & physics
    this.updatePlayer(fixedDt, input);

    // 2. Update ghosts
    this.updateGhosts(fixedDt);

    // 3. Record frame (only when alive & not Level 6/7 where ghost isn't recorded)
    if (!this.level.metaBuilderMode && !this.level.playerIsGhost) {
      this.currentRecording.push({
        x: this.player.x,
        y: this.player.y,
        z: this.player.z,
        dx: this.player.dx,
        dy: this.player.dy,
      });
    }

    // 4. Update crates
    this.updateCrates(fixedDt);

    // 5. Update cracked glass, toggle switches, pressure plates, bridges, gates
    this.updateMechanismTiles(fixedDt);

    // 6. Update runaway exit (Level 4)
    if (this.runawayExit) {
      this.updateRunawayExit(fixedDt);
    }

    // 7. Update Warden drone (Level 5)
    if (this.warden) {
      this.updateWarden(fixedDt);
    }

    // 8. Update AI Player (Level 7)
    if (this.aiPlayer) {
      this.updateAiPlayer(fixedDt);
    }

    // 9. Check hazards & exit win condition
    this.checkHazardsAndWin();

    this.emitHud(false);
  }

  private moveToward(current: number, target: number, maxDelta: number): number {
    if (Math.abs(target - current) <= maxDelta) return target;
    return current + Math.sign(target - current) * maxDelta;
  }

  private updatePlayer(dt: number, input: InputState): void {
    // Isometric grid-aligned movement:
    // D/Right = +X (down-right), A/Left = -X (up-left), W/Up = -Y (up-right), S/Down = +Y (down-left)
    let ix = 0;
    let iy = 0;
    if (input.right) ix += 1;
    if (input.left) ix -= 1;
    if (input.up) iy -= 1;
    if (input.down) iy += 1;

    const len = Math.hypot(ix, iy);
    if (len > 0) {
      ix /= len;
      iy /= len;
      this.player.dx = ix;
      this.player.dy = iy;
      this.player.walkPhase += dt * 11.5;
      if (this.player.grounded && this.stepSfxCooldown <= 0) {
        this.audio.step();
        this.stepSfxCooldown = 0.22;
      }
    } else {
      this.player.idlePhase += dt * 3.0;
    }

    // Idle eye blink cycle
    if (this.blinkDuration > 0) {
      this.blinkDuration = Math.max(0, this.blinkDuration - dt);
      this.player.blinking = this.blinkDuration > 0;
    } else {
      this.blinkCooldown -= dt;
      if (this.blinkCooldown <= 0) {
        this.blinkDuration = 0.11;
        this.blinkCooldown = 3.2 + Math.random() * 1.8;
        this.player.blinking = true;
      }
    }

    // Crisp acceleration (70ms) and stopping friction (50ms)
    const targetVx = ix * MOVE_SPEED;
    const targetVy = iy * MOVE_SPEED;
    const accelFactor = this.player.grounded ? 1 : 0.85;
    this.player.vx = this.moveToward(
      this.player.vx,
      targetVx,
      (Math.abs(targetVx) > Math.abs(this.player.vx) ? MOVE_ACCEL : MOVE_FRICTION) * accelFactor * dt
    );
    this.player.vy = this.moveToward(
      this.player.vy,
      targetVy,
      (Math.abs(targetVy) > Math.abs(this.player.vy) ? MOVE_ACCEL : MOVE_FRICTION) * accelFactor * dt
    );

    // Decay squash & stretch back to (1, 1) cleanly over ~100ms
    const recover = Math.min(1, dt * 18);
    this.player.squashX += (1 - this.player.squashX) * recover;
    this.player.squashY += (1 - this.player.squashY) * recover;

    // Coyote time & Jump buffering
    if (this.player.grounded) {
      this.coyoteTimer = COYOTE_TIME;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    const wantJump = input.jump && !this.jumpHeldLast;
    this.jumpHeldLast = input.jump;
    if (wantJump) {
      this.jumpBufferTimer = JUMP_BUFFER_TIME;
    } else {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    if (this.jumpBufferTimer > 0 && (this.player.grounded || this.coyoteTimer > 0)) {
      this.player.vz = JUMP_VELOCITY;
      this.player.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.player.squashX = 0.88;
      this.player.squashY = 1.18;
      this.audio.jump();
    }

    const nearCrate = this.crates.some(
      (c) => Math.hypot(c.x - this.player.x, c.y - this.player.y) < 0.85 && Math.abs(c.z - this.player.z) < 0.45
    );

    // Independent X movement with smooth corner sliding
    const nextX = this.player.x + this.player.vx * dt;
    if (!this.isBlockedHorizontally(nextX, this.player.y, this.player.z, PLAYER_RADIUS)) {
      this.player.x = nextX;
    } else if (!nearCrate && Math.abs(this.player.vx) > 0.2) {
      const nudge = 0.28;
      if (!this.isBlockedHorizontally(nextX, this.player.y + nudge, this.player.z, PLAYER_RADIUS)) {
        this.player.y += 3.0 * dt;
      } else if (!this.isBlockedHorizontally(nextX, this.player.y - nudge, this.player.z, PLAYER_RADIUS)) {
        this.player.y -= 3.0 * dt;
      } else {
        this.player.vx = 0;
      }
    } else {
      this.player.vx = 0;
    }
    this.tryPushCrates(ix, 0, dt);

    // Independent Y movement with smooth corner sliding
    const nextY = this.player.y + this.player.vy * dt;
    if (!this.isBlockedHorizontally(this.player.x, nextY, this.player.z, PLAYER_RADIUS)) {
      this.player.y = nextY;
    } else if (!nearCrate && Math.abs(this.player.vy) > 0.2) {
      const nudge = 0.28;
      if (!this.isBlockedHorizontally(this.player.x + nudge, nextY, this.player.z, PLAYER_RADIUS)) {
        this.player.x += 3.0 * dt;
      } else if (!this.isBlockedHorizontally(this.player.x - nudge, nextY, this.player.z, PLAYER_RADIUS)) {
        this.player.x -= 3.0 * dt;
      } else {
        this.player.vy = 0;
      }
    } else {
      this.player.vy = 0;
    }
    this.tryPushCrates(0, iy, dt);

    // Vertical physics + Ghost-head magnetism snap
    const wasGrounded = this.player.grounded;
    const prevVz = this.player.vz;
    this.player.vz -= GRAVITY * dt;
    const prevZ = this.player.z;
    this.player.z += this.player.vz * dt;

    const support = this.getSupportSurfaceDetail(
      this.player.x,
      this.player.y,
      prevZ,
      this.player.z,
      PLAYER_RADIUS,
      true
    );

    const snapTolerance = support?.isGhostHead ? 0.25 : 0.08;
    const maxLandVz = support?.isGhostHead ? 1.1 : 0;

    if (support !== null && this.player.vz <= maxLandVz && this.player.z <= support.z + snapTolerance) {
      this.player.z = support.z;
      this.player.vz = 0;
      this.player.grounded = true;
      if (!wasGrounded && prevVz < -3.2) {
        this.player.squashX = 1.15;
        this.player.squashY = 0.82;
      }
    } else {
      this.player.grounded = false;
    }
  }

  private tryPushCrates(dirX: number, dirY: number, dt: number): void {
    if (dirX === 0 && dirY === 0) return;

    for (const c of this.crates) {
      if (Math.abs(this.player.z - c.z) > 0.45) continue;
      // If crate has settled on spikes, keep it anchored as a safe stepping stone
      if (this.isOnSpikes(c.x, c.y) && Math.abs(c.z) < 0.2) continue;

      const dx = c.x - this.player.x;
      const dy = c.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      const minSep = PLAYER_RADIUS + CRATE_RADIUS + 0.04;
      if (dist < minSep + 0.06) {
        const dot = dx * dirX + dy * dirY;
        if (dot > 0.1) {
          const pushSpeed = MOVE_SPEED * 0.72;
          const cxNext = c.x + dirX * pushSpeed * dt;
          const cyNext = c.y + dirY * pushSpeed * dt;
          if (!this.isBlockedHorizontally(cxNext, cyNext, c.z, CRATE_RADIUS * 0.85)) {
            c.x = cxNext;
            c.y = cyNext;
          }
          // Keep player behind the pushed crate instead of clipping past it into hazards
          if (Math.abs(dirX) > 0.5) {
            this.player.x = c.x - Math.sign(dirX) * minSep;
          }
          if (Math.abs(dirY) > 0.5) {
            this.player.y = c.y - Math.sign(dirY) * minSep;
          }
        }
      }
    }
  }

  private isOnSpikes(x: number, y: number): boolean {
    const gx = Math.round(x);
    const gy = Math.round(y);
    return this.tiles.some((t) => !t.broken && t.kind === "spikes" && t.x === gx && t.y === gy);
  }

  private isBlockedHorizontally(x: number, y: number, z: number, radius: number): boolean {
    // Check surrounding tiles overlapping bounding circle
    const minGx = Math.floor(x - radius + 0.5);
    const maxGx = Math.floor(x + radius + 0.5);
    const minGy = Math.floor(y - radius + 0.5);
    const maxGy = Math.floor(y + radius + 0.5);

    for (const t of this.tiles) {
      if (t.x < minGx || t.x > maxGx || t.y < minGy || t.y > maxGy) continue;
      const blockTop = getBlockingHeight(t);
      if (blockTop !== null) {
        if (z < blockTop - 0.18) {
          return true;
        }
      }
      if (isTileWalkable(t)) {
        const top = tileTopZ(t);
        if (t.kind === "cracked_glass" && z + 0.75 < top) {
          continue;
        }
        if (top > z + 0.35) {
          return true;
        }
      }
    }

    // Embedded crates on spikes block ground walking into spikes while allowing crisp close-range jumps onto the crate
    for (const c of this.crates) {
      if (this.isOnSpikes(c.x, c.y) && Math.abs(c.z) < 0.2 && z < c.z + 0.32) {
        if (Math.hypot(x - c.x, y - c.y) < CRATE_RADIUS + radius * 0.7) {
          return true;
        }
      }
    }
    return false;
  }

  private getSupportSurfaceZ(
    x: number,
    y: number,
    prevZ: number,
    currZ: number,
    radius: number,
    includeGhostsAndCrates: boolean
  ): number | null {
    return this.getSupportSurfaceDetail(x, y, prevZ, currZ, radius, includeGhostsAndCrates)?.z ?? null;
  }

  private getSupportSurfaceDetail(
    x: number,
    y: number,
    prevZ: number,
    currZ: number,
    radius: number,
    includeGhostsAndCrates: boolean
  ): { z: number; isGhostHead: boolean } | null {
    let bestZ: number | null = null;
    let isGhostHead = false;
    const minGx = Math.floor(x - radius * 0.72 + 0.5);
    const maxGx = Math.floor(x + radius * 0.72 + 0.5);
    const minGy = Math.floor(y - radius * 0.72 + 0.5);
    const maxGy = Math.floor(y + radius * 0.72 + 0.5);

    for (const t of this.tiles) {
      if (t.x < minGx || t.x > maxGx || t.y < minGy || t.y > maxGy) continue;
      if (!isTileWalkable(t)) continue;
      const top = tileTopZ(t);
      if (prevZ >= top - 0.32 && currZ <= top + 0.16) {
        if (bestZ === null || top > bestZ) {
          bestZ = top;
          isGhostHead = false;
        }
      }
    }

    if (includeGhostsAndCrates) {
      // Solid top collider on crates
      for (const c of this.crates) {
        const dist = Math.hypot(x - c.x, y - c.y);
        if (dist <= CRATE_RADIUS + radius * 0.5) {
          const crateTop = c.z + 0.9;
          if (prevZ >= crateTop - 0.32 && currZ <= crateTop + 0.18) {
            if (bestZ === null || crateTop > bestZ) {
              bestZ = crateTop;
              isGhostHead = false;
            }
          }
        }
      }

      // Solid top collider on ghosts (widened magnetism for reliable Level 4 jump!)
      for (const g of this.ghosts) {
        if (g.shattered || g.opacity < 0.25) continue;
        const dist = Math.hypot(x - g.x, y - g.y);
        if (dist <= 0.58 + radius * 0.5 + 0.15) {
          const ghostTop = g.z + GHOST_HEAD_HEIGHT;
          if (prevZ >= ghostTop - 0.38 && currZ <= ghostTop + 0.25) {
            if (bestZ === null || ghostTop > bestZ) {
              bestZ = ghostTop;
              isGhostHead = true;
            }
          }
        }
      }
    }

    return bestZ !== null ? { z: bestZ, isGhostHead } : null;
  }

  private updateGhosts(dt: number): void {
    const HOLD_DURATION = 0.75;
    const FADE_DURATION = 0.3;

    for (const g of this.ghosts) {
      if (g.shattered || g.frames.length === 0) continue;

      const idx = Math.min(g.cursor, g.frames.length - 1);
      const frame = g.frames[idx];

      if (g.cursor < g.frames.length - 1) {
        g.cursor += 1;
        g.holdTimer = 0;
        g.fadeTimer = 0;
        g.opacity = Math.min(1, g.opacity + dt * 6);
      } else {
        g.holdTimer += dt;
        if (g.holdTimer > HOLD_DURATION) {
          g.fadeTimer += dt;
          g.opacity = Math.max(0, 1 - g.fadeTimer / FADE_DURATION);
          if (g.fadeTimer >= FADE_DURATION) {
            g.cursor = 0;
            g.holdTimer = 0;
            g.fadeTimer = 0;
            g.opacity = 0.1;
          }
        } else {
          g.opacity = 1;
        }
      }

      const totalTicks = Math.max(1, g.frames.length);
      const totalCycle = totalTicks / 60 + HOLD_DURATION;
      const elapsed = Math.min(totalCycle, g.cursor / 60 + g.holdTimer);
      g.loopProgress = Math.max(0, Math.min(1, 1 - elapsed / totalCycle));

      // Check Level 2 paradox collision: Ghost runs into newly raised wall_toggle
      const gx = Math.round(frame.x);
      const gy = Math.round(frame.y);
      const raisedWall = this.tiles.find(
        (t) => t.kind === "wall_toggle" && t.switchActive && t.x === gx && t.y === gy
      );
      if (raisedWall && !this.paradoxTriggered) {
        this.triggerParadoxGlitch(g, raisedWall.x, raisedWall.y);
        continue;
      }

      g.x = frame.x;
      g.y = frame.y;
      g.z = frame.z;
      g.dx = frame.dx;
      g.dy = frame.dy;
    }
  }

  private triggerParadoxGlitch(ghost: GhostState, hitX: number, hitY: number): void {
    this.paradoxTriggered = true;
    ghost.shattered = true;
    this.audio.glitch();
    this.vhsTimer = 0.28;
    this.triggerShake(0.32, 9);

    for (let i = 0; i < 24; i++) {
      this.particles.push({
        x: hitX + (Math.random() - 0.5) * 0.5,
        y: hitY + (Math.random() - 0.5) * 0.5,
        z: 0.4 + Math.random() * 0.7,
        vx: 1.5 + Math.random() * 4.5,
        vy: (Math.random() - 0.5) * 1.4,
        vz: 1.5 + Math.random() * 4,
        color: i % 2 === 0 ? "#FF3B1D" : "#000000",
        size: 6 + Math.random() * 6,
        life: 0.75 + Math.random() * 0.4,
        maxLife: 1.15,
        kind: "glitch",
      });
    }

    // Spill solid glitch blocks across Level 2's gap
    for (const t of this.tiles) {
      if (t.kind === "glitch_bridge") {
        t.height = 1;
      }
    }
    this.setStatus("PARADOX GLITCH! REALITY SPILLED ACROSS THE GAP.", "paradox", 3.5);
    this.emitHud(true);
  }

  private updateCrates(dt: number): void {
    for (const c of this.crates) {
      c.vz -= GRAVITY * dt;
      const prevZ = c.z;
      c.z += c.vz * dt;
      const support = this.getSupportSurfaceZ(c.x, c.y, prevZ, c.z, 0.12, false);
      if (support !== null && c.vz <= 0 && c.z <= support + 0.08) {
        c.z = support;
        c.vz = 0;
      }
      if (c.z < -4) {
        c.z = -4;
        c.vz = 0;
      }
    }
  }

  private isEntityOnTile(t: TileState, checkX: number, checkY: number, checkZ: number): boolean {
    const top = tileTopZ(t);
    return (
      Math.abs(checkX - t.x) < 0.52 &&
      Math.abs(checkY - t.y) < 0.52 &&
      Math.abs(checkZ - top) < 0.45
    );
  }

  private isLivingActorOnTile(t: TileState): boolean {
    if (!this.player.dead && this.isEntityOnTile(t, this.player.x, this.player.y, this.player.z)) {
      return true;
    }
    for (const g of this.ghosts) {
      if (!g.shattered && g.opacity >= 0.25 && this.isEntityOnTile(t, g.x, g.y, g.z)) return true;
    }
    return false;
  }

  private isAnyActorOnTile(t: TileState): boolean {
    if (this.isLivingActorOnTile(t)) return true;
    for (const c of this.crates) {
      if (this.isEntityOnTile(t, c.x, c.y, c.z)) return true;
    }
    return false;
  }

  private updateMechanismTiles(dt: number): void {
    let anyPlatePressed = false;
    let anyToggleTouched = false;

    for (const t of this.tiles) {
      if (t.kind === "plate") {
        const pressed = this.isAnyActorOnTile(t);
        const wasPressed = t.pressDepth > 0.5;
        t.pressDepth = pressed ? Math.min(1, t.pressDepth + dt * 10) : Math.max(0, t.pressDepth - dt * 10);
        if (pressed && !wasPressed) this.audio.plateClick();
        if (pressed) anyPlatePressed = true;
      }

      if (t.kind === "toggle") {
        const touched = this.isEntityOnTile(t, this.player.x, this.player.y, this.player.z);
        if (touched) {
          anyToggleTouched = true;
          if (!this.toggleLatched) {
            this.toggleLatched = true;
            this.audio.plateClick();
            for (const w of this.tiles) {
              if (w.kind === "wall_toggle") {
                w.switchActive = !w.switchActive;
                w.height = w.switchActive ? 2 : 0;
                this.audio.gateSlam();
                this.triggerShake(0.14, 4);
              }
            }
          }
        }
        t.pressDepth = touched ? 1 : 0;
      }

      if (t.kind === "cracked_glass" && !t.broken) {
        const stepped = this.isLivingActorOnTile(t);
        if (stepped) {
          t.hadStepper = true;
          t.glassStress += dt;
          if (t.glassStress > 1.8) {
            this.shatterGlass(t);
          }
        } else if (t.hadStepper) {
          // Shatters as soon as stepped off!
          this.shatterGlass(t);
        }
      }
    }

    if (!anyToggleTouched) {
      this.toggleLatched = false;
    }

    // Update gates & retractable bridges (except Level 6 bridge which stays extended unless undone)
    for (const t of this.tiles) {
      if (t.kind === "bridge" && !this.level.metaBuilderMode) {
        const prev = t.openProgress;
        t.openProgress = anyPlatePressed
          ? Math.min(1, t.openProgress + dt * 5.5)
          : Math.max(0, t.openProgress - dt * 6.5);
        if (prev > 0.4 && t.openProgress <= 0.4 && !anyPlatePressed) {
          this.audio.gateSlam();
        }
      }
      if (t.kind === "gate") {
        if (this.level.playerIsGhost && this.aiPlayer?.squished) {
          t.openProgress = 0;
          continue;
        }
        const prev = t.openProgress;
        t.openProgress = anyPlatePressed
          ? Math.min(1, t.openProgress + dt * 4.8)
          : Math.max(0, t.openProgress - dt * (this.level.playerIsGhost ? 8.0 : 5.8));
        if (prev >= 0.65 && t.openProgress < 0.65) {
          this.audio.gateSlam();
          this.triggerShake(0.15, 4);
        }
      }
    }
  }

  private shatterGlass(t: TileState): void {
    if (t.broken) return;
    t.broken = true;
    this.audio.glitch();
    for (let i = 0; i < 10; i++) {
      this.particles.push({
        x: t.x + (Math.random() - 0.5) * 0.6,
        y: t.y + (Math.random() - 0.5) * 0.6,
        z: tileTopZ(t),
        vx: (Math.random() - 0.5) * 2.2,
        vy: (Math.random() - 0.5) * 2.2,
        vz: -0.5 - Math.random() * 1.5,
        color: i % 2 === 0 ? "#E8F4F8" : "#111111",
        size: 5 + Math.random() * 5,
        life: 0.7,
        maxLife: 0.7,
        kind: "shard",
      });
    }
  }

  private updateRunawayExit(dt: number): void {
    const runner = this.runawayExit;
    if (!runner) return;

    if (runner.state === "idle") {
      const dist = Math.hypot(this.player.x - runner.x, this.player.y - runner.y);
      if (dist < 1.35) {
        runner.state = "running";
        runner.progress = 0;
        this.audio.chirp();
        this.setStatus("Did you really think it would just sit there?", "warn", 3.0);
      }
    } else if (runner.state === "running") {
      runner.progress = Math.min(1, runner.progress + dt * 1.35);
      runner.legPhase += dt * 22;
      const p = runner.progress;
      runner.x = runner.startX + (runner.targetX - runner.startX) * p;
      runner.y = runner.startY + (runner.targetY - runner.startY) * p;
      // Jump arc up onto the 2-block ledge
      const arc = Math.sin(p * Math.PI) * 1.1;
      runner.z = runner.startZ + (runner.targetZ - runner.startZ) * p + arc;
      if (runner.progress >= 1) {
        runner.x = runner.targetX;
        runner.y = runner.targetY;
        runner.z = runner.targetZ;
        runner.state = "perched";
      }
    }
  }

  private updateWarden(dt: number): void {
    const w = this.warden;
    if (!w) return;

    w.x += w.dir * w.speed * dt;
    if (w.x <= w.minX) {
      w.x = w.minX;
      w.dir = 1;
    } else if (w.x >= w.maxX) {
      w.x = w.maxX;
      w.dir = -1;
    }

    // Sweeps upward slowly across the upper room so player has a comfortable 2.5s+ window on the plate before forced rewind
    w.sweepPhase += dt * 0.72;
    w.angle = -Math.PI * 0.5 + Math.sin(w.sweepPhase) * 1.15;

    if (w.cooldown > 0) w.cooldown -= dt;
    if (w.laserTimer > 0) w.laserTimer -= dt;

    // Vision cone check
    if (w.cooldown <= 0) {
      const dx = this.player.x - w.x;
      const dy = this.player.y - w.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 3.35) {
        const angToPlayer = Math.atan2(dy, dx);
        let diff = angToPlayer - w.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;

        if (Math.abs(diff) <= 0.42 && !this.isBlockedByPillar(w.x, w.y, this.player.x, this.player.y)) {
          w.cooldown = 1.65;
          w.laserTimer = 0.35;
          this.triggerUndo(true);
        }
      }
    }
  }

  private isBlockedByPillar(x0: number, y0: number, x1: number, y1: number): boolean {
    const steps = 8;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = x0 + (x1 - x0) * t;
      const sy = y0 + (y1 - y0) * t;
      const gx = Math.round(sx);
      const gy = Math.round(sy);
      if (
        this.tiles.some(
          (tile) => tile.x === gx && tile.y === gy && tile.kind === "solid" && tileTopZ(tile) >= 1.0
        )
      ) {
        return true;
      }
    }
    return false;
  }

  private updateAiPlayer(dt: number): void {
    const ai = this.aiPlayer;
    if (!ai || ai.squished || ai.escaped) return;

    const gate = this.tiles.find((t) => t.kind === "gate");
    if (!gate) return;

    // Check if gate slams directly onto the AI Player!
    if (Math.abs(ai.x - gate.x) < 0.52 && Math.abs(ai.y - gate.y) < 0.5 && gate.openProgress < 0.55) {
      ai.squished = true;
      this.audio.gateSlam();
      this.audio.glitch();
      this.vhsTimer = 0.35;
      this.triggerShake(0.4, 10);
      this.undoDetached = true;
      this.undoDropProgress = 0;

      for (let i = 0; i < 28; i++) {
        this.particles.push({
          x: gate.x + (Math.random() - 0.5) * 0.6,
          y: gate.y + (Math.random() - 0.5) * 0.6,
          z: 0.4 + Math.random() * 0.6,
          vx: (Math.random() - 0.5) * 4,
          vy: (Math.random() - 0.5) * 4,
          vz: 1.5 + Math.random() * 4,
          color: i % 2 === 0 ? "#FFE600" : "#FF3B1D",
          size: 6 + Math.random() * 6,
          life: 0.9,
          maxLife: 0.9,
          kind: "glitch",
        });
      }

      this.setStatus("TIMELINE COLLAPSE! CROSS THE DROPPED UNDO BRIDGE.", "paradox", 6.0);
      this.emitHud(true);
      return;
    }

    // Move right when gate is open, or stand waiting in front of closed gate
    if (gate.openProgress >= 0.6) {
      ai.x += 1.35 * dt;
      ai.dx = 1;
      if (ai.x >= 6.85) {
        ai.escaped = true;
        this.killPlayer("GOOD GHOST. YOU SERVED YOUR PURPOSE. TRY AGAIN.");
      }
    } else if (ai.x < gate.x - 0.8) {
      ai.x = Math.min(gate.x - 0.8, ai.x + 1.5 * dt);
    }
  }

  private materializeUndoRamp(): void {
    const gate = this.tiles.find((t) => t.kind === "gate");
    if (gate) {
      gate.kind = "undo_ramp";
      gate.height = 1;
      gate.baseZ = 0;
      gate.openProgress = 1;
    }
  }

  private checkHazardsAndWin(): void {
    // Fell into void
    if (this.player.z < -2.4) {
      this.killPlayer(this.level.deathQuip);
      return;
    }

    // Touching spikes directly (unless standing on a crate above spikes!)
    const px = Math.round(this.player.x);
    const py = Math.round(this.player.y);
    const touchingSpikes = this.tiles.some(
      (t) => !t.broken && t.kind === "spikes" && t.x === px && t.y === py && this.player.z < 0.35
    );
    if (touchingSpikes) {
      this.killPlayer(this.level.deathQuip);
      return;
    }

    // Check normal Exit tiles
    const exitTile = this.tiles.find((t) => !t.broken && t.kind === "exit");
    if (exitTile) {
      const dist = Math.hypot(this.player.x - exitTile.x, this.player.y - exitTile.y);
      const top = tileTopZ(exitTile);
      if (dist < 0.56 && Math.abs(this.player.z - top) < 0.5) {
        this.winCurrentLevel();
        return;
      }
    }

    // Check Runaway Exit (Level 4)
    if (this.runawayExit && this.runawayExit.state === "perched") {
      const dist = Math.hypot(this.player.x - this.runawayExit.x, this.player.y - this.runawayExit.y);
      if (dist < 0.62 && Math.abs(this.player.z - this.runawayExit.z) < 0.55) {
        this.winCurrentLevel();
      }
    }
  }

  private killPlayer(message: string): void {
    if (this.player.dead) return;
    this.player.dead = true;
    this.player.squintTimer = 0.45;
    this.deaths += 1;
    this.deathResetTimer = 0.45;
    this.audio.death();
    this.triggerShake(0.22, 7);
    this.setStatus(message, "warn", 1.8);
    this.emitHud(true);
  }

  private winCurrentLevel(): void {
    if (this.levelWon) return;
    this.levelWon = true;
    this.winDelayTimer = 0.75;
    this.completedSet.add(this.levelIndex);
    this.audio.win();

    const message =
      this.levelIndex === UNPLAY_LEVELS.length - 1
        ? "TIMELINE UNDONE — YOU ESCAPED"
        : `${this.level.code} // UNDONE`;
    this.setStatus(message, "paradox", 2.0);
    this.emitHud(true);
  }

  private spawnSparks(x: number, y: number, z: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x,
        y,
        z,
        vx: (Math.random() - 0.5) * 3,
        vy: (Math.random() - 0.5) * 3,
        vz: 1 + Math.random() * 2.5,
        color,
        size: 4 + Math.random() * 4,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        kind: "spark",
      });
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vz -= GRAVITY * 0.45 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
    }
  }

  private triggerShake(duration: number, intensity: number): void {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  private buildHudSnapshot(): HudSnapshot {
    return {
      levelIndex: this.levelIndex,
      levelCode: this.level.code,
      levelTitle: this.level.title,
      subtitle: this.level.subtitle,
      hint: this.level.hint,
      deaths: this.deaths,
      undos: this.undos,
      maxGhosts: this.level.maxGhosts,
      activeGhosts: this.ghosts.filter((g) => !g.shattered).length,
      ghostLoopProgress: this.ghosts[0] && !this.ghosts[0].shattered ? this.ghosts[0].loopProgress : null,
      undoStolen: Boolean(this.level.undoStolen),
      undoDetached: this.undoDetached,
      undoDropProgress: this.undoDropProgress,
      playerIsGhost: Boolean(this.level.playerIsGhost),
      bannerText: this.level.bannerText ?? null,
      buildHistory: this.buildHistory.map((b) => ({ ...b })),
      autoRedoRemaining: this.autoRedoRemaining,
      statusMessage: this.statusMessage,
      statusTone: this.statusTone,
      completedLevels: Array.from(this.completedSet).sort((a, b) => a - b),
      levelWon: this.levelWon,
      gameWon: this.gameWon,
      elapsedSeconds: Math.floor(this.totalTime),
    };
  }

  private emitHud(force: boolean): void {
    const snap = this.buildHudSnapshot();
    const key = [
      snap.levelIndex,
      snap.deaths,
      snap.undos,
      snap.activeGhosts,
      snap.undoDetached,
      Math.round(snap.undoDropProgress * 10),
      snap.autoRedoRemaining !== null ? snap.autoRedoRemaining.toFixed(1) : "n",
      snap.statusMessage ?? "",
      snap.statusTone,
      snap.levelWon,
      snap.gameWon,
      snap.completedLevels.join(","),
      snap.buildHistory.map((b) => (b.removed ? "0" : "1")).join(""),
    ].join("|");

    if (force || key !== this.lastHudKey) {
      this.lastHudKey = key;
      this.onHudChange(snap);
    }
  }
}
