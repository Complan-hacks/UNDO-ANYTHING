"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Play,
  Square,
} from "lucide-react";
import {
  audioBufferToWavBlob,
  type UnbeatResult,
  type UnchordResult,
  type UnmixResult,
  type UnnoiseResult,
} from "@/lib/browser-tools/audio";
import type {
  ElaForensicsResult,
  ProcessedImageResult,
} from "@/lib/browser-tools/imageTools";
import type { ExtractedAsset, RedirectHop } from "@/app/api/net-undo/route";

function SmallCopy({ value, label = "Copy" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          // ignore
        }
      }}
      className="nb-btn bg-white px-3 py-1.5 text-xs text-black"
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      <span>{copied ? "Copied" : label}</span>
    </button>
  );
}

export function UnshortOutput({
  data,
}: {
  data: {
    finalUrl: string;
    hostname: string;
    protocol: string;
    hops: RedirectHop[];
  };
}) {
  return (
    <div className="space-y-4">
      <div className="border-[3px] border-black bg-[#d9ff5b] p-4 shadow-[4px_4px_0_#000]">
        <p className="text-xs font-black uppercase text-black">Final destination</p>
        <p className="mt-1.5 break-all border-2 border-black bg-white p-2.5 font-mono text-sm font-bold text-black">
          {data.finalUrl}
        </p>
        <p className="mt-2 text-xs font-bold text-black">
          Host:{" "}
          <span className="border border-black bg-white px-1.5 py-0.5 font-mono">
            {data.hostname}
          </span>{" "}
          · {data.hops.length} {data.hops.length === 1 ? "hop" : "hops"}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <SmallCopy value={data.finalUrl} label="Copy destination URL" />
        <a
          href={data.finalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="nb-btn bg-[#ffd23f] px-4 py-1.5 text-xs text-black"
        >
          <span>Open destination</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      <div className="border-[3px] border-black bg-white shadow-[4px_4px_0_#000]">
        <div className="border-b-[3px] border-black bg-[#b8a1ff] px-3.5 py-2 text-xs font-black uppercase">
          Redirect chain
        </div>
        <ol className="divide-y-2 divide-black">
          {data.hops.map((hop, idx) => (
            <li key={`${hop.url}-${idx}`} className="flex flex-wrap items-center gap-2 px-3.5 py-2.5 text-xs">
              <span className="border-2 border-black bg-black px-1.5 py-0.5 font-mono font-black text-[#d9ff5b]">
                {idx + 1}
              </span>
              <span className="border border-black bg-[#fafaf8] px-1.5 py-0.5 font-mono font-bold">
                HTTP {hop.status}
              </span>
              <span className="break-all font-mono text-black">{hop.url}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export function UnassetOutput({
  data,
}: {
  data: {
    finalUrl: string;
    pageTitle: string;
    assets: ExtractedAsset[];
    inlineSvgCount: number;
  };
}) {
  const [filter, setFilter] = useState<"all" | ExtractedAsset["kind"]>("all");
  const filtered =
    filter === "all" ? data.assets : data.assets.filter((a) => a.kind === filter);

  return (
    <div className="space-y-4">
      <div className="border-[3px] border-black bg-[#ffd23f] p-3.5 shadow-[4px_4px_0_#000]">
        <p className="text-xs font-black uppercase text-black">{data.pageTitle}</p>
        <p className="mt-1 font-mono text-xs font-bold text-black/80 break-all">
          Found {data.assets.length} linked assets (+ {data.inlineSvgCount} inline SVGs) on {data.finalUrl}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(["all", "image", "icon", "media", "file"] as const).map((kind) => {
          const count =
            kind === "all"
              ? data.assets.length
              : data.assets.filter((a) => a.kind === kind).length;
          return (
            <button
              key={kind}
              type="button"
              onClick={() => setFilter(kind)}
              className={`nb-btn px-3 py-1.5 text-xs ${
                filter === kind ? "bg-black text-[#d9ff5b]" : "bg-white text-black"
              }`}
            >
              {kind} ({count})
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <p className="border-[3px] border-black bg-[#fafaf8] p-4 text-xs font-bold">
          No assets found in this category.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((asset) => (
            <div
              key={asset.url}
              className="flex flex-col justify-between border-[3px] border-black bg-white p-3 shadow-[4px_4px_0_#000]"
            >
              <div>
                {(asset.kind === "image" || asset.kind === "icon") && (
                  <div className="mb-2.5 flex h-28 items-center justify-center border-2 border-black bg-[#fafaf8] p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={asset.url}
                      alt={asset.label}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                )}
                <span className="inline-block border border-black bg-[#b8a1ff] px-1.5 py-0.5 text-[10px] font-black uppercase">
                  {asset.kind}
                </span>
                <p className="mt-1.5 text-xs font-extrabold text-black truncate">
                  {asset.label}
                </p>
                <p className="mt-0.5 font-mono text-[10px] text-black/65 break-all line-clamp-2">
                  {asset.url}
                </p>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <SmallCopy value={asset.url} label="Copy URL" />
                <a
                  href={asset.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="nb-btn bg-[#d9ff5b] px-2.5 py-1.5 text-xs text-black"
                >
                  <span>Open</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function UnbeatOutput({ result }: { result: UnbeatResult }) {
  const [metroOn, setMetroOn] = useState(false);
  const timerRef = useRef<number | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      ctxRef.current?.close();
    };
  }, []);

  function toggleMetronome() {
    if (metroOn) {
      if (timerRef.current) window.clearInterval(timerRef.current);
      timerRef.current = null;
      setMetroOn(false);
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!ctxRef.current || ctxRef.current.state === "closed") {
      ctxRef.current = new AudioCtx();
    }
    const ctx = ctxRef.current;

    const tick = () => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 1000;
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.06);
    };

    tick();
    const intervalMs = Math.max(200, Math.round(60000 / result.bpm));
    timerRef.current = window.setInterval(tick, intervalMs);
    setMetroOn(true);
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="border-[3px] border-black bg-[#d9ff5b] p-4 shadow-[5px_5px_0_#000]">
          <p className="text-xs font-black uppercase">Detected Tempo</p>
          <p className="mt-1 font-mono text-3xl font-black">{result.bpm} BPM</p>
        </div>
        <div className="border-[3px] border-black bg-[#ffd23f] p-4 shadow-[5px_5px_0_#000]">
          <p className="text-xs font-black uppercase">Half / Double Time</p>
          <p className="mt-1 font-mono text-2xl font-black">
            {result.halfOrDoubleBpm} BPM
          </p>
        </div>
        <div className="border-[3px] border-black bg-[#b8a1ff] p-4 shadow-[5px_5px_0_#000]">
          <p className="text-xs font-black uppercase">Pulse Confidence</p>
          <p className="mt-1 font-mono text-2xl font-black">
            {Math.round(result.confidence * 100)}%
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={toggleMetronome}
        className={`nb-btn px-4 py-2.5 text-xs text-black ${
          metroOn ? "bg-[#ff90e8]" : "bg-white"
        }`}
      >
        {metroOn ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        <span>
          {metroOn
            ? `Stop metronome (${result.bpm} BPM)`
            : `Preview ${result.bpm} BPM click`}
        </span>
      </button>
    </div>
  );
}

function playSingleAudioBuffer(
  buffer: AudioBuffer,
  onStart: (src: AudioBufferSourceNode) => void,
  onEnd: () => void
) {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.connect(ctx.destination);
  src.onended = () => {
    onEnd();
    ctx.close();
  };
  onStart(src);
  src.start(0);
}

function downloadBufferAsWav(buffer: AudioBuffer, filename: string) {
  const wav = audioBufferToWavBlob(buffer);
  const url = URL.createObjectURL(wav);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function UnnoiseOutput({
  originalBuffer,
  result,
  fileName,
}: {
  originalBuffer: AudioBuffer;
  result: UnnoiseResult;
  fileName: string;
}) {
  const [playingTrack, setPlayingTrack] = useState<"orig" | "clean" | null>(null);
  const [activeSrc, setActiveSrc] = useState<AudioBufferSourceNode | null>(null);
  const base = fileName.replace(/\.[^.]+$/, "") || "audio";

  useEffect(() => {
    return () => {
      try {
        activeSrc?.stop();
      } catch {
        // ignore
      }
    };
  }, [activeSrc]);

  return (
    <div className="space-y-4">
      <div className="border-[3px] border-black bg-[#ffd23f] p-4 shadow-[4px_4px_0_#000]">
        <p className="text-xs font-black uppercase">Noise reduction applied</p>
        <p className="mt-1 font-mono text-sm font-bold text-black">
          Estimated steady noise attenuation: {result.estimatedNoiseReductionDb} dB ·{" "}
          {result.denoisedBuffer.duration.toFixed(2)}s
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => {
            setPlayingTrack("orig");
            playSingleAudioBuffer(
              originalBuffer,
              setActiveSrc,
              () => setPlayingTrack(null)
            );
          }}
          className={`nb-btn px-4 py-2 text-xs text-black ${
            playingTrack === "orig" ? "bg-[#ff90e8]" : "bg-white"
          }`}
        >
          <Play className="h-3.5 w-3.5" />
          <span>{playingTrack === "orig" ? "Playing original..." : "Play original"}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setPlayingTrack("clean");
            playSingleAudioBuffer(
              result.denoisedBuffer,
              setActiveSrc,
              () => setPlayingTrack(null)
            );
          }}
          className={`nb-btn px-4 py-2 text-xs text-black ${
            playingTrack === "clean" ? "bg-[#b8a1ff]" : "bg-[#ffd23f]"
          }`}
        >
          <Play className="h-3.5 w-3.5" />
          <span>{playingTrack === "clean" ? "Playing denoised..." : "Play denoised"}</span>
        </button>

        <button
          type="button"
          onClick={() =>
            downloadBufferAsWav(result.denoisedBuffer, `${base}-denoised.wav`)
          }
          className="nb-btn bg-[#d9ff5b] px-4 py-2 text-xs text-black"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Download denoised WAV</span>
        </button>
      </div>
    </div>
  );
}

export function UnmixOutput({
  result,
  fileName,
}: {
  result: UnmixResult;
  fileName: string;
}) {
  const [playingTrack, setPlayingTrack] = useState<"vocals" | "inst" | null>(null);
  const [activeSrc, setActiveSrc] = useState<AudioBufferSourceNode | null>(null);
  const base = fileName.replace(/\.[^.]+$/, "") || "track";

  useEffect(() => {
    return () => {
      try {
        activeSrc?.stop();
      } catch {
        // ignore
      }
    };
  }, [activeSrc]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="border-[3px] border-black bg-[#b8a1ff] p-4 shadow-[5px_5px_0_#000]">
          <p className="text-xs font-black uppercase">Center / Vocals Track</p>
          <p className="mt-1 text-xs font-bold text-black/80">
            Mid-channel isolated (best when vocals are centered).
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setPlayingTrack("vocals");
                playSingleAudioBuffer(
                  result.vocalsBuffer,
                  setActiveSrc,
                  () => setPlayingTrack(null)
                );
              }}
              className="nb-btn bg-white px-3 py-1.5 text-xs text-black"
            >
              <Play className="h-3.5 w-3.5" />
              <span>{playingTrack === "vocals" ? "Playing..." : "Play"}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                downloadBufferAsWav(result.vocalsBuffer, `${base}-vocals.wav`)
              }
              className="nb-btn bg-[#d9ff5b] px-3 py-1.5 text-xs text-black"
            >
              <Download className="h-3.5 w-3.5" />
              <span>WAV</span>
            </button>
          </div>
        </div>

        <div className="border-[3px] border-black bg-[#ff90e8] p-4 shadow-[5px_5px_0_#000]">
          <p className="text-xs font-black uppercase">Sides / Instrumental Track</p>
          <p className="mt-1 text-xs font-bold text-black/80">
            L − R phase subtraction with low-end bass retained.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setPlayingTrack("inst");
                playSingleAudioBuffer(
                  result.instrumentalBuffer,
                  setActiveSrc,
                  () => setPlayingTrack(null)
                );
              }}
              className="nb-btn bg-white px-3 py-1.5 text-xs text-black"
            >
              <Play className="h-3.5 w-3.5" />
              <span>{playingTrack === "inst" ? "Playing..." : "Play"}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                downloadBufferAsWav(
                  result.instrumentalBuffer,
                  `${base}-instrumental.wav`
                )
              }
              className="nb-btn bg-[#d9ff5b] px-3 py-1.5 text-xs text-black"
            >
              <Download className="h-3.5 w-3.5" />
              <span>WAV</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function UnchordOutput({ result }: { result: UnchordResult }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="border-[3px] border-black bg-[#d9ff5b] p-4 shadow-[5px_5px_0_#000]">
          <p className="text-xs font-black uppercase">Primary Chord</p>
          <p className="mt-1 font-mono text-3xl font-black text-black">
            {result.primaryChord}
          </p>
        </div>
        <div className="border-[3px] border-black bg-[#ffd23f] p-4 shadow-[5px_5px_0_#000]">
          <p className="text-xs font-black uppercase">Chords Detected</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {result.uniqueChords.map((c) => (
              <span
                key={c}
                className="border-2 border-black bg-white px-2.5 py-0.5 font-mono text-sm font-black"
              >
                {c}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="overflow-x-auto border-[3px] border-black shadow-[4px_4px_0_#000]">
        <table className="w-full text-left text-xs">
          <thead className="border-b-[3px] border-black bg-[#b8a1ff]">
            <tr>
              <th className="px-3.5 py-2 font-black uppercase">Time</th>
              <th className="px-3.5 py-2 font-black uppercase">Chord</th>
              <th className="px-3.5 py-2 font-black uppercase">Match</th>
            </tr>
          </thead>
          <tbody className="divide-y-2 divide-black bg-white">
            {result.segments.map((seg, i) => (
              <tr key={`${seg.startSec}-${i}`}>
                <td className="px-3.5 py-2 font-mono font-bold">
                  {seg.startSec.toFixed(1)}s – {seg.endSec.toFixed(1)}s
                </td>
                <td className="px-3.5 py-2 font-mono text-sm font-black">{seg.chord}</td>
                <td className="px-3.5 py-2 font-mono">
                  {Math.round(seg.confidence * 100)}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ImageCompareOutput({
  originalUrl,
  result,
  downloadName,
}: {
  originalUrl: string;
  result: ProcessedImageResult;
  downloadName: string;
}) {
  function downloadPng() {
    const a = document.createElement("a");
    a.href = result.dataUrl;
    a.download = downloadName;
    a.click();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-[3px] border-black bg-[#ffd23f] p-3.5 shadow-[4px_4px_0_#000]">
        <div className="text-xs font-bold text-black">
          <p className="font-black uppercase">{result.note}</p>
          <p className="mt-1 font-mono">
            {result.originalWidth}×{result.originalHeight} → {result.outputWidth}×
            {result.outputHeight} · {(result.blob.size / 1024).toFixed(1)} KB
          </p>
        </div>
        <button
          type="button"
          onClick={downloadPng}
          className="nb-btn bg-[#d9ff5b] px-4 py-2 text-xs text-black"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Download PNG</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="border-[3px] border-black bg-[#fafaf8] p-3">
          <p className="mb-2 text-xs font-black uppercase">Before</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={originalUrl}
            alt="Original image"
            className="max-h-64 w-full border-2 border-black bg-white object-contain"
          />
        </div>
        <div className="border-[3px] border-black bg-[#fafaf8] p-3">
          <p className="mb-2 text-xs font-black uppercase">After</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={result.dataUrl}
            alt="Processed image"
            className="max-h-64 w-full border-2 border-black bg-white object-contain"
          />
        </div>
      </div>
    </div>
  );
}

export function ElaForensicsCard({ ela }: { ela: ElaForensicsResult }) {
  return (
    <div className="mb-5 border-[3px] border-black bg-[#fafaf8] p-4 shadow-[4px_4px_0_#000]">
      <p className="text-xs font-black uppercase text-black">
        Browser Forensics: Error Level Analysis (ELA) &amp; Metadata
      </p>
      <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 items-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={ela.elaDataUrl}
          alt="Error level analysis heatmap"
          className="max-h-48 w-full border-2 border-black bg-black object-contain"
        />
        <div className="space-y-2 text-xs font-bold text-black">
          <p>
            Mean JPEG recompression residual:{" "}
            <span className="border border-black bg-white px-1.5 py-0.5 font-mono">
              {ela.meanResidual}
            </span>
          </p>
          <p className="text-black/75">
            Bright edges/patches with noticeably higher residuals than neighboring flat regions can indicate localized edits, though re-saving also alters ELA.
          </p>
          <div>
            <p className="uppercase">Software / Camera tags:</p>
            {ela.softwareTags.length > 0 ? (
              <ul className="mt-1 space-y-1 font-mono text-[11px]">
                {ela.softwareTags.map((t) => (
                  <li key={t} className="border border-black bg-white px-2 py-0.5">
                    {t}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 font-mono text-[11px] text-black/65">
                None found (stripped or absent)
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function UnsearchLinksCard({ resultText }: { resultText: string }) {
  const match = resultText.match(/Search Query:\s*`?([^\n`]+)`?/i);
  const query =
    match?.[1]?.trim() ||
    resultText
      .split("\n")
      .find((l) => l.trim().length > 10 && !l.startsWith("#"))
      ?.replace(/[*`]/g, "")
      .slice(0, 80) ||
    "identify image";

  return (
    <div className="mt-4 border-[3px] border-black bg-[#ffd23f] p-4 shadow-[4px_4px_0_#000]">
      <p className="text-xs font-black uppercase text-black">
        Launch Reverse / Visual Searches
      </p>
      <p className="mt-1 font-mono text-xs font-bold text-black">
        Query: &ldquo;{query}&rdquo;
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <a
          href={`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(query)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="nb-btn bg-white px-3 py-1.5 text-xs text-black"
        >
          <span>Google Images</span>
          <ExternalLink className="h-3 w-3" />
        </a>
        <a
          href="https://lens.google.com/"
          target="_blank"
          rel="noopener noreferrer"
          className="nb-btn bg-[#d9ff5b] px-3 py-1.5 text-xs text-black"
        >
          <span>Google Lens</span>
          <ExternalLink className="h-3 w-3" />
        </a>
        <a
          href="https://tineye.com/"
          target="_blank"
          rel="noopener noreferrer"
          className="nb-btn bg-white px-3 py-1.5 text-xs text-black"
        >
          <span>TinEye</span>
          <ExternalLink className="h-3 w-3" />
        </a>
        <a
          href="https://yandex.com/images/"
          target="_blank"
          rel="noopener noreferrer"
          className="nb-btn bg-white px-3 py-1.5 text-xs text-black"
        >
          <span>Yandex Images</span>
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
}
