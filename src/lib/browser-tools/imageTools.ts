export interface MetadataEntry {
  key: string;
  value: string;
}

export interface UntagResult {
  entries: MetadataEntry[];
  width: number;
  height: number;
  cleanDataUrl: string;
  cleanBlob: Blob;
  originalSize: number;
  cleanSize: number;
}

export async function inspectAndStripImage(file: File): Promise<UntagResult> {
  const exifr = await import("exifr");
  let parsed: Record<string, unknown> | undefined;
  try {
    parsed = (await exifr.parse(file, {
      tiff: true,
      exif: true,
      gps: true,
      iptc: true,
      xmp: true,
    })) as Record<string, unknown> | undefined;
  } catch {
    parsed = undefined;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image."));
      el.src = objectUrl;
    });

    const width = img.naturalWidth;
    const height = img.naturalHeight;

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not create canvas context.");
    ctx.drawImage(img, 0, 0);

    const outputMime =
      file.type === "image/jpeg" || file.type === "image/jpg"
        ? "image/jpeg"
        : "image/png";

    const cleanBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Failed to re-encode clean image."))),
        outputMime,
        0.92
      );
    });

    const cleanDataUrl = canvas.toDataURL(outputMime, 0.92);

    const entries: MetadataEntry[] = [
      { key: "File Name", value: file.name },
      { key: "MIME Type", value: file.type || "unknown" },
      { key: "Dimensions", value: `${width} × ${height} px` },
    ];

    if (parsed && typeof parsed === "object") {
      for (const [k, v] of Object.entries(parsed)) {
        if (v === undefined || v === null) continue;
        if (v instanceof Uint8Array || ArrayBuffer.isView(v)) continue;
        const formatted =
          v instanceof Date
            ? v.toISOString()
            : typeof v === "object"
              ? JSON.stringify(v)
              : String(v);
        if (formatted.length > 0 && formatted.length <= 240) {
          entries.push({ key: k, value: formatted });
        }
      }
    }

    return {
      entries,
      width,
      height,
      cleanDataUrl,
      cleanBlob,
      originalSize: file.size,
      cleanSize: cleanBlob.size,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export interface QrScanResult {
  found: boolean;
  data: string;
  isHttpUrl: boolean;
  hostname?: string;
  protocol?: string;
}

export async function decodeQrFromImage(file: File): Promise<QrScanResult> {
  const jsQR = (await import("jsqr")).default;
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image."));
      el.src = objectUrl;
    });

    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not initialize canvas.");
    ctx.drawImage(img, 0, 0);

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: "attemptBoth",
    });

    if (!decoded) {
      return {
        found: false,
        data: "",
        isHttpUrl: false,
      };
    }

    let isHttpUrl = false;
    let hostname: string | undefined;
    let protocol: string | undefined;
    try {
      const parsed = new URL(decoded.data);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        isHttpUrl = true;
        hostname = parsed.hostname;
        protocol = parsed.protocol;
      }
    } catch {
      // Not a URL, plain text
    }

    return {
      found: true,
      data: decoded.data,
      isHttpUrl,
      hostname,
      protocol,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export interface PaletteSwatch {
  hex: string;
  rgb: [number, number, number];
  percent: number;
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    "#" +
    [r, g, b]
      .map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

export async function extractPaletteFromImage(
  file: File,
  k = 6
): Promise<PaletteSwatch[]> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image."));
      el.src = objectUrl;
    });

    const maxDim = 120;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not initialize canvas.");
    ctx.drawImage(img, 0, 0, w, h);

    const { data } = ctx.getImageData(0, 0, w, h);
    const pixels: Array<[number, number, number]> = [];
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 128) continue; // skip transparent
      pixels.push([data[i], data[i + 1], data[i + 2]]);
    }

    if (pixels.length === 0) {
      throw new Error("Image has no opaque pixels to sample.");
    }

    // Deterministic k-means++ style initialization (even stride)
    const clusterCount = Math.min(k, pixels.length);
    const centroids: Array<[number, number, number]> = [];
    for (let i = 0; i < clusterCount; i++) {
      const idx = Math.floor((i * pixels.length) / clusterCount);
      centroids.push([...pixels[idx]]);
    }

    const assignments = new Int32Array(pixels.length);
    for (let iter = 0; iter < 10; iter++) {
      const sums = Array.from({ length: clusterCount }, () => [0, 0, 0, 0]);
      for (let p = 0; p < pixels.length; p++) {
        const [r, g, b] = pixels[p];
        let bestIdx = 0;
        let bestDist = Infinity;
        for (let c = 0; c < clusterCount; c++) {
          const dr = r - centroids[c][0];
          const dg = g - centroids[c][1];
          const db = b - centroids[c][2];
          const dist = dr * dr + dg * dg + db * db;
          if (dist < bestDist) {
            bestDist = dist;
            bestIdx = c;
          }
        }
        assignments[p] = bestIdx;
        sums[bestIdx][0] += r;
        sums[bestIdx][1] += g;
        sums[bestIdx][2] += b;
        sums[bestIdx][3] += 1;
      }

      for (let c = 0; c < clusterCount; c++) {
        const count = sums[c][3];
        if (count > 0) {
          centroids[c] = [
            sums[c][0] / count,
            sums[c][1] / count,
            sums[c][2] / count,
          ];
        }
      }
    }

    const counts = new Array(clusterCount).fill(0);
    for (let p = 0; p < pixels.length; p++) {
      counts[assignments[p]] += 1;
    }

    // Merge identical rounded hex colors
    const merged = new Map<string, { rgb: [number, number, number]; count: number }>();
    for (let c = 0; c < clusterCount; c++) {
      if (counts[c] === 0) continue;
      const rgb: [number, number, number] = [
        Math.round(centroids[c][0]),
        Math.round(centroids[c][1]),
        Math.round(centroids[c][2]),
      ];
      const hex = rgbToHex(rgb[0], rgb[1], rgb[2]);
      const prev = merged.get(hex);
      if (prev) {
        prev.count += counts[c];
      } else {
        merged.set(hex, { rgb, count: counts[c] });
      }
    }

    return Array.from(merged.entries())
      .map(([hex, item]) => ({
        hex,
        rgb: item.rgb,
        percent: Math.round((item.count / pixels.length) * 1000) / 10,
      }))
      .sort((a, b) => b.percent - a.percent);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function withDecodedImage<T>(
  file: File,
  fn: (img: HTMLImageElement) => Promise<T> | T
): Promise<T> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image."));
      el.src = objectUrl;
    });
    return await fn(img);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function applyUnsharpMask(
  imageData: ImageData,
  amount = 0.55
): ImageData {
  const { width, height, data } = imageData;
  const out = new Uint8ClampedArray(data);
  const idx = (x: number, y: number) => (y * width + x) * 4;

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = idx(x, y);
      for (let c = 0; c < 3; c++) {
        const blur =
          (data[idx(x - 1, y - 1) + c] +
            data[idx(x, y - 1) + c] * 2 +
            data[idx(x + 1, y - 1) + c] +
            data[idx(x - 1, y) + c] * 2 +
            data[i + c] * 4 +
            data[idx(x + 1, y) + c] * 2 +
            data[idx(x - 1, y + 1) + c] +
            data[idx(x, y + 1) + c] * 2 +
            data[idx(x + 1, y + 1) + c]) /
          16;
        const sharpened = data[i + c] + amount * (data[i + c] - blur);
        out[i + c] = Math.max(0, Math.min(255, Math.round(sharpened)));
      }
      out[i + 3] = data[i + 3];
    }
  }
  return new ImageData(out, width, height);
}

