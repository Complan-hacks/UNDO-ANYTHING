"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Archive,
  Check,
  Copy,
  Cpu,
  Download,
  HardDrive,
  Info,
  Loader2,
  RotateCcw,
  Sparkles,
  Upload,
} from "lucide-react";
import type { ToolCategory, ToolConfig } from "@/config/tools";
import { ToolIcon } from "@/components/ToolIcon";
import { ResultRenderer } from "@/components/ResultRenderer";
import {
  UngradientPicker,
  UnloanOutput,
  UnpaletteOutput,
  UnpriceOutput,
  UnscanOutput,
  UnspeedOutput,
  UntagOutput,
  UntoneOutput,
} from "@/components/BrowserToolOutputs";
import type { OpenFoodFactsSummary } from "@/lib/openFoodFacts";
import { urlToImageFile } from "@/lib/imageToPngFile";
import {
  buildPagesZip,
  renderPdfToPages,
  type UnbindPage,
} from "@/lib/browser-tools/unbind";
import { unthreadText } from "@/lib/browser-tools/unthread";
import { calculateUnprice, type UnpriceResult } from "@/lib/browser-tools/unprice";
import { solveUnloanByBisection, type UnloanResult } from "@/lib/browser-tools/unloan";
import { detectDominantTone, type UntoneResult } from "@/lib/browser-tools/audio";
import {
  decodeQrFromImage,
  extractPaletteFromImage,
  inspectAndStripImage,
  type PaletteSwatch,
  type QrScanResult,
  type UntagResult,
} from "@/lib/browser-tools/imageTools";

const MAX_FILE_BYTES = 8 * 1024 * 1024; // 8 MB

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const CATEGORY_3D_ART: Record<ToolCategory, string> = {
  "Language & Text": "/assets/img/idea.png",
  "Code & Concepts": "/assets/img/cube.png",
  "Everyday & Safety": "/assets/img/heart.png",
  "Visual & Design": "/assets/img/palette.png",
  "Numbers & Files": "/assets/img/tools.png",
};

