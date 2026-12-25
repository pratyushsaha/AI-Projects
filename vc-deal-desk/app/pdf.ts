/** Turns a PDF into slide text and pictures inside the browser, so the file itself is never uploaded. */
const MOST_SLIDES = 30;
/** Vercel refuses requests above 4.5 MB. */
const PICTURE_BUDGET = 3_400_000;

export async function readPdf(data: ArrayBuffer): Promise<{ slides: string[]; pictures: string[] }> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  const task = pdfjs.getDocument({ data });
  const pdf = await task.promise;
  try {
    const count = Math.min(pdf.numPages, MOST_SLIDES);
    const slides: string[] = [];
    const pictures: string[] = [];
    const room = PICTURE_BUDGET / count;
    for (let n = 1; n <= count; n++) {
      const page = await pdf.getPage(n);
      const { items } = await page.getTextContent();
      slides.push(items.map((i) => ("str" in i ? i.str + (i.hasEOL ? "\n" : " ") : "")).join("").replace(/[ \t]+/g, " ").trim().slice(0, 8_000));
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: 1100 / Math.max(base.width, base.height) });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      await page.render({ canvas, viewport }).promise;
      let picture = canvas.toDataURL("image/jpeg", 0.8);
      for (const quality of [0.6, 0.4, 0.2]) if (picture.length > Math.min(room, 480_000)) picture = canvas.toDataURL("image/jpeg", quality);
      pictures.push(picture);
      page.cleanup();
    }
    return { slides, pictures };
  } finally {
    await task.destroy();
  }
}