async function canvasToPngResult(
  canvas: HTMLCanvasElement,
  originalWidth: number,
  originalHeight: number,
  note: string
): Promise<ProcessedImageResult> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Failed to encode PNG."))),
      "image/png"
    );
  });
  return {
    dataUrl: canvas.toDataURL("image/png"),
    blob,
    originalWidth,
    originalHeight,
    outputWidth: canvas.width,
    outputHeight: canvas.height,
    note,
  };
}

export interface ProcessedImageResult {
  dataUrl: string;
  blob: Blob;
  originalWidth: number;
  originalHeight: number;
  outputWidth: number;
  outputHeight: number;
  note: string;
}

export async function upscaleAndSharpenImage(
  file: File,
  factor: 2 | 4 = 2
): Promise<ProcessedImageResult> {
  return withDecodedImage(file, async (img) => {
    const origW = img.naturalWidth;
    const origH = img.naturalHeight;
    const maxEdge = 3200;
    const clampedFactor =
      Math.max(origW, origH) * factor > maxEdge
        ? Math.max(1.25, maxEdge / Math.max(origW, origH))
        : factor;

    const targetW = Math.round(origW * clampedFactor);
    const targetH = Math.round(origH * clampedFactor);

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not initialize canvas.");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const id = ctx.getImageData(0, 0, targetW, targetH);
    const sharp = applyUnsharpMask(id, 0.65);
    ctx.putImageData(sharp, 0, 0);

    return canvasToPngResult(
      canvas,
      origW,
      origH,
      `Upscaled ${origW}×${origH} → ${targetW}×${targetH} with high-quality resampling + unsharp mask.`
    );
  });
}