export function ToolRunner({ tool }: { tool: ToolConfig }) {
  const [textInput, setTextInput] = useState("");
  const [extraContext, setExtraContext] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);

  // Number inputs for Unprice / Unloan
  const [sellingPrice, setSellingPrice] = useState("");
  const [taxPercent, setTaxPercent] = useState("");
  const [ratePercent, setRatePercent] = useState("");
  const [priceMode, setPriceMode] = useState<"markup" | "margin">("markup");
  const [principal, setPrincipal] = useState("");
  const [emi, setEmi] = useState("");
  const [months, setMonths] = useState("");

  const [isLoading, setIsLoading] = useState(false);
  const [loadingExample, setLoadingExample] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Results
  const [resultText, setResultText] = useState<string | null>(null);
  const [openFoodFacts, setOpenFoodFacts] = useState<OpenFoodFactsSummary | null>(null);
  const [pdfPages, setPdfPages] = useState<UnbindPage[]>([]);
  const [zipLoading, setZipLoading] = useState(false);
  const [unpriceResult, setUnpriceResult] = useState<UnpriceResult | null>(null);
  const [unloanResult, setUnloanResult] = useState<UnloanResult | null>(null);
  const [decodedAudioBuffer, setDecodedAudioBuffer] = useState<AudioBuffer | null>(null);
  const [untoneResult, setUntoneResult] = useState<UntoneResult | null>(null);
  const [untagResult, setUntagResult] = useState<UntagResult | null>(null);
  const [unscanResult, setUnscanResult] = useState<QrScanResult | null>(null);
  const [unpaletteSwatches, setUnpaletteSwatches] = useState<PaletteSwatch[]>([]);
  const [showGradientPicker, setShowGradientPicker] = useState(false);
  const [copied, setCopied] = useState(false);

  const isComingSoon = tool.status === "coming_soon";

  useEffect(() => {
    let cancelled = false;
    async function restoreFromSmartDrop() {
      try {
        const raw = sessionStorage.getItem("undo_smart_drop_payload");
        if (!raw) return;
        const parsed = JSON.parse(raw) as {
          targetToolId?: string;
          text?: string;
          fileDataUrl?: string;
          fileName?: string;
          fileType?: string;
        };
        if (parsed.targetToolId !== tool.id) return;
        sessionStorage.removeItem("undo_smart_drop_payload");

        if (
          parsed.text &&
          (tool.inputType === "text" || tool.inputType === "text-or-image")
        ) {
          await Promise.resolve();
          if (!cancelled) setTextInput(parsed.text);
        }
        if (parsed.fileDataUrl && parsed.fileName && parsed.fileType) {
          const res = await fetch(parsed.fileDataUrl);
          const blob = await res.blob();
          const restored = new File([blob], parsed.fileName, {
            type: parsed.fileType,
          });
          if (!cancelled) {
            setFile(restored);
            if (parsed.fileType.startsWith("image/")) {
              setImagePreviewUrl(URL.createObjectURL(restored));
            }
          }
        }
      } catch {
        // ignore storage errors
      }
    }
    restoreFromSmartDrop();
    return () => {
      cancelled = true;
    };
  }, [tool.id, tool.inputType]);

  function clearResults() {
    setError(null);
    setResultText(null);
    setOpenFoodFacts(null);
    setPdfPages([]);
    setUnpriceResult(null);
    setUnloanResult(null);
    setDecodedAudioBuffer(null);
    setUntoneResult(null);
    setUntagResult(null);
    setUnscanResult(null);
    setUnpaletteSwatches([]);
    setShowGradientPicker(false);
    setCopied(false);
  }

  function handleStartOver() {
    setTextInput("");
    setExtraContext("");
    setFile(null);
    if (imagePreviewUrl && imagePreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(imagePreviewUrl);
    }
    setImagePreviewUrl(null);
    setSellingPrice("");
    setTaxPercent("");
    setRatePercent("");
    setPriceMode("markup");
    setPrincipal("");
    setEmi("");
    setMonths("");
    clearResults();
  }

  async function handleTryExample() {
    clearResults();
    setLoadingExample(true);
    try {
      if (tool.exampleInput.text) {
        setTextInput(tool.exampleInput.text);
      }
      if (tool.exampleInput.fields) {
        const f = tool.exampleInput.fields;
        if (f.sellingPrice !== undefined) setSellingPrice(f.sellingPrice);
        if (f.taxPercent !== undefined) setTaxPercent(f.taxPercent);
        if (f.ratePercent !== undefined) setRatePercent(f.ratePercent);
        if (f.mode === "markup" || f.mode === "margin") setPriceMode(f.mode);
        if (f.principal !== undefined) setPrincipal(f.principal);
        if (f.emi !== undefined) setEmi(f.emi);
        if (f.months !== undefined) setMonths(f.months);
      }
      if (tool.exampleInput.imageUrl) {
        const pngFile = await urlToImageFile(
          tool.exampleInput.imageUrl,
          `${tool.id}-example.png`
        );
        if (imagePreviewUrl && imagePreviewUrl.startsWith("blob:")) {
          URL.revokeObjectURL(imagePreviewUrl);
        }
        setFile(pngFile);
        setImagePreviewUrl(URL.createObjectURL(pngFile));
      }
      if (tool.exampleInput.sampleType === "pdf") {
        const res = await fetch("/examples/sample-unbind.pdf");
        if (!res.ok) throw new Error("Failed to load sample PDF.");
        const blob = await res.blob();
        setFile(new File([blob], "sample-unbind.pdf", { type: "application/pdf" }));
      }
      if (tool.exampleInput.sampleType === "audio-speed") {
        const res = await fetch("/examples/sample-unspeed.wav");
        if (!res.ok) throw new Error("Failed to load sample audio.");
        const blob = await res.blob();
        setFile(new File([blob], "sample-unspeed.wav", { type: "audio/wav" }));
      }
      if (tool.exampleInput.sampleType === "audio-tone") {
        const res = await fetch("/examples/sample-untone.wav");
        if (!res.ok) throw new Error("Failed to load sample tone.");
        const blob = await res.blob();
        setFile(new File([blob], "sample-untone.wav", { type: "audio/wav" }));
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load the example input."
      );
    } finally {
      setLoadingExample(false);
    }
  }

  function handleFileChange(nextFile: File | null) {
    clearResults();
    if (!nextFile) return;

    if (nextFile.size > MAX_FILE_BYTES) {
      setError(
        `File "${nextFile.name}" is ${formatBytes(nextFile.size)}, which exceeds the 8 MB limit.`
      );
      return;
    }

    if (imagePreviewUrl && imagePreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(imagePreviewUrl);
    }

    setFile(nextFile);
    if (nextFile.type.startsWith("image/")) {
      setImagePreviewUrl(URL.createObjectURL(nextFile));
    } else {
      setImagePreviewUrl(null);
    }
  }

  async function decodeUploadedAudio(audioFile: File): Promise<AudioBuffer> {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    try {
      const arrayBuf = await audioFile.arrayBuffer();
      return await ctx.decodeAudioData(arrayBuf);
    } finally {
      await ctx.close();
    }
  }

  async function handleRun() {
    clearResults();
    if (isComingSoon) {
      setError(
        `${tool.name} is marked "Coming soon" and will be activated in a later build phase.`
      );
      return;
    }

    setIsLoading(true);
    try {
      if (tool.engine === "ai") {
        if (tool.inputType === "text" && !textInput.trim()) {
          throw new Error("Please enter some text before clicking Undo.");
        }
        if (tool.inputType === "image" && !file) {
          throw new Error("Please upload an image (or click Try an example) first.");
        }
        if (tool.inputType === "text-or-image" && !textInput.trim() && !file) {
          throw new Error("Please enter a product name/barcode or upload a photo.");
        }

        const form = new FormData();
        form.append("toolId", tool.id);
        if (textInput.trim()) form.append("text", textInput.trim());
        if (extraContext.trim()) form.append("extraContext", extraContext.trim());
        if (file) form.append("file", file);

        const res = await fetch("/api/undo", {
          method: "POST",
          body: form,
        });

        const payload = (await res.json()) as {
          text?: string;
          error?: string;
          openFoodFacts?: OpenFoodFactsSummary | null;
        };

        if (!res.ok) {
          throw new Error(payload.error ?? `Request failed (${res.status}).`);
        }

        if (!payload.text) {
          throw new Error("No output received from the AI service.");
        }

        setResultText(payload.text);
        setOpenFoodFacts(payload.openFoodFacts ?? null);
        return;
      }

      if (tool.id === "unthread") {
        if (!textInput.trim()) {
          throw new Error("Please paste thread posts before clicking Undo.");
        }
        const out = unthreadText(textInput);
        if (!out.article) {
          throw new Error("No readable post content remained after stripping markers.");
        }
        setResultText(out.article);
        return;
      }

      if (tool.id === "unprice") {
        if (!sellingPrice || !taxPercent || !ratePercent) {
          throw new Error("Please fill in selling price, tax %, and markup/margin %.");
        }
        const res = calculateUnprice({
          sellingPrice: Number(sellingPrice),
          taxPercent: Number(taxPercent),
          ratePercent: Number(ratePercent),
          mode: priceMode,
        });
        setUnpriceResult(res);
        return;
      }

      if (tool.id === "unloan") {
        if (!principal || !emi || !months) {
          throw new Error("Please fill in loan amount, EMI, and months.");
        }
        const res = solveUnloanByBisection({
          principal: Number(principal),
          emi: Number(emi),
          months: Number(months),
        });
        setUnloanResult(res);
        return;
      }

      if (tool.id === "unspeed") {
        if (!file) {
          throw new Error("Please choose an audio file (or click Try an example) first.");
        }
        const audioBuf = await decodeUploadedAudio(file);
        setDecodedAudioBuffer(audioBuf);
        return;
      }

      if (tool.id === "untone") {
        if (!file) {
          throw new Error("Please choose an audio file (or click Try an example) first.");
        }
        const audioBuf = await decodeUploadedAudio(file);
        const tone = detectDominantTone(audioBuf);
        setDecodedAudioBuffer(audioBuf);
        setUntoneResult(tone);
        return;
      }

      if (tool.id === "untag") {
        if (!file) {
          throw new Error("Please choose an image file (or click Try an example) first.");
        }
        const res = await inspectAndStripImage(file);
        setUntagResult(res);
        return;
      }

      if (tool.id === "unscan") {
        if (!file) {
          throw new Error("Please choose an image containing a QR code first.");
        }
        const res = await decodeQrFromImage(file);
        setUnscanResult(res);
        return;
      }

      if (tool.id === "unpalette") {
        if (!file) {
          throw new Error("Please choose an image file (or click Try an example) first.");
        }
        const swatches = await extractPaletteFromImage(file, 6);
        setUnpaletteSwatches(swatches);
        return;
      }

      if (tool.id === "ungradient") {
        if (!imagePreviewUrl) {
          throw new Error("Please choose an image file (or click Try an example) first.");
        }
        setShowGradientPicker(true);
        return;
      }

      if (tool.id === "unbind") {
        if (!file) {
          throw new Error("Please select a PDF file (or click Try an example) first.");
        }
        const pages = await renderPdfToPages(file);
        if (pages.length === 0) {
          throw new Error("This PDF has zero pages.");
        }
        setPdfPages(pages);
        return;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleCopy() {
    if (!resultText) return;
    try {
      await navigator.clipboard.writeText(resultText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Could not copy to clipboard.");
    }
  }

  function handleDownloadText() {
    if (!resultText) return;
    const blob = new Blob([resultText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${tool.id}-result.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleDownloadSinglePage(page: UnbindPage) {
    const a = document.createElement("a");
    a.href = page.dataUrl;
    const base = file?.name.replace(/\.pdf$/i, "") || "document";
    a.download = `${base}-page-${page.pageNumber}.png`;
    a.click();
  }

  async function handleDownloadAllPagesZip() {
    if (pdfPages.length === 0) return;
    setZipLoading(true);
    try {
      const base = file?.name.replace(/\.pdf$/i, "") || "unbind";
      const zipBlob = await buildPagesZip(pdfPages, base);
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${base}-pages.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not build ZIP archive.");
    } finally {
      setZipLoading(false);
    }
  }

  const acceptAttr =
    tool.inputType === "image" || tool.inputType === "text-or-image"
      ? "image/*"
      : tool.inputType === "pdf"
        ? "application/pdf,.pdf"
        : tool.inputType === "audio"
          ? "audio/*"
          : undefined;

  const headerBarColor =
    tool.engine === "browser" ? "bg-[#d9ff5b]" : "bg-[#b8a1ff]";

  return (
    <div className="nb-grid-white min-h-[75vh] py-8 sm:py-10">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        {/* Top Back Bar */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/"
            className="nb-btn bg-white px-3.5 py-2 text-xs text-black"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2.75} />
            <span>All 40 tools</span>
          </Link>
          <span className="border-2 border-black bg-[#ffd23f] px-3 py-1 text-xs font-black uppercase tracking-wider text-black">
            {tool.category}
          </span>
        </div>

        {/* Tool Header Window */}
        <div className="nb-card">
          <div
            className={`flex flex-wrap items-center justify-between gap-2 border-b-[3px] border-black px-4 py-2.5 ${headerBarColor}`}
          >
            <div className="flex items-center gap-2">
              <span className="flex gap-1.5">
                <i className="h-3 w-3 rounded-full border-2 border-black bg-white" />
                <i className="h-3 w-3 rounded-full border-2 border-black bg-white" />
              </span>
              <span className="font-mono text-xs font-black uppercase text-black">
                /{tool.id}
              </span>
            </div>

            <div className="inline-flex items-center gap-1.5 border-2 border-black bg-white px-2.5 py-0.5 text-[11px] font-black uppercase text-black">
              {tool.engine === "browser" ? (
                <>
                  <HardDrive className="h-3 w-3" />
                  <span>Browser only (no AI)</span>
                </>
              ) : (
                <>
                  <Cpu className="h-3 w-3" />
                  <span>Sends input to AI</span>
                </>
              )}
            </div>
          </div>

          <div className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <span className="inline-grid h-12 w-12 shrink-0 place-items-center border-[3px] border-black bg-[#ffd23f] text-black shadow-[4px_4px_0_#000]">
                  <ToolIcon name={tool.icon} className="h-6 w-6" strokeWidth={2.5} />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-3xl font-black uppercase tracking-[-0.04em] text-black">
                      {tool.name}
                    </h1>
                    {isComingSoon && (
                      <span className="border-2 border-black bg-[#ff90e8] px-2 py-0.5 text-xs font-black uppercase">
                        Coming soon
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm font-semibold text-black/80">
                    {tool.description}
                  </p>
                </div>
              </div>

              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={CATEGORY_3D_ART[tool.category]}
                alt={tool.category}
                className="hidden h-14 w-14 sm:block object-contain drop-shadow-[4px_5px_0_#000]"
              />
            </div>

            <div className="mt-5 flex items-start gap-2.5 border-[3px] border-black bg-[#fafaf8] px-3.5 py-2.5 text-xs font-semibold text-black">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-black" strokeWidth={2.5} />
              <div className="space-y-1">
                <p>
                  {tool.engine === "ai"
                    ? "This AI tool sends your input to Google Gemini via /api/undo. Do not upload sensitive personal secrets."
                    : "This tool runs locally in your browser. Files and numbers never leave your device."}
                </p>
                {tool.disclaimer && (
                  <p className="font-black text-black">{tool.disclaimer}</p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Input Window */}
        <div className="nb-card mt-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-[3px] border-black bg-[#fafaf8] px-4 py-2.5">
            <h2 className="text-xs font-black uppercase tracking-wider text-black">
              Input
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTryExample}
                disabled={loadingExample}
                className="nb-btn bg-[#ffd23f] px-3 py-1.5 text-xs text-black"
              >
                {loadingExample ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                <span>Try an example</span>
              </button>
              <button
                type="button"
                onClick={handleStartOver}
                className="nb-btn bg-white px-3 py-1.5 text-xs text-black"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Start over</span>
              </button>
            </div>
          </div>

          <div className="p-5 sm:p-6">
            {(tool.inputType === "text" || tool.inputType === "text-or-image") && (
              <div>
                <label htmlFor="tool-text-input" className="sr-only">
                  Text input
                </label>
                <textarea
                  id="tool-text-input"
                  rows={6}
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder={tool.inputPlaceholder ?? "Paste or type your input here..."}
                  className="nb-input w-full p-3.5 text-sm font-semibold text-black placeholder:text-black/45"
                />
              </div>
            )}

            {(tool.inputType === "image" ||
              tool.inputType === "text-or-image" ||
              tool.inputType === "pdf" ||
              tool.inputType === "audio") && (
              <div className={tool.inputType === "text-or-image" ? "mt-4" : ""}>
                <label className="flex cursor-pointer flex-col items-center justify-center border-[3px] border-dashed border-black bg-[#fafaf8] px-4 py-7 text-center hover:bg-[#b8a1ff]/30 transition-colors">
                  <Upload className="h-6 w-6 text-black" strokeWidth={2.5} />
                  <span className="mt-2.5 text-sm font-black text-black">
                    {file
                      ? `${file.name} (${formatBytes(file.size)})`
                      : tool.inputType === "pdf"
                        ? "Choose a PDF file (max 8 MB)"
                        : tool.inputType === "audio"
                          ? "Choose an audio file (max 8 MB)"
                          : "Choose an image file (max 8 MB)"}
                  </span>
                  <span className="mt-1 text-xs font-bold uppercase text-black/60">
                    Click to browse from your device
                  </span>
                  <input
                    type="file"
                    accept={acceptAttr}
                    className="sr-only"
                    onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                  />
                </label>

                {imagePreviewUrl && !showGradientPicker && (
                  <div className="mt-4 border-[3px] border-black bg-[#fafaf8] p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imagePreviewUrl}
                      alt="Selected input preview"
                      className="mx-auto max-h-64 w-auto object-contain"
                    />
                  </div>
                )}

                {tool.acceptsExtraContext && (
                  <div className="mt-4">
                    <input
                      type="text"
                      value={extraContext}
                      onChange={(e) => setExtraContext(e.target.value)}
                      placeholder={tool.extraContextPlaceholder ?? "Optional extra context..."}
                      className="nb-input w-full px-3.5 py-2.5 text-sm font-semibold text-black placeholder:text-black/45"
                    />
                  </div>
                )}
              </div>
            )}

            {tool.inputType === "numbers-price" && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-black uppercase text-black">
                    Final selling price (incl. tax)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(e.target.value)}
                    placeholder="e.g. 118"
                    className="nb-input w-full px-3 py-2.5 font-mono text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-black uppercase text-black">
                    Tax %
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={taxPercent}
                    onChange={(e) => setTaxPercent(e.target.value)}
                    placeholder="e.g. 18"
                    className="nb-input w-full px-3 py-2.5 font-mono text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-black uppercase text-black">
                    Mode
                  </label>
                  <select
                    value={priceMode}
                    onChange={(e) => setPriceMode(e.target.value as "markup" | "margin")}
                    className="nb-input w-full px-3 py-2.5 text-sm font-bold"
                  >
                    <option value="markup">Markup % (on cost)</option>
                    <option value="margin">Margin % (on pre-tax price)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-black uppercase text-black">
                    {priceMode === "markup" ? "Markup %" : "Margin %"}
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={ratePercent}
                    onChange={(e) => setRatePercent(e.target.value)}
                    placeholder="e.g. 25"
                    className="nb-input w-full px-3 py-2.5 font-mono text-sm font-bold"
                  />
                </div>
              </div>
            )}

            {tool.inputType === "numbers-loan" && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-black uppercase text-black">
                    Loan amount
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={principal}
                    onChange={(e) => setPrincipal(e.target.value)}
                    placeholder="e.g. 100000"
                    className="nb-input w-full px-3 py-2.5 font-mono text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-black uppercase text-black">
                    Monthly EMI
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={emi}
                    onChange={(e) => setEmi(e.target.value)}
                    placeholder="e.g. 8884.88"
                    className="nb-input w-full px-3 py-2.5 font-mono text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-black uppercase text-black">
                    Term (months)
                  </label>
                  <input
                    type="number"
                    step="1"
                    value={months}
                    onChange={(e) => setMonths(e.target.value)}
                    placeholder="e.g. 12"
                    className="nb-input w-full px-3 py-2.5 font-mono text-sm font-bold"
                  />
                </div>
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleRun}
                disabled={isLoading || isComingSoon}
                className="nb-btn bg-[#d9ff5b] px-6 py-3 text-sm text-black"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Undoing...</span>
                  </>
                ) : isComingSoon ? (
                  <span>Coming soon</span>
                ) : (
                  <span>Undo it</span>
                )}
              </button>

              {isComingSoon && (
                <span className="text-xs font-bold text-black/65">
                  This tool is scheduled in an upcoming phase. No fake results will be shown.
                </span>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 border-[3px] border-black bg-[#ff90e8] px-4 py-3 text-sm font-extrabold text-black shadow-[4px_4px_0_#000]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2.5} />
                <span>{error}</span>
              </div>
            )}
          </div>
        </div>

        {/* Text / Markdown / Mermaid Output */}
        {resultText !== null && (
          <div className="nb-card mt-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-[3px] border-black bg-[#d9ff5b] px-4 py-2.5">
              <h2 className="text-xs font-black uppercase tracking-wider text-black">
                Result
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 border-2 border-black bg-white px-2.5 py-1 text-xs font-extrabold uppercase text-black shadow-[2px_2px_0_#000] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadText}
                  className="inline-flex items-center gap-1 border-2 border-black bg-white px-2.5 py-1 text-xs font-extrabold uppercase text-black shadow-[2px_2px_0_#000] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download</span>
                </button>
              </div>
            </div>

            <div className="p-5 sm:p-6">
              <ResultRenderer
                tool={tool}
                text={resultText}
                openFoodFacts={openFoodFacts}
              />
            </div>
          </div>
        )}

        {/* Unprice Output */}
        {unpriceResult && (
          <div className="nb-card mt-6">
            <div className="border-b-[3px] border-black bg-[#d9ff5b] px-4 py-2.5">
              <h2 className="text-xs font-black uppercase tracking-wider text-black">
                Cost Breakdown
              </h2>
            </div>
            <div className="p-5 sm:p-6">
              <UnpriceOutput result={unpriceResult} />
            </div>
          </div>
        )}

        {/* Unloan Output */}
        {unloanResult && (
          <div className="nb-card mt-6">
            <div className="border-b-[3px] border-black bg-[#d9ff5b] px-4 py-2.5">
              <h2 className="text-xs font-black uppercase tracking-wider text-black">
                Loan Rate &amp; Interest
              </h2>
            </div>
            <div className="p-5 sm:p-6">
              <UnloanOutput result={unloanResult} />
            </div>
          </div>
        )}

        {/* Unspeed Output */}
        {tool.id === "unspeed" && decodedAudioBuffer && (
          <div className="nb-card mt-6">
            <div className="border-b-[3px] border-black bg-[#d9ff5b] px-4 py-2.5">
              <h2 className="text-xs font-black uppercase tracking-wider text-black">
                Adjust Speed &amp; Export WAV
              </h2>
            </div>
            <div className="p-5 sm:p-6">
              <UnspeedOutput
                audioBuffer={decodedAudioBuffer}
                fileName={file?.name || "audio"}
              />
            </div>
          </div>
        )}

        {/* Untone Output */}
        {tool.id === "untone" && untoneResult && decodedAudioBuffer && (
          <div className="nb-card mt-6">
            <div className="border-b-[3px] border-black bg-[#d9ff5b] px-4 py-2.5">
              <h2 className="text-xs font-black uppercase tracking-wider text-black">
                Detected Tone
              </h2>
            </div>
            <div className="p-5 sm:p-6">
              <UntoneOutput result={untoneResult} audioBuffer={decodedAudioBuffer} />
            </div>
          </div>
        )}

        {/* Untag Output */}
        {tool.id === "untag" && untagResult && (
          <div className="nb-card mt-6">
            <div className="border-b-[3px] border-black bg-[#d9ff5b] px-4 py-2.5">
              <h2 className="text-xs font-black uppercase tracking-wider text-black">
                Image Metadata &amp; Clean Copy
              </h2>
            </div>
            <div className="p-5 sm:p-6">
              <UntagOutput
                result={untagResult}
                originalName={file?.name || "image"}
              />
            </div>
          </div>
        )}

        {/* Unscan Output */}
        {tool.id === "unscan" && unscanResult && (
          <div className="nb-card mt-6">
            <div className="border-b-[3px] border-black bg-[#d9ff5b] px-4 py-2.5">
              <h2 className="text-xs font-black uppercase tracking-wider text-black">
                QR Code Result
              </h2>
            </div>
            <div className="p-5 sm:p-6">
              <UnscanOutput result={unscanResult} />
            </div>
          </div>
        )}

        {/* Unpalette Output */}
        {tool.id === "unpalette" && unpaletteSwatches.length > 0 && (
          <div className="nb-card mt-6">
            <div className="border-b-[3px] border-black bg-[#d9ff5b] px-4 py-2.5">
              <h2 className="text-xs font-black uppercase tracking-wider text-black">
                Dominant Colour Palette
              </h2>
            </div>
            <div className="p-5 sm:p-6">
              <UnpaletteOutput swatches={unpaletteSwatches} />
            </div>
          </div>
        )}

        {/* Ungradient Output */}
        {tool.id === "ungradient" && showGradientPicker && imagePreviewUrl && (
          <div className="nb-card mt-6">
            <div className="border-b-[3px] border-black bg-[#d9ff5b] px-4 py-2.5">
              <h2 className="text-xs font-black uppercase tracking-wider text-black">
                CSS Gradient Generator
              </h2>
            </div>
            <div className="p-5 sm:p-6">
              <UngradientPicker imageUrl={imagePreviewUrl} />
            </div>
          </div>
        )}

        {/* Unbind PDF Pages Output */}
        {pdfPages.length > 0 && (
          <div className="nb-card mt-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b-[3px] border-black bg-[#d9ff5b] px-4 py-3">
              <div>
                <h2 className="text-xs font-black uppercase tracking-wider text-black">
                  Extracted Pages ({pdfPages.length})
                </h2>
                <p className="text-xs font-bold text-black/75">
                  Rendered locally in your browser as PNG images.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadAllPagesZip}
                disabled={zipLoading}
                className="nb-btn bg-white px-3.5 py-2 text-xs text-black"
              >
                {zipLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Archive className="h-3.5 w-3.5" />
                )}
                <span>Download all as ZIP</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3 sm:p-6">
              {pdfPages.map((page) => (
                <div
                  key={page.pageNumber}
                  className="flex flex-col justify-between border-[3px] border-black bg-[#fafaf8] p-3 shadow-[4px_4px_0_#000]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={page.dataUrl}
                    alt={`Page ${page.pageNumber}`}
                    className="w-full border-2 border-black bg-white object-contain"
                  />
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-black uppercase text-black">
                        Page {page.pageNumber}
                      </p>
                      <p className="font-mono text-[11px] font-bold text-black/65">
                        {page.width} × {page.height}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDownloadSinglePage(page)}
                      className="nb-btn bg-white px-2.5 py-1 text-xs text-black"
                    >
                      <Download className="h-3 w-3" />
                      <span>PNG</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
