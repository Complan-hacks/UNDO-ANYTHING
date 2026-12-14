export async function urlToImageFile(
  url: string,
  filename: string
): Promise<File> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Could not load sample file (${res.status})`);
  }
  const blob = await res.blob();

  if (blob.type === "image/png" || blob.type === "image/jpeg" || blob.type === "image/webp") {
    return new File([blob], filename, { type: blob.type });
  }

  // Convert SVG or other browser-renderable image to PNG via Canvas
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode sample image."));
      el.src = objectUrl;
    });

    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth || 800;
    canvas.height = img.naturalHeight || 500;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Could not create canvas context.");
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Failed to encode PNG."))),
        "image/png"
      );
    });

    const pngName = filename.replace(/\.[^.]+$/, "") + ".png";
    return new File([pngBlob], pngName, { type: "image/png" });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
