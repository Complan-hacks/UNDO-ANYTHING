"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Pause,
  Play,
  Plus,
  Trash2,
} from "lucide-react";
import type { UnpriceResult } from "@/lib/browser-tools/unprice";
import type { UnloanResult } from "@/lib/browser-tools/unloan";
import type {
  MetadataEntry,
  PaletteSwatch,
  QrScanResult,
  UntagResult,
} from "@/lib/browser-tools/imageTools";
import {
  audioBufferToWavBlob,
  renderAudioAtSpeed,
  type UntoneResult,
} from "@/lib/browser-tools/audio";

function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore clipboard failures
    }
  }

  return (
    <button
      type="button"
      onClick={onCopy}
      className="nb-btn bg-white px-3 py-1.5 text-xs text-black"
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      <span>{copied ? "Copied" : label}</span>
    </button>
  );
}

export function UnpriceOutput({ result }: { result: UnpriceResult }) {
  const rows = [
    { label: "Cost price (before markup/margin & tax)", value: result.cost.toFixed(2), bg: "bg-[#d9ff5b]" },
    { label: "Pre-tax selling price", value: result.preTaxPrice.toFixed(2), bg: "bg-white" },
    { label: `Tax (${result.taxPercent}%)`, value: result.taxAmount.toFixed(2), bg: "bg-[#ffd23f]" },
    { label: "Profit per unit", value: result.profit.toFixed(2), bg: "bg-[#b8a1ff]" },
    { label: "Effective markup %", value: `${result.effectiveMarkupPercent.toFixed(2)}%`, bg: "bg-white" },
    { label: "Effective margin %", value: `${result.effectiveMarginPercent.toFixed(2)}%`, bg: "bg-[#ff90e8]" },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {rows.map((row) => (
          <div
            key={row.label}
            className={`border-[3px] border-black p-4 shadow-[5px_5px_0_#000] ${row.bg}`}
          >
            <p className="text-xs font-extrabold uppercase tracking-wider text-black">
              {row.label}
            </p>
            <p className="mt-1.5 font-mono text-2xl font-black tracking-tight text-black">
              {row.value}
            </p>
          </div>
        ))}
      </div>
      <p className="border-2 border-black bg-[#fafaf8] px-3 py-2 font-mono text-xs font-bold text-black">
        Formula: Pre-tax = {result.sellingPrice} / (1 + {result.taxPercent}/100) ={" "}
        {result.preTaxPrice.toFixed(4)} → Cost = {result.cost.toFixed(4)}
      </p>
    </div>
  );
}

