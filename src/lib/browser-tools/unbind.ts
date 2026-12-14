export interface UnbindPage {
  pageNumber: number;
  width: number;
  height: number;
  dataUrl: string;
  blob: Blob;
}

export async function renderPdfToPages(
  file: File | ArrayBuffer,
  scale = 1.5
): Promise<UnbindPage[]> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  const buffer = file instanceof File ? await file.arrayBuffer() : file;
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;

  const pages: UnbindPage[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Could not initialize 2D canvas context.");
    }
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);

    await page.render({
      canvasContext: ctx,
      viewport,
      canvas,
    }).promise;

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error(`Failed to encode page ${i}`))),
        "image/png"
      );
    });

    const dataUrl = canvas.toDataURL("image/png");
    pages.push({
      pageNumber: i,
      width: canvas.width,
      height: canvas.height,
      dataUrl,
      blob,
    });
  }

  return pages;
}

export async function buildPagesZip(pages: UnbindPage[], baseName = "unbind"): Promise<Blob> {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();

  for (const p of pages) {
    const padded = String(p.pageNumber).padStart(3, "0");
    zip.file(`${baseName}-page-${padded}.png`, p.blob);
  }

  return zip.generateAsync({ type: "blob" });
}
