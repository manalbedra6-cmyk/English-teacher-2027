import { useEffect, useRef, useState } from 'react';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.mjs?url';
import { Book } from '../utils/book';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

interface PdfPageProps {
  book: Book;
  page: number;
  onPageCount: (count: number) => void;
  /** صورة JPEG للصفحة (base64) تُرسل مع السؤال فقط. */
  onImage: (page: number, base64: string) => void;
}

export function PdfPage({ book, page, onPageCount, onImage }: PdfPageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [doc, setDoc] = useState<pdfjs.PDFDocumentProxy | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const callbacks = useRef({ onPageCount, onImage });
  callbacks.current = { onPageCount, onImage };

  useEffect(() => {
    let alive = true;
    let task: pdfjs.PDFDocumentLoadingTask | null = null;
    setDoc(null);
    setState('loading');
    void (async () => {
      try {
        task = pdfjs.getDocument({
          data: new Uint8Array(await book.file.arrayBuffer()),
          // لازم لعرض الصور الممسوحة (JPEG 2000) في الكتيّب
          wasmUrl: '/pdfjs-wasm/',
        });
        const loaded = await task.promise;
        if (!alive) return;
        callbacks.current.onPageCount(loaded.numPages);
        setDoc(loaded);
      } catch {
        if (alive) setState('error');
      }
    })();
    return () => {
      alive = false;
      void task?.destroy();
    };
  }, [book]);

  useEffect(() => {
    if (!doc || page < 1 || page > doc.numPages) return;
    let alive = true;
    let render: pdfjs.RenderTask | null = null;
    setState('loading');
    void (async () => {
      try {
        const pdfPage = await doc.getPage(page);
        const canvas = canvasRef.current;
        if (!alive || !canvas) return;
        const base = pdfPage.getViewport({ scale: 1 });
        const viewport = pdfPage.getViewport({ scale: 1200 / base.width });
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        render = pdfPage.render({ canvas, viewport });
        await render.promise;
        if (!alive) return;
        callbacks.current.onImage(page, canvas.toDataURL('image/jpeg', 0.8).split(',')[1]);
        setState('ready');
      } catch {
        if (alive) setState('error');
      }
    })();
    return () => {
      alive = false;
      render?.cancel();
    };
  }, [doc, page]);

  return (
    <div className="relative">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`صفحة ${page} من الكتاب`}
        className="w-full h-auto block bg-white"
      />
      {state !== 'ready' && (
        <p
          role="status"
          className="absolute inset-x-0 top-0 p-6 text-center text-lg text-[#555C5A] bg-white/85"
        >
          {state === 'error' ? 'تعذّر فتح هذه الصفحة. جرّب ملفًا آخر.' : 'نفتح الصفحة…'}
        </p>
      )}
    </div>
  );
}
