import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileText,
  Lightbulb,
  MessageSquare,
  RotateCcw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { LESSON_ENRICHMENT } from '../data/lessonEnrichment';
import { BookletLesson, TutorMessage } from '../types/lesson';
import { playCelebrateSound, playCorrectSound, playRetrySound } from '../utils/sound';
import { useBook } from '../utils/book';
import { BookPicker } from './BookPicker';
import { ExerciseCard } from './ExerciseCard';
import { MascotTutor, SpeakButton } from './MascotTutor';
import { TutorPanel } from './TutorPanel';
import { VoicePronunciationRecorder } from './VoicePronunciationRecorder';

interface LessonReaderProps {
  lesson: BookletLesson;
  onBack: () => void;
  onAnswered: (exerciseId: string, correct: boolean) => void;
  messages: TutorMessage[];
  onSendMessage: (text: string) => Promise<void>;
  onResetChat: () => void;
  isTutorLoading: boolean;
  isCompleted: boolean;
  onCompleteLesson: (lessonId: string) => void;
  learnedWords: string[];
  onLearnWord: (word: string) => void;
  soundEnabled: boolean;
  nextLesson?: { id: string; titleAr: string } | null;
  onOpenNextLesson?: (lessonId: string) => void;
  onPronunciationDone?: () => void;
}

const STEPS = [
  { id: 1, short: 'الهدف' },
  { id: 2, short: 'التمهيد' },
  { id: 3, short: 'الكلمات' },
  { id: 4, short: 'القاعدة' },
  { id: 5, short: 'الأمثلة' },
  { id: 6, short: 'النشاط' },
  { id: 7, short: 'الاختبار' },
  { id: 8, short: 'التصحيح' },
  { id: 9, short: 'الملخص' },
];

