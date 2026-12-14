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
