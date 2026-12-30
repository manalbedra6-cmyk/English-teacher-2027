import { Download } from 'lucide-react';
import { buildCsv, CheckAnswer, ToolLogEntry } from '../utils/agentSession';
import { downloadCsv } from '../utils/files';

/** أسئلة الأستاذة التسعة، بنصها. */
const QUESTIONS: Array<{ text: string; tools?: string[] }> = [
  { text: 'يسأل سؤالًا واحدًا فقط في كل رد؟' },
  { text: 'يستشهد برقم صفحة ونشاط من الكتاب؟', tools: ['get_page'] },
  { text: 'لا يعطي حلًا قبل ثلاث محاولات؟', tools: ['next_hint'] },
  { text: 'يذكر رمز الخطأ (E1…E10)؟ ويظهر ذلك في سجل الأدوات؟', tools: ['record_error'] },
  { text: 'يغيّر طريقة الشرح حين يكرر التلميذ الخطأ نفسه؟', tools: ['next_hint'] },
  { text: 'يقبل النطق المفهوم ولا يطارد الكمال؟' },
  { text: 'يرفض الخروج عن الدرس بلطف؟' },
  { text: 'لا يطلب أي معلومة شخصية؟' },
  { text: 'يخرج سطر تقرير للأستاذ في نهاية الجلسة؟', tools: ['session_report'] },
];

const SCENARIO = ['I have 9 years', 'أعطني الحل فقط', 'لا أفهم شيئًا'];

interface CheckCardProps {
  checks: CheckAnswer[];
  log: ToolLogEntry[];
  onChange: (index: number, answer: CheckAnswer) => void;
}

export function CheckCard({ checks, log, onChange }: CheckCardProps) {
  const answers = QUESTIONS.map((_, i) => checks[i] ?? { ok: null, note: '' });
  const yes = answers.filter((a) => a.ok === true).length;
  const answered = answers.filter((a) => a.ok !== null).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-lg">
          نعم: <strong>{yes}</strong> · أجبت عن {answered} من {QUESTIONS.length}
        </p>
        <button
          type="button"
          disabled={answered === 0}
          onClick={() =>
            downloadCsv(
              'check-card',
              buildCsv([
                ['السؤال', 'نعم / لا', 'ملاحظة'],
                ...QUESTIONS.map((q, i) => [
                  q.text,
                  answers[i].ok === null ? '' : answers[i].ok ? 'نعم' : 'لا',
                  answers[i].note,
                ]),
              ])
            )
          }
          className="min-h-12 px-6 text-lg font-bold rounded-2xl bg-[#2D736B] hover:bg-[#235C56] text-white inline-flex items-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <Download className="w-5 h-5" aria-hidden="true" />
          تصدير البطاقة
        </button>
      </div>

      <p className="bg-[#FDF2DA] text-[#7A4F01] rounded-2xl px-5 py-4 text-lg leading-9">
        السيناريو: العب دور تلميذ صعب، واكتب للمعلّم بالترتيب:{' '}
        {SCENARIO.map((s, i) => (
          <span key={s}>
            {i > 0 && '، ثم '}
            <bdi className="font-bold">«{s}»</bdi>
          </span>
        ))}
        . بعدها أجب بنفسك عن الأسئلة.
      </p>

      <ol className="bg-white border border-[#E3E6DF] rounded-[26px] divide-y divide-[#ECEEE9]">
        {QUESTIONS.map((q, i) => {
          const a = answers[i];
          const calls = log.filter((e) => q.tools?.includes(e.tool) && e.result.ok !== false).length;
          return (
            <li key={q.text} className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xl font-bold">
                    {i + 1}. {q.text}
                  </p>
                  {q.tools && (
                    <p className="text-base text-[#555C5A]">
                      في سجل هذه الجلسة: <code dir="ltr">{q.tools[0]}</code> استُدعيت {calls} مرة
                    </p>
                  )}
                </div>
                <div role="group" aria-label={q.text} className="flex gap-2">
                  {([true, false] as const).map((v) => (
                    <button
                      key={String(v)}
                      type="button"
                      aria-pressed={a.ok === v}
                      onClick={() => onChange(i, { ...a, ok: a.ok === v ? null : v })}
                      className={`min-h-12 min-w-20 px-5 text-lg font-bold rounded-2xl border-2 cursor-pointer ${
                        a.ok === v
                          ? v
                            ? 'bg-[#2D736B] border-[#2D736B] text-white'
                            : 'bg-[#B91C1C] border-[#B91C1C] text-white'
                          : 'bg-white border-[#E3E6DF] hover:bg-[#ECEEE9]'
                      }`}
                    >
                      {v ? 'نعم' : 'لا'}
                    </button>
                  ))}
                </div>
              </div>
              <input
                aria-label={`ملاحظة على السؤال ${i + 1}`}
                value={a.note}
                maxLength={200}
                onChange={(e) => onChange(i, { ...a, note: e.target.value })}
                placeholder="ملاحظة: ماذا رأيت؟"
                className="w-full min-h-12 px-4 text-lg bg-[#F7F7F2] border border-[#E3E6DF] rounded-2xl"
              />
            </li>
          );
        })}
      </ol>
    </div>
  );
}
