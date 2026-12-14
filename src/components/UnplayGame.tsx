"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  HelpCircle,
  Play,
  RotateCcw,
  Undo2,
  Unlock,
  Volume2,
  VolumeX,
} from "lucide-react";
import { UnplayEngine, type InputState } from "@/lib/game/engine";
import { UNPLAY_LEVELS } from "@/lib/game/levels";
import { renderUnplayScene } from "@/lib/game/renderer";
import type { HudSnapshot } from "@/lib/game/types";

const INITIAL_HUD: HudSnapshot = {
  levelIndex: 0,
  levelCode: UNPLAY_LEVELS[0].code,
  levelTitle: UNPLAY_LEVELS[0].title,
  subtitle: UNPLAY_LEVELS[0].subtitle,
  hint: UNPLAY_LEVELS[0].hint,
  deaths: 0,
  undos: 0,
  maxGhosts: UNPLAY_LEVELS[0].maxGhosts,
  activeGhosts: 0,
  ghostLoopProgress: null,
  undoStolen: false,
  undoDetached: false,
  undoDropProgress: 0,
  playerIsGhost: false,
  bannerText: null,
  buildHistory: [],
  autoRedoRemaining: null,
  statusMessage: UNPLAY_LEVELS[0].subtitle,
  statusTone: "info",
  completedLevels: [],
  levelWon: false,
  gameWon: false,
  elapsedSeconds: 0,
};

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function UnplayGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<UnplayEngine | null>(null);
  const inputRef = useRef<InputState>({
    up: false,
    down: false,
    left: false,
    right: false,
    jump: false,
  });

  const [started, setStarted] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [showHint, setShowHint] = useState(false);
  const [muted, setMuted] = useState(false);
  const [unlockAll, setUnlockAll] = useState(true);

  useEffect(() => {
    const engine = new UnplayEngine((snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;

    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) {
      return () => {
        engine.audio.dispose();
        engineRef.current = null;
      };
    }

    const ctx = canvas.getContext("2d");
    let cssW = container.clientWidth || 900;
    let cssH = container.clientHeight || 520;

    const updateCanvasSize = () => {
      const rect = container.getBoundingClientRect();
      cssW = Math.max(320, Math.floor(rect.width));
      cssH = Math.max(320, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(cssW * dpr);
      canvas.height = Math.floor(cssH * dpr);
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };

    updateCanvasSize();
    const ro = new ResizeObserver(updateCanvasSize);
    ro.observe(container);

    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;
    const STEP = 1 / 60;

    const loop = (now: number) => {
      const elapsed = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      accumulator += elapsed;

      while (accumulator >= STEP) {
        engine.step(STEP, inputRef.current);
        accumulator -= STEP;
      }

      if (ctx) {
        renderUnplayScene(ctx, cssW, cssH, engine.getRenderState(), now / 1000);
      }
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      const code = e.code;
      if (
        code === "Space" ||
        code === "ArrowUp" ||
        code === "ArrowDown" ||
        code === "ArrowLeft" ||
        code === "ArrowRight" ||
        code === "Backspace"
      ) {
        e.preventDefault();
      }

      if (code === "KeyW" || code === "ArrowUp") inputRef.current.up = true;
      if (code === "KeyS" || code === "ArrowDown") inputRef.current.down = true;
      if (code === "KeyA" || code === "ArrowLeft") inputRef.current.left = true;
      if (code === "KeyD" || code === "ArrowRight") inputRef.current.right = true;
      if (code === "Space") inputRef.current.jump = true;

      if (!e.repeat) {
        if (code === "KeyZ" || code === "Backspace") {
          engine.triggerUndo(false);
        } else if (code === "KeyR") {
          engine.resetLevel();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === "KeyW" || code === "ArrowUp") inputRef.current.up = false;
      if (code === "KeyS" || code === "ArrowDown") inputRef.current.down = false;
      if (code === "KeyA" || code === "ArrowLeft") inputRef.current.left = false;
      if (code === "KeyD" || code === "ArrowRight") inputRef.current.right = false;
      if (code === "Space") inputRef.current.jump = false;
    };

    const clearInputs = () => {
      inputRef.current = { up: false, down: false, left: false, right: false, jump: false };
    };

    window.addEventListener("keydown", onKeyDown, { passive: false });
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clearInputs);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearInputs);
      engine.audio.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectLevel = (idx: number) => {
    setShowHint(false);
    setStarted(true);
    engineRef.current?.loadLevel(idx, false);
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (engineRef.current) {
      engineRef.current.audio.muted = next;
    }
  };

  const handleUndo = () => {
    engineRef.current?.triggerUndo(false);
  };

  const handleReset = () => {
    setShowHint(false);
    engineRef.current?.resetLevel();
  };

  const handlePlayAgain = () => {
    setShowHint(false);
    engineRef.current?.restartFullGame();
  };

  const setTouchInput = (key: keyof InputState, pressed: boolean) => {
    inputRef.current[key] = pressed;
  };

  const maxUnlockedIndex = unlockAll
    ? UNPLAY_LEVELS.length - 1
    : Math.min(UNPLAY_LEVELS.length - 1, hud.completedLevels.length);

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col bg-[#0A0A0A] text-[#F4F4F0] select-none">
      {/* TOP HUD BAR */}
      <div className="border-b border-white/15 bg-[#101010] px-4 py-2.5 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          {/* Left: Title + Level Code + Cryptic Subtitle */}
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <span className="bg-[#FFE600] px-1.5 py-0.5 font-mono text-[11px] font-bold tracking-widest text-black uppercase">
                UNPLAY
              </span>
              <h1 className="font-mono text-sm font-bold tracking-wider text-white sm:text-base">
                {hud.levelCode}
              </h1>
            </div>
            <p className="mt-0.5 truncate text-xs text-white/60">{hud.subtitle}</p>
          </div>

          {/* Center: Level Selector Bar 01 - 07 */}
          <div className="flex flex-wrap items-center gap-1.5">
            {UNPLAY_LEVELS.map((lvl, idx) => {
              const isCurrent = hud.levelIndex === idx;
              const isDone = hud.completedLevels.includes(idx);
              const isLocked = idx > maxUnlockedIndex && idx > hud.levelIndex;
              return (
                <button
                  key={lvl.code}
                  type="button"
                  disabled={isLocked}
                  onClick={() => handleSelectLevel(idx)}
                  title={lvl.code}
                  className={`inline-flex items-center gap-1 border px-2 py-1 font-mono text-xs font-bold transition-colors ${
                    isCurrent
                      ? "border-[#FFE600] bg-[#FFE600] text-black"
                      : isDone
                        ? "border-emerald-500/70 bg-emerald-950/50 text-emerald-300 hover:bg-emerald-900/60"
                        : isLocked
                          ? "cursor-not-allowed border-white/10 bg-black/40 text-white/25"
                          : "border-white/20 bg-black text-white/80 hover:border-white/60 hover:text-white"
                  }`}
                >
                  <span>0{idx + 1}</span>
                  {isDone && <Check className="h-3 w-3" strokeWidth={3} />}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setUnlockAll((v) => !v)}
              title="Toggle Unlock All Levels for Judges"
              className={`ml-1 inline-flex items-center gap-1 border px-2 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors ${
                unlockAll
                  ? "border-white/30 bg-white/10 text-white"
                  : "border-white/15 bg-black text-white/50 hover:text-white"
              }`}
            >
              <Unlock className="h-3 w-3" />
              <span className="hidden sm:inline">{unlockAll ? "All Open" : "Unlock All"}</span>
            </button>
          </div>

          {/* Right: Hint + Sound Toggle */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowHint((v) => !v)}
              className={`inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono text-xs font-semibold uppercase transition-colors ${
                showHint
                  ? "border-[#FFE600] bg-[#FFE600]/15 text-[#FFE600]"
                  : "border-white/20 bg-black text-white/80 hover:border-white/50 hover:text-white"
              }`}
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span>Hint</span>
            </button>
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? "Sound Off" : "Sound On"}
              className="inline-flex items-center gap-1.5 border border-white/20 bg-black px-2.5 py-1 font-mono text-xs font-semibold text-white/80 uppercase hover:border-white/50 hover:text-white"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5 text-[#FF3B1D]" /> : <Volume2 className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{muted ? "Muted" : "Sound"}</span>
            </button>
          </div>
        </div>

        {/* Spoiler-hidden Hint strip */}
        {showHint && (
          <div className="mx-auto mt-2 max-w-6xl border border-[#FFE600]/50 bg-[#FFE600]/10 px-3 py-1.5 font-mono text-xs text-[#FFE600]">
            HINT: {hud.hint}
          </div>
        )}
      </div>

      {/* MAIN GAME STAGE */}
      <div className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col px-3 py-3 sm:px-6">
        <div
          ref={containerRef}
          className="relative flex-1 min-h-[380px] sm:min-h-[470px] border border-white/20 bg-[#0A0A0A] overflow-hidden"
        >
          <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full touch-none" />

          {/* Top Canvas Overlays: Level 6 Build History / Level 7 Loop Banner / Counters */}
          <div className="pointer-events-none absolute top-3 right-3 left-3 flex flex-wrap items-start justify-between gap-2">
            {/* Level 6 Build History Strip */}
            {hud.buildHistory.length > 0 ? (
              <div className="pointer-events-auto border border-white/25 bg-black/90 px-3 py-2 font-mono text-xs">
                <div className="mb-1 text-[10px] tracking-widest text-white/50 uppercase">
                  BUILD HISTORY (Z = UNDO DEVELOPER STEP)
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {hud.buildHistory.map((step, i) => (
                    <span key={step.id} className="inline-flex items-center gap-1.5">
                      <span
                        className={`border px-1.5 py-0.5 font-bold ${
                          step.removed
                            ? "border-[#FF3B1D]/40 bg-[#FF3B1D]/15 text-[#FF3B1D] line-through"
                            : "border-white/25 bg-white/10 text-white"
                        }`}
                      >
                        {step.label}
                      </span>
                      {i < hud.buildHistory.length - 1 && <span className="text-white/30">→</span>}
                    </span>
                  ))}
                </div>
                {hud.autoRedoRemaining !== null && (
                  <div className="mt-2">
                    <div className="flex items-center justify-between text-[10px] font-bold text-[#FFE600]">
                      <span>AUTO-REDOING CAGE...</span>
                      <span>{hud.autoRedoRemaining.toFixed(1)}s</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full bg-white/15">
                      <div
                        className="h-full bg-[#FFE600] transition-all duration-75"
                        style={{ width: `${Math.min(100, Math.max(0, (hud.autoRedoRemaining / 4) * 100))}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            ) : hud.bannerText ? (
              <div className="border-2 border-[#FF3B1D] bg-black/90 px-3 py-1.5 font-mono text-xs font-bold tracking-wider text-[#FF3B1D] uppercase">
                {hud.bannerText}
              </div>
            ) : (
              <div />
            )}

            {/* Mini Telemetry Top-Right */}
            <div className="flex items-center gap-2">
              {hud.maxGhosts > 0 && (
                <div
                  className={`border px-2.5 py-1 font-mono text-[11px] font-bold uppercase ${
                    hud.activeGhosts > 0
                      ? "border-[#FF451A] bg-[#FF451A]/15 text-[#FF6A2B]"
                      : "border-white/15 bg-black/80 text-white/50"
                  }`}
                >
                  {hud.activeGhosts > 0
                    ? `GHOST ACTIVE (${hud.activeGhosts}/${hud.maxGhosts})`
                    : `GHOST (0/${hud.maxGhosts})`}
                </div>
              )}
              <div className="border border-white/15 bg-black/80 px-2.5 py-1 font-mono text-[11px] text-white/75">
                UNDOS <span className="font-bold text-[#FFE600]">{hud.undos}</span> • DEATHS{" "}
                <span className="font-bold text-[#FF3B1D]">{hud.deaths}</span>
              </div>
            </div>
          </div>

          {/* Bottom Canvas Toast / Quip Overlay */}
          {hud.statusMessage && started && !hud.gameWon && (
            <div className="pointer-events-none absolute right-3 bottom-3 left-3 flex justify-center">
              <div
                className={`border-2 px-4 py-2 font-mono text-xs font-bold tracking-wide uppercase shadow-[4px_4px_0px_0px_#000000] sm:text-sm ${
                  hud.statusTone === "paradox"
                    ? "border-black bg-[#FFE600] text-black"
                    : hud.statusTone === "warn"
                      ? "border-[#FF3B1D] bg-black/95 text-[#FF3B1D]"
                      : "border-white/30 bg-black/90 text-[#F4F4F0]"
                }`}
              >
                {hud.statusMessage}
              </div>
            </div>
          )}

          {/* START SCREEN HERO OVERLAY */}
          {!started && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/88 p-4 backdrop-blur-[2px]">
              <div className="grid w-full max-w-3xl overflow-hidden border-2 border-white bg-[#101010] shadow-[8px_8px_0px_0px_#FFE600] md:grid-cols-12">
                <div className="relative md:col-span-6 border-b md:border-b-0 md:border-r border-white/20 bg-black">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/assets/game/unplay-cover.jpg"
                    alt="UNPLAY 2.5D Paradox Puzzle Game"
                    className="h-52 w-full object-cover md:h-full"
                  />
                </div>
                <div className="flex flex-col justify-between p-6 md:col-span-6">
                  <div>
                    <div className="inline-block bg-[#FFE600] px-2 py-0.5 font-mono text-[11px] font-extrabold tracking-widest text-black uppercase">
                      7-LEVEL PARADOX PUZZLE
                    </div>
                    <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-white">UNPLAY</h2>
                    <p className="mt-2 text-sm leading-relaxed text-white/75">
                      Press <kbd className="border border-white/30 px-1.5 py-0.5 font-mono text-xs text-white">Z</kbd> to
                      undo yourself back to spawn while your past Ghost replays your moves. Break reality to solve all
                      7 levels.
                    </p>
                  </div>

                  <div className="mt-6 space-y-3">
                    <button
                      type="button"
                      onClick={() => handleSelectLevel(0)}
                      className="flex w-full items-center justify-center gap-2 border-2 border-black bg-[#FFE600] px-5 py-3 font-mono text-sm font-extrabold tracking-wider text-black uppercase transition-transform hover:-translate-y-0.5"
                    >
                      <Play className="h-4 w-4 fill-black" />
                      Start Level 01
                    </button>

                    <div className="flex flex-wrap items-center justify-between gap-1 pt-1">
                      <span className="font-mono text-[10px] text-white/50 uppercase">Jump to:</span>
                      <div className="flex flex-wrap gap-1">
                        {UNPLAY_LEVELS.map((lvl, idx) => (
                          <button
                            key={lvl.code}
                            type="button"
                            onClick={() => handleSelectLevel(idx)}
                            className="border border-white/20 bg-black px-2 py-0.5 font-mono text-[11px] text-white/80 hover:border-[#FFE600] hover:text-[#FFE600]"
                          >
                            0{idx + 1}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* VICTORY SCREEN OVERLAY */}
          {hud.gameWon && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/92 p-4">
              <div className="w-full max-w-lg border-2 border-[#FFE600] bg-[#101010] p-7 text-center shadow-[8px_8px_0px_0px_#FF3B1D]">
                <div className="inline-block bg-[#FFE600] px-2.5 py-1 font-mono text-xs font-extrabold tracking-widest text-black uppercase">
                  PARADOX COMPLETE
                </div>
                <h2 className="mt-4 font-mono text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                  TIMELINE UNDONE — YOU ESCAPED
                </h2>
                <p className="mt-2 text-sm text-white/70">
                  You broke the loop across all 7 paradox chambers.
                </p>

                <div className="mt-6 grid grid-cols-3 gap-3 border border-white/15 bg-black p-4 font-mono">
                  <div>
                    <div className="text-[10px] text-white/50 uppercase">Undos</div>
                    <div className="mt-1 text-xl font-bold text-[#FFE600]">{hud.undos}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-white/50 uppercase">Deaths</div>
                    <div className="mt-1 text-xl font-bold text-[#FF3B1D]">{hud.deaths}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-white/50 uppercase">Time</div>
                    <div className="mt-1 text-xl font-bold text-white">{formatDuration(hud.elapsedSeconds)}</div>
                  </div>
                </div>

                <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                  <button
                    type="button"
                    onClick={handlePlayAgain}
                    className="flex-1 border-2 border-black bg-[#FFE600] px-4 py-2.5 font-mono text-xs font-extrabold tracking-wider text-black uppercase hover:bg-yellow-300"
                  >
                    Play Again
                  </button>
                  <Link
                    href="/"
                    className="flex-1 border border-white/30 bg-black px-4 py-2.5 font-mono text-xs font-bold tracking-wider text-white uppercase hover:border-white"
                  >
                    Back to Undo Anything Tools
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* BOTTOM ACTION BAR + MOBILE CONTROLS */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border border-white/15 bg-[#101010] px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* UNDO [Z] button */}
            {hud.undoStolen ? (
              <button
                type="button"
                disabled
                className="inline-flex cursor-not-allowed items-center gap-2 border-2 border-[#FF3B1D] bg-[#FF3B1D]/15 px-4 py-2 font-mono text-xs font-extrabold tracking-wider text-[#FF3B1D] line-through uppercase"
              >
                <Undo2 className="h-4 w-4" />
                <span>STOLEN BY WARDEN</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleUndo}
                className={`inline-flex items-center gap-2 border-2 border-black bg-[#FFE600] px-4 py-2 font-mono text-xs font-extrabold tracking-wider text-black uppercase transition-all ${
                  hud.undoDetached
                    ? "pointer-events-none translate-y-[-14px] scale-75 opacity-0"
                    : "shadow-[3px_3px_0px_0px_#FFFFFF] hover:translate-y-[-1px] active:translate-y-[1px]"
                }`}
              >
                <Undo2 className="h-4 w-4" strokeWidth={2.5} />
                <span>{hud.playerIsGhost ? "UNDO [Z]" : hud.buildHistory.length > 0 ? "UNDO STEP [Z]" : "UNDO [Z]"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 border border-white/25 bg-black px-3.5 py-2 font-mono text-xs font-bold text-white uppercase hover:border-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>RESET [R]</span>
            </button>
          </div>

          {/* Keyboard Guide */}
          <div className="font-mono text-[11px] text-white/60">
            <span className="text-white/90">WASD / Arrows</span> (W↗ D↘ S↙ A↖): Move •{" "}
            <span className="text-white/90">Space</span>: Jump •{" "}
            <span className="text-[#FFE600]">Z</span>: Undo •{" "}
            <span className="text-white/90">R</span>: Reset
          </div>

          {/* Compact Mobile Touch D-Pad + Jump */}
          <div className="flex w-full items-center justify-between gap-3 border-t border-white/10 pt-2.5 sm:hidden">
            <div className="grid grid-cols-3 gap-1">
              <div />
              <button
                type="button"
                aria-label="Move Up"
                onPointerDown={() => setTouchInput("up", true)}
                onPointerUp={() => setTouchInput("up", false)}
                onPointerLeave={() => setTouchInput("up", false)}
                className="flex h-10 w-10 items-center justify-center border border-white/25 bg-black text-white active:bg-[#FFE600] active:text-black"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
              <div />
              <button
                type="button"
                aria-label="Move Left"
                onPointerDown={() => setTouchInput("left", true)}
                onPointerUp={() => setTouchInput("left", false)}
                onPointerLeave={() => setTouchInput("left", false)}
                className="flex h-10 w-10 items-center justify-center border border-white/25 bg-black text-white active:bg-[#FFE600] active:text-black"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Move Down"
                onPointerDown={() => setTouchInput("down", true)}
                onPointerUp={() => setTouchInput("down", false)}
                onPointerLeave={() => setTouchInput("down", false)}
                className="flex h-10 w-10 items-center justify-center border border-white/25 bg-black text-white active:bg-[#FFE600] active:text-black"
              >
                <ArrowDown className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Move Right"
                onPointerDown={() => setTouchInput("right", true)}
                onPointerUp={() => setTouchInput("right", false)}
                onPointerLeave={() => setTouchInput("right", false)}
                className="flex h-10 w-10 items-center justify-center border border-white/25 bg-black text-white active:bg-[#FFE600] active:text-black"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onPointerDown={() => setTouchInput("jump", true)}
              onPointerUp={() => setTouchInput("jump", false)}
              onPointerLeave={() => setTouchInput("jump", false)}
              className="border-2 border-white/40 bg-white/10 px-6 py-4 font-mono text-xs font-extrabold tracking-widest text-white uppercase active:bg-white active:text-black"
            >
              JUMP [SPACE]
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
