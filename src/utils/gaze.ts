import { RefObject, useEffect } from 'react';

/** مكان ينظر إليه الجميع: الفأرة، أو اللمس، أو الخانة التي يكتب فيها التلميذ. مستمع واحد للصفحة كلها. */
interface Watcher {
  look: (x: number, y: number) => void;
  sleep: (on: boolean) => void;
}
const watchers = new Set<Watcher>();
const SLEEP_AFTER = 25_000;
let point = { x: 0, y: 0 };
let frame = 0;
let timer = 0;
let asleep = false;

function setAsleep(on: boolean) {
  if (asleep === on) return;
  asleep = on;
  watchers.forEach((w) => w.sleep(on));
}

function lookAt(x: number, y: number) {
  point = { x, y };
  setAsleep(false);
  window.clearTimeout(timer);
  timer = window.setTimeout(() => setAsleep(true), SLEEP_AFTER);
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    watchers.forEach((w) => w.look(point.x, point.y));
  });
}

const onPointer = (e: PointerEvent) => lookAt(e.clientX, e.clientY);

/** أثناء الكتابة تتبع العين الحروف داخل الخانة، من بدايتها إلى نهايتها. */
const onField = (e: Event) => {
  const el = e.target;
  if (!(el instanceof HTMLElement)) return;
  const r = el.getBoundingClientRect();
  let x = r.left + r.width / 2;
  if (el instanceof HTMLInputElement && el.type === 'text') {
    const done = Math.min(0.9, 0.1 + el.value.length / 30);
    x = getComputedStyle(el).direction === 'rtl' ? r.right - r.width * done : r.left + r.width * done;
  }
  lookAt(x, r.top + r.height / 2);
};

function start() {
  window.addEventListener('pointermove', onPointer, { passive: true });
  window.addEventListener('pointerdown', onPointer, { passive: true });
  document.addEventListener('focusin', onField);
  document.addEventListener('input', onField);
  timer = window.setTimeout(() => setAsleep(true), SLEEP_AFTER);
}
function stop() {
  window.removeEventListener('pointermove', onPointer);
  window.removeEventListener('pointerdown', onPointer);
  document.removeEventListener('focusin', onField);
  document.removeEventListener('input', onField);
  window.clearTimeout(timer);
}

/** يحرّك العناصر .pupil داخل رسم SVG نحو ما يفعله التلميذ. reach بوحدات الرسم. */
export function useGaze(ref: RefObject<SVGSVGElement | null>, reach: number) {
  useEffect(() => {
    const watcher: Watcher = {
      look(x, y) {
        const svg = ref.current;
        const box = svg?.getBoundingClientRect();
        if (!svg || !box?.width) return;
        const dx = x - (box.left + box.width / 2);
        const dy = y - (box.top + box.height / 2);
        const far = Math.hypot(dx, dy) || 1;
        const pull = (Math.min(1, far / (box.width * 1.2)) * reach) / far;
        svg.querySelectorAll<SVGGElement>('.pupil').forEach((p) => {
          p.style.transform = `translate(${(dx * pull).toFixed(2)}px, ${(dy * pull).toFixed(2)}px)`;
        });
      },
      sleep(on) {
        ref.current?.classList.toggle('asleep', on);
      },
    };
    if (watchers.size === 0) start();
    watchers.add(watcher);
    return () => {
      watchers.delete(watcher);
      if (watchers.size === 0) stop();
    };
  }, [ref, reach]);
}
