import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, HelpCircle, MessageSquare, RotateCcw } from 'lucide-react';
import { Exercise } from '../types/lesson';
import { playCorrectSound, playRetrySound } from '../utils/sound';
import { pickEncouragement } from '../utils/storage';
import { SpeakButton } from './MascotTutor';

interface ExerciseCardProps {
  exercise: Exercise;
  onAnswered: (exerciseId: string, correct: boolean) => void;
  onAskTutorAboutExercise: (prompt: string) => void;
  soundEnabled?: boolean;
}

/** الحل لا يظهر إلا مع المحاولة الثالثة. */
const ATTEMPTS_BEFORE_ANSWER = 3;

const KIND_LABELS: Record<Exercise['kind'], string> = {
  fill: 'أكمل الكلمة',
  reorder: 'رتّب',
  match: 'صِل بين الأزواج',
  choice: 'اختر الإجابة',
  truefalse: 'صحيح أم غير صحيح',
};

function shuffleStable<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  let seed = 0;
  for (let i = 0; i < seedStr.length; i += 1) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) % 9973;
  }
  for (let i = arr.length - 1; i > 0; i -= 1) {
    seed = (seed * 17 + 13) % 9973;
    const j = seed % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function ExerciseCard({
  exercise,
  onAnswered,
  onAskTutorAboutExercise,
  soundEnabled = true,
}: ExerciseCardProps) {
  const [attempts, setAttempts] = useState(0);
  const [status, setStatus] = useState<'idle' | 'correct' | 'retry'>('idle');
  const [feedback, setFeedback] = useState('');
  const [showHint, setShowHint] = useState(false);

  const [fillValue, setFillValue] = useState('');
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [selectedTf, setSelectedTf] = useState<boolean | null>(null);

  const [activeLeft, setActiveLeft] = useState<string | null>(null);
  const [matchedPairs, setMatchedPairs] = useState<Record<string, string>>({});
  const [lastMatchGentleMsg, setLastMatchGentleMsg] = useState('');

  useEffect(() => {
    setAttempts(0);
    setStatus('idle');
    setFeedback('');
    setShowHint(false);
    setFillValue('');
    setSelectedIndices([]);
    setSelectedChoice(null);
    setSelectedTf(null);
    setActiveLeft(null);
    setMatchedPairs({});
    setLastMatchGentleMsg('');
  }, [exercise.id]);

  const shuffledRight = useMemo(() => {
    if (exercise.kind !== 'match') return [];
    return shuffleStable(
      exercise.pairs.map((p) => p.right),
      exercise.id
    );
  }, [exercise]);

  const registerOutcome = (correct: boolean, gentleMessage: string) => {
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    if (correct) {
      const cheer = pickEncouragement(Date.now());
      setFeedback(`${cheer.en} ${gentleMessage}`);
      playCorrectSound(soundEnabled);
    } else {
      setFeedback(gentleMessage);
      playRetrySound(soundEnabled);
    }
    setStatus(correct ? 'correct' : 'retry');
    if (nextAttempts === 1 || correct) {
      onAnswered(exercise.id, correct);
    }
  };

  const handleCheckFill = () => {
    if (exercise.kind !== 'fill') return;
    const normalized = fillValue.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!normalized) return;
    const expectedList = [
      exercise.answer.toLowerCase(),
      ...(exercise.acceptAlternatives?.map((a) => a.toLowerCase()) ?? []),
    ];
    if (expectedList.includes(normalized)) {
      registerOutcome(
        true,
        `أحسنت! الكلمة الصحيحة هي: ${exercise.answer}. اقرأ الجملة كاملة مرة واحدة بصوتك.`
      );
    } else if (attempts >= ATTEMPTS_BEFORE_ANSWER - 1) {
      registerOutcome(
        false,
        `محاولة طيبة! الصياغة الصحيحة هي: ${exercise.answer}. جرّب كتابتها الآن ثم أعد قراءتها.`
      );
    } else {
      registerOutcome(false, `قريب جدًا! ${exercise.hintAr} جرّب كتابتها مرة أخرى.`);
    }
  };

  const handleCheckReorder = () => {
    if (exercise.kind !== 'reorder') return;
    if (selectedIndices.length !== exercise.answerTokens.length) return;
    const chosen = selectedIndices.map((idx) => exercise.tokens[idx]);
    const isMatch = chosen.every((t, i) => t === exercise.answerTokens[i]);
    if (isMatch) {
      registerOutcome(true, `رائع! الترتيب الصحيح: ${exercise.correctDisplay} كرّر قراءتها بهدوء.`);
    } else if (attempts >= ATTEMPTS_BEFORE_ANSWER - 1) {
      registerOutcome(
        false,
        `شكرًا لمحاولتك! نرتّبها هكذا: ${exercise.correctDisplay} جرّب أن ترتبها بنفسك الآن.`
      );
    } else {
      registerOutcome(
        false,
        `محاولة جميلة! ${exercise.hintAr} أعد ترتيب الكلمات بخطوة هادئة.`
      );
    }
  };

  const handleCheckChoice = (index: number) => {
    if (exercise.kind !== 'choice') return;
    setSelectedChoice(index);
    if (index === exercise.correctIndex) {
      registerOutcome(true, `ممتاز! ${exercise.explanationAr}`);
    } else if (attempts >= ATTEMPTS_BEFORE_ANSWER - 1) {
      registerOutcome(
        false,
        `قريب جدًا! الإجابة المناسبة هي: ${exercise.options[exercise.correctIndex]}. ${exercise.explanationAr}`
      );
    } else {
      registerOutcome(false, `لنحاول معًا مرة أخرى! ${exercise.simplerHintAr}`);
    }
  };

  const handleCheckTf = (value: boolean) => {
    if (exercise.kind !== 'truefalse') return;
    setSelectedTf(value);
    if (value === exercise.isTrue) {
      registerOutcome(true, `أحسنت! ${exercise.explanationAr}`);
    } else if (attempts >= ATTEMPTS_BEFORE_ANSWER - 1) {
      registerOutcome(
        false,
        `محاولة طيبة! الصحيح أن نقول: ${exercise.isTrue ? 'True' : 'False'}. ${exercise.explanationAr}`
      );
    } else {
      registerOutcome(false, `تحقّق من النص بهدوء! ${exercise.simplerHintAr}`);
    }
  };

  const handleSelectRightMatch = (rightVal: string) => {
    if (exercise.kind !== 'match' || !activeLeft) return;
    const expected = exercise.pairs.find((p) => p.left === activeLeft)?.right;
    if (expected === rightVal) {
      const next = { ...matchedPairs, [activeLeft]: rightVal };
      setMatchedPairs(next);
      setActiveLeft(null);
      setLastMatchGentleMsg('');
      if (Object.keys(next).length === exercise.pairs.length) {
        registerOutcome(true, 'رائع! لقد وصلت جميع الأزواج بنجاح.');
      }
    } else {
      setLastMatchGentleMsg(`جرّب زوجًا آخر لـ ${activeLeft}. ${exercise.simplerHintAr}`);
    }
  };

  const handleResetExercise = () => {
    setStatus('idle');
    setFeedback('');
    setFillValue('');
    setSelectedIndices([]);
    setSelectedChoice(null);
    setSelectedTf(null);
    setActiveLeft(null);
    setMatchedPairs({});
    setLastMatchGentleMsg('');
  };

  const askPrompt =
    exercise.kind === 'fill'
      ? `ساعدني في هذا التمرين من الصفحة ${exercise.pageRef}: ${exercise.promptAr} (${exercise.maskedWord})`
      : exercise.kind === 'reorder'
      ? `ساعدني بخطوة واحدة في ترتيب: ${exercise.tokens.join(' / ')} (من ص ${exercise.pageRef})`
      : exercise.kind === 'choice'
      ? `ساعدني في فهم هذا السؤال من ص ${exercise.pageRef}: ${exercise.questionEn}`
      : exercise.kind === 'truefalse'
      ? `ساعدني في التأكد من هذه الجملة في النص ص ${exercise.pageRef}: ${exercise.statementEn}`
      : `ساعدني في فهم تمرين التوصيل من الصفحة ${exercise.pageRef}.`;

  return (
    <article className="bg-white border border-[#E3E6DF] rounded-[26px] p-5 sm:p-7 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#ECEEE9]">
        <div className="flex items-center gap-2 text-xs text-[#555C5A]">
          <span className="font-bold text-[#1B1F1E]">{KIND_LABELS[exercise.kind]}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-num">الكتيّب ص {exercise.pageRef}</span>
        </div>

        <button
          type="button"
          onClick={() => setShowHint((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2D736B] hover:text-[#235C56] cursor-pointer whitespace-nowrap"
        >
          <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{showHint ? 'إخفاء التلميح' : 'أحتاج تلميحًا'}</span>
        </button>
      </div>

      <h3 className="text-base sm:text-lg font-bold text-[#1B1F1E] leading-relaxed">
        {exercise.promptAr}
      </h3>

      {showHint && (
        <div className="bg-[#ECEEE9] rounded-2xl px-4 py-3 text-sm text-[#555C5A]">
          {attempts >= 1 ? exercise.simplerHintAr : exercise.hintAr}
        </div>
      )}

      {exercise.kind === 'fill' && (
        <div className="space-y-4">
          <div className="bg-[#F7F7F2] border border-[#E3E6DF] rounded-2xl p-4 space-y-2">
            <p className="font-en text-lg sm:text-xl font-medium text-[#1B1F1E] text-center">
              {exercise.sentenceBefore}
              <span className="mx-1.5 font-mono-num text-[#2D736B] font-semibold">
                {exercise.maskedWord}
              </span>
              {exercise.sentenceAfter}
            </p>
            <p className="text-xs text-[#555C5A] text-center">
              معنى الكلمة: {exercise.meaningClueAr}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <label htmlFor={`fill-${exercise.id}`} className="sr-only">
              اكتب الكلمة كاملة بالإنجليزية
            </label>
            <input
              id={`fill-${exercise.id}`}
              type="text"
              dir="ltr"
              value={fillValue}
              onChange={(e) => setFillValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCheckFill();
              }}
              placeholder="Write the word…"
              className="flex-1 px-4 py-2.5 font-en text-base bg-white border border-[#E3E6DF] rounded-xl text-[#1B1F1E] placeholder:text-[#A3ABA6]"
            />
            <button
              type="button"
              onClick={handleCheckFill}
              disabled={fillValue.trim().length === 0}
              className="px-6 py-2.5 text-sm font-semibold text-[#1B1F1E] bg-[#F3A712] hover:bg-[#D9910A] rounded-full transition-colors disabled:opacity-45 cursor-pointer whitespace-nowrap"
            >
              تحقّق
            </button>
          </div>
        </div>
      )}

      {exercise.kind === 'reorder' && (
        <div className="space-y-4">
          <div
            dir="ltr"
            className="min-h-[64px] bg-[#F7F7F2] border border-[#E3E6DF] rounded-2xl p-3 flex flex-wrap items-center gap-2"
          >
            {selectedIndices.length === 0 ? (
              <span className="text-xs text-[#555C5A] w-full text-center font-sans" dir="rtl">
                اضغط على {exercise.mode === 'letters' ? 'الحروف' : 'الكلمات'} بالأسفل بالترتيب الصحيح
              </span>
            ) : (
              selectedIndices.map((tokenIdx, pos) => (
                <button
                  key={`${tokenIdx}-${pos}`}
                  type="button"
                  onClick={() => setSelectedIndices((prev) => prev.filter((_, i) => i !== pos))}
                  className="font-en px-3.5 py-2 text-base font-medium bg-[#2D736B] text-white rounded-xl cursor-pointer hover:bg-[#235C56] transition-colors"
                >
                  {exercise.tokens[tokenIdx]}
                </button>
              ))
            )}
          </div>

          <div dir="ltr" className="flex flex-wrap items-center gap-2 justify-center">
            {exercise.tokens.map((token, idx) => {
              const used = selectedIndices.includes(idx);
              return (
                <button
                  key={`${token}-${idx}`}
                  type="button"
                  disabled={used}
                  onClick={() => setSelectedIndices((prev) => [...prev, idx])}
                  className={`font-en px-4 py-2 text-base font-medium rounded-xl border transition-colors ${
                    used
                      ? 'bg-[#ECEEE9] text-[#A3ABA6] border-[#E3E6DF] cursor-not-allowed'
                      : 'bg-white text-[#1B1F1E] border-[#E3E6DF] hover:border-[#2D736B] hover:bg-[#E2EFED] cursor-pointer'
                  }`}
                >
                  {token}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleCheckReorder}
              disabled={selectedIndices.length !== exercise.answerTokens.length}
              className="px-6 py-2.5 text-sm font-semibold text-[#1B1F1E] bg-[#F3A712] hover:bg-[#D9910A] rounded-full transition-colors disabled:opacity-45 cursor-pointer whitespace-nowrap"
            >
              تحقّق من الترتيب
            </button>
            <button
              type="button"
              onClick={() => setSelectedIndices([])}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-[#555C5A] hover:text-[#1B1F1E] hover:bg-[#ECEEE9] rounded-full transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>مسح</span>
            </button>
          </div>
        </div>
      )}

      {exercise.kind === 'choice' && (
        <div className="space-y-4">
          <div className="bg-[#F7F7F2] border border-[#E3E6DF] rounded-2xl p-4 flex items-center justify-between gap-3">
            <p className="font-en text-lg font-medium text-[#1B1F1E]">
              {exercise.questionEn}
            </p>
            <SpeakButton text={exercise.questionEn} compact label="اسمع" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {exercise.options.map((opt, idx) => {
              const isSelected = selectedChoice === idx;
              const isRight = idx === exercise.correctIndex && status === 'correct';
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleCheckChoice(idx)}
                  className={`font-en px-4 py-3 text-sm sm:text-base font-medium rounded-2xl border transition-colors cursor-pointer min-h-[48px] ${
                    isRight
                      ? 'bg-[#E2EFED] border-[#2D736B] text-[#1B4944]'
                      : isSelected
                      ? 'bg-[#FDF2DA] border-[#F3A712] text-[#7A4F01]'
                      : 'bg-white border-[#E3E6DF] text-[#1B1F1E] hover:border-[#2D736B] hover:bg-[#E2EFED]/50'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {exercise.kind === 'truefalse' && (
        <div className="space-y-4">
          <div className="bg-[#F7F7F2] border border-[#E3E6DF] rounded-2xl p-4 flex items-center justify-between gap-3">
            <p className="font-en text-lg font-medium text-[#1B1F1E]">
              {exercise.statementEn}
            </p>
            <SpeakButton text={exercise.statementEn} compact label="اسمع" />
          </div>
          <div className="grid grid-cols-2 gap-3 max-w-md mx-auto">
            {[
              { val: true, labelAr: 'صحيح', labelEn: 'True' },
              { val: false, labelAr: 'غير صحيح', labelEn: 'False' },
            ].map((btn) => {
              const isPicked = selectedTf === btn.val;
              const isRight = status === 'correct' && btn.val === exercise.isTrue;
              return (
                <button
                  key={btn.labelEn}
                  type="button"
                  onClick={() => handleCheckTf(btn.val)}
                  className={`px-4 py-3 rounded-2xl border text-center transition-colors cursor-pointer min-h-[52px] ${
                    isRight
                      ? 'bg-[#E2EFED] border-[#2D736B] text-[#1B4944]'
                      : isPicked
                      ? 'bg-[#FDF2DA] border-[#F3A712] text-[#7A4F01]'
                      : 'bg-white border-[#E3E6DF] text-[#1B1F1E] hover:border-[#2D736B] hover:bg-[#E2EFED]/50'
                  }`}
                >
                  <span className="block font-semibold text-sm">{btn.labelAr}</span>
                  <span className="block font-en text-xs text-[#555C5A] mt-0.5">{btn.labelEn}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {exercise.kind === 'match' && (
        <div className="space-y-4">
          <p className="text-xs text-[#555C5A]">
            اختر عنصرًا من العمود الأول، ثم اضغط على الزوج المناسب له من العمود الثاني.
          </p>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2.5">
              {exercise.pairs.map((pair) => {
                const isDone = Boolean(matchedPairs[pair.left]);
                const isActive = activeLeft === pair.left;
                return (
                  <button
                    key={pair.left}
                    type="button"
                    disabled={isDone}
                    onClick={() => setActiveLeft(pair.left)}
                    className={`w-full px-3.5 py-2.5 text-sm font-medium rounded-2xl border transition-colors min-h-[46px] ${
                      isDone
                        ? 'bg-[#E2EFED] border-[#2D736B] text-[#1B4944] cursor-default'
                        : isActive
                        ? 'bg-[#FDF2DA] border-[#F3A712] text-[#7A4F01] cursor-pointer'
                        : 'bg-white border-[#E3E6DF] text-[#1B1F1E] hover:border-[#2D736B] cursor-pointer'
                    }`}
                  >
                    <span className="font-en">{pair.left}</span>
                    {isDone && (
                      <span className="block text-xs text-[#2D736B] mt-0.5">
                        ← {matchedPairs[pair.left]}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2.5">
              {shuffledRight.map((rightVal) => {
                const isUsed = Object.values(matchedPairs).includes(rightVal);
                return (
                  <button
                    key={rightVal}
                    type="button"
                    disabled={isUsed || !activeLeft}
                    onClick={() => handleSelectRightMatch(rightVal)}
                    className={`w-full px-3.5 py-2.5 text-sm font-medium rounded-2xl border transition-colors min-h-[46px] ${
                      isUsed
                        ? 'bg-[#E2EFED] border-[#2D736B]/40 text-[#1B4944] opacity-75 cursor-default'
                        : activeLeft
                        ? 'bg-white border-[#2D736B]/50 text-[#1B1F1E] hover:bg-[#E2EFED] cursor-pointer'
                        : 'bg-[#ECEEE9] border-[#E3E6DF] text-[#555C5A] cursor-not-allowed'
                    }`}
                  >
                    <span>{rightVal}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {lastMatchGentleMsg && status !== 'correct' && (
            <p className="text-sm text-[#7A4F01] bg-[#FDF2DA] border border-[#F3A712]/40 rounded-2xl px-4 py-2.5">
              {lastMatchGentleMsg}
            </p>
          )}
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className={`rounded-2xl px-4 py-3.5 text-sm leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-3 border ${
            status === 'correct'
              ? 'bg-[#E2EFED] border-[#2D736B]/40 text-[#1B4944]'
              : 'bg-[#FDF2DA] border-[#F3A712]/50 text-[#7A4F01]'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {status === 'correct' && (
              <CheckCircle2 className="w-5 h-5 text-[#2D736B] shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span>{feedback}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {status === 'retry' && (
              <button
                type="button"
                onClick={handleResetExercise}
                className="px-3.5 py-1.5 text-xs font-medium bg-white border border-[#F3A712]/50 text-[#7A4F01] rounded-full hover:bg-[#FDF2DA] cursor-pointer whitespace-nowrap"
              >
                جرّب مجددًا
              </button>
            )}
            <button
              type="button"
              onClick={() => onAskTutorAboutExercise(askPrompt)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-white border border-[#E3E6DF] text-[#1B1F1E] rounded-full hover:bg-[#ECEEE9] cursor-pointer whitespace-nowrap"
            >
              <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
              <span>اسأل المعلّم</span>
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
