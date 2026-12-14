"use client";

import { useState } from "react";
import { TOOLS } from "@/config/tools";
import { RotateCcw } from "lucide-react";

interface DragOffset {
  x: number;
  y: number;
}

interface ActiveDrag {
  key: string;
  pointerId: number;
  startX: number;
  startY: number;
  originX: number;
  originY: number;
}

const INITIAL_OFFSETS: Record<string, DragOffset> = {
  mood: { x: 0, y: 0 },
  launch: { x: 0, y: 0 },
  todo: { x: 0, y: 0 },
  clicks: { x: 0, y: 0 },
  pencil: { x: 0, y: 0 },
  smiley: { x: 0, y: 0 },
  star: { x: 0, y: 0 },
  badge: { x: 0, y: 0 },
};

export function HeroDesktop() {
  const [offsets, setOffsets] = useState<Record<string, DragOffset>>(INITIAL_OFFSETS);
  const [zOrders, setZOrders] = useState<Record<string, number>>({
    mood: 2,
    launch: 3,
    pencil: 6,
    todo: 4,
    clicks: 5,
    smiley: 7,
    star: 8,
    badge: 9,
  });
  const [topZ, setTopZ] = useState(10);
  const [activeDrag, setActiveDrag] = useState<ActiveDrag | null>(null);
  const [minimized, setMinimized] = useState<Record<string, boolean>>({});
  const [checks, setChecks] = useState<Record<string, boolean>>({
    c1: true,
    c2: true,
    c3: false,
  });

  function startDrag(key: string, e: React.PointerEvent<HTMLElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button, input, label, a")) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    const nextZ = topZ + 1;
    setTopZ(nextZ);
    setZOrders((prev) => ({ ...prev, [key]: nextZ }));

    const curr = offsets[key] ?? { x: 0, y: 0 };
    setActiveDrag({
      key,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: curr.x,
      originY: curr.y,
    });
  }

  function moveDrag(e: React.PointerEvent<HTMLElement>) {
    if (!activeDrag || activeDrag.pointerId !== e.pointerId) return;
    const dx = Math.max(-140, Math.min(140, e.clientX - activeDrag.startX));
    const dy = Math.max(-110, Math.min(110, e.clientY - activeDrag.startY));
    const dragKey = activeDrag.key;
    const nextX = activeDrag.originX + dx;
    const nextY = activeDrag.originY + dy;
    setOffsets((prev) => ({
      ...prev,
      [dragKey]: { x: nextX, y: nextY },
    }));
  }

  function endDrag(e: React.PointerEvent<HTMLElement>) {
    if (!activeDrag || activeDrag.pointerId !== e.pointerId) return;
    setActiveDrag(null);
  }

  function toggleMin(key: string) {
    setMinimized((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function tidyUp() {
    setOffsets(INITIAL_OFFSETS);
    setMinimized({});
  }

  function dragHandlers(key: string, baseRotateDeg: number) {
    const off = offsets[key] ?? { x: 0, y: 0 };
    const isDragging = activeDrag?.key === key;
    return {
      onPointerDown: (e: React.PointerEvent<HTMLElement>) => startDrag(key, e),
      onPointerMove: moveDrag,
      onPointerUp: endDrag,
      onPointerCancel: endDrag,
      style: {
        zIndex: zOrders[key] ?? 1,
        transform: `translate(${off.x}px, ${off.y}px) rotate(${
          baseRotateDeg + (isDragging ? 3 : 0)
        }deg) scale(${isDragging ? 1.04 : 1})`,
      },
    };
  }

  return (
    <div className="flex flex-col">
      <div className="relative aspect-[1.28] w-full max-w-[620px] self-center sm:min-h-[410px]">
        {/* Round lime sticker badge */}
        <div
          {...dragHandlers("badge", 10)}
          className={`touch-none select-none absolute -left-2 -top-3 z-10 grid h-24 w-24 sm:h-28 sm:w-28 place-items-center rounded-full border-[3px] border-black bg-[#d9ff5b] text-center font-black uppercase leading-[0.95] tracking-[-0.02em] shadow-[6px_6px_0_#000] ${
            activeDrag?.key === "badge"
              ? "cursor-grabbing shadow-[12px_12px_0_#000] transition-none"
              : "cursor-grab transition-transform duration-300 ease-out"
          }`}
        >
          <span className="text-sm sm:text-base">
            {TOOLS.length} Tools
            <small className="mt-1 block text-[9px] tracking-[0.08em]">
              Zero login
            </small>
          </span>
        </div>

        {/* Window 1: unpalette.app */}
        <article
          {...dragHandlers("mood", -3)}
          className={`touch-none select-none absolute left-[4%] top-[8%] w-[44%] border-[3px] border-black bg-white ${
            activeDrag?.key === "mood"
              ? "shadow-[14px_14px_0_#000] cursor-grabbing transition-none"
              : "shadow-[6px_6px_0_#000] cursor-grab transition-transform duration-300 ease-out"
          }`}
        >
          <div className="flex items-center gap-1.5 border-b-[3px] border-black bg-[#ff90e8] px-2.5 py-1.5 text-xs font-extrabold">
            <span className="flex gap-1">
              <i className="h-2.5 w-2.5 rounded-full border-2 border-black bg-white" />
              <i className="h-2.5 w-2.5 rounded-full border-2 border-black bg-white" />
            </span>
            <span className="flex-1 truncate">unpalette.app</span>
            <button
              type="button"
              onClick={() => toggleMin("mood")}
              aria-label="Toggle unpalette window"
              className="grid h-5 w-5 place-items-center border-2 border-black bg-white text-xs font-black leading-none shadow-[2px_2px_0_#000]"
            >
              {minimized.mood ? "+" : "−"}
            </button>
          </div>
          {!minimized.mood && (
            <div className="relative bg-white p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/img/swatches.png"
                alt="3D color swatches"
                className="mx-auto w-[78%] pointer-events-none"
              />
              <div className="mt-2 inline-block border-[3px] border-black bg-white px-2.5 py-1 shadow-[3px_3px_0_#000]">
                <strong className="block text-base sm:text-xl font-black leading-none tracking-[-0.04em]">
                  6 HEX
                </strong>
                <span className="text-[9px] font-extrabold uppercase tracking-wider">
                  Extracted locally
                </span>
              </div>
            </div>
          )}
        </article>

        {/* Window 2: unbind.pdf */}
        <article
          {...dragHandlers("launch", 3)}
          className={`touch-none select-none absolute left-[54%] top-[2%] w-[43%] border-[3px] border-black bg-white ${
            activeDrag?.key === "launch"
              ? "shadow-[14px_14px_0_#000] cursor-grabbing transition-none"
              : "shadow-[6px_6px_0_#000] cursor-grab transition-transform duration-300 ease-out"
          }`}
        >
          <div className="flex items-center gap-1.5 border-b-[3px] border-black bg-[#d9ff5b] px-2.5 py-1.5 text-xs font-extrabold">
            <span className="flex gap-1">
              <i className="h-2.5 w-2.5 rounded-full border-2 border-black bg-white" />
              <i className="h-2.5 w-2.5 rounded-full border-2 border-black bg-white" />
            </span>
            <span className="flex-1 truncate">unbind.pdf</span>
            <button
              type="button"
              onClick={() => toggleMin("launch")}
              aria-label="Toggle unbind window"
              className="grid h-5 w-5 place-items-center border-2 border-black bg-white text-xs font-black leading-none shadow-[2px_2px_0_#000]"
            >
              {minimized.launch ? "+" : "−"}
            </button>
          </div>
          {!minimized.launch && (
            <div className="relative bg-[#ff90e8] p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/img/rocket.png"
                alt="3D rocket"
                className="mx-auto w-[74%] pointer-events-none"
              />
              <div className="mt-2 inline-block border-[3px] border-black bg-white px-2.5 py-1 shadow-[3px_3px_0_#000]">
                <strong className="block text-base sm:text-xl font-black leading-none tracking-[-0.04em]">
                  PNG + ZIP
                </strong>
                <span className="text-[9px] font-extrabold uppercase tracking-wider">
                  Pages stay local
                </span>
              </div>
            </div>
          )}
        </article>

        {/* Window 3: unscam.txt checklist */}
        <article
          {...dragHandlers("todo", 2)}
          className={`touch-none select-none absolute left-[4%] top-[61%] w-[38%] border-[3px] border-black bg-white ${
            activeDrag?.key === "todo"
              ? "shadow-[14px_14px_0_#000] cursor-grabbing transition-none"
              : "shadow-[6px_6px_0_#000] cursor-grab transition-transform duration-300 ease-out"
          }`}
        >
          <div className="flex items-center gap-1.5 border-b-[3px] border-black bg-[#ffd23f] px-2.5 py-1.5 text-xs font-extrabold">
            <span className="flex-1 truncate">unscam.txt</span>
            <button
              type="button"
              onClick={() => toggleMin("todo")}
              aria-label="Toggle unscam checklist"
              className="grid h-5 w-5 place-items-center border-2 border-black bg-white text-xs font-black leading-none shadow-[2px_2px_0_#000]"
            >
              {minimized.todo ? "+" : "−"}
            </button>
          </div>
          {!minimized.todo && (
            <ul className="space-y-1.5 p-2.5 text-[11px] sm:text-xs font-extrabold">
              {(
                [
                  { id: "c1", label: "Check urgency" },
                  { id: "c2", label: "Inspect domain" },
                  { id: "c3", label: "Flag red flags" },
                ] as const
              ).map((item) => (
                <li key={item.id}>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={Boolean(checks[item.id])}
                      onChange={(e) =>
                        setChecks((prev) => ({
                          ...prev,
                          [item.id]: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-black border-2 border-black"
                    />
                    <span className={checks[item.id] ? "line-through decoration-2" : ""}>
                      {item.label}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </article>

        {/* Window 4: unloan.calc */}
        <article
          {...dragHandlers("clicks", -1.5)}
          className={`touch-none select-none absolute left-[46%] top-[62%] w-[39%] border-[3px] border-black bg-white ${
            activeDrag?.key === "clicks"
              ? "shadow-[14px_14px_0_#000] cursor-grabbing transition-none"
              : "shadow-[6px_6px_0_#000] cursor-grab transition-transform duration-300 ease-out"
          }`}
        >
          <div className="flex items-center gap-1.5 border-b-[3px] border-black bg-[#b8a1ff] px-2.5 py-1.5 text-xs font-extrabold">
            <span className="flex-1 truncate">unloan.calc</span>
            <button
              type="button"
              onClick={() => toggleMin("clicks")}
              aria-label="Toggle unloan window"
              className="grid h-5 w-5 place-items-center border-2 border-black bg-white text-xs font-black leading-none shadow-[2px_2px_0_#000]"
            >
              {minimized.clicks ? "+" : "−"}
            </button>
          </div>
          {!minimized.clicks && (
            <div className="p-3">
              <strong className="block font-mono text-2xl sm:text-3xl font-black leading-none tracking-[-0.05em]">
                12.00%
              </strong>
              <span className="mt-1.5 block text-[11px] font-bold leading-tight text-black/80">
                Yearly rate solved locally via 100-step bisection.
              </span>
            </div>
          )}
        </article>

        {/* Floating 3D Pencil */}
        <div
          {...dragHandlers("pencil", 0)}
          className={`touch-none select-none absolute left-[34%] top-[16%] w-[31%] ${
            activeDrag?.key === "pencil"
              ? "cursor-grabbing transition-none"
              : "cursor-grab transition-transform duration-300 ease-out"
          }`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/img/pencil.png"
            alt="3D pencil"
            className="nb-bob w-full pointer-events-none drop-shadow-[6px_7px_0_#000]"
          />
        </div>

        {/* Floating 3D Smiley */}
        <div
          {...dragHandlers("smiley", 0)}
          className={`touch-none select-none absolute left-[82%] top-[48%] w-[20%] ${
            activeDrag?.key === "smiley"
              ? "cursor-grabbing transition-none"
              : "cursor-grab transition-transform duration-300 ease-out"
          }`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/img/smiley.png"
            alt="3D smiley"
            className="nb-bob w-full pointer-events-none drop-shadow-[5px_6px_0_#000]"
            style={{ animationDelay: "-2s" }}
          />
        </div>

        {/* Floating 3D Star */}
        <div
          {...dragHandlers("star", 0)}
          className={`touch-none select-none absolute left-[88%] top-[78%] w-[13%] ${
            activeDrag?.key === "star"
              ? "cursor-grabbing transition-none"
              : "cursor-grab transition-transform duration-300 ease-out"
          }`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/img/star.png"
            alt="3D star"
            className="nb-bob w-full pointer-events-none drop-shadow-[4px_5px_0_#000]"
            style={{ animationDelay: "-3.4s" }}
          />
        </div>
      </div>

      {/* Desk hint + Tidy up */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-3 sm:justify-end text-xs font-bold">
        <span className="-rotate-2 bg-black px-2.5 py-1 font-black uppercase tracking-wider text-[#d9ff5b]">
          Psst
        </span>
        <span>Everything on this desk drags.</span>
        <button
          type="button"
          onClick={tidyUp}
          className="nb-btn bg-white px-3 py-1.5 text-xs text-black"
        >
          <RotateCcw className="h-3.5 w-3.5" strokeWidth={2.5} />
          <span>Tidy up</span>
        </button>
      </div>
    </div>
  );
}
