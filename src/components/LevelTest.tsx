import { useState } from 'react';
import { LEVEL_TEST } from '../data/levelTest';
import { Level, LEVEL_NAMES, levelFromTest } from '../utils/level';
import { playCelebrateSound } from '../utils/sound';
import { MascotTutor } from './MascotTutor';
import { Burst, QuestionPlay } from './QuestionPlay';

export interface TestResult {
  level: Level;
  right: number;
  total: number;
  /** رموز المفاهيم التي أخطأ فيها. */
  missed: string[];
}

interface LevelTestProps {
  nickname: string;
  onDone: (result: TestResult | null) => void;
}

const big =
  'min-h-20 px-10 text-3xl font-extrabold rounded-3xl cursor-pointer border-b-[6px] active:border-b-2 active:translate-y-1';

/** اختبار قصير في أول مرة، يحدّد المستوى: سهل أو متوسط أو صعب. */
export function LevelTest({ nickname, onDone }: LevelTestProps) {
  const [step, setStep] = useState(-1);
  const [answers, setAnswers] = useState<boolean[]>([]);
  const total = LEVEL_TEST.length;
  const right = answers.filter(Boolean).length;
  const level = levelFromTest(right, total);

  if (step < 0) {
    return (
      <div className="max-w-2xl mx-auto text-center space-y-6">
        <MascotTutor mood="waving" size={220} className="mx-auto" />
        <h1 className="text-4xl sm:text-5xl font-extrabold">مرحبًا {nickname}!</h1>
        <p className="text-2xl">نلعب {total} أسئلة لأعرف من أين نبدأ.</p>
        <div className="flex flex-col items-center gap-3">
          <button type="button" onClick={() => setStep(0)} className={`${big} bg-[#F3A712] border-[#B87A05]`}>
            هيا نبدأ
          </button>
          <button
            type="button"
            onClick={() => onDone(null)}
            className="min-h-12 px-5 text-lg text-[#555C5A] underline underline-offset-4 cursor-pointer"
          >
            ليس الآن
          </button>
        </div>
      </div>
    );
  }

  if (step >= total) {
    return (
      <div className="relative max-w-2xl mx-auto text-center space-y-6">
        <Burst />
        <MascotTutor mood="cheering" size={220} className="mx-auto" />
        <h1 className="text-4xl sm:text-5xl font-extrabold">رائع يا {nickname}!</h1>
        <p className="text-3xl font-bold text-[#2D736B]">أنت في المستوى {level}: {LEVEL_NAMES[level]}</p>
        <p aria-label={`${right} من ${total}`} className="text-4xl">
          {'⭐'.repeat(right)}
          <span className="opacity-25">{'⭐'.repeat(total - right)}</span>
        </p>
        <button
          type="button"
          onClick={() =>
            onDone({
              level,
              right,
              total,
              missed: [...new Set(LEVEL_TEST.filter((t, i) => !answers[i] && t.code !== 'E0').map((t) => t.code))],
            })
          }
          className={`${big} bg-[#2D736B] text-white border-[#1B4944]`}
        >
          أبدأ التعلّم
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={step}
        aria-label="تقدّم الاختبار"
        className="h-5 rounded-full bg-white overflow-hidden"
      >
        <div
          className="h-full bg-[#F3A712] rounded-full transition-[width] duration-300"
          style={{ width: `${((step + 1) / total) * 100}%` }}
        />
      </div>
      <QuestionPlay
        key={LEVEL_TEST[step].id}
        item={LEVEL_TEST[step]}
        maxTries={1}
        onDone={(ok) => {
          setAnswers([...answers, ok]);
          setStep(step + 1);
          if (step + 1 >= total) playCelebrateSound(true);
        }}
      />
    </div>
  );
}
