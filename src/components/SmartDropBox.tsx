"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Cpu,
  FileAudio,
  FileImage,
  FileText,
  HardDrive,
  Loader2,
  RotateCcw,
  Sparkles,
  Upload,
} from "lucide-react";
import { getToolById, type ToolConfig } from "@/config/tools";
import { ToolIcon } from "@/components/ToolIcon";
import { decodeQrFromImage } from "@/lib/browser-tools/imageTools";
import { prepareImageForAiUpload } from "@/lib/uploadCompress";

const MAX_FILE_BYTES = 8 * 1024 * 1024; // 8 MB

interface SuggestionItem {
  tool: ToolConfig;
  reason: string;
}

type DetectedKind = "text" | "image" | "pdf" | "audio" | "video";

function heuristicTextSuggestions(text: string): SuggestionItem[] {
  const lower = text.toLowerCase();
  const picks: Array<{ id: string; reason: string }> = [];

  if (/^https?:\/\/\S+$/i.test(text.trim())) {
    picks.push({ id: "unshort", reason: "Reveal the real destination behind a link." });
    picks.push({ id: "unclickbait", reason: "Read the linked page and get the direct answer." });
    picks.push({ id: "unasset", reason: "Extract images, icons, and files from this URL." });
  }
  if (/\b\d+\/\d+\b/.test(text) || /@\w+/.test(text)) {
    picks.push({ id: "unthread", reason: "Looks like numbered or social thread posts." });
  }
  if (/[{};]|=>|\bfunction\b|\bconst\b|\bimport\b|\bdef\b/.test(text)) {
    picks.push({ id: "uncode", reason: "Contains programming syntax to explain." });
  }
  if (/urgent|verify your account|click here|suspended|unpaid|wire transfer|prize/i.test(lower)) {
    picks.push({ id: "unscam", reason: "Contains urgency or link patterns worth checking." });
  }
  if (/arbitration|liability|hereby|pursuant|royalty-free|indemnify|terms/i.test(lower)) {
    picks.push({ id: "unterms", reason: "Reads like legal terms or policy clauses." });
  }
  if (/what am i\??|riddle|without a mouth/i.test(lower)) {
    picks.push({ id: "unriddle", reason: "Phrased like a riddle or puzzle." });
  }
  if (/^[a-z0-9\s\-']+$/i.test(text.trim()) && text.trim().split(/\s+/).length <= 3) {
    picks.push({ id: "unword", reason: "Short word or phrase to break into roots." });
  }
  if (/[=^*/+]/.test(text) && /\d|[a-z]\s*=/.test(text)) {
    picks.push({ id: "unformula", reason: "Contains mathematical operators or variables." });
  }

  const defaults: Array<{ id: string; reason: string }> = [
    { id: "unjargon", reason: "Rewrite dense or formal writing in plain English." },
    { id: "uncomplicate", reason: "Break down concepts and draw a mind map." },
    { id: "unhype", reason: "Separate concrete claims from marketing fluff." },
  ];

  const merged = [...picks, ...defaults];
  const seen = new Set<string>();
  const result: SuggestionItem[] = [];
  for (const item of merged) {
    if (seen.has(item.id)) continue;
    const tool = getToolById(item.id);
    if (tool) {
      seen.add(item.id);
      result.push({ tool, reason: item.reason });
    }
    if (result.length === 3) break;
  }
  return result;
}

async function extractPdfPreviewText(file: File): Promise<string> {
  try {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
    const buf = await file.arrayBuffer();
    const doc = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise;
    const maxPages = Math.min(3, doc.numPages);
    const chunks: string[] = [];
    for (let i = 1; i <= maxPages; i++) {
      const page = await doc.getPage(i);
      const tc = await page.getTextContent();
      const pageText = tc.items
        .map((item) => ("str" in item ? item.str : ""))
        .join(" ");
      if (pageText.trim()) chunks.push(pageText.trim());
    }
    return chunks.join("\n\n").slice(0, 12000);
  } catch {
    return "";
  }
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.readAsDataURL(file);
  });
}

