import type { EngineRenderState, RewindTrailState } from "@/lib/game/engine";
import type { CrateState, TileState } from "@/lib/game/types";

interface IsoMetrics {
  tileW: number;
  tileH: number;
  tileZ: number;
  originX: number;
  originY: number;
}

interface RenderItem {
  depth: number;
  subOrder: number;
  draw: () => void;
}

function project(x: number, y: number, z: number, m: IsoMetrics): { sx: number; sy: number } {
  return {
    sx: m.originX + (x - y) * (m.tileW / 2),
    sy: m.originY + (x + y) * (m.tileH / 2) - z * m.tileZ,
  };
}

function hash2D(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function drawRightFaceCrossHatch(
  ctx: CanvasRenderingContext2D,
  tS: { sx: number; sy: number },
  tE: { sx: number; sy: number },
  bE: { sx: number; sy: number },
  bS: { sx: number; sy: number },
  spacing = 4,
  color = "rgba(0, 0, 0, 0.16)"
): void {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(tS.sx, tS.sy);
  ctx.lineTo(tE.sx, tE.sy);
  ctx.lineTo(bE.sx, bE.sy);
  ctx.lineTo(bS.sx, bS.sy);
  ctx.closePath();
  ctx.clip();

  const minX = Math.min(tS.sx, tE.sx, bE.sx, bS.sx) - 16;
  const maxX = Math.max(tS.sx, tE.sx, bE.sx, bS.sx) + 16;
  const minY = Math.min(tS.sy, tE.sy, bE.sy, bS.sy) - 16;
  const maxY = Math.max(tS.sy, tE.sy, bE.sy, bS.sy) + 16;
  const heightSpan = maxY - minY;

  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = minX - heightSpan; x <= maxX + heightSpan; x += spacing) {
    ctx.moveTo(x, minY);
    ctx.lineTo(x + heightSpan * 0.72, maxY);
  }
  ctx.stroke();
  ctx.restore();
}

