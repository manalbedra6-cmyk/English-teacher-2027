import { PointerEvent, useEffect, useRef, useState } from 'react';
import { Eraser, Send } from 'lucide-react';

const W = 1000;
const H = 360;
/** السطور الأربعة: أعلى الحرف الطويل، وسط الحرف، سطر الكتابة، أسفل الحرف النازل. */
const LINES = [60, 145, 230, 315];
const BASELINE = 230;
const X_HEIGHT = 85;

function drawLines(ctx: CanvasRenderingContext2D) {
  ctx.lineWidth = 2;
  LINES.forEach((y) => {
    ctx.strokeStyle = y === BASELINE ? '#D9910A' : '#C7CCC8';
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  });
}

interface WritingPadProps {
  model: string;
  disabled: boolean;
  onSubmit: (jpegBase64: string) => void;
}

/** لوح يكتب عليه التلميذ بإصبعه أو بالفأرة، مع نموذج باهت يتتبّعه. */
export function WritingPad({ model, disabled, onSubmit }: WritingPadProps) {
  const guideRef = useRef<HTMLCanvasElement>(null);
  const inkRef = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [showModel, setShowModel] = useState(true);
  const [hasInk, setHasInk] = useState(false);

  const clear = () => {
    inkRef.current?.getContext('2d')?.clearRect(0, 0, W, H);
    setHasInk(false);
  };

  useEffect(clear, [model]);

  useEffect(() => {
    let alive = true;
    const family = getComputedStyle(document.documentElement).getPropertyValue('--font-hand');
    const paint = () => {
      const ctx = guideRef.current?.getContext('2d');
      if (!alive || !ctx) return;
      ctx.clearRect(0, 0, W, H);
      drawLines(ctx);
      if (!showModel) return;
      // نضبط الحجم ليقف الحرف بين السطرين الأوسطين تمامًا.
      ctx.font = `100px ${family}`;
      let size = (100 * X_HEIGHT) / ctx.measureText('x').actualBoundingBoxAscent;
      ctx.font = `${size}px ${family}`;
      const width = ctx.measureText(model).width;
      if (width > W - 60) size *= (W - 60) / width;
      ctx.font = `${size}px ${family}`;
      ctx.fillStyle = 'rgba(45,115,107,0.25)';
      ctx.textAlign = 'center';
      ctx.direction = 'ltr';
      ctx.fillText(model, W / 2, BASELINE);
    };
    paint();
    document.fonts.load(`100px ${family}`, model).then(paint, () => undefined);
    return () => {
      alive = false;
    };
  }, [model, showModel]);

  const point = (e: PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };

  const stroke = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const ctx = inkRef.current!.getContext('2d')!;
    ctx.strokeStyle = '#1B1F1E';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  };

  const submit = () => {
    // نرسل السطور وكتابة التلميذ فقط، دون النموذج الباهت، حتى يُقيَّم خطه هو.
    const out = document.createElement('canvas');
    out.width = W;
    out.height = H;
    const ctx = out.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, W, H);
    drawLines(ctx);
    ctx.drawImage(inkRef.current!, 0, 0);
    onSubmit(out.toDataURL('image/jpeg', 0.85).split(',')[1]);
  };

  const btn =
    'min-h-14 px-5 text-lg font-bold rounded-2xl inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed';

  return (
    <div className="space-y-3">
      <div
        className="relative w-full bg-white border-2 border-[#E3E6DF] rounded-2xl overflow-hidden"
        style={{ aspectRatio: `${W} / ${H}` }}
      >
        <canvas ref={guideRef} width={W} height={H} aria-hidden="true" className="absolute inset-0 w-full h-full" />
        <canvas
          ref={inkRef}
          width={W}
          height={H}
          role="img"
          aria-label={`لوح لكتابة ${model}`}
          className="absolute inset-0 w-full h-full touch-none cursor-crosshair"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            const p = point(e);
            last.current = p;
            stroke(p, p);
            setHasInk(true);
          }}
          onPointerMove={(e) => {
            if (!last.current) return;
            const p = point(e);
            stroke(last.current, p);
            last.current = p;
          }}
          onPointerUp={() => (last.current = null)}
          onPointerCancel={() => (last.current = null)}
        />
      </div>
      <label className="inline-flex items-center gap-3 min-h-12 text-lg cursor-pointer">
        <input
          type="checkbox"
          checked={showModel}
          onChange={(e) => setShowModel(e.target.checked)}
          className="w-6 h-6 accent-[#2D736B]"
        />
        أظهر النموذج لأتتبّعه
      </label>
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={submit}
          disabled={disabled || !hasInk}
          className={`${btn} bg-[#F3A712] hover:bg-[#D9910A]`}
        >
          <Send className="w-5 h-5" aria-hidden="true" />
          كيف خطي؟
        </button>
        <button
          type="button"
          onClick={clear}
          disabled={!hasInk}
          className={`${btn} bg-white border border-[#E3E6DF] hover:bg-[#ECEEE9]`}
        >
          <Eraser className="w-5 h-5" aria-hidden="true" />
          أمسح وأعيد
        </button>
      </div>
    </div>
  );
}
