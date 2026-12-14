import type { LevelBlueprintTile, LevelDefinition } from "@/lib/game/types";

function rectTiles(
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  kind: LevelBlueprintTile["kind"] = "solid",
  baseZ = 0,
  height = 1
): LevelBlueprintTile[] {
  const out: LevelBlueprintTile[] = [];
  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) {
      out.push({ x, y, kind, baseZ, height });
    }
  }
  return out;
}

export const UNPLAY_LEVELS: LevelDefinition[] = [
  // =========================================================
  // LEVEL 1: 01 // CTRL + Z (Timing Troll)
  // =========================================================
  {
    index: 0,
    code: "01 // CTRL + Z",
    title: "Ctrl + Z",
    subtitle: "Your ghost only remembers as long as you waited.",
    hint: "Stand on the yellow plate for 3–4 seconds before pressing Z so your Ghost holds the bridge long enough for you to cross.",
    deathQuip: "Patience. Your past self abandoned you.",
    width: 9,
    height: 5,
    spawn: { x: 0.8, y: 2, z: 0 },
    maxGhosts: 1,
    tiles: (
      [
        ...rectTiles(0, 3, 1, 3, "solid"),
        { x: 2, y: 2, kind: "plate" },
        { x: 4, y: 2, kind: "bridge" },
        { x: 5, y: 2, kind: "bridge" },
        ...rectTiles(6, 8, 1, 3, "solid"),
        { x: 6, y: 2, kind: "gate", height: 2 },
        { x: 8, y: 2, kind: "exit" },
      ] satisfies LevelBlueprintTile[]
    ),
  },

  // =========================================================
  // LEVEL 2: 02 // COLLISION ERROR (Weaponize a Ghost Glitch)
  // =========================================================
  {
    index: 1,
    code: "02 // COLLISION ERROR",
    title: "Collision Error",
    subtitle: "Ghosts obey the past—even when the present puts a wall in their way.",
    hint: "Walk along the center lane to the pit edge and press Z. Then step onto the switch at the side to raise the wall right in your Ghost's path.",
    deathQuip: "No bridge? Break reality instead.",
    width: 10,
    height: 5,
    spawn: { x: 0.8, y: 2, z: 0 },
    maxGhosts: 1,
    tiles: [
      ...rectTiles(0, 4, 0, 4, "solid"),
      { x: 2, y: 3, kind: "toggle" },
      { x: 3, y: 2, kind: "wall_toggle", height: 0 },
      // Wide 3-tile uncrossable gap x=5..7 (y=2 gets glitch bridge on paradox)
      { x: 5, y: 2, kind: "glitch_bridge", height: 0 },
      { x: 6, y: 2, kind: "glitch_bridge", height: 0 },
      { x: 7, y: 2, kind: "glitch_bridge", height: 0 },
      ...rectTiles(8, 9, 1, 3, "solid"),
      { x: 9, y: 2, kind: "exit" },
    ],
  },

  // =========================================================
  // LEVEL 3: 03 // PERMANENT DAMAGE (Selective Undo)
  // =========================================================
  {
    index: 2,
    code: "03 // PERMANENT DAMAGE",
    title: "Permanent Damage",
    subtitle: "Locked objects and shattered glass refuse to rewind.",
    hint: "Cross the cracked glass, push the padlocked crate onto the spikes below, then press Z. The glass stays broken—take the lower path across your crate.",
    deathQuip: "Some mistakes don't undo. Use them.",
    width: 9,
    height: 5,
    spawn: { x: 0.8, y: 2, z: 1 },
    maxGhosts: 1,
    tiles: [
      // Upper platform (z=1)
      ...rectTiles(0, 2, 1, 2, "solid", 0, 2),
      { x: 3, y: 2, kind: "cracked_glass", baseZ: 1, height: 1 },
      { x: 4, y: 2, kind: "cracked_glass", baseZ: 1, height: 1 },
      // Lower stairs & sunken corridor (z=0)
      { x: 1, y: 3, kind: "solid", baseZ: 0, height: 1.5 },
      ...rectTiles(2, 4, 3, 3, "solid", 0, 1),
      { x: 3, y: 2, kind: "solid", baseZ: 0, height: 1 },
      { x: 4, y: 2, kind: "solid", baseZ: 0, height: 1 },
      { x: 5, y: 2, kind: "spikes", baseZ: 0, height: 1 },
      ...rectTiles(6, 8, 1, 3, "solid", 0, 1),
      { x: 7, y: 2, kind: "exit", baseZ: 0, height: 1 },
    ],
    crates: [{ x: 4, y: 2, z: 1, locked: true }],
  },

  // =========================================================
  // LEVEL 4: 04 // TRUST ISSUES (The Runaway Exit)
  // =========================================================
  {
    index: 3,
    code: "04 // TRUST ISSUES",
    title: "Trust Issues",
    subtitle: "It won't wait around for you to climb.",
    hint: "Before approaching the Exit, stand against the 2-block ledge for 4 seconds and press Z. Chase the Exit onto the ledge, then jump off your Ghost's head.",
    deathQuip: "Did you really think it would just sit there?",
    width: 8,
    height: 6,
    spawn: { x: 1, y: 3, z: 0 },
    maxGhosts: 1,
    tiles: [
      ...rectTiles(0, 7, 0, 5, "solid", 0, 1),
      // 2-block-high ledge at y=1, x=4..6
      { x: 4, y: 1, kind: "solid", baseZ: 0, height: 3 },
      { x: 5, y: 1, kind: "solid", baseZ: 0, height: 3 },
      { x: 6, y: 1, kind: "solid", baseZ: 0, height: 3 },
    ],
    runawayExit: {
      startX: 5,
      startY: 3.5,
      startZ: 0,
      targetX: 5,
      targetY: 1,
      targetZ: 2,
    },
  },

  // =========================================================
  // LEVEL 5: 05 // THE UNDO THIEF (Stolen Controls)
  // =========================================================
  {
    index: 4,
    code: "05 // THE UNDO THIEF",
    title: "The Undo Thief",
    subtitle: "Your Z key was confiscated. Borrow someone else's laser.",
    hint: "Sneak onto the yellow pressure plate while the Warden looks away, stand there a few seconds, then let its red cone catch you on the plate.",
    deathQuip: "Stop hiding. Make it undo you.",
    width: 9,
    height: 6,
    spawn: { x: 1, y: 4, z: 0 },
    maxGhosts: 1,
    undoStolen: true,
    tiles: [
      ...rectTiles(0, 8, 0, 5, "solid", 0, 1),
      // Central divider pillars so player has cover
      { x: 2, y: 2, kind: "solid", baseZ: 0, height: 2.5 },
      { x: 3, y: 1, kind: "plate" },
      // Gated alcove at right
      { x: 6, y: 2, kind: "solid", baseZ: 0, height: 2.5 },
      { x: 6, y: 4, kind: "solid", baseZ: 0, height: 2.5 },
      { x: 6, y: 3, kind: "gate", height: 2 },
      { x: 7, y: 3, kind: "exit" },
    ],
    warden: {
      x: 4,
      y: 2.5,
      minX: 2.6,
      maxX: 5.2,
      speed: 1.35,
    },
  },

  // =========================================================
  // LEVEL 6: 06 // UNDO THE CREATOR (Meta Level-Builder Undo)
  // =========================================================
  {
    index: 5,
    code: "06 // UNDO THE CREATOR",
    title: "Undo the Creator",
    subtitle: "You aren't rewinding yourself. You're rewinding the level.",
    hint: "Press Z twice to undo SPIKES and CAGE WALL, then dash across the bridge before the 4-second auto-redo seals you back in.",
    deathQuip: "Undo the walls, not the floor.",
    width: 9,
    height: 5,
    spawn: { x: 1, y: 2, z: 0 },
    maxGhosts: 0,
    metaBuilderMode: true,
    buildSteps: [
      "1. FLOOR",
      "2. EXIT",
      "3. BRIDGE",
      "4. CAGE WALL",
      "5. SPIKES",
    ],
    tiles: [
      ...rectTiles(0, 3, 1, 3, "solid"),
      // Sealed concrete cage around (1,2)
      { x: 0, y: 1, kind: "cage_wall", height: 2 },
      { x: 1, y: 1, kind: "cage_wall", height: 2 },
      { x: 2, y: 1, kind: "cage_wall", height: 2 },
      { x: 0, y: 2, kind: "cage_wall", height: 2 },
      { x: 2, y: 2, kind: "cage_wall", height: 2 },
      { x: 0, y: 3, kind: "cage_wall", height: 2 },
      { x: 1, y: 3, kind: "cage_wall", height: 2 },
      { x: 2, y: 3, kind: "cage_wall", height: 2 },
      // Bridge over void x=4..5
      { x: 4, y: 2, kind: "bridge", height: 1 },
      { x: 5, y: 2, kind: "bridge", height: 1 },
      ...rectTiles(6, 8, 1, 3, "solid"),
      { x: 6, y: 2, kind: "spikes" },
      { x: 7, y: 2, kind: "exit" },
    ],
  },

  // =========================================================
  // LEVEL 7: 07 // YOU WERE THE GHOST (The Plot-Twist Finale)
  // =========================================================
  {
    index: 6,
    code: "07 // YOU WERE THE GHOST",
    title: "You Were the Ghost",
    subtitle: "Stop playing along.",
    hint: "Wait on the plate until the black Player is directly under the gate, then step OFF to slam the gate on them and shatter the timeline.",
    deathQuip: "GOOD GHOST. YOU SERVED YOUR PURPOSE. TRY AGAIN.",
    width: 9,
    height: 5,
    spawn: { x: 1, y: 2, z: 0 },
    maxGhosts: 0,
    playerIsGhost: true,
    bannerText: "LOOP INCOMPLETE. HOLD THE GATE FOR THE PLAYER.",
    tiles: [
      ...rectTiles(0, 4, 1, 3, "solid"),
      { x: 2, y: 2, kind: "plate" },
      { x: 5, y: 2, kind: "gate", height: 2 },
      { x: 6, y: 2, kind: "solid" },
      ...rectTiles(6, 8, 1, 3, "solid"),
      { x: 7, y: 2, kind: "exit" },
    ],
    aiPlayer: { x: 3.6, y: 2, z: 0 },
  },
];
