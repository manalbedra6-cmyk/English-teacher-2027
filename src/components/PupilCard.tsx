import { useState } from 'react';
import { conceptName } from '../data/agentData';
import { Level, LEVEL_NAMES } from '../utils/level';
import { ChoiceRow } from './ChoiceRow';
import { PupilFile } from '../utils/pupil';

interface PupilCardProps {
  pupil: PupilFile | null;
  names: string[];
  planning: boolean;
  onOpen: (name: string) => void;
  onPlan: () => void;
  onLevel: (level: Level) => void;
  onRetest: () => void;
  onDelete: () => void;
}

const NEXT = { listen: 'أسمع وأتكلّم', write: 'أكتب', activity: 'أحلّ النشاطات', teach: 'أنا المعلّم', box: 'صندوق التمارين' };
const btn = 'min-h-12 px-6 text-lg font-bold rounded-2xl cursor-pointer disabled:opacity-45';

/** ملف التلميذ الذي يحفظه وكيل المتابعة بين الجلسات. */
export function PupilCard({ pupil, names, planning, onOpen, onPlan, onLevel, onRetest, onDelete }: PupilCardProps) {
  const [sure, setSure] = useState(false);
  const others = names.filter((n) => n !== pupil?.name);
  return (
    <div className="space-y-5">
      {!pupil ? (
        <p className="bg-white rounded-[26px] p-8 text-xl text-center">اختر تلميذًا، أو ابدأ من «وكيلي».</p>
      ) : (
        <>
          <dl className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              ['التلميذ', pupil.name],
              ['المستوى', pupil.level ? LEVEL_NAMES[pupil.level] : 'لم يُحدَّد'],
              ['اختبار البداية', pupil.test ? `${pupil.test.right} من ${pupil.test.total}` : 'لم يُجرَ'],
              ['أيام التعلّم', pupil.days.length],
            ].map(([k, v]) => (
              <div key={k} className="bg-white border border-[#E3E6DF] rounded-3xl p-5">
                <dt className="text-lg text-[#555C5A]">{k}</dt>
                <dd className="text-3xl font-extrabold">
                  <bdi>{v}</bdi>
                </dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-lg font-bold">غيّر المستوى:</span>
            <ChoiceRow
              label="مستوى التلميذ"
              options={([1, 2, 3] as const).map((l) => ({ id: String(l), label: LEVEL_NAMES[l] }))}
              value={String(pupil.level ?? '')}
              onChange={(v) => onLevel(Number(v) as Level)}
            />
          </div>
          <section className="bg-[#E2EFED] rounded-3xl p-6 space-y-2 text-lg">
            <h2 className="text-2xl font-bold">خطة وكيل المتابعة</h2>
            {pupil.plan ? (
              <>
                <p className="text-xl">«{pupil.plan.message}»</p>
                <p>
                  التركيز: {pupil.plan.focus.map(conceptName).join('، ') || 'لا ضعف مسجّل'}. الخطوة التالية:{' '}
                  {NEXT[pupil.plan.next]}.
                </p>
                <p className="text-base text-[#555C5A]">
                  كتبها: {pupil.plan.by}، {new Date(pupil.plan.at).toLocaleString('fr-DZ')}
                </p>
              </>
            ) : (
              <p>لا توجد خطة بعد. تُكتب بعد اختبار المستوى.</p>
            )}
            <button
              type="button"
              disabled={planning || !pupil.level}
              onClick={onPlan}
              className={`${btn} bg-[#2D736B] text-white mt-2`}
            >
              {planning ? 'الوكيل يعمل…' : 'حدّث الخطة'}
            </button>
          </section>
          {Object.keys(pupil.box).length > 0 && (
            <section className="bg-white border border-[#E3E6DF] rounded-3xl p-6 text-lg">
              <h2 className="text-2xl font-bold mb-2">نتائج الصندوق</h2>
              <ul>
                {Object.entries(pupil.box).map(([id, r]) => (
                  <li key={id} className="py-1.5 flex justify-between gap-4">
                    <bdi>{r.title}</bdi>
                    <span>
                      {r.right} من {r.total}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={onRetest} className={`${btn} bg-white border border-[#E3E6DF]`}>
              أعد اختبار المستوى
            </button>
            <button
              type="button"
              onClick={() => (sure ? onDelete() : setSure(true))}
              className={`${btn} ${sure ? 'bg-[#B91C1C] text-white' : 'bg-white border border-[#E3E6DF]'}`}
            >
              {sure ? 'نعم، احذف كل الملف' : 'احذف ملف التلميذ'}
            </button>
          </div>
        </>
      )}
      {others.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-lg">افتح ملفًا آخر:</span>
          {others.map((n) => (
            <button key={n} type="button" onClick={() => onOpen(n)} className={`${btn} bg-[#ECEEE9]`}>
              <bdi>{n}</bdi>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
