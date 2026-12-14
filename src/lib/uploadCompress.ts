import { audioBufferToWavBlob } from "@/lib/browser-tools/audio";

const SAFE_VERCEL_UPLOAD_BYTES = 3.5 * 1024 * 1024; // stay safely below Vercel's 4.5 MB limit

export async function prepareImageForAiUpload(file: File): Promise<File> {
  if (file.size <= SAFE_VERCEL_UPLOAD_BYTES) {
    return file;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image for upload."));
      el.src = objectUrl;
    });

    let maxEdge = 2048;
    let quality = 0.85;

    for (let attempt = 0; attempt < 4; attempt++) {
      const scale = Math.min(
        1,
        maxEdge / Math.max(img.naturalWidth, img.naturalHeight)
      );
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));

      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not create canvas context.");
      ctx.drawImage(img, 0, 0, w, h);

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("Failed to compress image."))),
          "image/jpeg",
          quality
        );
      });

      if (blob.size <= SAFE_VERCEL_UPLOAD_BYTES || attempt === 3) {
        const cleanName = file.name.replace(/\.[^.]+$/, "") + ".jpg";
        return new File([blob], cleanName, { type: "image/jpeg" });
      }

      maxEdge = Math.round(maxEdge * 0.75);
      quality = Math.max(0.6, quality - 0.1);
    }

    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function prepareAudioForAiUpload(file: File): Promise<File> {
  if (file.size <= SAFE_VERCEL_UPLOAD_BYTES) {
    return file;
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const rawBuf = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(rawBuf);

    // Resample to 16 kHz mono WAV (optimal for Whisper and ~4-6x smaller than 48 kHz stereo)
    const targetSr = 16000;
    const outLen = Math.max(1, Math.floor(decoded.duration * targetSr));
    const offline = new OfflineAudioContext(1, outLen, targetSr);
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination);
    src.start(0);
    const mono16k = await offline.startRendering();
    const wavBlob = audioBufferToWavBlob(mono16k);

    if (wavBlob.size > 4.2 * 1024 * 1024) {
      throw new Error(
        "Audio clip is too long for serverless AI transcription (> 4.2 MB even after 16 kHz mono conversion). Try a shorter clip under ~2 minutes."
      );
    }

    const cleanName = file.name.replace(/\.[^.]+$/, "") + "-16k.wav";
    return new File([wavBlob], cleanName, { type: "audio/wav" });
  } finally {
    await ctx.close();
  }
}