function drawIsoPrism(
  ctx: CanvasRenderingContext2D,
  m: IsoMetrics,
  cx: number,
  cy: number,
  baseZ: number,
  height: number,
  halfSpanX: number,
  halfSpanY: number,
  topColor: string,
  leftColor: string,
  rightColor: string,
  strokeColor = "#000000",
  lineWidth = 2,
  alpha = 1,
  hatchRight = false
): void {
  if (height <= 0.01) return;

  const topZ = baseZ + height;
  const tN = project(cx - halfSpanX, cy - halfSpanY, topZ, m);
  const tE = project(cx + halfSpanX, cy - halfSpanY, topZ, m);
  const tS = project(cx + halfSpanX, cy + halfSpanY, topZ, m);
  const tW = project(cx - halfSpanX, cy + halfSpanY, topZ, m);

  const bE = project(cx + halfSpanX, cy - halfSpanY, baseZ, m);
  const bS = project(cx + halfSpanX, cy + halfSpanY, baseZ, m);
  const bW = project(cx - halfSpanX, cy + halfSpanY, baseZ, m);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = strokeColor;

  // Left face (W -> S)
  ctx.beginPath();
  ctx.moveTo(tW.sx, tW.sy);
  ctx.lineTo(tS.sx, tS.sy);
  ctx.lineTo(bS.sx, bS.sy);
  ctx.lineTo(bW.sx, bW.sy);
  ctx.closePath();
  ctx.fillStyle = leftColor;
  ctx.fill();
  ctx.stroke();

  // Right shadow face (S -> E)
  ctx.beginPath();
  ctx.moveTo(tS.sx, tS.sy);
  ctx.lineTo(tE.sx, tE.sy);
  ctx.lineTo(bE.sx, bE.sy);
  ctx.lineTo(bS.sx, bS.sy);
  ctx.closePath();
  ctx.fillStyle = rightColor;
  ctx.fill();
  ctx.stroke();
  if (hatchRight) {
    drawRightFaceCrossHatch(ctx, tS, tE, bE, bS, 4, "rgba(0, 0, 0, 0.16)");
    // Crisp re-stroke right perimeter over hatch ends
    ctx.beginPath();
    ctx.moveTo(tS.sx, tS.sy);
    ctx.lineTo(tE.sx, tE.sy);
    ctx.lineTo(bE.sx, bE.sy);
    ctx.lineTo(bS.sx, bS.sy);
    ctx.closePath();
    ctx.stroke();
  }

  // Top face (N -> E -> S -> W)
  ctx.beginPath();
  ctx.moveTo(tN.sx, tN.sy);
  ctx.lineTo(tE.sx, tE.sy);
  ctx.lineTo(tS.sx, tS.sy);
  ctx.lineTo(tW.sx, tW.sy);
  ctx.closePath();
  ctx.fillStyle = topColor;
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawTileArchitecturalDetail(
  ctx: CanvasRenderingContext2D,
  m: IsoMetrics,
  t: TileState
): void {
  const topZ = t.baseZ + t.height - 1;
  const seed = hash2D(t.x, t.y);
  if (seed > 0.38) return;

  ctx.save();
  ctx.strokeStyle = "rgba(0, 0, 0, 0.22)";
  ctx.lineWidth = 1.1;
  ctx.lineCap = "round";

  if (seed < 0.2) {
    // Hairline architectural crack on slab top
    const c = project(t.x - 0.12 + seed, t.y - 0.18, topZ + 0.005, m);
    const p1 = project(t.x + 0.05, t.y - 0.04, topZ + 0.005, m);
    const p2 = project(t.x + 0.24, t.y + 0.12, topZ + 0.005, m);
    ctx.beginPath();
    ctx.moveTo(c.sx, c.sy);
    ctx.lineTo(p1.sx, p1.sy);
    ctx.lineTo(p2.sx, p2.sy);
    ctx.stroke();
  } else {
    // Subtle corner chamfer line
    const a = project(t.x - 0.36, t.y + 0.18, topZ + 0.005, m);
    const b = project(t.x - 0.18, t.y + 0.36, topZ + 0.005, m);
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPadlockOnTop(
  ctx: CanvasRenderingContext2D,
  m: IsoMetrics,
  cx: number,
  cy: number,
  topZ: number
): void {
  const p = project(cx, cy, topZ, m);
  ctx.save();
  ctx.strokeStyle = "#FFFFFF";
  ctx.fillStyle = "#FFFFFF";
  ctx.lineWidth = 1.8;

  ctx.beginPath();
  ctx.arc(p.sx, p.sy - 4, 4.2, Math.PI, 0);
  ctx.stroke();

  ctx.fillRect(p.sx - 5.5, p.sy - 3.5, 11, 8);
  ctx.fillStyle = "#262626";
  ctx.fillRect(p.sx - 1.2, p.sy - 1, 2.4, 3.2);
  ctx.restore();
}

function drawExitPortal(
  ctx: CanvasRenderingContext2D,
  m: IsoMetrics,
  x: number,
  y: number,
  z: number,
  time: number,
  legPhase?: number,
  withLegs = false
): void {
  const center = project(x, y, z, m);
  const pulse = 0.5 + 0.5 * Math.sin(time * 4.5);

  ctx.save();
  const padSize = 0.36;
  const n = project(x - padSize, y - padSize, z + 0.02, m);
  const e = project(x + padSize, y - padSize, z + 0.02, m);
  const s = project(x + padSize, y + padSize, z + 0.02, m);
  const w = project(x - padSize, y + padSize, z + 0.02, m);

  ctx.beginPath();
  ctx.moveTo(n.sx, n.sy);
  ctx.lineTo(e.sx, e.sy);
  ctx.lineTo(s.sx, s.sy);
  ctx.lineTo(w.sx, w.sy);
  ctx.closePath();
  ctx.fillStyle = `rgba(16, 185, 129, ${0.28 + pulse * 0.25})`;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#10B981";
  ctx.stroke();

  if (withLegs && legPhase !== undefined) {
    const stride = Math.sin(legPhase) * 6;
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(center.sx - 8, center.sy - 4);
    ctx.lineTo(center.sx - 12 - stride, center.sy + 10);
    ctx.moveTo(center.sx + 8, center.sy - 4);
    ctx.lineTo(center.sx + 12 + stride, center.sy + 10);
    ctx.stroke();

    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(center.sx - 8, center.sy - 4);
    ctx.lineTo(center.sx - 12 - stride, center.sy + 10);
    ctx.moveTo(center.sx + 8, center.sy - 4);
    ctx.lineTo(center.sx + 12 + stride, center.sy + 10);
    ctx.stroke();
  }

  const lift = withLegs ? 4 : 0;
  const frameH = 38;
  const halfW = 13;
  const bx = center.sx;
  const by = center.sy - lift;

  ctx.fillStyle = `rgba(16, 185, 129, ${0.22 + pulse * 0.16})`;
  ctx.fillRect(bx - halfW, by - frameH, halfW * 2, frameH);

  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(bx - halfW, by);
  ctx.lineTo(bx - halfW, by - frameH);
  ctx.lineTo(bx + halfW, by - frameH);
  ctx.lineTo(bx + halfW, by);
  ctx.stroke();

  const bob = Math.sin(time * 5) * 2.5;
  ctx.strokeStyle = "#10B981";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bx - halfW - 5, by - frameH - 4 + bob);
  ctx.lineTo(bx - halfW - 5, by - frameH - 10 + bob);
  ctx.lineTo(bx - halfW + 2, by - frameH - 10 + bob);

  ctx.moveTo(bx + halfW + 5, by - frameH - 4 + bob);
  ctx.lineTo(bx + halfW + 5, by - frameH - 10 + bob);
  ctx.lineTo(bx + halfW - 2, by - frameH - 10 + bob);
  ctx.stroke();

  ctx.font = '700 9px "Geist Mono", monospace';
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.fillText("EXIT", bx, by - frameH - 14 + bob);

  ctx.restore();
}

function drawTaperedFrustum(
  ctx: CanvasRenderingContext2D,
  m: IsoMetrics,
  cx: number,
  cy: number,
  baseZ: number,
  height: number,
  baseHalf: number,
  neckHalf: number,
  options: {
    wireframe: boolean;
    alpha: number;
    leanX?: number;
    leanY?: number;
  }
): void {
  const topZ = baseZ + height;
  const lx = options.leanX ?? 0;
  const ly = options.leanY ?? 0;

  // Base square corners (flared)
  const bN = project(cx - baseHalf, cy - baseHalf, baseZ, m);
  const bE = project(cx + baseHalf, cy - baseHalf, baseZ, m);
  const bS = project(cx + baseHalf, cy + baseHalf, baseZ, m);
  const bW = project(cx - baseHalf, cy + baseHalf, baseZ, m);

  // Tapered neck square corners (with optional slight forward lean)
  const nN = project(cx + lx - neckHalf, cy + ly - neckHalf, topZ, m);
  const nE = project(cx + lx + neckHalf, cy + ly - neckHalf, topZ, m);
  const nS = project(cx + lx + neckHalf, cy + ly + neckHalf, topZ, m);
  const nW = project(cx + lx - neckHalf, cy + ly + neckHalf, topZ, m);

  ctx.save();
  ctx.globalAlpha = options.alpha;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  if (options.wireframe) {
    ctx.shadowColor = "#FF451A";
    ctx.shadowBlur = 12;

    // Back wireframe edges
    ctx.strokeStyle = "rgba(255, 106, 43, 0.45)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(bN.sx, bN.sy);
    ctx.lineTo(nN.sx, nN.sy);
    ctx.moveTo(bN.sx, bN.sy);
    ctx.lineTo(bE.sx, bE.sy);
    ctx.moveTo(bN.sx, bN.sy);
    ctx.lineTo(bW.sx, bW.sy);
    ctx.stroke();

    // Front translucent warm orange faces
    ctx.fillStyle = "rgba(255, 69, 26, 0.22)";
    ctx.strokeStyle = "#FF451A";
    ctx.lineWidth = 1.7;

    // Left visible frustum trapezoid
    ctx.beginPath();
    ctx.moveTo(nW.sx, nW.sy);
    ctx.lineTo(nS.sx, nS.sy);
    ctx.lineTo(bS.sx, bS.sy);
    ctx.lineTo(bW.sx, bW.sy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Right visible frustum trapezoid
    ctx.beginPath();
    ctx.moveTo(nS.sx, nS.sy);
    ctx.lineTo(nE.sx, nE.sy);
    ctx.lineTo(bE.sx, bE.sy);
    ctx.lineTo(bS.sx, bS.sy);
    ctx.closePath();
    ctx.fillStyle = "rgba(255, 69, 26, 0.16)";
    ctx.fill();
    ctx.stroke();

    // Internal holographic wireframe mesh grid lines (mid-ring + diagonals)
    const midZ = baseZ + height * 0.5;
    const midHalf = (baseHalf + neckHalf) * 0.5;
    const mW = project(cx + lx * 0.5 - midHalf, cy + ly * 0.5 + midHalf, midZ, m);
    const mS = project(cx + lx * 0.5 + midHalf, cy + ly * 0.5 + midHalf, midZ, m);
    const mE = project(cx + lx * 0.5 + midHalf, cy + ly * 0.5 - midHalf, midZ, m);

    ctx.strokeStyle = "rgba(255, 106, 43, 0.72)";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    // Horizontal mid-ring
    ctx.moveTo(mW.sx, mW.sy);
    ctx.lineTo(mS.sx, mS.sy);
    ctx.lineTo(mE.sx, mE.sy);
    // Diagonal lattice lines on front faces
    ctx.moveTo(nW.sx, nW.sy);
    ctx.lineTo(bS.sx, bS.sy);
    ctx.moveTo(nS.sx, nS.sy);
    ctx.lineTo(bW.sx, bW.sy);
    ctx.moveTo(nS.sx, nS.sy);
    ctx.lineTo(bE.sx, bE.sy);
    ctx.moveTo(nE.sx, nE.sy);
    ctx.lineTo(bS.sx, bS.sy);
    ctx.stroke();

    // Top neck outline
    ctx.strokeStyle = "#FF6A2B";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(nN.sx, nN.sy);
    ctx.lineTo(nE.sx, nE.sy);
    ctx.lineTo(nS.sx, nS.sy);
    ctx.lineTo(nW.sx, nW.sy);
    ctx.closePath();
    ctx.stroke();
  } else {
    // Solid matte pitch-black pawn frustum with subtle rim highlights so it never merges into black gates
    ctx.strokeStyle = "#3A3A42";
    ctx.lineWidth = 1.4;

    // Left visible face
    ctx.beginPath();
    ctx.moveTo(nW.sx, nW.sy);
    ctx.lineTo(nS.sx, nS.sy);
    ctx.lineTo(bS.sx, bS.sy);
    ctx.lineTo(bW.sx, bW.sy);
    ctx.closePath();
    ctx.fillStyle = "#121216";
    ctx.fill();
    ctx.stroke();

    // Right visible shadow face
    ctx.beginPath();
    ctx.moveTo(nS.sx, nS.sy);
    ctx.lineTo(nE.sx, nE.sy);
    ctx.lineTo(bE.sx, bE.sy);
    ctx.lineTo(bS.sx, bS.sy);
    ctx.closePath();
    ctx.fillStyle = "#08080A";
    ctx.fill();
    ctx.stroke();

    // Rim bevel highlight along front-left edge (W -> N_W -> S)
    ctx.strokeStyle = "#2A2A30";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(bW.sx, bW.sy);
    ctx.lineTo(nW.sx, nW.sy);
    ctx.lineTo(nS.sx, nS.sy);
    ctx.stroke();

    // Subtle neck collar top
    ctx.beginPath();
    ctx.moveTo(nN.sx, nN.sy);
    ctx.lineTo(nE.sx, nE.sy);
    ctx.lineTo(nS.sx, nS.sy);
    ctx.lineTo(nW.sx, nW.sy);
    ctx.closePath();
    ctx.fillStyle = "#1B1B20";
    ctx.fill();
    ctx.strokeStyle = "#3A3A42";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  ctx.restore();
}

function drawPawnFigurine(
  ctx: CanvasRenderingContext2D,
  m: IsoMetrics,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  options: {
    isGhost: boolean;
    squint: boolean;
    blinking?: boolean;
    squished?: boolean;
    shadowZ: number;
    walkPhase?: number;
    idlePhase?: number;
    squashX?: number;
    squashY?: number;
    opacity?: number;
    loopProgress?: number;
    speedMag?: number;
  }
): void {
  const alpha = options.opacity ?? 1;
  if (alpha <= 0.02) return;

  // Ground shadow + airborne landing target ring
  const shadow = project(x, y, options.shadowZ + 0.015, m);
  const jumpHeight = Math.max(0, z - options.shadowZ);
  const shadowRadius = Math.max(7, 14 - jumpHeight * 2.6);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.ellipse(shadow.sx, shadow.sy, shadowRadius, shadowRadius * 0.52, 0, 0, Math.PI * 2);
  ctx.fillStyle = options.isGhost ? "rgba(255, 69, 26, 0.24)" : "rgba(0, 0, 0, 0.36)";
  ctx.fill();

  // Airborne landing ring so 2.5D jump depth is unmistakably readable
  if (jumpHeight > 0.08 && !options.isGhost) {
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(shadow.sx, shadow.sy, shadowRadius + 3.5, (shadowRadius + 3.5) * 0.52, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Circular countdown arc around Ghost base
  if (options.isGhost && options.loopProgress !== undefined && options.loopProgress > 0.01) {
    const endAngle = -Math.PI / 2 + Math.PI * 2 * options.loopProgress;
    ctx.shadowColor = "#FF451A";
    ctx.shadowBlur = 8;
    ctx.strokeStyle = "#FF6A2B";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(shadow.sx, shadow.sy, 18, 9.5, 0, -Math.PI / 2, endAngle);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  ctx.restore();

  if (options.squished) {
    const flat = project(x, y, z + 0.04, m);
    ctx.save();
    ctx.fillStyle = "#0B0B0D";
    ctx.strokeStyle = "#FF451A";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(flat.sx, flat.sy, 19, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  const speedMag = options.speedMag ?? 0;
  const walkBob = speedMag > 0.25 && options.walkPhase ? Math.abs(Math.sin(options.walkPhase)) * 0.065 : 0;
  const idleBreathe = speedMag <= 0.25 && options.idlePhase ? Math.sin(options.idlePhase) * 0.03 : 0;
  const sxScale = options.squashX ?? 1;
  const syScale = (options.squashY ?? 1) * (1 + idleBreathe);

  const leanFactor = Math.min(1, speedMag / 4.25) * 0.045;
  const leanX = dx * leanFactor;
  const leanY = dy * leanFactor;

  const baseZ = z + walkBob;
  const bodyHeight = 0.56 * syScale;
  const neckZ = baseZ + bodyHeight;
  const headHeight = 0.41 * syScale;

  // 1. Tapered 4-sided chess-pawn frustum body
  drawTaperedFrustum(ctx, m, x, y, baseZ, bodyHeight, 0.27 * sxScale, 0.145 * sxScale, {
    wireframe: options.isGhost,
    alpha,
    leanX,
    leanY,
  });

  // 2. Slightly beveled cube head sitting snugly on neck
  const hx = x + leanX;
  const hy = y + leanY;
  const headHalf = 0.215 * sxScale;

  if (options.isGhost) {
    ctx.save();
    ctx.shadowColor = "#FF451A";
    ctx.shadowBlur = 12;
    drawIsoPrism(
      ctx,
      m,
      hx,
      hy,
      neckZ - 0.02,
      headHeight,
      headHalf,
      headHalf,
      "rgba(255, 106, 43, 0.30)",
      "rgba(255, 69, 26, 0.24)",
      "rgba(255, 69, 26, 0.18)",
      "#FF451A",
      1.7,
      alpha
    );
    // Internal wireframe grid lines across cube head
    ctx.globalAlpha = alpha * 0.8;
    ctx.strokeStyle = "#FF6A2B";
    ctx.lineWidth = 1.0;
    const hMidZ = neckZ - 0.02 + headHeight * 0.5;
    const hw = project(hx - headHalf, hy + headHalf, hMidZ, m);
    const hs = project(hx + headHalf, hy + headHalf, hMidZ, m);
    const he = project(hx + headHalf, hy - headHalf, hMidZ, m);
    const hTopN = project(hx - headHalf, hy - headHalf, neckZ - 0.02 + headHeight, m);
    const hTopS = project(hx + headHalf, hy + headHalf, neckZ - 0.02 + headHeight, m);
    const hTopW = project(hx - headHalf, hy + headHalf, neckZ - 0.02 + headHeight, m);
    const hTopE = project(hx + headHalf, hy - headHalf, neckZ - 0.02 + headHeight, m);
    ctx.beginPath();
    ctx.moveTo(hw.sx, hw.sy);
    ctx.lineTo(hs.sx, hs.sy);
    ctx.lineTo(he.sx, he.sy);
    ctx.moveTo(hTopN.sx, hTopN.sy);
    ctx.lineTo(hTopS.sx, hTopS.sy);
    ctx.moveTo(hTopW.sx, hTopW.sy);
    ctx.lineTo(hTopE.sx, hTopE.sy);
    ctx.stroke();
    ctx.restore();
  } else {
    drawIsoPrism(
      ctx,
      m,
      hx,
      hy,
      neckZ - 0.02,
      headHeight,
      headHalf,
      headHalf,
      "#18181D",
      "#111115",
      "#070709",
      "#3A3A42",
      1.3,
      alpha
    );
    // Crisp bevel highlight along top front-left edge
    const b1 = project(hx - headHalf, hy + headHalf, neckZ - 0.02 + headHeight, m);
    const b2 = project(hx + headHalf, hy + headHalf, neckZ - 0.02 + headHeight, m);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = "#2A2A30";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(b1.sx, b1.sy);
    ctx.lineTo(b2.sx, b2.sy);
    ctx.stroke();
    ctx.restore();
  }

  // 3. Large expressive white oval eyes on the front-facing plane(s) of the cube head
  const eyeCenter = project(hx + 0.145, hy + 0.145, neckZ + headHeight * 0.48, m);
  const screenDirX = dx - dy;
  const screenDirY = (dx + dy) * 0.5;
  const mag = Math.hypot(screenDirX, screenDirY) || 1;
  const lookX = (screenDirX / mag) * 2.1;
  const lookY = (screenDirY / mag) * 1.4;

  ctx.save();
  ctx.globalAlpha = alpha;
  if (options.isGhost) {
    ctx.shadowColor = "#FF451A";
    ctx.shadowBlur = 8;
  }

  const eyeOffset = 5.0;
  if (options.squint) {
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 2.1;
    // Left >
    ctx.beginPath();
    ctx.moveTo(eyeCenter.sx - eyeOffset - 2.5, eyeCenter.sy - 3.5);
    ctx.lineTo(eyeCenter.sx - eyeOffset + 2.2, eyeCenter.sy);
    ctx.lineTo(eyeCenter.sx - eyeOffset - 2.5, eyeCenter.sy + 3.5);
    // Right <
    ctx.moveTo(eyeCenter.sx + eyeOffset + 2.5, eyeCenter.sy - 3.5);
    ctx.lineTo(eyeCenter.sx + eyeOffset - 2.2, eyeCenter.sy);
    ctx.lineTo(eyeCenter.sx + eyeOffset + 2.5, eyeCenter.sy + 3.5);
    ctx.stroke();
  } else if (options.blinking) {
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(eyeCenter.sx - eyeOffset - 3.2, eyeCenter.sy);
    ctx.lineTo(eyeCenter.sx - eyeOffset + 3.2, eyeCenter.sy);
    ctx.moveTo(eyeCenter.sx + eyeOffset - 3.2, eyeCenter.sy);
    ctx.lineTo(eyeCenter.sx + eyeOffset + 3.2, eyeCenter.sy);
    ctx.stroke();
  } else {
    // Bold oversized white oval eyes
    const exL = eyeCenter.sx - eyeOffset + lookX * 0.35;
    const eyL = eyeCenter.sy + lookY * 0.35;
    const exR = eyeCenter.sx + eyeOffset + lookX * 0.35;
    const eyR = eyeCenter.sy + lookY * 0.35;

    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = options.isGhost ? "#FF451A" : "#000000";
    ctx.lineWidth = 1.1;

    ctx.beginPath();
    ctx.ellipse(exL, eyL, 3.6, 4.7, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(exR, eyR, 3.6, 4.7, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Tracking pupils
    ctx.fillStyle = options.isGhost ? "#FF451A" : "#0B0B0D";
    ctx.beginPath();
    ctx.arc(exL + lookX * 0.72, eyL + lookY * 0.72, 1.65, 0, Math.PI * 2);
    ctx.arc(exR + lookX * 0.72, eyR + lookY * 0.72, 1.65, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawObsidianGate(
  ctx: CanvasRenderingContext2D,
  m: IsoMetrics,
  t: TileState
): void {
  const currentH = Math.max(0.1, (1 - t.openProgress) * 1.95);
  const cx = t.x;
  const cy = t.y;
  const span = 0.46;

  drawIsoPrism(
    ctx,
    m,
    cx,
    cy,
    0,
    currentH,
    span,
    span,
    "#1E1E24",
    "#141418",
    "#0B0B0E",
    "#000000",
    1.8
  );

  // Architectural diagonal caution / panel grooves on left & right faces when raised
  if (currentH > 0.45) {
    const tW = project(cx - span, cy + span, currentH, m);
    const tS = project(cx + span, cy + span, currentH, m);
    const tE = project(cx + span, cy - span, currentH, m);
    const bW = project(cx - span, cy + span, 0, m);
    const bS = project(cx + span, cy + span, 0, m);
    const bE = project(cx + span, cy - span, 0, m);

    // Vertical subtle hatch shading on right shadow face
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(tS.sx, tS.sy);
    ctx.lineTo(tE.sx, tE.sy);
    ctx.lineTo(bE.sx, bE.sy);
    ctx.lineTo(bS.sx, bS.sy);
    ctx.closePath();
    ctx.clip();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
    ctx.lineWidth = 1;
    const minX = Math.min(tS.sx, tE.sx);
    const maxX = Math.max(tS.sx, tE.sx);
    const minY = Math.min(tS.sy, tE.sy);
    const maxY = Math.max(bS.sy, bE.sy);
    ctx.beginPath();
    for (let x = minX; x <= maxX; x += 5) {
      ctx.moveTo(x, minY);
      ctx.lineTo(x, maxY);
    }
    ctx.stroke();
    ctx.restore();

    // Sleek panel groove on left face
    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 1.2;
    const gL1 = project(cx - span * 0.72, cy + span, currentH * 0.78, m);
    const gL2 = project(cx + span * 0.72, cy + span, currentH * 0.78, m);
    const gL3 = project(cx + span * 0.72, cy + span, currentH * 0.25, m);
    const gL4 = project(cx - span * 0.72, cy + span, currentH * 0.25, m);
    ctx.beginPath();
    ctx.moveTo(gL1.sx, gL1.sy);
    ctx.lineTo(gL2.sx, gL2.sy);
    ctx.lineTo(gL3.sx, gL3.sy);
    ctx.lineTo(gL4.sx, gL4.sy);
    ctx.closePath();
    ctx.stroke();

    // Rim highlight on top edge
    ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(tW.sx, tW.sy);
    ctx.lineTo(tS.sx, tS.sy);
    ctx.lineTo(tE.sx, tE.sy);
    ctx.moveTo(tW.sx, tW.sy);
    ctx.lineTo(bW.sx, bW.sy);
    ctx.stroke();
    ctx.restore();
  }

  // Glowing thin status strip at the base of the gate (Red closed -> Yellow opening -> Emerald open)
  const statusColor =
    t.openProgress >= 0.65 ? "#10B981" : t.openProgress > 0.12 ? "#FFE600" : "#FF3B1D";
  const sW = project(cx - span, cy + span, 0.04, m);
  const sS = project(cx + span, cy + span, 0.04, m);
  const sE = project(cx + span, cy - span, 0.04, m);

  ctx.save();
  ctx.shadowColor = statusColor;
  ctx.shadowBlur = 8;
  ctx.strokeStyle = statusColor;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(sW.sx, sW.sy);
  ctx.lineTo(sS.sx, sS.sy);
  ctx.lineTo(sE.sx, sE.sy);
  ctx.stroke();
  ctx.restore();
}

function getCircuitPaths(state: EngineRenderState): Array<{ points: Array<[number, number]>; powered: boolean }> {
  const levelIdx = state.level.index;
  const paths: Array<{ points: Array<[number, number]>; powered: boolean }> = [];
  const plateActive = state.tiles.some((t) => t.kind === "plate" && t.pressDepth > 0.35);
  const wallActive = state.tiles.some((t) => t.kind === "wall_toggle" && t.switchActive);

  if (levelIdx === 0) {
    paths.push({
      points: [
        [2, 2],
        [3, 2],
        [4, 2],
        [5, 2],
        [6, 2],
      ],
      powered: plateActive,
    });
  } else if (levelIdx === 1) {
    paths.push({
      points: [
        [2, 3],
        [3, 3],
        [3, 2],
      ],
      powered: wallActive,
    });
  } else if (levelIdx === 4) {
    paths.push({
      points: [
        [3, 1],
        [4, 1],
        [5, 1],
        [5, 2],
        [5, 3],
        [6, 3],
      ],
      powered: plateActive,
    });
  } else if (levelIdx === 6) {
    paths.push({
      points: [
        [2, 2],
        [3, 2],
        [4, 2],
        [5, 2],
      ],
      powered: plateActive,
    });
  }
  return paths;
}

function drawCircuitSegment(
  ctx: CanvasRenderingContext2D,
  m: IsoMetrics,
  state: EngineRenderState,
  aCoord: [number, number],
  bCoord: [number, number],
  powered: boolean,
  segIdx: number,
  segCount: number,
  time: number
): void {
  const a = project(aCoord[0], aCoord[1], 0.015, m);
  const b = project(bCoord[0], bCoord[1], 0.015, m);

  const isOverGap =
    state.tiles.some(
      (t) =>
        (t.kind === "bridge" || t.kind === "void") &&
        ((t.x === aCoord[0] && t.y === aCoord[1]) || (t.x === bCoord[0] && t.y === bCoord[1])) &&
        t.openProgress < 0.55
    );

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (!isOverGap) {
    // Recessed channel border on solid floor slabs
    ctx.strokeStyle = "#2A2A28";
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
    ctx.stroke();
  } else if (!powered) {
    ctx.setLineDash([4, 5]);
  }

  if (powered) {
    ctx.shadowColor = "#FFE600";
    ctx.shadowBlur = 10;
    ctx.strokeStyle = "#FFE600";
    ctx.lineWidth = 2.5;
  } else {
    ctx.strokeStyle = isOverGap ? "rgba(255, 230, 0, 0.22)" : "#444440";
    ctx.lineWidth = isOverGap ? 1.4 : 2.2;
  }
  ctx.beginPath();
  ctx.moveTo(a.sx, a.sy);
  ctx.lineTo(b.sx, b.sy);
  ctx.stroke();

  // Animated traveling energy pulse when powered
  if (powered) {
    for (let k = 0; k < 2; k++) {
      const tNorm = ((time * 1.35 + k * 0.5) % 1) * segCount;
      if (tNorm >= segIdx && tNorm <= segIdx + 1) {
        const frac = tNorm - segIdx;
        const px = a.sx + (b.sx - a.sx) * frac;
        const py = a.sy + (b.sy - a.sy) * frac;
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.arc(px, py, 3.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawTile(
  ctx: CanvasRenderingContext2D,
  m: IsoMetrics,
  t: TileState,
  time: number
): void {
  if (t.broken) return;

  const baseZ = t.baseZ - 1;
  const span = 0.49;

  if (t.kind === "solid") {
    drawIsoPrism(
      ctx,
      m,
      t.x,
      t.y,
      baseZ,
      t.height,
      span,
      span,
      "#F4F4F0",
      "#D4D4CE",
      "#A8A8A0",
      "#000000",
      2,
      1,
      true
    );
    drawTileArchitecturalDetail(ctx, m, t);
    return;
  }

  if (t.kind === "exit") {
    drawIsoPrism(
      ctx,
      m,
      t.x,
      t.y,
      baseZ,
      t.height,
      span,
      span,
      "#F4F4F0",
      "#D4D4CE",
      "#A8A8A0",
      "#000000",
      2,
      1,
      true
    );
    drawExitPortal(ctx, m, t.x, t.y, t.baseZ + t.height - 1, time);
    return;
  }

  if (t.kind === "plate") {
    const dep = t.pressDepth * 0.08;
    // Outer slab + stepped 2-tier metallic dark-gray bezel
    drawIsoPrism(
      ctx,
      m,
      t.x,
      t.y,
      baseZ,
      t.height - 0.1,
      span,
      span,
      "#D4D4CE",
      "#B8B8B0",
      "#9A9A92",
      "#000000",
      2,
      1,
      true
    );
    drawIsoPrism(
      ctx,
      m,
      t.x,
      t.y,
      baseZ + t.height - 0.14,
      0.1,
      0.43,
      0.43,
      "#40403E",
      "#2D2D2B",
      "#1E1E1C",
      "#000000",
      1.6
    );
    drawIsoPrism(
      ctx,
      m,
      t.x,
      t.y,
      baseZ + t.height - 0.12 - dep,
      0.13,
      0.34,
      0.34,
      "#FFE600",
      "#E6C800",
      "#C2A800",
      "#000000",
      1.6
    );

    const pulse = (time * 1.4) % 1;
    const ring = project(t.x, t.y, t.baseZ + t.height - 1 + 0.04, m);
    ctx.save();
    if (t.pressDepth > 0.35) {
      ctx.fillStyle = "rgba(255, 230, 0, 0.25)";
      ctx.beginPath();
      ctx.ellipse(ring.sx, ring.sy, 26, 13, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = `rgba(255, 230, 0, ${(1 - pulse) * (t.pressDepth > 0.4 ? 0.92 : 0.45)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(ring.sx, ring.sy, 10 + pulse * 14, (10 + pulse * 14) * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (t.kind === "toggle") {
    drawIsoPrism(
      ctx,
      m,
      t.x,
      t.y,
      baseZ,
      t.height - 0.1,
      span,
      span,
      "#D4D4CE",
      "#B8B8B0",
      "#9A9A92",
      "#000000",
      2,
      1,
      true
    );
    drawIsoPrism(
      ctx,
      m,
      t.x,
      t.y,
      baseZ + t.height - 0.13,
      0.09,
      0.4,
      0.4,
      "#40403E",
      "#2D2D2B",
      "#1E1E1C",
      "#000000",
      1.5
    );
    drawIsoPrism(
      ctx,
      m,
      t.x,
      t.y,
      baseZ + t.height - 0.11 - t.pressDepth * 0.06,
      0.14,
      0.32,
      0.32,
      "#FF451A",
      "#D92B10",
      "#A81F0A",
      "#000000",
      1.6
    );
    return;
  }

  if (t.kind === "wall_toggle") {
    if (t.switchActive && t.height > 0.05) {
      drawIsoPrism(ctx, m, t.x, t.y, 0, t.height, 0.46, 0.46, "#1E1E24", "#141418", "#0B0B0E", "#000000", 1.8);
      const sW = project(t.x - 0.46, t.y + 0.46, 0.04, m);
      const sS = project(t.x + 0.46, t.y + 0.46, 0.04, m);
      const sE = project(t.x + 0.46, t.y - 0.46, 0.04, m);
      ctx.save();
      ctx.shadowColor = "#FFE600";
      ctx.shadowBlur = 8;
      ctx.strokeStyle = "#FFE600";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(sW.sx, sW.sy);
      ctx.lineTo(sS.sx, sS.sy);
      ctx.lineTo(sE.sx, sE.sy);
      ctx.stroke();
      ctx.restore();
    } else {
      const n = project(t.x - 0.4, t.y - 0.4, 0.02, m);
      const e = project(t.x + 0.4, t.y - 0.4, 0.02, m);
      const s = project(t.x + 0.4, t.y + 0.4, 0.02, m);
      const w = project(t.x - 0.4, t.y + 0.4, 0.02, m);
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = "#FF451A";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(n.sx, n.sy);
      ctx.lineTo(e.sx, e.sy);
      ctx.lineTo(s.sx, s.sy);
      ctx.lineTo(w.sx, w.sy);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
    return;
  }

  if (t.kind === "bridge") {
    const ext = t.openProgress;
    if (ext < 0.08) {
      const n = project(t.x - 0.44, t.y - 0.44, 0, m);
      const e = project(t.x + 0.44, t.y - 0.44, 0, m);
      const s = project(t.x + 0.44, t.y + 0.44, 0, m);
      const w = project(t.x - 0.44, t.y + 0.44, 0, m);
      ctx.save();
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = "rgba(255, 230, 0, 0.35)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(n.sx, n.sy);
      ctx.lineTo(e.sx, e.sy);
      ctx.lineTo(s.sx, s.sy);
      ctx.lineTo(w.sx, w.sy);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
      return;
    }
    const rise = (1 - ext) * -1.4;
    drawIsoPrism(
      ctx,
      m,
      t.x,
      t.y,
      -0.25 + rise,
      0.25,
      0.48 * ext,
      0.46,
      "#FFE600",
      "#C7B400",
      "#968700",
      "#000000",
      2,
      1,
      true
    );
    return;
  }

  if (t.kind === "glitch_bridge") {
    if (t.height >= 0.5) {
      const jitX = Math.sin(time * 28 + t.x * 7) * 0.025;
      const jitZ = Math.cos(time * 22 + t.x * 11) * 0.02;
      drawIsoPrism(
        ctx,
        m,
        t.x + jitX,
        t.y,
        -0.32 + jitZ,
        0.32,
        0.46,
        0.44,
        "#FF451A",
        "#141418",
        "#991B1B",
        "#000000",
        2
      );
    }
    return;
  }

  if (t.kind === "gate") {
    drawObsidianGate(ctx, m, t);
    return;
  }

  if (t.kind === "cage_wall") {
    drawIsoPrism(
      ctx,
      m,
      t.x,
      t.y,
      0,
      t.height,
      0.47,
      0.47,
      "#D4D4CE",
      "#A8A8A0",
      "#787872",
      "#000000",
      2,
      1,
      true
    );
    return;
  }

  if (t.kind === "cracked_glass") {
    const topZ = t.baseZ + t.height - 1;
    drawIsoPrism(
      ctx,
      m,
      t.x,
      t.y,
      topZ - 0.16,
      0.16,
      span,
      span,
      "rgba(232, 246, 252, 0.78)",
      "rgba(186, 224, 238, 0.7)",
      "rgba(148, 198, 218, 0.7)",
      "#000000",
      1.8
    );
    const c = project(t.x, t.y, topZ + 0.01, m);
    const n = project(t.x - 0.35, t.y - 0.25, topZ + 0.01, m);
    const s = project(t.x + 0.35, t.y + 0.32, topZ + 0.01, m);
    const e = project(t.x + 0.3, t.y - 0.3, topZ + 0.01, m);
    ctx.save();
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(n.sx, n.sy);
    ctx.lineTo(c.sx - 4, c.sy + 2);
    ctx.lineTo(c.sx + 3, c.sy - 2);
    ctx.lineTo(s.sx, s.sy);
    ctx.moveTo(c.sx, c.sy);
    ctx.lineTo(e.sx, e.sy);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (t.kind === "spikes") {
    drawIsoPrism(
      ctx,
      m,
      t.x,
      t.y,
      baseZ,
      t.height,
      span,
      span,
      "#D4D4CE",
      "#A8A8A0",
      "#787872",
      "#000000",
      2,
      1,
      true
    );
    const topZ = t.baseZ + t.height - 1;
    const offsets = [
      [-0.22, -0.22],
      [0.22, -0.22],
      [-0.22, 0.22],
      [0.22, 0.22],
      [0, 0],
    ];
    ctx.save();
    ctx.fillStyle = "#141418";
    ctx.strokeStyle = "#FF451A";
    ctx.lineWidth = 1.2;
    for (const [ox, oy] of offsets) {
      const base = project(t.x + ox, t.y + oy, topZ, m);
      const tip = project(t.x + ox, t.y + oy, topZ + 0.42, m);
      ctx.beginPath();
      ctx.moveTo(base.sx - 4.5, base.sy + 2);
      ctx.lineTo(tip.sx, tip.sy);
      ctx.lineTo(base.sx + 4.5, base.sy + 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (t.kind === "undo_ramp") {
    const bob = Math.sin(time * 4) * 0.03;
    drawIsoPrism(
      ctx,
      m,
      t.x,
      t.y,
      -0.38 + bob,
      0.38,
      0.55,
      0.52,
      "#FFE600",
      "#E0C800",
      "#B39F00",
      "#000000",
      2.4,
      1,
      true
    );
    const p = project(t.x, t.y, 0.02 + bob, m);
    ctx.save();
    ctx.font = '800 10px "Geist Mono", monospace';
    ctx.fillStyle = "#000000";
    ctx.textAlign = "center";
    ctx.fillText("UNDO [Z]", p.sx, p.sy + 3);
    ctx.restore();
  }
}

function drawCrate(ctx: CanvasRenderingContext2D, m: IsoMetrics, c: CrateState): void {
  if (c.locked) {
    drawIsoPrism(
      ctx,
      m,
      c.x,
      c.y,
      c.z,
      0.9,
      0.38,
      0.38,
      "#36363A",
      "#26262A",
      "#18181B",
      "#000000",
      2,
      1,
      true
    );
    drawPadlockOnTop(ctx, m, c.x, c.y, c.z + 0.9);
  } else {
    drawIsoPrism(ctx, m, c.x, c.y, c.z, 0.9, 0.38, 0.38, "#E4E4DF", "#C0C0B8", "#94948C", "#000000", 2, 1, true);
  }
}

function drawGhostTrailSegment(
  ctx: CanvasRenderingContext2D,
  m: IsoMetrics,
  aFrame: { x: number; y: number; z: number },
  bFrame: { x: number; y: number; z: number },
  opacity: number
): void {
  const a = project(aFrame.x, aFrame.y, aFrame.z + 0.05, m);
  const b = project(bFrame.x, bFrame.y, bFrame.z + 0.05, m);
  ctx.save();
  ctx.globalAlpha = Math.max(0.15, opacity * 0.72);
  ctx.setLineDash([5, 5]);
  ctx.strokeStyle = "#FF451A";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(a.sx, a.sy);
  ctx.lineTo(b.sx, b.sy);
  ctx.stroke();
  ctx.restore();
}

function drawRewindTrail(ctx: CanvasRenderingContext2D, m: IsoMetrics, trail: RewindTrailState): void {
  if (trail.points.length < 2) return;
  const alpha = Math.max(0, trail.timer / trail.maxTimer);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.shadowColor = "#FF6A2B";
  ctx.shadowBlur = 12;
  ctx.strokeStyle = "#FF451A";
  ctx.lineWidth = 4;
  ctx.beginPath();
  trail.points.forEach((pt, idx) => {
    const p = project(pt.x, pt.y, pt.z + 0.38, m);
    if (idx === 0) ctx.moveTo(p.sx, p.sy);
    else ctx.lineTo(p.sx, p.sy);
  });
  ctx.stroke();

  ctx.strokeStyle = "#FFE600";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

function drawFloatingVoidDebris(
  ctx: CanvasRenderingContext2D,
  m: IsoMetrics,
  levelW: number,
  levelH: number,
  time: number
): void {
  const clusters: Array<{
    x: number;
    y: number;
    z: number;
    scale: number;
    phase: number;
    wireColor: string;
  }> = [
    { x: -1.6, y: -1.1, z: 0.7, scale: 0.28, phase: 0.4, wireColor: "#FF451A" },
    { x: levelW + 0.9, y: -0.9, z: 1.1, scale: 0.34, phase: 1.9, wireColor: "#FFE600" },
    { x: -1.9, y: levelH * 0.65, z: -0.6, scale: 0.24, phase: 3.1, wireColor: "#FF451A" },
    { x: levelW + 1.2, y: levelH - 0.3, z: -0.4, scale: 0.3, phase: 4.5, wireColor: "#FF451A" },
    { x: levelW * 0.45, y: -1.7, z: 1.5, scale: 0.22, phase: 2.3, wireColor: "#FFE600" },
    { x: levelW * 0.55, y: levelH + 1.2, z: -0.9, scale: 0.26, phase: 5.1, wireColor: "#FF451A" },
    { x: -1.2, y: levelH + 0.9, z: 0.3, scale: 0.21, phase: 0.9, wireColor: "#FFE600" },
  ];

  for (const c of clusters) {
    const bob = Math.sin(time * 0.95 + c.phase) * 0.18;
    const z = c.z + bob;
    drawIsoPrism(
      ctx,
      m,
      c.x,
      c.y,
      z,
      c.scale * 1.4,
      c.scale,
      c.scale,
      "#D4D4CE",
      "#A8A8A0",
      "#787872",
      "#000000",
      1.3,
      0.45
    );

    // Thin floating wireframe ghost-fragment beside each shard
    const wx = c.x + 0.36;
    const wy = c.y - 0.24;
    const wz = z + 0.14;
    const s = c.scale * 0.85;
    const n = project(wx - s, wy - s, wz + s, m);
    const e = project(wx + s, wy - s, wz + s, m);
    const st = project(wx + s, wy + s, wz + s, m);
    const w = project(wx - s, wy + s, wz + s, m);
    ctx.save();
    ctx.globalAlpha = 0.52;
    ctx.strokeStyle = c.wireColor;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(n.sx, n.sy);
    ctx.lineTo(e.sx, e.sy);
    ctx.lineTo(st.sx, st.sy);
    ctx.lineTo(w.sx, w.sy);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
}

export function renderUnplayScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: EngineRenderState,
  time: number
): void {
  // 1. Deep obsidian backdrop + subtle architectural grid
  ctx.fillStyle = "#0A0A0A";
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.strokeStyle = "#161616";
  ctx.lineWidth = 1;
  const gridSpacing = 36;
  ctx.beginPath();
  for (let gx = 0; gx < width; gx += gridSpacing) {
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
  }
  for (let gy = 0; gy < height; gy += gridSpacing) {
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
  }
  ctx.stroke();
  ctx.restore();

  const spanTotal = state.level.width + state.level.height;
  const scaleW = (width * 0.84) / Math.max(8, spanTotal * 0.56);
  const tileW = Math.max(44, Math.min(78, scaleW));
  const tileH = tileW * 0.5;
  const tileZ = tileW * 0.62;

  const centerGx = (state.level.width - 1) / 2;
  const centerGy = (state.level.height - 1) / 2;
  let shakeX = 0;
  let shakeY = 0;
  if (state.shakeTimer > 0) {
    shakeX = (Math.random() - 0.5) * state.shakeIntensity * 2;
    shakeY = (Math.random() - 0.5) * state.shakeIntensity * 2;
  }

  const m: IsoMetrics = {
    tileW,
    tileH,
    tileZ,
    originX: width * 0.5 - (centerGx - centerGy) * (tileW / 2) + shakeX,
    originY: height * 0.56 - (centerGx + centerGy) * (tileH / 2) + shakeY,
  };

  // Decorative low-contrast floating void debris around the island
  drawFloatingVoidDebris(ctx, m, state.level.width, state.level.height, time);

  // Warden floor vision cone (drawn before Painter's sorted walls so pillars/walls occlude cleanly)
  if (state.warden) {
    const w = state.warden;
    const origin = project(w.x, w.y, 0.03, m);
    const coneLen = 3.3;
    const halfCone = 0.42;
    const steps = 10;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(origin.sx, origin.sy);
    for (let i = 0; i <= steps; i++) {
      const a = w.angle - halfCone + (2 * halfCone * i) / steps;
      const fx = w.x + Math.cos(a) * coneLen;
      const fy = w.y + Math.sin(a) * coneLen;
      const pt = project(fx, fy, 0.03, m);
      ctx.lineTo(pt.sx, pt.sy);
    }
    ctx.closePath();
    ctx.fillStyle = w.laserTimer > 0 ? "rgba(255, 69, 26, 0.58)" : "rgba(255, 59, 29, 0.28)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 69, 26, 0.75)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (w.laserTimer > 0) {
      const target = project(state.player.x, state.player.y, state.player.z + 0.5, m);
      const drone = project(w.x, w.y, w.z + 0.25, m);
      ctx.strokeStyle = "#FF451A";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(drone.sx, drone.sy);
      ctx.lineTo(target.sx, target.sy);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Painter's Algorithm sorted scene items (strictly footprint center x + y + z * 0.01)
  const items: RenderItem[] = [];

  for (const t of state.tiles) {
    if (t.broken) continue;
    const topZ = t.kind === "gate" ? t.baseZ : t.baseZ + t.height - 1;
    const isTallObstacle =
      (t.kind === "gate" && t.openProgress < 0.65) ||
      t.kind === "cage_wall" ||
      (t.kind === "wall_toggle" && t.switchActive) ||
      t.height > 1.25;

    items.push({
      depth: t.x + t.y + (isTallObstacle ? t.baseZ * 0.01 : topZ * 0.005),
      subOrder: isTallObstacle ? 2 : 0,
      draw: () => drawTile(ctx, m, t, time),
    });
  }

  // Floor circuit trace segments sorted directly above their floor slabs and below actors/walls
  for (const path of getCircuitPaths(state)) {
    const segCount = path.points.length - 1;
    for (let i = 0; i < segCount; i++) {
      const a = path.points[i];
      const b = path.points[i + 1];
      const segDepth = Math.max(a[0] + a[1], b[0] + b[1]);
      items.push({
        depth: segDepth,
        subOrder: 1,
        draw: () => drawCircuitSegment(ctx, m, state, a, b, path.powered, i, segCount, time),
      });
    }
  }

  // Ghost trails sorted cleanly per segment on floor layer
  for (const g of state.ghosts) {
    if (!g.shattered && g.frames.length >= 2) {
      for (let i = 0; i + 4 < g.frames.length; i += 4) {
        const fa = g.frames[i];
        const fb = g.frames[i + 4];
        items.push({
          depth: Math.max(fa.x + fa.y, fb.x + fb.y) + Math.max(fa.z, fb.z) * 0.005,
          subOrder: 1,
          draw: () => drawGhostTrailSegment(ctx, m, fa, fb, g.opacity),
        });
      }
    }

    if (!g.shattered) {
      const gMoveMag = g.cursor < g.frames.length - 1 ? 3.5 : 0;
      items.push({
        depth: g.x + g.y + g.z * 0.01,
        subOrder: 3,
        draw: () =>
          drawPawnFigurine(ctx, m, g.x, g.y, g.z, g.dx, g.dy, {
            isGhost: true,
            squint: false,
            shadowZ: g.z,
            opacity: g.opacity,
            loopProgress: g.loopProgress,
            idlePhase: time * 3,
            speedMag: gMoveMag,
            walkPhase: time * 10,
          }),
      });
    }
  }

  // Smooth 180ms rewind zip ribbon
  if (state.rewindTrail) {
    const trail = state.rewindTrail;
    items.push({
      depth: 100,
      subOrder: 4,
      draw: () => drawRewindTrail(ctx, m, trail),
    });
  }

  // Crates
  for (const c of state.crates) {
    items.push({
      depth: c.x + c.y + c.z * 0.01,
      subOrder: 3,
      draw: () => drawCrate(ctx, m, c),
    });
  }

  // Runaway Exit (Level 4)
  if (state.runawayExit) {
    const r = state.runawayExit;
    items.push({
      depth: r.x + r.y + r.z * 0.01,
      subOrder: 3,
      draw: () =>
        drawExitPortal(ctx, m, r.x, r.y, r.z, time, r.legPhase, r.state !== "idle"),
    });
  }

  // AI Player (Level 7)
  if (state.aiPlayer) {
    const ai = state.aiPlayer;
    items.push({
      depth: ai.x + ai.y + ai.z * 0.01,
      subOrder: 3,
      draw: () =>
        drawPawnFigurine(ctx, m, ai.x, ai.y, ai.z, ai.dx, ai.dy, {
          isGhost: false,
          squint: ai.squished,
          squished: ai.squished,
          shadowZ: ai.z,
          idlePhase: time * 3,
          speedMag: ai.squished ? 0 : 1.35,
          walkPhase: time * 8,
        }),
    });
  }

  // Warden Drone (Level 5)
  if (state.warden) {
    const w = state.warden;
    items.push({
      depth: w.x + w.y + 0.02,
      subOrder: 4,
      draw: () => {
        const hover = Math.sin(time * 3.5) * 0.1;
        const pos = project(w.x, w.y, w.z + hover, m);
        const sh = project(w.x, w.y, 0.02, m);
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(sh.sx, sh.sy, 12, 6, 0, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(0,0,0,0.4)";
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(pos.sx, pos.sy - 20);
        ctx.lineTo(pos.sx + 15, pos.sy);
        ctx.lineTo(pos.sx, pos.sy + 14);
        ctx.lineTo(pos.sx - 15, pos.sy);
        ctx.closePath();
        ctx.fillStyle = "#5F0A0A";
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#FF451A";
        ctx.stroke();

        const ex = pos.sx + Math.cos(w.angle) * 4;
        const ey = pos.sy - 2 + Math.sin(w.angle) * 2;
        ctx.beginPath();
        ctx.arc(ex, ey, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = "#FF451A";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ex, ey, 1.8, 0, Math.PI * 2);
        ctx.fillStyle = "#FFFFFF";
        ctx.fill();
        ctx.restore();
      },
    });
  }

  // Main Player
  items.push({
    depth: state.player.x + state.player.y + state.player.z * 0.01,
    subOrder: 3,
    draw: () => {
      let floorZ = Math.min(0, state.player.z);
      for (const t of state.tiles) {
        if (!t.broken && Math.abs(t.x - state.player.x) < 0.6 && Math.abs(t.y - state.player.y) < 0.6) {
          const tz = t.kind === "gate" ? t.baseZ : t.baseZ + t.height - 1;
          if (tz <= state.player.z + 0.15 && tz > floorZ) floorZ = tz;
        }
      }
      drawPawnFigurine(
        ctx,
        m,
        state.player.x,
        state.player.y,
        state.player.z,
        state.player.dx,
        state.player.dy,
        {
          isGhost: state.player.isGhost,
          squint: state.player.dead || state.player.squintTimer > 0,
          blinking: state.player.blinking,
          shadowZ: floorZ,
          walkPhase: state.player.walkPhase,
          idlePhase: state.player.idlePhase,
          squashX: state.player.squashX,
          squashY: state.player.squashY,
          speedMag: Math.hypot(state.player.vx, state.player.vy),
        }
      );
    },
  });

  // Particles
  for (const p of state.particles) {
    items.push({
      depth: p.x + p.y + p.z * 0.01,
      subOrder: 4,
      draw: () => {
        const pt = project(p.x, p.y, p.z, m);
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(pt.sx - p.size / 2, pt.sy - p.size / 2, p.size, p.size);
        ctx.strokeStyle = "#000000";
        ctx.lineWidth = 1;
        ctx.strokeRect(pt.sx - p.size / 2, pt.sy - p.size / 2, p.size, p.size);
        ctx.restore();
      },
    });
  }

  // Painter's Algorithm sort
  items.sort((a, b) => {
    if (Math.abs(a.depth - b.depth) > 0.001) return a.depth - b.depth;
    return a.subOrder - b.subOrder;
  });

  for (const item of items) {
    item.draw();
  }

  // Level 7 Falling UNDO [Z] Animation before it settles
  if (state.undoDetached && state.undoDropProgress < 0.85) {
    const p = state.undoDropProgress / 0.85;
    const dropZ = (1 - p) * 6.5;
    const pt = project(5, 2, dropZ, m);
    ctx.save();
    ctx.fillStyle = "#FFE600";
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 3;
    ctx.fillRect(pt.sx - 44, pt.sy - 18, 88, 36);
    ctx.strokeRect(pt.sx - 44, pt.sy - 18, 88, 36);
    ctx.font = '800 12px "Geist Mono", monospace';
    ctx.fillStyle = "#000000";
    ctx.textAlign = "center";
    ctx.fillText("UNDO [Z]", pt.sx, pt.sy + 4);
    ctx.restore();
  }

  // VHS Rewind Overlay (220ms)
  if (state.vhsTimer > 0) {
    ctx.save();
    ctx.fillStyle = "rgba(255, 69, 26, 0.08)";
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
    for (let y = 0; y < height; y += 6) {
      if (Math.random() > 0.45) {
        ctx.fillRect(0, y, width, 2);
      }
    }

    const tearY = Math.random() * height;
    ctx.fillStyle = "rgba(255, 230, 0, 0.25)";
    ctx.fillRect(0, tearY, width, 5);

    ctx.fillStyle = "#000000";
    ctx.fillRect(16, 16, 118, 30);
    ctx.strokeStyle = "#FFE600";
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, 118, 30);
    ctx.font = '800 14px "Geist Mono", monospace';
    ctx.fillStyle = "#FFE600";
    ctx.textAlign = "left";
    ctx.fillText("<< UNDO", 26, 36);
    ctx.restore();
  }
}