export function UnloanOutput({ result }: { result: UnloanResult }) {
  const rows = [
    {
      label: "Yearly interest rate (APR nominal)",
      value: `${result.yearlyRatePercent.toFixed(2)}%`,
      bg: "bg-[#d9ff5b]",
    },
    {
      label: "Monthly interest rate",
      value: `${result.monthlyRatePercent.toFixed(4)}%`,
      bg: "bg-white",
    },
    {
      label: "Total interest paid",
      value: result.totalInterest.toFixed(2),
      bg: "bg-[#ffd23f]",
    },
    {
      label: "Total amount repaid",
      value: result.totalRepayment.toFixed(2),
      bg: "bg-[#b8a1ff]",
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {rows.map((row) => (
          <div
            key={row.label}
            className={`border-[3px] border-black p-4 shadow-[5px_5px_0_#000] ${row.bg}`}
          >
            <p className="text-xs font-extrabold uppercase tracking-wider text-black">
              {row.label}
            </p>
            <p className="mt-1.5 font-mono text-2xl font-black tracking-tight text-black">
              {row.value}
            </p>
          </div>
        ))}
      </div>
      <p className="border-2 border-black bg-[#fafaf8] px-3 py-2 font-mono text-xs font-bold text-black">
        Solved via {result.iterations}-step bisection for Principal {result.principal}, EMI{" "}
        {result.emi}, Term {result.months} months.
      </p>
    </div>
  );
}

export function UnspeedOutput({
  audioBuffer,
  fileName,
}: {
  audioBuffer: AudioBuffer;
  fileName: string;
}) {
  const [speed, setSpeed] = useState(1.0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [renderingWav, setRenderingWav] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const srcRef = useRef<AudioBufferSourceNode | null>(null);

  useEffect(() => {
    return () => {
      srcRef.current?.stop();
      ctxRef.current?.close();
    };
  }, []);

  useEffect(() => {
    if (srcRef.current) {
      srcRef.current.playbackRate.value = speed;
    }
  }, [speed]);

  function stopPlayback() {
    try {
      srcRef.current?.stop();
    } catch {
      // ignore if already stopped
    }
    srcRef.current = null;
    setIsPlaying(false);
  }

  async function togglePlay() {
    if (isPlaying) {
      stopPlayback();
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!ctxRef.current || ctxRef.current.state === "closed") {
      ctxRef.current = new AudioCtx();
    }
    if (ctxRef.current.state === "suspended") {
      await ctxRef.current.resume();
    }

    const src = ctxRef.current.createBufferSource();
    src.buffer = audioBuffer;
    src.playbackRate.value = speed;
    src.connect(ctxRef.current.destination);
    src.onended = () => {
      setIsPlaying(false);
      srcRef.current = null;
    };
    src.start(0);
    srcRef.current = src;
    setIsPlaying(true);
  }

  async function handleDownloadWav() {
    setError(null);
    setRenderingWav(true);
    try {
      const rendered = await renderAudioAtSpeed(audioBuffer, speed);
      const wavBlob = audioBufferToWavBlob(rendered);
      const url = URL.createObjectURL(wavBlob);
      const a = document.createElement("a");
      a.href = url;
      const base = fileName.replace(/\.[^.]+$/, "") || "audio";
      a.download = `${base}-${speed.toFixed(2)}x.wav`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not export WAV.");
    } finally {
      setRenderingWav(false);
    }
  }

  const newDuration = audioBuffer.duration / speed;

  return (
    <div className="space-y-4">
      <div className="border-[3px] border-black bg-[#fafaf8] p-4 shadow-[4px_4px_0_#000]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="speed-slider" className="text-xs font-black uppercase text-black">
            Playback speed
          </label>
          <span className="border-2 border-black bg-[#d9ff5b] px-2.5 py-0.5 font-mono text-sm font-black text-black">
            {speed.toFixed(2)}×
          </span>
        </div>

        <input
          id="speed-slider"
          type="range"
          min={0.25}
          max={2.5}
          step={0.05}
          value={speed}
          onChange={(e) => setSpeed(Number(e.target.value))}
          className="mt-3 w-full accent-black"
        />

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {[0.5, 0.67, 0.75, 1.0, 1.25, 1.5, 2.0].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setSpeed(preset)}
              className={`border-2 border-black px-2.5 py-1 font-mono text-xs font-black ${
                Math.abs(speed - preset) < 0.01
                  ? "bg-black text-[#d9ff5b]"
                  : "bg-white text-black shadow-[2px_2px_0_#000] hover:bg-[#ffd23f]"
              }`}
            >
              {preset}×
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t-2 border-black pt-3 text-xs font-bold text-black">
          <span>
            Original: <strong className="font-mono">{audioBuffer.duration.toFixed(2)}s</strong> →
            Adjusted: <strong className="font-mono">{newDuration.toFixed(2)}s</strong>
          </span>
          <span className="font-mono">
            {audioBuffer.sampleRate} Hz · {audioBuffer.numberOfChannels} ch
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={togglePlay}
          className="nb-btn bg-[#ffd23f] px-4 py-2.5 text-xs text-black"
        >
          {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          <span>{isPlaying ? "Stop preview" : "Play preview"}</span>
        </button>

        <button
          type="button"
          onClick={handleDownloadWav}
          disabled={renderingWav}
          className="nb-btn bg-[#d9ff5b] px-4 py-2.5 text-xs text-black"
        >
          {renderingWav ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" />
          )}
          <span>Download WAV ({speed.toFixed(2)}×)</span>
        </button>
      </div>

      {error && <p className="text-xs font-bold text-black bg-[#ff90e8] p-2 border-2 border-black">{error}</p>}
    </div>
  );
}

export function UntoneOutput({
  result,
  audioBuffer,
}: {
  result: UntoneResult;
  audioBuffer: AudioBuffer;
}) {
  const [playing, setPlaying] = useState(false);

  async function playClip() {
    if (playing) return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const src = ctx.createBufferSource();
    src.buffer = audioBuffer;
    src.connect(ctx.destination);
    setPlaying(true);
    src.onended = () => {
      setPlaying(false);
      ctx.close();
    };
    src.start(0);
  }

  const centsLabel =
    result.centsOff === 0
      ? "In tune (0 cents)"
      : result.centsOff > 0
        ? `+${result.centsOff} cents sharp`
        : `${result.centsOff} cents flat`;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="border-[3px] border-black bg-[#d9ff5b] p-4 shadow-[5px_5px_0_#000]">
          <p className="text-xs font-extrabold uppercase">Detected note</p>
          <p className="mt-1 font-mono text-3xl font-black text-black">
            {result.fullNote}
          </p>
          <p className="mt-1 text-xs font-bold text-black">{centsLabel}</p>
        </div>
        <div className="border-[3px] border-black bg-[#ffd23f] p-4 shadow-[5px_5px_0_#000]">
          <p className="text-xs font-extrabold uppercase">Frequency</p>
          <p className="mt-1 font-mono text-3xl font-black text-black">
            {result.frequencyHz.toFixed(2)} Hz
          </p>
        </div>
        <div className="border-[3px] border-black bg-[#b8a1ff] p-4 shadow-[5px_5px_0_#000]">
          <p className="text-xs font-extrabold uppercase">Pitch clarity</p>
          <p className="mt-1 font-mono text-3xl font-black text-black">
            {Math.round(result.confidence * 100)}%
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={playClip}
        disabled={playing}
        className="nb-btn bg-white px-4 py-2 text-xs text-black"
      >
        <Play className="h-3.5 w-3.5" />
        <span>{playing ? "Playing..." : "Listen to clip"}</span>
      </button>
    </div>
  );
}

export function UntagOutput({
  result,
  originalName,
}: {
  result: UntagResult;
  originalName: string;
}) {
  const hasEmbeddedExif = result.entries.length > 3;

  function downloadClean() {
    const a = document.createElement("a");
    a.href = result.cleanDataUrl;
    const ext = result.cleanBlob.type === "image/jpeg" ? "jpg" : "png";
    const base = originalName.replace(/\.[^.]+$/, "") || "image";
    a.download = `${base}-clean.${ext}`;
    a.click();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-[3px] border-black bg-[#ffd23f] p-4 shadow-[4px_4px_0_#000]">
        <div className="text-xs font-bold text-black">
          <p className="text-sm font-black uppercase">
            {hasEmbeddedExif
              ? `Found ${result.entries.length - 3} metadata tags (stripped in clean copy)`
              : "No embedded EXIF/GPS/XMP tags detected; clean copy re-encoded."}
          </p>
          <p className="mt-1 font-mono">
            Original: {(result.originalSize / 1024).toFixed(1)} KB → Clean:{" "}
            {(result.cleanSize / 1024).toFixed(1)} KB
          </p>
        </div>

        <button
          type="button"
          onClick={downloadClean}
          className="nb-btn bg-[#d9ff5b] px-4 py-2 text-xs text-black"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Download clean copy</span>
        </button>
      </div>

      <div className="overflow-x-auto border-[3px] border-black shadow-[4px_4px_0_#000]">
        <table className="w-full text-left text-xs">
          <thead className="border-b-[3px] border-black bg-[#b8a1ff] text-black">
            <tr>
              <th className="px-3.5 py-2.5 font-black uppercase">Tag</th>
              <th className="px-3.5 py-2.5 font-black uppercase">Value</th>
            </tr>
          </thead>
          <tbody className="divide-y-2 divide-black bg-white">
            {result.entries.map((entry: MetadataEntry) => (
              <tr key={entry.key}>
                <td className="px-3.5 py-2 font-mono font-extrabold text-black whitespace-nowrap">
                  {entry.key}
                </td>
                <td className="px-3.5 py-2 font-mono text-black break-all">
                  {entry.value}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function UnscanOutput({ result }: { result: QrScanResult }) {
  if (!result.found) {
    return (
      <div className="border-[3px] border-black bg-[#ff90e8] p-4 text-sm font-bold text-black">
        No QR code was detected in this image. Try cropping closer to the QR code or uploading a sharper image.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="border-[3px] border-black bg-[#ffd23f] p-4 shadow-[4px_4px_0_#000]">
        <p className="text-xs font-black uppercase text-black">Decoded content</p>
        <p className="mt-1.5 break-all border-2 border-black bg-white p-2.5 font-mono text-sm font-bold text-black">
          {result.data}
        </p>
        {result.isHttpUrl && result.hostname && (
          <p className="mt-2.5 text-xs font-bold text-black">
            Destination host:{" "}
            <strong className="font-mono bg-white px-1.5 py-0.5 border border-black">
              {result.hostname}
            </strong>{" "}
            ({result.protocol?.replace(":", "").toUpperCase()})
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <CopyButton value={result.data} label="Copy content" />
        {result.isHttpUrl && (
          <a
            href={result.data}
            target="_blank"
            rel="noopener noreferrer"
            className="nb-btn bg-[#d9ff5b] px-4 py-2 text-xs text-black"
          >
            <span>Open link in new tab</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>
    </div>
  );
}

export function UnpaletteOutput({ swatches }: { swatches: PaletteSwatch[] }) {
  const cssVars = swatches
    .map((s, idx) => `  --color-${idx + 1}: ${s.hex};`)
    .join("\n");
  const cssSnippet = `:root {\n${cssVars}\n}`;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {swatches.map((swatch) => (
          <div
            key={swatch.hex}
            className="flex items-center justify-between gap-3 border-[3px] border-black bg-white p-3.5 shadow-[4px_4px_0_#000]"
          >
            <div className="flex items-center gap-3">
              <span
                className="h-11 w-11 shrink-0 border-[3px] border-black"
                style={{ backgroundColor: swatch.hex }}
              />
              <div>
                <p className="font-mono text-sm font-black text-black">
                  {swatch.hex}
                </p>
                <p className="font-mono text-[11px] font-bold text-black/65">
                  rgb({swatch.rgb.join(", ")}) · {swatch.percent}%
                </p>
              </div>
            </div>
            <CopyButton value={swatch.hex} />
          </div>
        ))}
      </div>

      <div className="flex justify-end">
        <CopyButton value={cssSnippet} label="Copy CSS variables" />
      </div>
    </div>
  );
}

interface GradientStop {
  id: number;
  xPercent: number;
  yPercent: number;
  hex: string;
  position: number;
}

export function UngradientPicker({ imageUrl }: { imageUrl: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [stops, setStops] = useState<GradientStop[]>([]);
  const [gradientType, setGradientType] = useState<"linear" | "radial">("linear");
  const [angle, setAngle] = useState(135);

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled || !canvasRef.current) return;
      const canvas = canvasRef.current;
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);

      const points = [
        { x: 0.15, y: 0.2, pos: 0 },
        { x: 0.5, y: 0.5, pos: 50 },
        { x: 0.85, y: 0.8, pos: 100 },
      ];
      const initial: GradientStop[] = points.map((pt, idx) => {
        const px = Math.min(canvas.width - 1, Math.floor(pt.x * canvas.width));
        const py = Math.min(canvas.height - 1, Math.floor(pt.y * canvas.height));
        const d = ctx.getImageData(px, py, 1, 1).data;
        const hex =
          "#" +
          [d[0], d[1], d[2]]
            .map((v) => v.toString(16).padStart(2, "0"))
            .join("")
            .toUpperCase();
        return {
          id: idx + 1,
          xPercent: Math.round(pt.x * 100),
          yPercent: Math.round(pt.y * 100),
          hex,
          position: pt.pos,
        };
      });
      setStops(initial);
    };
    img.src = imageUrl;

    return () => {
      cancelled = true;
    };
  }, [imageUrl]);

  function handleCanvasClick(e: React.MouseEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;
    const px = Math.max(0, Math.min(canvas.width - 1, Math.floor(relX * canvas.width)));
    const py = Math.max(0, Math.min(canvas.height - 1, Math.floor(relY * canvas.height)));

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const d = ctx.getImageData(px, py, 1, 1).data;
    const hex =
      "#" +
      [d[0], d[1], d[2]]
        .map((v) => v.toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase();

    setStops((prev) => {
      const next = [
        ...prev,
        {
          id: Date.now(),
          xPercent: Math.round(relX * 100),
          yPercent: Math.round(relY * 100),
          hex,
          position: Math.round(relX * 100),
        },
      ];
      return next.sort((a, b) => a.position - b.position);
    });
  }

  function removeStop(id: number) {
    setStops((prev) => (prev.length <= 2 ? prev : prev.filter((s) => s.id !== id)));
  }

  const stopsCss = stops.map((s) => `${s.hex} ${s.position}%`).join(", ");
  const cssCode =
    gradientType === "linear"
      ? `background: linear-gradient(${angle}deg, ${stopsCss});`
      : `background: radial-gradient(circle, ${stopsCss});`;

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 text-xs font-extrabold uppercase text-black">
          Click anywhere on the image below to pick a colour stop:
        </p>
        <div className="relative overflow-hidden border-[3px] border-black bg-[#fafaf8] shadow-[4px_4px_0_#000]">
          <canvas
            ref={canvasRef}
            onClick={handleCanvasClick}
            className="max-h-72 w-full cursor-crosshair object-contain"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div
          className="h-28 border-[3px] border-black shadow-[4px_4px_0_#000]"
          style={{
            background:
              gradientType === "linear"
                ? `linear-gradient(${angle}deg, ${stopsCss})`
                : `radial-gradient(circle, ${stopsCss})`,
          }}
        />
        <div className="space-y-3 border-[3px] border-black bg-[#fafaf8] p-3.5 shadow-[4px_4px_0_#000]">
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setGradientType("linear")}
              className={`border-2 border-black px-3 py-1 font-black uppercase ${
                gradientType === "linear"
                  ? "bg-black text-[#d9ff5b]"
                  : "bg-white text-black"
              }`}
            >
              Linear
            </button>
            <button
              type="button"
              onClick={() => setGradientType("radial")}
              className={`border-2 border-black px-3 py-1 font-black uppercase ${
                gradientType === "radial"
                  ? "bg-black text-[#d9ff5b]"
                  : "bg-white text-black"
              }`}
            >
              Radial
            </button>
          </div>

          {gradientType === "linear" && (
            <div className="flex items-center gap-2 text-xs font-bold">
              <span className="w-14 uppercase">Angle</span>
              <input
                type="range"
                min={0}
                max={360}
                value={angle}
                onChange={(e) => setAngle(Number(e.target.value))}
                className="flex-1 accent-black"
              />
              <span className="w-10 text-right font-mono font-black">{angle}°</span>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-2">
        {stops.map((stop) => (
          <div
            key={stop.id}
            className="flex flex-wrap items-center justify-between gap-2 border-[3px] border-black bg-white px-3 py-2 text-xs"
          >
            <div className="flex items-center gap-2.5">
              <span
                className="h-6 w-6 border-2 border-black"
                style={{ backgroundColor: stop.hex }}
              />
              <span className="font-mono font-black text-black">{stop.hex}</span>
              <span className="font-mono text-black/65">
                ({stop.xPercent}%, {stop.yPercent}%)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <label className="font-bold uppercase">Stop %</label>
              <input
                type="number"
                min={0}
                max={100}
                value={stop.position}
                onChange={(e) => {
                  const val = Math.max(0, Math.min(100, Number(e.target.value)));
                  setStops((prev) =>
                    prev.map((s) => (s.id === stop.id ? { ...s, position: val } : s))
                  );
                }}
                className="w-16 border-2 border-black bg-[#fafaf8] px-2 py-0.5 font-mono text-xs font-bold"
              />
              <button
                type="button"
                onClick={() => removeStop(stop.id)}
                disabled={stops.length <= 2}
                aria-label="Remove stop"
                className="text-black hover:text-red-600 disabled:opacity-30"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
        <p className="flex items-center gap-1 text-[11px] font-bold uppercase text-black/65">
          <Plus className="h-3 w-3" />
          Click the image above to add more stops.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-[3px] border-black bg-[#ffd23f] p-3.5 shadow-[4px_4px_0_#000]">
        <code className="font-mono text-xs font-bold text-black break-all">{cssCode}</code>
        <CopyButton value={cssCode} label="Copy CSS" />
      </div>
    </div>
  );
}
