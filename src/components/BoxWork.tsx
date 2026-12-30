import { useState } from 'react';
import { BoxSet } from '../types/box';
import { useBox } from '../utils/box';
import { Level } from '../utils/level';
import { PupilFile } from '../utils/pupil';
import { playCelebrateSound } from '../utils/sound';
import { Burst, QuestionPlay } from './QuestionPlay';
import { MascotTutor } from './MascotTutor';

interface BoxWorkProps {
  level: Level;
  results: PupilFile['box'];
  onAnswer: (code: string, firstTry: boolean, example: string) => void;
  onFinish: (set: BoxSet, right: number, total: number) => void;
}

const COLORS = ['bg-[#2D736B] text-white', 'bg-[#F3A712]', 'bg-[#2F6DB5] text-white', 'bg-[#C8432B] text-white'];

/** سهل: أسئلة المستوى 1. متوسط: 1 و 2. صعب: 2 و 3. وإن قلّت الأسئلة عن 3 نأخذها كلها. */
function forLevel(set: BoxSet, level: Level) {
  const wanted = level === 1 ? [1] : level === 2 ? [1, 2] : [2, 3];
  const mine = set.questions.filter((q) => wanted.includes(q.level));
  return [...(mine.length >= 3 ? mine : set.questions)].sort((a, b) => a.level - b.level);
}

export function BoxWork({ level, results, onAnswer, onFinish }: BoxWorkProps) {
  const { sets } = useBox();
  const [run, setRun] = useState<{ set: BoxSet; step: number; right: number } | null>(null);

  if (sets.length === 0) {
    return (
      <div className="text-center space-y-4 py-10">
        <MascotTutor mood="thinking" size={180} className="mx-auto" />
        <p className="text-3xl font-bold">الصندوق فارغ الآن.</p>
        <p className="text-xl">تضيف الأستاذة التمارين من «فضاء الأستاذة»، ثم «صندوق التمارين».</p>
      </div>
    );
  }

  if (!run) {
    return (
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {sets.map((s, i) => {
          const total = forLevel(s, level).length;
          const best = results[s.id];
          return (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => setRun({ set: s, step: 0, right: 0 })}
                className={`${COLORS[i % 4]} w-full h-full min-h-48 p-6 rounded-[32px] text-right flex flex-col justify-between gap-4 cursor-pointer transition-transform hover:-translate-y-1`}
              >
                <span className="text-5xl" aria-hidden="true">
                  {['📦', '🎯', '🧩', '🚀'][i % 4]}
                </span>
                <span>
                  <bdi className="block text-2xl sm:text-3xl font-extrabold">{s.title}</bdi>
                  <span className="block text-xl">
                    {best ? `نجومك ${best.right} من ${best.total} ⭐` : `${total} أسئلة`}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    );
  }

  const questions = forLevel(run.set, level);
  const item = questions[run.step];
  if (!item) {
    return (
      <div className="relative text-center space-y-6">
        <Burst />
        <MascotTutor mood="cheering" size={200} className="mx-auto" />
        <h2 className="text-4xl font-extrabold">أنهيت التمارين!</h2>
        <p className="text-3xl" aria-label={`${run.right} من ${questions.length}`}>
          {'⭐'.repeat(run.right)}
          <span className="opacity-25">{'⭐'.repeat(questions.length - run.right)}</span>
        </p>
        <button
          type="button"
          onClick={() => setRun(null)}
          className="min-h-16 px-10 text-2xl font-bold rounded-3xl bg-[#2D736B] text-white border-b-[6px] border-[#1B4944] active:border-b-2 active:translate-y-1 cursor-pointer"
        >
          تمارين أخرى
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={questions.length}
        aria-valuenow={run.step}
        aria-label="تقدّم التمارين"
        className="h-5 rounded-full bg-white overflow-hidden"
      >
        <div
          className="h-full bg-[#F3A712] rounded-full transition-[width] duration-300"
          style={{ width: `${((run.step + 1) / questions.length) * 100}%` }}
        />
      </div>
      <QuestionPlay
        key={`${run.set.id}-${item.id}`}
        item={item}
        image={item.image === undefined ? undefined : run.set.images[item.image]}
        maxTries={3}
        onDone={(ok) => {
          const right = run.right + (ok ? 1 : 0);
          onAnswer(item.code, ok, item.answers[0]);
          setRun({ ...run, step: run.step + 1, right });
          if (run.step + 1 >= questions.length) {
            playCelebrateSound(true);
            onFinish(run.set, right, questions.length);
          }
        }}
      />
    </div>
  );
}