function percentileBounds(channelHist: Uint32Array, totalPixels: number): [number, number] {
  const lowCut = Math.floor(totalPixels * 0.01);
  const highCut = Math.floor(totalPixels * 0.99);
  let acc = 0;
  let low = 0;
  let high = 255;
  for (let v = 0; v < 256; v++) {
    acc += channelHist[v];
    if (acc >= lowCut) {
      low = v;
      break;
    }
  }
  acc = 0;
  for (let v = 0; v < 256; v++) {
    acc += channelHist[v];
    if (acc >= highCut) {
      high = v;
      break;
    }
  }
  if (high <= low + 4) return [0, 255];
  return [low, high];
}

export async function restoreFadedPhoto(file: File): Promise<ProcessedImageResult> {
  return withDecodedImage(file, async (img) => {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not initialize canvas.");
    ctx.drawImage(img, 0, 0);

    const id = ctx.getImageData(0, 0, w, h);
    const { data } = id;
    const n = w * h;

    const histR = new Uint32Array(256);
    const histG = new Uint32Array(256);
    const histB = new Uint32Array(256);
    for (let i = 0; i < data.length; i += 4) {
      histR[data[i]]++;
      histG[data[i + 1]]++;
      histB[data[i + 2]]++;
    }

    const [rMin, rMax] = percentileBounds(histR, n);
    const [gMin, gMax] = percentileBounds(histG, n);
    const [bMin, bMax] = percentileBounds(histB, n);

    for (let i = 0; i < data.length; i += 4) {
      data[i] = Math.max(0, Math.min(255, Math.round(((data[i] - rMin) * 255) / (rMax - rMin))));
      data[i + 1] = Math.max(0, Math.min(255, Math.round(((data[i + 1] - gMin) * 255) / (gMax - gMin))));
      data[i + 2] = Math.max(0, Math.min(255, Math.round(((data[i + 2] - bMin) * 255) / (bMax - bMin))));
    }

    const sharpened = applyUnsharpMask(id, 0.35);
    ctx.putImageData(sharpened, 0, 0);

    return canvasToPngResult(
      canvas,
      w,
      h,
      "Applied per-channel auto-levels (1%–99% stretch) to restore faded contrast and colour casts, plus gentle sharpening."
    );
  });
}

