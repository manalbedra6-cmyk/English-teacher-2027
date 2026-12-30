import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  HelpCircle,
  RotateCcw,
  Star,
  XCircle,
} from 'lucide-react';
import { BOOKLET_LESSONS, BOOKLET_UNITS } from '../data/bookletLessons';
import { QUIZ_BANK, UNIT_REVIEWS } from '../data/unitReviews';
import {
  QuizDifficulty,
  QuizQuestion,
  QuizResultRecord,
  SkillId,
  UnitId,
} from '../types/lesson';
import { playCelebrateSound, playClickSound, playRetrySound } from '../utils/sound';
import { SKILL_LABELS_AR } from '../utils/storage';
import { MascotTutor, SpeakButton } from './MascotTutor';

interface QuizzesViewProps {
  soundEnabled: boolean;
  suggestedDifficulty?: QuizDifficulty;
  initialUnit?: UnitId | 'all';
  onFinishQuiz: (record: QuizResultRecord) => void;
  onOpenLesson: (lessonId: string) => void;
}

function shuffleWithSeed<T>(items: T[], seedOffset: number): T[] {
  const arr = [...items];
  let seed = Math.abs(Math.imul(seedOffset + 1, 2654435761)) >>> 0;
  for (let i = arr.length - 1; i > 0; i -= 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function QuizzesView({
  soundEnabled,
  suggestedDifficulty = 'easy',
  initialUnit = 'all',
  onFinishQuiz,
  onOpenLesson,
}: QuizzesViewProps) {
  const [unitFilter, setUnitFilter] = useState<UnitId | 'all'>(initialUnit);
  const [difficulty, setDifficulty] = useState<QuizDifficulty>(suggestedDifficulty);
  const [scale, setScale] = useState<10 | 20>(10);
  const [phase, setPhase] = useState<'setup' | 'running' | 'review'>('setup');
  const [attemptSeed, setAttemptSeed] = useState(1);

  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [showHint, setShowHint] = useState(false);
  const [lastRecord, setLastRecord] = useState<QuizResultRecord | null>(null);

  useEffect(() => {
    setUnitFilter(initialUnit);
  }, [initialUnit]);

  const selectedUnitReview = unitFilter !== 'all' ? UNIT_REVIEWS[unitFilter] : null;

  const availablePool = useMemo(() => {
    return QUIZ_BANK.filter(
      (q) =>
        (unitFilter === 'all' || q.unitId === unitFilter) && q.difficulty === difficulty
    );
  }, [unitFilter, difficulty]);

  const startQuiz = (overrideDifficulty?: QuizDifficulty) => {
    const chosenDiff = overrideDifficulty ?? difficulty;
    if (overrideDifficulty) setDifficulty(overrideDifficulty);

    const nextSeed = attemptSeed + 1;
    setAttemptSeed(nextSeed);

    let picked: QuizQuestion[];
    if (unitFilter === 'all') {
      // Balance 2 questions per unit across all 4 units
      const balanced: QuizQuestion[] = [];
      for (const u of BOOKLET_UNITS) {
        const unitQs = QUIZ_BANK.filter(
          (q) => q.unitId === u.id && q.difficulty === chosenDiff
        );
        balanced.push(...shuffleWithSeed(unitQs, nextSeed * 31 + u.id.length).slice(0, 2));
      }
      picked = shuffleWithSeed(balanced, nextSeed * 53);
    } else {
      const unitPool = QUIZ_BANK.filter(
        (q) => q.unitId === unitFilter && q.difficulty === chosenDiff
      );
      picked = shuffleWithSeed(unitPool, nextSeed * 37);
    }

    setQuestions(picked);
    setAnswers({});
    setCurrentIdx(0);
    setShowHint(false);
    setLastRecord(null);
    setPhase('running');
  };

  const finishQuiz = (finalAnswers: Record<string, number>) => {
    let correct = 0;
    const weakSet = new Set<string>();
    const skillBreakdown: Partial<Record<SkillId, { correct: number; total: number }>> = {};

    for (const q of questions) {
      const isRight = finalAnswers[q.id] === q.correctIndex;
      if (isRight) correct += 1;
      else weakSet.add(q.lessonId);

      const prev = skillBreakdown[q.skill] ?? { correct: 0, total: 0 };
      skillBreakdown[q.skill] = {
        correct: prev.correct + (isRight ? 1 : 0),
        total: prev.total + 1,
      };
    }

    const total = Math.max(1, questions.length);
    const outOf10 = Math.round((correct / total) * 10);
    const outOf20 = Math.round((correct / total) * 20);
    const starsEarned = outOf10 >= 9 ? 5 : outOf10 >= 7 ? 4 : outOf10 >= 5 ? 3 : outOf10 >= 3 ? 2 : 1;

    const record: QuizResultRecord = {
      id: `qr-${Date.now()}`,
      unitId: unitFilter,
      difficulty,
      score: correct,
      total,
      scoreOutOf10: outOf10,
      scoreOutOf20: outOf20,
      starsEarned,
      weakLessonIds: Array.from(weakSet),
      skillBreakdown,
      completedAt: Date.now(),
    };

    setLastRecord(record);
    setPhase('review');
    onFinishQuiz(record);
    if (outOf10 >= 6) playCelebrateSound(soundEnabled);
    else playRetrySound(soundEnabled);
  };

  const currentQ = questions[currentIdx];

  return (
    <div className="space-y-6">
      <section className="bg-white border border-[#E3E6DF] rounded-[28px] p-5 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <MascotTutor mood={phase === 'review' && (lastRecord?.scoreOutOf10 ?? 0) >= 7 ? 'cheering' : 'thinking'} size={70} />
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold text-[#1B1F1E]">
              الاختبارات ومراجعة الوحدات 📝
            </h1>
            <p className="text-sm text-[#555C5A]">
              اختر وحدة ومستوى السهولة، وتصحيح الإجابات تلقائي من 10 أو من 20 مع تقرير ذكي!
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#ECEEE9] rounded-xl shrink-0">
          <button
            type="button"
            onClick={() => setScale(10)}
            className={`px-3.5 py-1.5 text-xs font-bold rounded-lg cursor-pointer font-mono-num ${
              scale === 10 ? 'bg-[#2D736B] text-white' : 'text-[#555C5A]'
            }`}
          >
            العلامة / 10
          </button>
          <button
            type="button"
            onClick={() => setScale(20)}
            className={`px-3.5 py-1.5 text-xs font-bold rounded-lg cursor-pointer font-mono-num ${
              scale === 20 ? 'bg-[#2D736B] text-white' : 'text-[#555C5A]'
            }`}
          >
            العلامة / 20
          </button>
        </div>
      </section>

      {phase === 'setup' && (
        <div className="space-y-6">
          <section className="bg-white border border-[#E3E6DF] rounded-[28px] p-6 space-y-5">
            <div className="space-y-2">
              <h2 className="text-sm font-bold text-[#1B1F1E]">1. اختر الوحدة أو اختبارًا شاملًا:</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                <button
                  type="button"
                  onClick={() => setUnitFilter('all')}
                  className={`px-4 py-3.5 rounded-2xl border-2 text-sm font-bold cursor-pointer transition-colors ${
                    unitFilter === 'all'
                      ? 'bg-[#2D736B] text-white border-[#2D736B]'
                      : 'bg-[#F7F7F2] text-[#1B1F1E] border-[#E3E6DF] hover:border-[#2D736B]/50'
                  }`}
                >
                  🌟 اختبار شامل
                </button>
                {BOOKLET_UNITS.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => setUnitFilter(u.id)}
                    className={`px-4 py-3.5 rounded-2xl border-2 text-sm font-bold cursor-pointer transition-colors ${
                      unitFilter === u.id
                        ? 'bg-[#2D736B] text-white border-[#2D736B]'
                        : 'bg-[#F7F7F2] text-[#1B1F1E] border-[#E3E6DF] hover:border-[#2D736B]/50'
                    }`}
                  >
                    {u.titleAr.split('،')[0]}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-sm font-bold text-[#1B1F1E]">2. اختر مستوى الصعوبة:</h2>
              <div className="grid grid-cols-2 gap-3 max-w-md">
                <button
                  type="button"
                  onClick={() => setDifficulty('easy')}
                  className={`px-4 py-3.5 rounded-2xl border-2 text-sm font-bold cursor-pointer ${
                    difficulty === 'easy'
                      ? 'bg-[#E2EFED] text-[#1B4944] border-[#2D736B]'
                      : 'bg-white text-[#555C5A] border-[#E3E6DF]'
                  }`}
                >
                  🌱 سهل (Easy)
                </button>
                <button
                  type="button"
                  onClick={() => setDifficulty('medium')}
                  className={`px-4 py-3.5 rounded-2xl border-2 text-sm font-bold cursor-pointer ${
                    difficulty === 'medium'
                      ? 'bg-[#FDF2DA] text-[#7A4F01] border-[#F3A712]'
                      : 'bg-white text-[#555C5A] border-[#E3E6DF]'
                  }`}
                >
                  🚀 متوسط (Medium)
                </button>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#ECEEE9]">
              <p className="text-xs text-[#555C5A] font-mono-num">
                عدد الأسئلة: {unitFilter === 'all' ? Math.min(8, availablePool.length) : availablePool.length} أسئلة · العلامة النهائية من {scale}
              </p>
              <button
                type="button"
                onClick={() => startQuiz()}
                className="inline-flex items-center gap-2 px-7 py-3.5 text-sm font-bold text-[#1B1F1E] bg-[#F3A712] hover:bg-[#D9910A] rounded-full cursor-pointer shadow-sm"
              >
                <ClipboardCheck className="w-5 h-5" />
                <span>ابدأ الاختبار الآن</span>
              </button>
            </div>
          </section>

          {/* Comprehensive Unit Review Box */}
          {selectedUnitReview && (
            <section className="bg-white border border-[#E3E6DF] rounded-[28px] p-6 space-y-5">
              <div className="flex items-center gap-2 pb-3 border-b border-[#ECEEE9]">
                <BookOpen className="w-5 h-5 text-[#2D736B]" />
                <h2 className="text-lg font-bold text-[#1B1F1E]">{selectedUnitReview.titleAr}</h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {selectedUnitReview.keyRulesAr.map((r) => (
                  <div key={r.title} className="bg-[#F7F7F2] rounded-2xl p-4 space-y-1.5">
                    <h3 className="text-sm font-bold text-[#2D736B]">{r.title}</h3>
                    <p className="text-xs text-[#1B1F1E] leading-relaxed">{r.rule}</p>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="font-en text-xs font-semibold text-[#1B4944]">
                        {r.exampleEn}
                      </span>
                      <SpeakButton text={r.exampleEn} compact label="اسمع" />
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-bold text-[#1B1F1E]">أهم كلمات الوحدة:</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {selectedUnitReview.keyWords.map((kw) => (
                    <div
                      key={kw.word}
                      className="bg-[#ECEEE9] rounded-2xl p-3 flex items-center justify-between gap-2"
                    >
                      <div>
                        <span className="text-lg ml-1" aria-hidden="true">
                          {kw.emoji}
                        </span>
                        <span className="font-en text-sm font-bold text-[#1B1F1E]">{kw.word}</span>
                        <p className="text-xs text-[#555C5A]">{kw.arabic}</p>
                      </div>
                      <SpeakButton text={kw.word} compact label="" />
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-[#E2EFED] rounded-2xl p-4 space-y-1.5">
                <h3 className="text-xs font-bold text-[#1B4944]">ماذا أستطيع أن أفعل بعد هذه الوحدة؟</h3>
                <ul className="space-y-1 text-xs text-[#1B1F1E]">
                  {selectedUnitReview.canDoChecklistAr.map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#2D736B] shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}
        </div>
      )}

      {phase === 'running' && currentQ && (
        <section className="max-w-2xl mx-auto bg-white border border-[#E3E6DF] rounded-[28px] p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#2D736B] font-mono-num">
              سؤال {currentIdx + 1} من {questions.length}
            </span>
            <button
              type="button"
              onClick={() => setShowHint((h) => !h)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#7A4F01] bg-[#FDF2DA] px-3 py-1.5 rounded-full cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>{showHint ? 'إخفاء التلميح' : 'تلميح'}</span>
            </button>
          </div>

          <div className="w-full h-2.5 bg-[#ECEEE9] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#2D736B] rounded-full transition-all"
              style={{ width: `${((currentIdx + 1) / questions.length) * 100}%` }}
            />
          </div>

          <h2 className="text-lg font-bold text-[#1B1F1E] leading-relaxed">{currentQ.promptAr}</h2>

          <div className="bg-[#F7F7F2] rounded-2xl p-4 flex items-center justify-between gap-3">
            <p className="font-en text-lg font-semibold text-[#1B1F1E]">{currentQ.questionEn}</p>
            <SpeakButton text={currentQ.questionEn} compact label="اسمع" />
          </div>

          {showHint && (
            <div className="bg-[#FDF2DA] text-[#7A4F01] rounded-2xl px-4 py-3 text-sm">
              💡 {currentQ.hintAr}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3">
            {currentQ.options.map((opt, idx) => {
              const selected = answers[currentQ.id] === idx;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    playClickSound(soundEnabled);
                    setAnswers((prev) => ({ ...prev, [currentQ.id]: idx }));
                  }}
                  className={`min-h-[54px] px-5 py-3.5 rounded-2xl border-2 text-right font-semibold text-base transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#E2EFED] border-[#2D736B] text-[#1B4944]'
                      : 'bg-white border-[#E3E6DF] text-[#1B1F1E] hover:border-[#2D736B]/50'
                  }`}
                >
                  <span className="font-en">{opt}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-3">
            <button
              type="button"
              onClick={() => setPhase('setup')}
              className="text-xs font-semibold text-[#555C5A] hover:text-[#1B1F1E] cursor-pointer"
            >
              إلغاء والعودة
            </button>

            <button
              type="button"
              disabled={answers[currentQ.id] === undefined}
              onClick={() => {
                setShowHint(false);
                if (currentIdx < questions.length - 1) {
                  setCurrentIdx((i) => i + 1);
                } else {
                  finishQuiz(answers);
                }
              }}
              className="px-7 py-3 text-sm font-bold text-[#1B1F1E] bg-[#F3A712] hover:bg-[#D9910A] rounded-full disabled:opacity-40 cursor-pointer"
            >
              {currentIdx < questions.length - 1 ? 'السؤال التالي ←' : 'إنهاء وعرض النتيجة'}
            </button>
          </div>
        </section>
      )}

      {phase === 'review' && lastRecord && (
        <div className="space-y-6">
          <section className="bg-white border border-[#E3E6DF] rounded-[28px] p-6 sm:p-8 text-center space-y-4">
            <div className="flex justify-center">
              <Award className="w-14 h-14 text-[#F3A712]" />
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#1B1F1E]">
              {lastRecord.scoreOutOf10 >= 8
                ? 'Excellent! 🎉 نتيجة رائعة!'
                : lastRecord.scoreOutOf10 >= 5
                ? 'Good job! 👍 محاولة جميلة!'
                : 'Keep learning! 💪 يمكنك التحسّن بسرعة!'}
            </h2>

            <div className="inline-flex items-baseline gap-2 bg-[#E2EFED] text-[#1B4944] px-8 py-4 rounded-3xl font-mono-num">
              <span className="text-4xl font-bold">
                {scale === 10 ? lastRecord.scoreOutOf10 : lastRecord.scoreOutOf20}
              </span>
              <span className="text-lg font-semibold">/ {scale}</span>
            </div>

            <div className="flex items-center justify-center gap-1">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  className={`w-7 h-7 ${
                    s <= lastRecord.starsEarned
                      ? 'fill-[#F3A712] text-[#F3A712]'
                      : 'text-[#C7CCC8]'
                  }`}
                />
              ))}
            </div>

            <p className="text-sm text-[#555C5A]">
              أجبت بشكل صحيح عن <span className="font-mono-num font-bold">{lastRecord.score}</span>{' '}
              من أصل <span className="font-mono-num font-bold">{lastRecord.total}</span> أسئلة.
              ربحت <span className="font-bold text-[#2D736B]">{lastRecord.starsEarned} نجوم</span>{' '}
              و <span className="font-bold text-[#2D736B]">{lastRecord.score * 10} نقطة</span>!
            </p>

            {lastRecord.weakLessonIds.length > 0 && (
              <div className="max-w-xl mx-auto bg-[#FDF2DA] border border-[#F3A712]/40 rounded-2xl p-4 text-right space-y-2">
                <p className="text-sm font-bold text-[#7A4F01]">
                  💡 دروس نقترح عليك مراجعتها لتصبح أقوى:
                </p>
                <div className="flex flex-wrap gap-2">
                  {lastRecord.weakLessonIds.map((lid) => {
                    const lesson = BOOKLET_LESSONS.find((l) => l.id === lid);
                    if (!lesson) return null;
                    return (
                      <button
                        key={lid}
                        type="button"
                        onClick={() => onOpenLesson(lid)}
                        className="px-3.5 py-1.5 text-xs font-bold bg-white text-[#1B1F1E] border border-[#F3A712]/50 rounded-full hover:bg-[#FDF2DA] cursor-pointer"
                      >
                        راجع: {lesson.titleAr} (ص {lesson.pageRef})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {lastRecord.skillBreakdown && Object.keys(lastRecord.skillBreakdown).length > 0 && (
              <div className="max-w-xl mx-auto grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-right pt-1">
                {(Object.entries(lastRecord.skillBreakdown) as Array<
                  [SkillId, { correct: number; total: number }]
                >).map(([skill, stat]) => {
                  const meta = SKILL_LABELS_AR[skill];
                  const pct = stat.total > 0 ? Math.round((stat.correct / stat.total) * 100) : 0;
                  return (
                    <div
                      key={skill}
                      className="bg-[#F7F7F2] border border-[#E3E6DF] rounded-2xl p-3 space-y-1"
                    >
                      <p className="text-xs font-bold text-[#1B1F1E]">
                        {meta.emoji} {meta.ar}
                      </p>
                      <p className="text-xs font-mono-num text-[#2D736B] font-bold">
                        {stat.correct}/{stat.total} ({pct}%)
                      </p>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => startQuiz()}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-bold text-white bg-[#2D736B] hover:bg-[#235C56] rounded-full cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>أعد الاختبار</span>
              </button>
              {difficulty === 'easy' && lastRecord.scoreOutOf10 >= 8 && (
                <button
                  type="button"
                  onClick={() => startQuiz('medium')}
                  className="px-6 py-3 text-sm font-bold text-[#1B1F1E] bg-[#F3A712] hover:bg-[#D9910A] rounded-full cursor-pointer"
                >
                  🚀 جرّب المستوى المتوسط!
                </button>
              )}
              {difficulty === 'medium' && lastRecord.scoreOutOf10 <= 5 && (
                <button
                  type="button"
                  onClick={() => startQuiz('easy')}
                  className="px-6 py-3 text-sm font-bold text-[#1B4944] bg-[#E2EFED] hover:bg-[#CBE3DF] rounded-full cursor-pointer"
                >
                  🌱 تدرّب على المستوى السهل أولًا
                </button>
              )}
              <button
                type="button"
                onClick={() => setPhase('setup')}
                className="px-6 py-3 text-sm font-bold bg-[#ECEEE9] hover:bg-[#E3E6DF] rounded-full cursor-pointer"
              >
                اختيار وحدة أخرى
              </button>
            </div>
          </section>

          <section className="bg-white border border-[#E3E6DF] rounded-[28px] p-6 space-y-4">
            <h3 className="text-lg font-bold text-[#1B1F1E]">تصحيح الإجابات وتفسير الأخطاء:</h3>
            <div className="space-y-3">
              {questions.map((q, idx) => {
                const pickedIdx = answers[q.id];
                const isRight = pickedIdx === q.correctIndex;
                return (
                  <div
                    key={q.id}
                    className={`rounded-2xl p-4 border space-y-1.5 ${
                      isRight
                        ? 'bg-[#E2EFED]/60 border-[#2D736B]/30'
                        : 'bg-[#FDF2DA]/70 border-[#F3A712]/40'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {isRight ? (
                        <CheckCircle2 className="w-5 h-5 text-[#2D736B] shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
                      )}
                      <div className="space-y-1">
                        <p className="text-sm font-bold text-[#1B1F1E]">
                          {idx + 1}. {q.promptAr} —{' '}
                          <span className="font-en">{q.questionEn}</span>
                        </p>
                        {!isRight && (
                          <p className="text-xs text-[#7A4F01]">
                            إجابتك: <span className="font-en font-semibold">{q.options[pickedIdx] ?? '—'}</span> ·
                            الإجابة الصحيحة:{' '}
                            <span className="font-en font-bold text-[#1B4944]">
                              {q.options[q.correctIndex]}
                            </span>
                          </p>
                        )}
                        <p className="text-xs text-[#555C5A]">{q.explanationAr}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
