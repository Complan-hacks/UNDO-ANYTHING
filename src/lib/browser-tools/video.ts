export interface ExtractedVideoFrame {
  timestampSec: number;
  label: string;
  file: File;
  previewUrl: string;
}

function formatTimestamp(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

async function resolveVideoDuration(video: HTMLVideoElement): Promise<number> {
  if (Number.isFinite(video.duration) && video.duration > 0) {
    return video.duration;
  }

  // Browser-recorded WebM files often report duration === Infinity until seeked past the end
  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      video.removeEventListener("durationchange", onUpdate);
      video.removeEventListener("timeupdate", onUpdate);
      video.removeEventListener("seeked", onUpdate);
      resolve();
    };
    const onUpdate = () => {
      if (Number.isFinite(video.duration) && video.duration > 0) {
        finish();
      }
    };
    video.addEventListener("durationchange", onUpdate);
    video.addEventListener("timeupdate", onUpdate);
    video.addEventListener("seeked", onUpdate);
    setTimeout(finish, 1500);
    video.currentTime = 1e7;
  });

  if (Number.isFinite(video.duration) && video.duration > 0) {
    return video.duration;
  }
  return 1;
}

export async function extractVideoKeyframes(
  videoFile: File,
  maxFrames = 6
): Promise<ExtractedVideoFrame[]> {
  const videoUrl = URL.createObjectURL(videoFile);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () =>
        reject(new Error("Could not decode video file in this browser."));
      video.src = videoUrl;
    });

    const duration = await resolveVideoDuration(video);
    const width = video.videoWidth || 640;
    const height = video.videoHeight || 360;
    const scale = Math.min(1, 960 / Math.max(width, height));
    const outW = Math.max(1, Math.round(width * scale));
    const outH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not initialize canvas for video frame capture.");

    const count = Math.min(maxFrames, Math.max(2, Math.ceil(duration * 2)));
    const frames: ExtractedVideoFrame[] = [];

    for (let i = 0; i < count; i++) {
      const targetTime =
        count === 1
          ? 0
          : Math.min(
              Math.max(0, duration - 0.05),
              (i / (count - 1)) * Math.max(0.1, duration - 0.08)
            );

      await new Promise<void>((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          video.removeEventListener("seeked", finish);
          resolve();
        };
        video.addEventListener("seeked", finish);
        setTimeout(finish, 1500);
        video.currentTime = Math.max(0, targetTime);
      });

      ctx.drawImage(video, 0, 0, outW, outH);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("Failed to encode video frame."))),
          "image/jpeg",
          0.82
        );
      });

      const previewUrl = canvas.toDataURL("image/jpeg", 0.72);
      const frameFile = new File([blob], `frame-${i + 1}.jpg`, {
        type: "image/jpeg",
      });
      frames.push({
        timestampSec: Math.round(targetTime * 10) / 10,
        label: formatTimestamp(targetTime),
        file: frameFile,
        previewUrl,
      });
    }

    return frames;
  } finally {
    URL.revokeObjectURL(videoUrl);
  }
}