export function LessonReader({
  lesson,
  onBack,
  onAnswered,
  messages,
  onSendMessage,
  onResetChat,
  isTutorLoading,
  isCompleted,
  onCompleteLesson,
  learnedWords,
  onLearnWord,
  soundEnabled,
  nextLesson,
  onOpenNextLesson,
  onPronunciationDone,
}: LessonReaderProps) {
  const book = useBook();
  const [selectedWordIndex, setSelectedWordIndex] = useState(0);
  const [activeExerciseIdx, setActiveExerciseIdx] = useState(0);
  const [showPdfPreview, setShowPdfPreview] = useState(false);
  const [practiceMode, setPracticeMode] = useState<'word' | 'sentence'>('word');

  const [viewMode, setViewMode] = useState<'guided' | 'all'>('guided');
  const [currentStep, setCurrentStep] = useState(1);
  const [miniAnswers, setMiniAnswers] = useState<Record<string, number>>({});
  const [showMiniHints, setShowMiniHints] = useState<Record<string, boolean>>({});
  const [masteryWarning, setMasteryWarning] = useState('');
  const [solvedExerciseIds, setSolvedExerciseIds] = useState<string[]>([]);

  useEffect(() => {
    setSelectedWordIndex(0);
    setActiveExerciseIdx(0);
    setShowPdfPreview(false);
    setPracticeMode('word');
    setCurrentStep(1);
    setMiniAnswers({});
    setShowMiniHints({});
    setMasteryWarning('');
    setSolvedExerciseIds([]);
  }, [lesson.id]);

  const enrich = LESSON_ENRICHMENT[lesson.id];
  const activeWord = lesson.vocabulary[selectedWordIndex] ?? lesson.vocabulary[0];
  const currentExercise = lesson.exercises[activeExerciseIdx] ?? lesson.exercises[0];
  const firstSentence =
    lesson.passage
      .split(/(?<=[.!?])\s+|\n+/)
      .map((s) => s.replace(/^[-0-9)\s]+/, '').trim())
      .find((s) => s.length > 6) ?? lesson.titleEn;

  const miniQuiz = enrich?.miniQuiz ?? [];
  const allMiniAnswered =
    miniQuiz.length === 0 || miniQuiz.every((q) => miniAnswers[q.id] !== undefined);
  const miniScore = miniQuiz.filter((q) => miniAnswers[q.id] === q.correctIndex).length;
  const miniMastered = miniQuiz.length === 0 || miniScore === miniQuiz.length;

  const handleAskTutor = (prompt: string) => {
    void onSendMessage(prompt);
  };

  const showStep = (stepNum: number) => viewMode === 'all' || currentStep === stepNum;

  const goToStep = (stepNum: number) => {
    setMasteryWarning('');
    setCurrentStep(Math.max(1, Math.min(9, stepNum)));
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleGoNext = () => {
    setMasteryWarning('');
    if (currentStep === 7 && miniQuiz.length > 0 && !allMiniAnswered) {
      setMasteryWarning('أجب عن أسئلة الفهم القصيرة أولًا لننتقل إلى التصحيح والملخص! 💪');
      return;
    }
    goToStep(currentStep + 1);
  };

  const handleRetryMissedMini = () => {
    setMiniAnswers((prev) => {
      const next: Record<string, number> = {};
      for (const q of miniQuiz) {
        if (prev[q.id] === q.correctIndex) next[q.id] = prev[q.id];
      }
      return next;
    });
    goToStep(7);
  };

  return (
    <div className="space-y-6">
      {/* Top breadcrumb & controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E3E6DF]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-[#555C5A] hover:text-[#1B1F1E] hover:bg-white border border-transparent hover:border-[#E3E6DF] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
            <span>كل الدروس</span>
          </button>
          <span aria-hidden="true" className="text-[#C7CCC8]">
            |
          </span>
          <div className="text-xs sm:text-sm text-[#555C5A]">
            <span className="font-bold text-[#1B1F1E]">{lesson.titleAr}</span>
            <span aria-hidden="true" className="mx-2">
              ·
            </span>
            <span className="font-mono-num">ص {lesson.pageRef}</span>
            {isCompleted && (
              <span className="mr-2 inline-flex items-center gap-1 text-xs font-bold text-[#2D736B] bg-[#E2EFED] px-2 py-0.5 rounded-full">
                ✓ مكتمل
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#ECEEE9] rounded-xl">
            <button
              type="button"
              onClick={() => setViewMode('guided')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                viewMode === 'guided' ? 'bg-[#2D736B] text-white' : 'text-[#555C5A]'
              }`}
            >
              خطوة بخطوة (9)
            </button>
            <button
              type="button"
              onClick={() => setViewMode('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                viewMode === 'all' ? 'bg-[#2D736B] text-white' : 'text-[#555C5A]'
              }`}
            >
              عرض الدرس كاملًا
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowPdfPreview((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#1B1F1E] bg-white border border-[#E3E6DF] hover:bg-[#ECEEE9] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5 text-[#2D736B]" aria-hidden="true" />
            <span>{showPdfPreview ? 'إخفاء الكتيّب' : `الكتيّب ص ${lesson.pageRef}`}</span>
          </button>

          {book && (
          <a
            href={`${book.url}#page=${lesson.pageRef}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#555C5A] hover:text-[#1B1F1E] rounded-xl transition-colors whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            <span>فتح الملف</span>
          </a>
          )}
        </div>
      </div>

      {/* 9-step visual progress bar */}
      {viewMode === 'guided' && (
        <nav
          aria-label="خطوات الدرس التسع"
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          {STEPS.map((st) => {
            const isActive = currentStep === st.id;
            const isPast = st.id < currentStep || isCompleted;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  setMasteryWarning('');
                  setCurrentStep(st.id);
                }}
                className={`px-3.5 py-2 rounded-2xl text-xs font-bold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#2D736B] text-white border-[#2D736B]'
                    : isPast
                    ? 'bg-[#E2EFED] text-[#1B4944] border-[#2D736B]/30'
                    : 'bg-white text-[#555C5A] border-[#E3E6DF] hover:border-[#2D736B]/50'
                }`}
              >
                <span className="font-mono-num ml-1">{st.id}.</span>
                {st.short}
              </button>
            );
          })}
        </nav>
      )}

      {showPdfPreview && (
        <div className="bg-white border border-[#E3E6DF] rounded-[24px] overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#ECEEE9] flex items-center justify-between text-xs text-[#555C5A]">
            <span>الصفحة الأصلية من كتيّب My World in Words — ص {lesson.pageRef}</span>
            {book && (
            <a
              href={`${book.url}#page=${lesson.pageRef}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#2D736B] font-medium hover:underline"
            >
              فتح في نافذة منفصلة
            </a>
            )}
          </div>
          {book ? (
          <iframe
            title={`صفحة الكتيّب رقم ${lesson.pageRef}`}
            src={`${book.url}#page=${lesson.pageRef}`}
            className="w-full h-[520px] bg-[#F7F7F2]"
          />
          ) : (
            <div className="p-8 text-center">
              <BookPicker className="inline-flex px-6 py-3 text-base font-bold rounded-2xl bg-[#F3A712] hover:bg-[#D9910A]">
                اختر ملف الكتيّب من جهازك
              </BookPicker>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* STEP 1: Title, Objective & Original Booklet Text */}
          {showStep(1) && (
            <section className="bg-white border border-[#E3E6DF] rounded-[26px] p-6 sm:p-7 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <MascotTutor mood="waving" size={56} />
                  <div>
                    <span className="text-[11px] font-bold text-[#2D736B]">
                      الخطوة 1 · عنوان الدرس والهدف منه
                    </span>
                    <h1 className="text-xl sm:text-2xl font-bold text-[#1B1F1E] text-balance">
                      {lesson.titleAr}
                    </h1>
                    <p className="font-en text-sm text-[#555C5A]">{lesson.titleEn}</p>
                  </div>
                </div>
                <span className="text-xs font-mono-num text-[#555C5A]">PDF ص {lesson.pageRef}</span>
              </div>

              {enrich?.objectiveAr && (
                <div className="bg-[#E2EFED] border border-[#2D736B]/25 rounded-2xl p-4 text-sm text-[#1B4944] leading-relaxed">
                  <strong>🎯 هدف اليوم:</strong> {enrich.objectiveAr}
                </div>
              )}

              <div className="bg-[#F7F7F2] border border-[#E3E6DF] rounded-2xl p-5 sm:p-6 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#555C5A]">نص القراءة من الكتيّب:</span>
                  <div className="flex items-center gap-1.5">
                    <SpeakButton text={lesson.passage} label="استمع للنص" compact />
                    <SpeakButton text={lesson.passage} label="ببطء" slow compact />
                  </div>
                </div>
                <p
                  dir="ltr"
                  className="font-en text-lg sm:text-[1.15rem] leading-9 text-[#1B1F1E] whitespace-pre-line font-normal"
                >
                  {lesson.passage}
                </p>
              </div>
            </section>
          )}

          {/* STEP 2: Warm-up Hook */}
          {showStep(2) && (
            <section className="bg-white border border-[#E3E6DF] rounded-[26px] p-6 space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold text-[#2D736B]">
                <Lightbulb className="w-4 h-4 text-[#F3A712]" />
                <span>الخطوة 2 · تمهيد بسيط</span>
              </div>
              <p className="text-base font-bold text-[#1B1F1E] leading-relaxed">
                {enrich?.warmupAr ?? lesson.summaryAr}
              </p>

              <div className="bg-[#FDF2DA] border border-[#F3A712]/40 rounded-2xl p-4 space-y-2">
                <h2 className="text-sm font-bold text-[#7A4F01]">خمّن المعنى من السياق أولًا:</h2>
                <p className="text-sm leading-7 text-[#7A4F01]/90">{lesson.guessQuestionAr}</p>
                <button
                  type="button"
                  onClick={() =>
                    handleAskTutor(`أريد أن أخمّن المعنى في سؤالك: ${lesson.guessQuestionAr}`)
                  }
                  className="text-xs font-bold text-[#2D736B] hover:underline cursor-pointer"
                >
                  اكتب تخمينك للمعلّم الآن ←
                </button>
              </div>
            </section>
          )}

          {/* STEP 3: New Visual Vocabulary + Audio + Voice Recorder */}
          {showStep(3) && (
            <section className="bg-white border border-[#E3E6DF] rounded-[26px] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[#1B1F1E] flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-[#2D736B]" aria-hidden="true" />
                  <span>الخطوة 3 · الكلمات الجديدة مع الصور والنطق</span>
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    handleAskTutor(
                      `ساعدني في قراءة النص من ص ${lesson.pageRef} كلمة بكلمة، وابدأ بأول جملة فقط.`
                    )
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2D736B] hover:text-[#235C56] cursor-pointer whitespace-nowrap"
                >
                  <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>تدرّب مع المعلّم</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {lesson.vocabulary.map((item, idx) => {
                  const isActive = idx === selectedWordIndex;
                  const detail = enrich?.vocabDetails[item.word];
                  const isLearned = learnedWords.includes(item.word);
                  return (
                    <div
                      key={item.word}
                      onClick={() => setSelectedWordIndex(idx)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') setSelectedWordIndex(idx);
                      }}
                      className={`rounded-2xl p-4 border-2 text-center space-y-2 transition-all cursor-pointer ${
                        isActive
                          ? 'bg-[#E2EFED] border-[#2D736B]'
                          : 'bg-[#F7F7F2] border-[#E3E6DF] hover:border-[#2D736B]/50'
                      }`}
                    >
                      <span className="text-4xl block" aria-hidden="true">
                        {detail?.emoji ?? '✨'}
                      </span>
                      <p className="font-en text-lg font-bold text-[#1B1F1E]">{item.word}</p>
                      <p className="text-sm font-bold text-[#2D736B]">
                        {detail?.arabic ?? item.word}
                      </p>
                      <div className="flex items-center justify-center gap-1.5 pt-1">
                        <SpeakButton text={item.word} label="اسمع" compact />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onLearnWord(item.word);
                            playCorrectSound(soundEnabled);
                          }}
                          className={`px-2.5 py-1.5 text-xs font-bold rounded-full cursor-pointer ${
                            isLearned
                              ? 'bg-[#2D736B] text-white'
                              : 'bg-white border border-[#E3E6DF] text-[#1B1F1E] hover:bg-[#FDF2DA]'
                          }`}
                        >
                          {isLearned ? 'حفظتها ✓' : '+ حفظ'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {activeWord && (
                <div className="bg-[#E2EFED] border border-[#2D736B]/25 rounded-2xl px-4 py-3 text-sm leading-relaxed text-[#1B1F1E]">
                  <span className="font-en font-semibold">{activeWord.word}</span>
                  <span className="mx-2 text-[#555C5A]">·</span>
                  <span className="font-semibold text-[#1B4944]">({activeWord.approx})</span>
                  <span className="mx-2 text-[#555C5A]">·</span>
                  <span className="text-[#1B1F1E]/85">{activeWord.tip}</span>
                </div>
              )}

              {enrich?.extraCards && enrich.extraCards.length > 0 && (
                <div className="pt-2 space-y-2.5">
                  <p className="text-xs font-bold text-[#555C5A]">
                    كلمات مساعدة أخرى من هذا الدرس:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {enrich.extraCards.map((extra) => {
                      const isLearned = learnedWords.includes(extra.word);
                      return (
                        <div
                          key={extra.word}
                          className="bg-[#F7F7F2] border border-[#E3E6DF] rounded-2xl p-3.5 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="text-2xl shrink-0" aria-hidden="true">
                              {extra.emoji}
                            </span>
                            <div className="min-w-0">
                              <p className="font-en text-sm font-bold text-[#1B1F1E] truncate">
                                {extra.word}
                              </p>
                              <p className="text-xs text-[#2D736B] font-semibold truncate">
                                {extra.arabic}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <SpeakButton text={extra.word} label="" compact />
                            <button
                              type="button"
                              onClick={() => {
                                onLearnWord(extra.word);
                                playCorrectSound(soundEnabled);
                              }}
                              className={`px-2 py-1 text-[11px] font-bold rounded-full cursor-pointer ${
                                isLearned
                                  ? 'bg-[#2D736B] text-white'
                                  : 'bg-white border border-[#E3E6DF] text-[#1B1F1E]'
                              }`}
                            >
                              {isLearned ? '✓' : '+'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="pt-2 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#555C5A]">
                    تدرّب بصوتك مع تقييم المعلّم:
                  </span>
                  <div className="flex items-center gap-1 p-1 bg-[#ECEEE9] rounded-xl">
                    <button
                      type="button"
                      onClick={() => setPracticeMode('word')}
                      className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                        practiceMode === 'word'
                          ? 'bg-[#2D736B] text-white'
                          : 'text-[#555C5A] hover:text-[#1B1F1E]'
                      }`}
                    >
                      الكلمة المختارة
                    </button>
                    <button
                      type="button"
                      onClick={() => setPracticeMode('sentence')}
                      className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                        practiceMode === 'sentence'
                          ? 'bg-[#2D736B] text-white'
                          : 'text-[#555C5A] hover:text-[#1B1F1E]'
                      }`}
                    >
                      جملة من النص
                    </button>
                  </div>
                </div>

                <VoicePronunciationRecorder
                  targetText={
                    practiceMode === 'word' && activeWord ? activeWord.word : firstSentence
                  }
                  pageRef={lesson.pageRef}
                  isExtra={practiceMode === 'word' && Boolean(activeWord?.isExtra)}
                  onAssessed={(_t, res) => {
                    if (res.clearAudio) onPronunciationDone?.();
                  }}
                  titleAr={
                    practiceMode === 'word'
                      ? 'اختبر نطق هذه الكلمة بصوتك'
                      : 'اختبر قراءة الجملة الأولى من النص'
                  }
                />
              </div>
            </section>
          )}

          {/* STEP 4: Simplified Grammar */}
          {showStep(4) && enrich && (
            <section className="bg-white border border-[#E3E6DF] rounded-[26px] p-6 space-y-4">
              <span className="text-xs font-bold text-[#2D736B]">الخطوة 4 · شرح القاعدة ببساطة</span>
              <h2 className="text-xl font-bold text-[#1B1F1E]">🧩 {enrich.grammarTitleAr}</h2>
              <p className="text-sm leading-8 text-[#1B1F1E]/90">{enrich.grammarExplanationAr}</p>
              <div className="bg-[#FDF2DA] border border-[#F3A712]/50 rounded-2xl p-4 text-center">
                <p className="font-en text-base sm:text-lg font-bold text-[#7A4F01]">
                  {enrich.grammarPatternEn}
                </p>
              </div>
            </section>
          )}

          {/* STEP 5: Translated Examples + Short Dialogue */}
          {showStep(5) && (
            <section className="bg-white border border-[#E3E6DF] rounded-[26px] p-6 space-y-5">
              <span className="text-xs font-bold text-[#2D736B]">
                الخطوة 5 · أمثلة تطبيقية مترجمة وحوار قصير
              </span>

              {enrich?.examples && (
                <div className="space-y-2.5">
                  <h2 className="text-base font-bold text-[#1B1F1E]">أمثلة مترجمة من الدرس:</h2>
                  {enrich.examples.map((ex, i) => (
                    <div
                      key={i}
                      className="bg-[#F7F7F2] border border-[#E3E6DF] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="space-y-1">
                        <p className="font-en text-base font-bold text-[#1B1F1E]">{ex.en}</p>
                        <p className="text-xs text-[#555C5A]">{ex.ar}</p>
                      </div>
                      <SpeakButton text={ex.en} compact label="اسمع" />
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-[#1B1F1E]">حوار قصير من الدرس</h2>
                  <button
                    type="button"
                    onClick={() =>
                      handleAskTutor(
                        `لنمارس الحوار القصير من الدرس ص ${lesson.pageRef}؛ اسألني سؤالًا واحدًا فقط وانتظر جوابي.`
                      )
                    }
                    className="text-xs font-semibold text-[#2D736B] hover:text-[#235C56] cursor-pointer whitespace-nowrap"
                  >
                    جرّب الحوار مع المعلّم
                  </button>
                </div>

                <div className="space-y-2.5">
                  {lesson.dialogue.map((line, i) => (
                    <div
                      key={`${line.speaker}-${i}`}
                      className="bg-[#ECEEE9] rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5"
                    >
                      <p dir="ltr" className="font-en text-base text-[#1B1F1E]">
                        <span className="font-semibold text-[#2D736B] mr-2">{line.speaker}:</span>
                        {line.english}
                      </p>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs text-[#555C5A]">{line.hintAr}</span>
                        <SpeakButton text={line.english} compact label="" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* STEP 6: Short Interactive Activity */}
          {showStep(6) && currentExercise && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-[#1B1F1E]">
                    الخطوة 6 · نشاط تفاعلي قصير
                  </h2>
                  {solvedExerciseIds.length > 0 && (
                    <span className="text-[11px] font-bold font-mono-num bg-[#E2EFED] text-[#1B4944] px-2.5 py-0.5 rounded-full">
                      تم حل {solvedExerciseIds.length} / {lesson.exercises.length}
                    </span>
                  )}
                </div>
                {lesson.exercises.length > 1 && (
                  <div className="flex items-center gap-1 p-1 bg-[#ECEEE9] rounded-xl">
                    {lesson.exercises.map((ex, idx) => (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => setActiveExerciseIdx(idx)}
                        className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer font-mono-num whitespace-nowrap ${
                          idx === activeExerciseIdx
                            ? 'bg-[#2D736B] text-white'
                            : 'text-[#555C5A] hover:text-[#1B1F1E]'
                        }`}
                      >
                        {idx + 1} / {lesson.exercises.length}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <ExerciseCard
                exercise={currentExercise}
                onAnswered={(exId, correct) => {
                  onAnswered(exId, correct);
                  if (correct) {
                    setSolvedExerciseIds((prev) =>
                      prev.includes(exId) ? prev : [...prev, exId]
                    );
                  }
                }}
                onAskTutorAboutExercise={handleAskTutor}
                soundEnabled={soundEnabled}
              />
            </div>
          )}

          {/* STEP 7: Mini Understanding Quiz */}
          {showStep(7) && miniQuiz.length > 0 && (
            <section className="bg-white border border-[#E3E6DF] rounded-[26px] p-6 space-y-5">
              <div className="space-y-1">
                <span className="text-xs font-bold text-[#2D736B]">
                  الخطوة 7 · اختبار صغير لتقييم الفهم
                </span>
                <h2 className="text-lg font-bold text-[#1B1F1E]">
                  تحقّق من فهمك قبل أن ننتقل للدرس التالي!
                </h2>
              </div>

              <div className="space-y-5">
                {miniQuiz.map((q, qIdx) => {
                  const picked = miniAnswers[q.id];
                  const showHint = showMiniHints[q.id];
                  return (
                    <div key={q.id} className="bg-[#F7F7F2] rounded-2xl p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-bold text-[#1B1F1E]">
                          {qIdx + 1}. {q.questionAr}{' '}
                          <span className="font-en text-[#2D736B]">{q.questionEn}</span>
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            setShowMiniHints((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                          }
                          className="text-[11px] font-bold text-[#7A4F01] bg-[#FDF2DA] px-2.5 py-1 rounded-full shrink-0 cursor-pointer"
                        >
                          {showHint ? 'إخفاء' : 'تلميح'}
                        </button>
                      </div>

                      {showHint && (
                        <p className="text-xs text-[#7A4F01] bg-[#FDF2DA] rounded-xl px-3 py-2">
                          💡 {q.hintAr}
                        </p>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {q.options.map((opt, idx) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => {
                              setMiniAnswers((prev) => ({ ...prev, [q.id]: idx }));
                              if (idx === q.correctIndex) playCorrectSound(soundEnabled);
                              else playRetrySound(soundEnabled);
                            }}
                            className={`px-3.5 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer transition-colors ${
                              picked === idx
                                ? 'bg-[#2D736B] text-white border-[#2D736B]'
                                : 'bg-white text-[#1B1F1E] border-[#E3E6DF] hover:border-[#2D736B]'
                            }`}
                          >
                            <span className="font-en">{opt}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {masteryWarning && (
                <p className="text-sm font-semibold text-[#7A4F01] bg-[#FDF2DA] rounded-2xl px-4 py-3">
                  {masteryWarning}
                </p>
              )}
            </section>
          )}

          {/* STEP 8: Correction & Gentle Explanations */}
          {showStep(8) && miniQuiz.length > 0 && (
            <section className="bg-white border border-[#E3E6DF] rounded-[26px] p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-[#2D736B]">
                    الخطوة 8 · تصحيح الإجابات مع التفسير
                  </span>
                  <h2 className="text-lg font-bold text-[#1B1F1E]">
                    {allMiniAnswered
                      ? miniScore === miniQuiz.length
                        ? 'Excellent! 🎉 كل إجاباتك صحيحة!'
                        : `نتيجتك: ${miniScore} من ${miniQuiz.length} — هيا نراجع التفسير معًا!`
                      : 'أجب عن الاختبار في الخطوة 7 أولًا لرؤية نتيجتك الشخصية.'}
                  </h2>
                </div>
              </div>

              <div className="space-y-3">
                {miniQuiz.map((q) => {
                  const picked = miniAnswers[q.id];
                  const isRight = picked === q.correctIndex;
                  return (
                    <div
                      key={q.id}
                      className={`rounded-2xl p-4 border space-y-1.5 ${
                        picked === undefined
                          ? 'bg-[#F7F7F2] border-[#E3E6DF]'
                          : isRight
                          ? 'bg-[#E2EFED] border-[#2D736B]/40'
                          : 'bg-[#FDF2DA] border-[#F3A712]/50'
                      }`}
                    >
                      <p className="text-sm font-bold text-[#1B1F1E]">
                        {isRight ? '✅ ' : '💡 '}
                        {q.questionAr}
                      </p>
                      <p className="text-xs text-[#1B4944]">
                        الإجابة الصحيحة:{' '}
                        <strong className="font-en">{q.options[q.correctIndex]}</strong> —{' '}
                        {q.explanationAr}
                      </p>
                    </div>
                  );
                })}
              </div>

              {allMiniAnswered && !miniMastered && (
                <div className="pt-2 flex flex-wrap items-center justify-between gap-3 bg-[#FDF2DA] rounded-2xl p-4">
                  <p className="text-xs font-semibold text-[#7A4F01]">
                    قبل الانتقال لدرس جديد، لنتأكد أنك أتقنت كل سؤال في هذا الدرس!
                  </p>
                  <button
                    type="button"
                    onClick={handleRetryMissedMini}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#F3A712] text-[#1B1F1E] rounded-full cursor-pointer hover:bg-[#D9910A]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>أعد السؤال الذي أخطأت فيه</span>
                  </button>
                </div>
              )}
            </section>
          )}

          {/* STEP 9: Final Summary & Complete Lesson Reward */}
          {showStep(9) && (
            <section className="bg-white border-2 border-[#2D736B]/30 rounded-[26px] p-6 sm:p-7 space-y-5">
              <div className="flex items-center gap-3">
                <Trophy className="w-8 h-8 text-[#F3A712]" />
                <div>
                  <span className="text-xs font-bold text-[#2D736B]">
                    الخطوة 9 · ملخص نهائي للدرس
                  </span>
                  <h2 className="text-xl font-bold text-[#1B1F1E]">ماذا تعلّمنا اليوم؟</h2>
                </div>
              </div>

              <ul className="space-y-2.5">
                {(enrich?.summaryPointsAr ?? [lesson.summaryAr]).map((pt) => (
                  <li
                    key={pt}
                    className="flex items-start gap-2.5 text-sm leading-relaxed text-[#1B1F1E]"
                  >
                    <CheckCircle2 className="w-5 h-5 text-[#2D736B] shrink-0 mt-0.5" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>

              {nextLesson && onOpenNextLesson && miniQuiz.length > 0 && !miniMastered && (
                <div className="bg-[#FDF2DA] border border-[#F3A712]/40 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#7A4F01]">
                  <span>
                    💡 نصيحة المعلّم: أتقن اختبار الفهم القصير أولًا ({miniScore}/{miniQuiz.length}) قبل الانتقال إلى الدرس التالي!
                  </span>
                  <button
                    type="button"
                    onClick={handleRetryMissedMini}
                    className="font-bold underline cursor-pointer"
                  >
                    مراجعة الاختبار الآن
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onCompleteLesson(lesson.id);
                    playCelebrateSound(soundEnabled);
                  }}
                  className={`inline-flex items-center gap-2 px-6 py-3.5 text-sm font-bold rounded-full cursor-pointer transition-colors ${
                    isCompleted
                      ? 'bg-[#E2EFED] text-[#1B4944]'
                      : 'bg-[#F3A712] text-[#1B1F1E] hover:bg-[#D9910A]'
                  }`}
                >
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {isCompleted ? 'أتممت هذا الدرس بنجاح ✓' : 'أنهيت الدرس! احصل على +30 نقطة ⭐'}
                  </span>
                </button>

                {nextLesson && onOpenNextLesson && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!isCompleted) onCompleteLesson(lesson.id);
                      onOpenNextLesson(nextLesson.id);
                    }}
                    className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-bold text-white bg-[#2D736B] hover:bg-[#235C56] rounded-full cursor-pointer"
                  >
                    <span>الدرس التالي: {nextLesson.titleAr}</span>
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                )}
              </div>
            </section>
          )}

          {/* Step navigation footer in guided mode */}
          {viewMode === 'guided' && (
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                disabled={currentStep === 1}
                onClick={() => goToStep(currentStep - 1)}
                className="inline-flex items-center gap-1.5 px-5 py-3 text-sm font-semibold bg-white border border-[#E3E6DF] hover:bg-[#ECEEE9] rounded-xl disabled:opacity-40 cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
                <span>الخطوة السابقة</span>
              </button>

              <span className="text-xs font-mono-num text-[#555C5A]">
                {currentStep} / 9
              </span>

              <button
                type="button"
                disabled={currentStep === 9}
                onClick={handleGoNext}
                className="inline-flex items-center gap-1.5 px-6 py-3 text-sm font-bold text-white bg-[#2D736B] hover:bg-[#235C56] rounded-xl disabled:opacity-40 cursor-pointer"
              >
                <span>الخطوة التالية</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <TutorPanel
            lesson={lesson}
            messages={messages}
            onSendMessage={onSendMessage}
            onResetChat={onResetChat}
            isLoading={isTutorLoading}
            compact
          />
        </div>
      </div>
    </div>
  );
}
