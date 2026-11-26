/**
 * Client-side PDF text extraction with pdf.js. Nothing leaves the device.
 * Text items are regrouped into lines by their vertical position, and large horizontal gaps are
 * kept as double spaces so numbered questions ("12   What…") stay recognisable.
 */
export async function extractPdfText(file: File, onProgress?: (page: number, total: number) => void): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  if (!pdfjs.GlobalWorkerOptions.workerPort) {
    const { default: PdfWorker } = await import('pdfjs-dist/build/pdf.worker.min.mjs?worker&inline');
    pdfjs.GlobalWorkerOptions.workerPort = new PdfWorker();
  }
  const data = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjs.getDocument({ data }).promise;
  const pages: string[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    onProgress?.(p, doc.numPages);
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    type Item = { str: string; x: number; y: number; w: number; h: number };
    const items: Item[] = [];
    for (const it of content.items) {
      if (!('str' in it) || !it.str.trim()) continue;
      items.push({ str: it.str, x: it.transform[4], y: it.transform[5], w: it.width, h: Math.abs(it.transform[3]) || it.height });
    }
    // GL papers print question numbers in a large font beside the question. Their baseline sits lower
    // than the first line of the question, so snap each big number onto the top line it spans.
    const heights = items.map((i) => i.h).sort((a, b) => a - b);
    const median = heights[Math.floor(heights.length / 2)] ?? 12;
    for (const it of items) {
      if (it.h < median * 1.6 || !/^\d{1,3}\.?$/.test(it.str.trim())) continue;
      const spanned = items.filter((o) => o !== it && o.h < median * 1.6 && o.x > it.x && o.y >= it.y - 2 && o.y <= it.y + it.h);
      if (spanned.length) it.y = Math.max(...spanned.map((o) => o.y));
    }
    items.sort((a, b) => b.y - a.y || a.x - b.x);
    const lines: Item[][] = [];
    for (const it of items) {
      const line = lines.find((l) => Math.abs(l[0].y - it.y) < 3);
      if (line) line.push(it);
      else lines.push([it]);
    }
    const text = lines
      .sort((a, b) => b[0].y - a[0].y)
      .map((l) => {
        l.sort((a, b) => a.x - b.x);
        let out = '';
        let end = -Infinity;
        for (const it of l) {
          const gap = it.x - end;
          if (out) out += gap > 12 ? '   ' : gap > 1.5 ? ' ' : '';
          out += it.str;
          end = it.x + it.w;
        }
        return out;
      })
      .join('\n');
    pages.push(text);
  }
  return pages.join('\n');
}