export async function neutralizeFilter(file: File): Promise<ProcessedImageResult> {
  return withDecodedImage(file, async (img) => {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not initialize canvas.");
    ctx.drawImage(img, 0, 0);

    const id = ctx.getImageData(0, 0, w, h);
    const { data } = id;
    const n = w * h;

    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    for (let i = 0; i < data.length; i += 4) {
      sumR += data[i];
      sumG += data[i + 1];
      sumB += data[i + 2];
    }
    const avgR = sumR / n;
    const avgG = sumG / n;
    const avgB = sumB / n;
    const avgGray = (avgR + avgG + avgB) / 3;

    const scaleR = avgR > 1 ? Math.min(1.6, Math.max(0.6, avgGray / avgR)) : 1;
    const scaleG = avgG > 1 ? Math.min(1.6, Math.max(0.6, avgGray / avgG)) : 1;
    const scaleB = avgB > 1 ? Math.min(1.6, Math.max(0.6, avgGray / avgB)) : 1;

    const histL = new Uint32Array(256);
    for (let i = 0; i < data.length; i += 4) {
      const r = Math.min(255, Math.round(data[i] * scaleR));
      const g = Math.min(255, Math.round(data[i + 1] * scaleG));
      const b = Math.min(255, Math.round(data[i + 2] * scaleB));
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      const luma = Math.min(255, Math.round(0.299 * r + 0.587 * g + 0.114 * b));
      histL[luma]++;
    }

    const [lMin, lMax] = percentileBounds(histL, n);
    for (let i = 0; i < data.length; i += 4) {
      for (let c = 0; c < 3; c++) {
        data[i + c] = Math.max(
          0,
          Math.min(255, Math.round(((data[i + c] - lMin) * 255) / (lMax - lMin)))
        );
      }
    }

    ctx.putImageData(id, 0, 0);
    return canvasToPngResult(
      canvas,
      w,
      h,
      "Best estimate: Applied Gray-World colour balance and luminance normalization to neutralize heavy tint/contrast filters."
    );
  });
}

export interface ElaForensicsResult {
  elaDataUrl: string;
  meanResidual: number;
  softwareTags: string[];
}

export async function computeErrorLevelAnalysis(file: File): Promise<ElaForensicsResult> {
  const exifr = await import("exifr");
  const softwareTags: string[] = [];
  try {
    const meta = (await exifr.parse(file, {
      tiff: true,
      exif: true,
      xmp: true,
      iptc: true,
    })) as Record<string, unknown> | undefined;
    if (meta) {
      for (const key of ["Software", "CreatorTool", "HistorySoftwareAgent", "Make", "Model"]) {
        const v = meta[key];
        if (typeof v === "string" && v.trim()) {
          softwareTags.push(`${key}: ${v.trim()}`);
        }
      }
    }
  } catch {
    // ignore metadata errors
  }

  return withDecodedImage(file, async (img) => {
    const maxDim = 900;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));

    const origCanvas = document.createElement("canvas");
    origCanvas.width = w;
    origCanvas.height = h;
    const oCtx = origCanvas.getContext("2d");
    if (!oCtx) throw new Error("Could not initialize ELA canvas.");
    oCtx.drawImage(img, 0, 0, w, h);
    const origData = oCtx.getImageData(0, 0, w, h).data;

    const reencodedUrl = origCanvas.toDataURL("image/jpeg", 0.9);
    const reImg = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode ELA comparison frame."));
      el.src = reencodedUrl;
    });

    const elaCanvas = document.createElement("canvas");
    elaCanvas.width = w;
    elaCanvas.height = h;
    const eCtx = elaCanvas.getContext("2d");
    if (!eCtx) throw new Error("Could not initialize ELA output canvas.");
    eCtx.drawImage(reImg, 0, 0, w, h);
    const recompData = eCtx.getImageData(0, 0, w, h).data;

    const out = eCtx.createImageData(w, h);
    let totalDiff = 0;
    const amp = 12;
    for (let i = 0; i < origData.length; i += 4) {
      const dr = Math.abs(origData[i] - recompData[i]);
      const dg = Math.abs(origData[i + 1] - recompData[i + 1]);
      const db = Math.abs(origData[i + 2] - recompData[i + 2]);
      totalDiff += (dr + dg + db) / 3;
      out.data[i] = Math.min(255, dr * amp);
      out.data[i + 1] = Math.min(255, dg * amp);
      out.data[i + 2] = Math.min(255, db * amp);
      out.data[i + 3] = 255;
    }
    eCtx.putImageData(out, 0, 0);

    return {
      elaDataUrl: elaCanvas.toDataURL("image/png"),
      meanResidual: Math.round((totalDiff / (w * h)) * 100) / 100,
      softwareTags,
    };
  });
}
