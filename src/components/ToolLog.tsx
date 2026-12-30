import { useEffect, useState } from 'react';
import { Wrench, X } from 'lucide-react';
import { ToolLogEntry } from '../utils/agentSession';

const LABELS: Record<string, string> = {
  get_page: 'فتح الصفحة',
  record_error: 'تسجيل خطأ',
  next_hint: 'طلب تلميح',
  save_progress: 'تحديث الحالة',
  session_report: 'تقرير الجلسة',
  read_student_file: 'وكيل المتابعة: قراءة الملف',
  save_plan: 'وكيل المتابعة: حفظ الخطة',
  level_test: 'اختبار المستوى',
  box_answer: 'صندوق التمارين',
};

/** سجل استدعاءات الأدوات: اسم الأداة والمعاملات والنتيجة كما نُفّذت فعلًا. */
export function ToolLog({ log, tall }: { log: ToolLogEntry[]; tall?: boolean }) {
  return (
    <details open className="bg-white border border-[#E3E6DF] rounded-[26px] overflow-hidden">
      <summary className="px-5 py-4 text-lg font-bold cursor-pointer bg-[#ECEEE9]">
        سجل الأدوات ({log.length})
      </summary>
      {log.length === 0 ? (
        <p className="p-5 text-base text-[#555C5A]">لم يستدعِ الوكيل أي أداة بعد.</p>
      ) : (
        <ol className={`${tall ? '' : 'max-h-80 overflow-y-auto'} divide-y divide-[#ECEEE9]`}>
          {[...log].reverse().map((e, i) => (
            <li key={log.length - i} className="px-5 py-3 space-y-1.5">
              <p className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-base font-bold">
                  {LABELS[e.tool] ?? 'أداة'}{' '}
                  <code dir="ltr" className="font-mono-num text-sm text-[#2D736B]">
                    {e.tool}
                  </code>
                </span>
                <span className="text-sm text-[#555C5A]">
                  {new Date(e.at).toLocaleTimeString('fr-DZ', { hour12: false })}
                </span>
              </p>
              <pre dir="ltr" className="text-sm font-mono-num whitespace-pre-wrap break-words text-left">
                {JSON.stringify(e.args)}
              </pre>
              <pre
                dir="ltr"
                className={`text-sm font-mono-num whitespace-pre-wrap break-words text-left ${
                  e.result.ok === false ? 'text-[#B91C1C]' : 'text-[#1B4944]'
                }`}
              >
                {JSON.stringify(e.result)}
              </pre>
            </li>
          ))}
        </ol>
      )}
    </details>
  );
}

/** لوحة جانبية كما في تعليمات الأستاذة: زر على حافة الشاشة، فلا يزدحم درس التلميذ. */
export function ToolLogPanel({ log }: { log: ToolLogEntry[] }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="fixed left-0 top-1/2 z-20 [writing-mode:vertical-rl] px-2 py-4 rounded-r-2xl bg-[#1B4944] text-white text-base font-bold inline-flex items-center gap-2 cursor-pointer print:hidden"
      >
        <Wrench className="w-5 h-5" aria-hidden="true" />
        سجل الأدوات ({log.length})
      </button>
      {open && (
        <aside
          aria-label="سجل الأدوات"
          className="fixed left-0 inset-y-0 z-40 w-[min(420px,92vw)] bg-white border-r border-[#E3E6DF] shadow-2xl overflow-y-auto p-4 space-y-3 print:hidden"
        >
          <button
            type="button"
            autoFocus
            onClick={() => setOpen(false)}
            className="min-h-11 px-4 rounded-full bg-[#ECEEE9] text-lg font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
            إغلاق
          </button>
          <ToolLog log={log} tall />
        </aside>
      )}
    </>
  );
}