export function SmartDropBox() {
  const router = useRouter();
  const [dragActive, setDragActive] = useState(false);
  const [textInput, setTextInput] = useState("");
  const [droppedFile, setDroppedFile] = useState<File | null>(null);
  const [detectedKind, setDetectedKind] = useState<DetectedKind | null>(null);
  const [extractedPdfText, setExtractedPdfText] = useState("");
  const [summary, setSummary] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function resetAll() {
    setTextInput("");
    setDroppedFile(null);
    setDetectedKind(null);
    setExtractedPdfText("");
    setSummary(null);
    setSuggestions([]);
    setNotice(null);
    setError(null);
  }

  async function analyzeInput(nextFile: File | null, nextText: string) {
    setError(null);
    setNotice(null);
    setSuggestions([]);
    setSummary(null);

    if (nextFile) {
      if (nextFile.size > MAX_FILE_BYTES) {
        setError(
          `File "${nextFile.name}" exceeds the 8 MB limit (${(
            nextFile.size /
            (1024 * 1024)
          ).toFixed(2)} MB).`
        );
        return;
      }

      const mime = nextFile.type.toLowerCase();
      const nameLower = nextFile.name.toLowerCase();

      if (mime === "application/pdf" || nameLower.endsWith(".pdf")) {
        setDetectedKind("pdf");
        setDroppedFile(nextFile);
        setLoading(true);
        const pdfText = await extractPdfPreviewText(nextFile);
        setExtractedPdfText(pdfText);
        setSummary(
          pdfText
            ? `Detected a PDF file (${nextFile.name}) with readable text.`
            : `Detected a PDF file (${nextFile.name}).`
        );

        const pdfPicks: Array<{ id: string; reason: string }> = [
          { id: "unbind", reason: "Split every PDF page into PNG images or a ZIP." },
          {
            id: "unjargon",
            reason: pdfText
              ? "Simplify the extracted PDF text into plain words."
              : "Rewrite official PDF text in plain language.",
          },
          {
            id: "unterms",
            reason: pdfText
              ? "Summarise obligations & watch-outs from the PDF text."
              : "Summarise agreement clauses.",
          },
        ];
        setSuggestions(
          pdfPicks
            .map((p) => {
              const tool = getToolById(p.id);
              return tool ? { tool, reason: p.reason } : null;
            })
            .filter((x): x is SuggestionItem => x !== null)
        );
        setLoading(false);
        return;
      }

      if (mime.startsWith("video/") || /\.(mp4|webm|mov|m4v)$/i.test(nameLower)) {
        setDetectedKind("video");
        setDroppedFile(nextFile);
        setSummary(`Detected a video file (${nextFile.name}).`);
        const videoPicks: Array<{ id: string; reason: string }> = [
          { id: "unrecord", reason: "Turn this screen recording into step-by-step instructions." },
          { id: "unsing", reason: "Transcribe spoken words or vocals from the audio track." },
          { id: "unbeat", reason: "Measure the tempo (BPM) of any music track." },
        ];
        setSuggestions(
          videoPicks
            .map((p) => {
              const tool = getToolById(p.id);
              return tool ? { tool, reason: p.reason } : null;
            })
            .filter((x): x is SuggestionItem => x !== null)
        );
        return;
      }

      if (mime.startsWith("audio/") || /\.(mp3|wav|ogg|m4a|flac|aac|webm)$/i.test(nameLower)) {
        setDetectedKind("audio");
        setDroppedFile(nextFile);
        setSummary(`Detected an audio file (${nextFile.name}).`);
        const audioPicks: Array<{ id: string; reason: string }> = [
          { id: "unsing", reason: "Transcribe sung vocals or speech into written lyrics." },
          { id: "unbeat", reason: "Measure tempo (BPM) with a synced metronome preview." },
          { id: "unnoise", reason: "Strip background hiss and hum locally in your browser." },
        ];
        setSuggestions(
          audioPicks
            .map((p) => {
              const tool = getToolById(p.id);
              return tool ? { tool, reason: p.reason } : null;
            })
            .filter((x): x is SuggestionItem => x !== null)
        );
        return;
      }

      if (mime.startsWith("image/")) {
        setDetectedKind("image");
        setDroppedFile(nextFile);
        setLoading(true);
        try {
          let qrFound = false;
          try {
            const qr = await decodeQrFromImage(nextFile);
            qrFound = qr.found;
          } catch {
            qrFound = false;
          }

          const compressed = await prepareImageForAiUpload(nextFile);
          const form = new FormData();
          form.append("toolId", "smart-drop-suggest");
          form.append("file", compressed);
          const res = await fetch("/api/undo", { method: "POST", body: form });
          const data = (await res.json()) as {
            summary?: string;
            suggestions?: Array<{ id: string; reason: string }>;
            error?: string;
          };

          if (res.ok && data.suggestions && data.suggestions.length > 0) {
            setSummary(data.summary || `Image ready (${nextFile.name}).`);
            const mapped = data.suggestions
              .map((s) => {
                const tool = getToolById(s.id);
                return tool ? { tool, reason: s.reason } : null;
              })
              .filter((x): x is SuggestionItem => x !== null);

            if (qrFound && !mapped.some((m) => m.tool.id === "unscan")) {
              const unscan = getToolById("unscan");
              if (unscan) {
                mapped.unshift({
                  tool: unscan,
                  reason: "QR code detected locally in this image.",
                });
              }
            }
            setSuggestions(mapped.slice(0, 3));
          } else {
            throw new Error(data.error || "AI suggestion unavailable.");
          }
        } catch (err) {
          setNotice(
            `${
              err instanceof Error ? err.message : "AI unavailable."
            } Showing browser-only image tools instead.`
          );
          setSummary(`Detected an image file (${nextFile.name}).`);
          const fallbackIds = [
            { id: "unpalette", reason: "Extract the dominant colours from this image." },
            { id: "untag", reason: "Inspect EXIF metadata and download a clean copy." },
            { id: "unscan", reason: "Check if the image contains a scannable QR code." },
          ];
          setSuggestions(
            fallbackIds
              .map((p) => {
                const tool = getToolById(p.id);
                return tool ? { tool, reason: p.reason } : null;
              })
              .filter((x): x is SuggestionItem => x !== null)
          );
        } finally {
          setLoading(false);
        }
        return;
      }

      if (
        mime.startsWith("text/") ||
        /\.(txt|md|json|js|ts|tsx|py|csv|html|css|log)$/i.test(nameLower)
      ) {
        const fileText = (await nextFile.text()).slice(0, 16000);
        setTextInput(fileText);
        setDroppedFile(null);
        nextText = fileText;
      } else {
        setError(
          `Unsupported file type "${nextFile.type || nextFile.name}". Drop text, an image, a PDF, or an audio file.`
        );
        return;
      }
    }

    const trimmed = nextText.trim();
    if (!trimmed) {
      setError("Paste some text or drop a file first.");
      return;
    }

    setDetectedKind("text");
    setLoading(true);
    try {
      const form = new FormData();
      form.append("toolId", "smart-drop-suggest");
      form.append("text", trimmed);
      const res = await fetch("/api/undo", { method: "POST", body: form });
      const data = (await res.json()) as {
        summary?: string;
        suggestions?: Array<{ id: string; reason: string }>;
        error?: string;
      };

      if (res.ok && data.suggestions && data.suggestions.length > 0) {
        setSummary(data.summary || "Text analysed.");
        const mapped = data.suggestions
          .map((s) => {
            const tool = getToolById(s.id);
            return tool ? { tool, reason: s.reason } : null;
          })
          .filter((x): x is SuggestionItem => x !== null);
        setSuggestions(mapped.slice(0, 3));
      } else {
        throw new Error(data.error || "AI suggestion unavailable.");
      }
    } catch (err) {
      setNotice(
        `${
          err instanceof Error ? err.message : "AI unavailable."
        } Showing local text-based suggestions.`
      );
      setSummary("Analysed text locally in your browser.");
      setSuggestions(heuristicTextSuggestions(trimmed));
    } finally {
      setLoading(false);
    }
  }

  async function handleOpenSuggestion(tool: ToolConfig) {
    try {
      const payload: {
        targetToolId: string;
        text?: string;
        fileDataUrl?: string;
        fileName?: string;
        fileType?: string;
      } = {
        targetToolId: tool.id,
      };

      if (
        tool.inputType === "text" ||
        tool.inputType === "text-or-image" ||
        tool.inputType === "url"
      ) {
        if (textInput.trim()) {
          payload.text = textInput.trim();
        } else if (extractedPdfText && detectedKind === "pdf") {
          payload.text = extractedPdfText;
        }
      }

      if (
        droppedFile &&
        (tool.inputType === "image" ||
          tool.inputType === "text-or-image" ||
          tool.inputType === "pdf" ||
          tool.inputType === "audio" ||
          tool.inputType === "video") &&
        droppedFile.size <= 3.5 * 1024 * 1024
      ) {
        payload.fileDataUrl = await fileToDataUrl(droppedFile);
        payload.fileName = droppedFile.name;
        payload.fileType = droppedFile.type || "application/octet-stream";
      }

      sessionStorage.setItem("undo_smart_drop_payload", JSON.stringify(payload));
    } catch {
      // ignore sessionStorage quota failures
    }
    router.push(`/tools/${tool.id}`);
  }

  return (
    <section
      id="smart-drop"
      className="border-b-[3px] border-black bg-[#ffd23f] py-14 sm:py-20"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
          <div>
            <span className="inline-block -rotate-2 bg-black px-3 py-1.5 text-xs font-extrabold uppercase tracking-[0.08em] text-white">
              Smart Drop Box
            </span>
            <h2 className="mt-3 text-4xl font-black uppercase leading-[0.88] tracking-[-0.05em] text-black sm:text-6xl">
              Got a thing? Drop it in.
            </h2>
          </div>

          <div className="flex items-center gap-4">
            <p className="max-w-xs text-sm font-bold leading-snug text-black">
              Detects file type in your browser, uses AI only for text or image meaning, and picks the 3 best tools.
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/assets/img/bulb-cursor.png"
              alt="3D bulb with cursor"
              className="hidden h-20 w-20 sm:block drop-shadow-[5px_6px_0_#000]"
            />
          </div>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            const file = e.dataTransfer.files?.[0] ?? null;
            if (file) {
              analyzeInput(file, "");
            } else {
              const droppedText = e.dataTransfer.getData("text/plain");
              if (droppedText) {
                setTextInput(droppedText);
                analyzeInput(null, droppedText);
              }
            }
          }}
          className={`border-[3px] border-black shadow-[8px_8px_0_#000] transition-colors ${
            dragActive ? "bg-[#d9ff5b]" : "bg-white"
          }`}
        >
          {/* Window Bar */}
          <div className="flex items-center justify-between gap-3 border-b-[3px] border-black bg-[#ff90e8] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <span className="flex gap-1.5">
                <i className="h-3 w-3 rounded-full border-2 border-black bg-white" />
                <i className="h-3 w-3 rounded-full border-2 border-black bg-white" />
                <i className="h-3 w-3 rounded-full border-2 border-black bg-white" />
              </span>
              <span className="text-xs font-black uppercase tracking-wider text-black">
                smart-drop.app — 8 MB MAX
              </span>
            </div>

            {(droppedFile || textInput || suggestions.length > 0) && (
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex items-center gap-1 border-2 border-black bg-white px-2.5 py-1 text-xs font-extrabold uppercase shadow-[2px_2px_0_#000] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Clear</span>
              </button>
            )}
          </div>

          <div className="p-5 sm:p-7">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <textarea
                  rows={4}
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder="Paste a riddle, suspicious message, code snippet, legal clause, thread, or formula..."
                  className="nb-input w-full p-3.5 text-sm font-semibold text-black placeholder:text-black/45"
                />
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => analyzeInput(null, textInput)}
                    disabled={loading || !textInput.trim()}
                    className="nb-btn bg-[#d9ff5b] px-5 py-3 text-xs sm:text-sm text-black"
                  >
                    {loading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" strokeWidth={2.5} />
                    )}
                    <span>Suggest 3 best tools</span>
                  </button>
                  <span className="text-xs font-bold uppercase tracking-wide text-black/65">
                    or drag &amp; drop any file inside this window
                  </span>
                </div>
              </div>

              <label className="flex cursor-pointer flex-col items-center justify-center border-[3px] border-dashed border-black bg-[#fafaf8] p-5 text-center hover:bg-[#b8a1ff]/35 transition-colors">
                <Upload className="h-6 w-6 text-black" strokeWidth={2.5} />
                <span className="mt-2.5 text-sm font-black text-black">
                  {droppedFile ? droppedFile.name : "Upload image, PDF, or audio"}
                </span>
                <span className="mt-1 text-xs font-bold uppercase text-black/60">
                  Max 8 MB · Click to browse
                </span>
                <input
                  type="file"
                  accept="image/*,video/*,application/pdf,.pdf,audio/*,.txt,.md,.json,.js,.ts,.py,.csv"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0] ?? null;
                    if (f) analyzeInput(f, "");
                  }}
                />
                <div className="mt-4 flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 border-2 border-black bg-white px-2 py-0.5 text-[10px] font-extrabold uppercase">
                    <FileImage className="h-3 w-3" /> IMG
                  </span>
                  <span className="inline-flex items-center gap-1 border-2 border-black bg-white px-2 py-0.5 text-[10px] font-extrabold uppercase">
                    <FileText className="h-3 w-3" /> PDF
                  </span>
                  <span className="inline-flex items-center gap-1 border-2 border-black bg-white px-2 py-0.5 text-[10px] font-extrabold uppercase">
                    <FileAudio className="h-3 w-3" /> WAV
                  </span>
                </div>
              </label>
            </div>

            {loading && (
              <div className="mt-5 flex items-center gap-2 border-[3px] border-black bg-[#b8a1ff] px-3.5 py-2.5 text-xs font-extrabold uppercase">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Inspecting input &amp; picking the 3 best tools...</span>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2 border-[3px] border-black bg-[#ff90e8] px-4 py-3 text-xs font-extrabold text-black shadow-[4px_4px_0_#000]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {notice && (
              <p className="mt-4 inline-block border-2 border-black bg-[#fafaf8] px-3 py-1.5 text-xs font-bold text-black">
                {notice}
              </p>
            )}

            {suggestions.length > 0 && (
              <div className="mt-6 border-t-[3px] border-black pt-5">
                {summary && (
                  <p className="mb-4 text-xs font-extrabold uppercase tracking-wider text-black">
                    Detected:{" "}
                    <span className="bg-[#d9ff5b] px-2 py-0.5 border-2 border-black">
                      {summary}
                    </span>
                  </p>
                )}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {suggestions.map(({ tool, reason }) => (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => handleOpenSuggestion(tool)}
                      className="nb-card-hover group flex flex-col justify-between text-left"
                    >
                      <div
                        className={`flex items-center justify-between border-b-[3px] border-black px-3.5 py-2 ${
                          tool.engine === "browser" ? "bg-[#d9ff5b]" : "bg-[#b8a1ff]"
                        }`}
                      >
                        <span className="inline-flex items-center gap-2 text-sm font-black uppercase tracking-tight text-black">
                          <ToolIcon name={tool.icon} className="h-4 w-4" strokeWidth={2.5} />
                          {tool.name}
                        </span>
                        <span className="inline-flex items-center gap-1 border-2 border-black bg-white px-1.5 py-0.5 text-[10px] font-black uppercase">
                          {tool.engine === "browser" ? (
                            <>
                              <HardDrive className="h-2.5 w-2.5" />
                              Local
                            </>
                          ) : (
                            <>
                              <Cpu className="h-2.5 w-2.5" />
                              AI
                            </>
                          )}
                        </span>
                      </div>
                      <div className="p-4 flex flex-1 flex-col justify-between">
                        <p className="text-xs font-bold leading-snug text-black/85">
                          {reason}
                        </p>
                        <div className="mt-4 flex items-center justify-end text-xs font-black uppercase text-black group-hover:underline">
                          <span>Open {tool.name}</span>
                          <ArrowRight className="ml-1 h-3.5 w-3.5" strokeWidth={2.75} />
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
