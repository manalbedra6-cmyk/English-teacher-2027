import { photoToJpeg } from './files';

const MAX_PAGES = 12;
export const ACCEPT = 'image/*,.pdf,.docx,.txt';

async function pdfPages(file: File): Promise<Array<{ photo: string }>> {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), wasmUrl: '/pdfjs-wasm/' });
  const doc = await task.promise;
  try {
    if (doc.numPages > MAX_PAGES) {
      throw new Error(`هذا الملف فيه ${doc.numPages} صفحة. الحد ${MAX_PAGES} صفحة، فقسّمه أولًا.`);
    }
    const out: Array<{ photo: string }> = [];
    for (let n = 1; n <= doc.numPages; n += 1) {
      const page = await doc.getPage(n);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: 1200 / base.width });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      await page.render({ canvas, viewport }).promise;
      out.push({ photo: canvas.toDataURL('image/jpeg', 0.8).split(',')[1] });
    }
    return out;
  } finally {
    void task.destroy();
  }
}

/** ملف Word هو ملف zip. نقرأ منه نص المستند فقط. */
async function docxText(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const v = new DataView(buf);
  let end = buf.byteLength - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end -= 1;
  if (end < 0) throw new Error('ملف Word غير صالح.');
  let p = v.getUint32(end + 16, true);
  for (let i = v.getUint16(end + 10, true); i > 0; i -= 1) {
    const nameLen = v.getUint16(p + 28, true);
    if (new TextDecoder().decode(new Uint8Array(buf, p + 46, nameLen)) === 'word/document.xml') {
      const at = v.getUint32(p + 42, true);
      const start = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true);
      const data = new Blob([new Uint8Array(buf, start, v.getUint32(p + 20, true))]);
      const xml =
        v.getUint16(p + 10, true) === 0
          ? await data.text()
          : await new Response(data.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      const doc = new DOMParser().parseFromString(xml, 'application/xml');
      return [...doc.getElementsByTagName('w:p')]
        .map((para) => [...para.getElementsByTagName('w:t')].map((t) => t.textContent).join(''))
        .join('\n')
        .trim();
    }
    p += 46 + nameLen + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  throw new Error('ملف Word غير صالح.');
}

export async function importPages(file: File): Promise<Array<{ photo?: string; text?: string }>> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.pdf')) return pdfPages(file);
  if (name.endsWith('.docx') || name.endsWith('.txt')) {
    const text = name.endsWith('.txt') ? await file.text() : await docxText(file);
    if (!text.trim()) throw new Error('لا يوجد نص في هذا الملف. إن كان فيه صور فأضفها كصور.');
    return [{ text: text.slice(0, 12000) }];
  }
  if (file.type.startsWith('image/')) {
    try {
      return [{ photo: await photoToJpeg(file, 1500) }];
    } catch {
      throw new Error('تعذّر فتح هذه الصورة. جرّب JPG أو PNG.');
    }
  }
  throw new Error('هذا النوع غير مدعوم. أضف صورة أو PDF أو Word أو نصًا.');
}
