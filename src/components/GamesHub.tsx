import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FlipHorizontal2,
  Gamepad2,
  Headphones,
  Image as ImageIcon,
  ListChecks,
  PenLine,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trophy,
  Type,
  Volume2,
} from 'lucide-react';
import { ALL_EXERCISES, BOOKLET_UNITS } from '../data/bookletLessons';
import { buildAllVocabVisualCards } from '../data/lessonEnrichment';
import { QUIZ_BANK } from '../data/unitReviews';
import { SkillId, UnitId, VocabVisualCard } from '../types/lesson';
import { playCelebrateSound, playCorrectSound, playRetrySound } from '../utils/sound';
import { speakEnglish } from '../utils/speech';
import { pickEncouragement } from '../utils/storage';
import { ExerciseCard } from './ExerciseCard';
import { MascotTutor, SpeakButton } from './MascotTutor';

type GameMode =
  | 'flashcards'
  | 'picture-match'
  | 'listening'
  | 'scramble'
  | 'choice'
  | 'sentence'
  | 'fill'
  | 'truefalse'
  | 'unit-challenge';

interface GamesHubProps {
  soundEnabled: boolean;
  learnedWords: string[];
  onLearnWord: (word: string) => void;
  onReward: (opts: {
    points: number;
    stars?: number;
    gameWon?: boolean;
    skill?: SkillId;
    correct?: boolean;
  }) => void;
  onAskTutor: (prompt: string, lessonId?: string) => void;
}

const GAME_TABS: Array<{ id: GameMode; label: string; emoji: string; icon: typeof Gamepad2 }> = [
  { id: 'flashcards', label: 'بطاقات الكلمات', emoji: '🃏', icon: FlipHorizontal2 },
  { id: 'picture-match', label: 'توصيل بالصور', emoji: '🖼️', icon: ImageIcon },
  { id: 'listening', label: 'استمع واختر', emoji: '🎧', icon: Headphones },
  { id: 'scramble', label: 'رتّب الحروف', emoji: '🔤', icon: Type },
  { id: 'choice', label: 'اختر الإجابة', emoji: '✅', icon: ListChecks },
  { id: 'sentence', label: 'رتّب الجملة', emoji: '🧩', icon: Shuffle },
  { id: 'fill', label: 'املأ الفراغ', emoji: '✍️', icon: PenLine },
  { id: 'truefalse', label: 'صح أم خطأ', emoji: '⚖️', icon: CheckCircle2 },
  { id: 'unit-challenge', label: 'مسابقة الوحدة', emoji: '🏆', icon: Trophy },
];

function shuffleArray<T>(items: T[], seedOffset = 1): T[] {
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

export function GamesHub({
  soundEnabled,
  learnedWords,
  onLearnWord,
  onReward,
  onAskTutor,
}: GamesHubProps) {
  const [unitFilter, setUnitFilter] = useState<UnitId | 'all'>('all');
  const [mode, setMode] = useState<GameMode>('flashcards');
  const [streak, setStreak] = useState(0);
  const [roundSeed, setRoundSeed] = useState(1);
  const [banner, setBanner] = useState<{ en: string; ar: string } | null>(null);

  const cards = useMemo(() => buildAllVocabVisualCards(unitFilter), [unitFilter]);

  const showCheer = () => {
    setStreak((s) => s + 1);
    const cheer = pickEncouragement(Date.now());
    setBanner(cheer);
    window.setTimeout(() => setBanner(null), 2200);
  };

  const resetStreak = () => {
    setStreak(0);
  };

  // Filtered booklet exercises for choice / sentence / fill / truefalse modes
  const matchingExercises = useMemo(() => {
    const byUnit =
      unitFilter === 'all' ? ALL_EXERCISES : ALL_EXERCISES.filter((e) => e.unitId === unitFilter);
    if (mode === 'choice') return byUnit.filter((e) => e.kind === 'choice');
    if (mode === 'sentence') return byUnit.filter((e) => e.kind === 'reorder' && e.mode === 'words');
    if (mode === 'fill') return byUnit.filter((e) => e.kind === 'fill');
    if (mode === 'truefalse') return byUnit.filter((e) => e.kind === 'truefalse');
    return [];
  }, [unitFilter, mode]);

  const [exIdx, setExIdx] = useState(0);
  useEffect(() => {
    setExIdx(0);
  }, [mode, unitFilter]);

  const currentEx =
    matchingExercises[Math.min(exIdx, Math.max(0, matchingExercises.length - 1))] ?? null;

  return (
    <div className="space-y-6">
      {/* Header banner with cartoon mascot */}
      <section className="bg-white border border-[#E3E6DF] rounded-[28px] p-5 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <MascotTutor mood={banner ? 'cheering' : 'waving'} size={72} />
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold text-[#1B1F1E]">
              صالة الألعاب التعليمية 🎮
            </h1>
            <p className="text-sm text-[#555C5A] leading-relaxed">
              تعلّم باللعب والصور والصوت! كل لعبة تكسبك نقاطًا ونجومًا وتساعدك على تثبيت الكلمات.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {banner && (
            <div className="px-4 py-2 rounded-2xl bg-[#FDF2DA] border border-[#F3A712]/50 text-sm font-bold text-[#7A4F01]">
              <span className="font-en">{banner.en}</span> · {banner.ar}
            </div>
          )}
          <div className="px-4 py-2 rounded-2xl bg-[#E2EFED] text-[#1B4944] text-xs font-bold font-mono-num">
            🔥 سلسلة: {streak}
          </div>
        </div>
      </section>

      {/* Unit filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#ECEEE9] rounded-xl">
          <button
            type="button"
            onClick={() => {
              setUnitFilter('all');
              setRoundSeed((r) => r + 1);
            }}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              unitFilter === 'all'
                ? 'bg-[#2D736B] text-white'
                : 'text-[#555C5A] hover:text-[#1B1F1E]'
            }`}
          >
            كل الوحدات
          </button>
          {BOOKLET_UNITS.map((unit) => (
            <button
              key={unit.id}
              type="button"
              onClick={() => {
                setUnitFilter(unit.id);
                setRoundSeed((r) => r + 1);
              }}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                unitFilter === unit.id
                  ? 'bg-[#2D736B] text-white'
                  : 'text-[#555C5A] hover:text-[#1B1F1E]'
              }`}
            >
              {unit.titleAr.split('،')[0]}
            </button>
          ))}
        </div>

        <span className="text-xs text-[#555C5A] font-mono-num">
          {cards.length} كلمة جاهزة للّعب
        </span>
      </div>

      {/* 9 Game Mode Buttons */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {GAME_TABS.map((tab) => {
          const isActive = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setMode(tab.id);
                setRoundSeed((r) => r + 1);
              }}
              className={`flex items-center gap-2.5 px-4 py-3.5 rounded-2xl border text-right font-semibold text-sm transition-all cursor-pointer min-h-[56px] ${
                isActive
                  ? 'bg-[#2D736B] text-white border-[#2D736B] shadow-sm'
                  : 'bg-white text-[#1B1F1E] border-[#E3E6DF] hover:border-[#2D736B]/60 hover:bg-[#E2EFED]/40'
              }`}
            >
              <span className="text-lg shrink-0" aria-hidden="true">
                {tab.emoji}
              </span>
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Game Content */}
      {mode === 'flashcards' && (
        <FlashcardsGame
          cards={cards}
          learnedWords={learnedWords}
          soundEnabled={soundEnabled}
          onLearnWord={(word) => {
            onLearnWord(word);
            playCorrectSound(soundEnabled);
            showCheer();
          }}
        />
      )}

      {mode === 'picture-match' && (
        <PictureMatchGame
          key={`pm-${unitFilter}-${roundSeed}`}
          cards={cards}
          roundSeed={roundSeed}
          soundEnabled={soundEnabled}
          onWin={() => {
            playCelebrateSound(soundEnabled);
            showCheer();
            onReward({ points: 25, stars: 1, gameWon: true, skill: 'vocabulary', correct: true });
          }}
          onNewRound={() => setRoundSeed((r) => r + 1)}
          onMiss={() => {
            playRetrySound(soundEnabled);
            resetStreak();
            onReward({ points: 0, skill: 'vocabulary', correct: false });
          }}
        />
      )}

      {mode === 'listening' && (
        <ListeningGame
          key={`ls-${unitFilter}-${roundSeed}`}
          cards={cards}
          roundSeed={roundSeed}
          soundEnabled={soundEnabled}
          onWin={() => {
            playCorrectSound(soundEnabled);
            showCheer();
            onReward({ points: 20, stars: 1, gameWon: true, skill: 'listening', correct: true });
          }}
          onMiss={() => {
            playRetrySound(soundEnabled);
            resetStreak();
            onReward({ points: 0, skill: 'listening', correct: false });
          }}
          onNewRound={() => setRoundSeed((r) => r + 1)}
        />
      )}

      {mode === 'scramble' && (
        <LetterScrambleGame
          key={`sc-${unitFilter}-${roundSeed}`}
          cards={cards}
          roundSeed={roundSeed}
          soundEnabled={soundEnabled}
          onWin={() => {
            playCorrectSound(soundEnabled);
            showCheer();
            onReward({ points: 20, stars: 1, gameWon: true, skill: 'writing', correct: true });
          }}
          onMiss={() => {
            playRetrySound(soundEnabled);
            resetStreak();
            onReward({ points: 0, skill: 'writing', correct: false });
          }}
          onNewRound={() => setRoundSeed((r) => r + 1)}
        />
      )}

      {mode === 'unit-challenge' && (
        <UnitChallengeGame
          key={`uc-${unitFilter}-${roundSeed}`}
          unitFilter={unitFilter}
          roundSeed={roundSeed}
          soundEnabled={soundEnabled}
          onQuestionResult={(skill, correct) => {
            onReward({ points: correct ? 10 : 0, skill, correct });
          }}
          onComplete={(won) => {
            if (won) {
              playCelebrateSound(soundEnabled);
              showCheer();
              onReward({ points: 30, stars: 2, gameWon: true });
            } else {
              playRetrySound(soundEnabled);
            }
          }}
          onNewRound={() => setRoundSeed((r) => r + 1)}
        />
      )}

      {(mode === 'choice' || mode === 'sentence' || mode === 'fill' || mode === 'truefalse') && (
        <div className="max-w-3xl mx-auto space-y-4">
          {currentEx ? (
            <>
              <div className="flex items-center justify-between text-xs text-[#555C5A] font-mono-num">
                <span>
                  سؤال {exIdx + 1} من {matchingExercises.length}
                </span>
                <span>كل إجابة صحيحة = +10 نقاط</span>
              </div>

              <ExerciseCard
                exercise={currentEx}
                soundEnabled={soundEnabled}
                onAnswered={(_id, correct) => {
                  const skill: SkillId =
                    mode === 'sentence' || mode === 'fill' ? 'writing' : 'reading';
                  if (correct) {
                    showCheer();
                    onReward({ points: 10, gameWon: false, skill, correct: true });
                  } else {
                    resetStreak();
                    onReward({ points: 0, skill, correct: false });
                  }
                }}
                onAskTutorAboutExercise={(prompt) => onAskTutor(prompt, currentEx.lessonId)}
              />

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setExIdx((i) => Math.max(0, i - 1))}
                  disabled={exIdx === 0}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold bg-white border border-[#E3E6DF] rounded-xl disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                  <span>السابق</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setExIdx((i) => Math.min(matchingExercises.length - 1, i + 1))
                  }
                  disabled={exIdx >= matchingExercises.length - 1}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-white bg-[#2D736B] hover:bg-[#235C56] rounded-xl disabled:opacity-40 cursor-pointer"
                >
                  <span>التالي</span>
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            <div className="bg-white border border-[#E3E6DF] rounded-3xl p-8 text-center text-sm text-[#555C5A]">
              لا يوجد هذا النوع من التمارين في الوحدة المختارة. اختر «كل الوحدات» لمزيد من الألعاب!
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ==================== 1. Flashcards Game ==================== */
function FlashcardsGame({
  cards,
  learnedWords,
  soundEnabled,
  onLearnWord,
}: {
  cards: VocabVisualCard[];
  learnedWords: string[];
  soundEnabled: boolean;
  onLearnWord: (word: string) => void;
}) {
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    setIdx(0);
    setFlipped(false);
  }, [cards.length]);

  const card = cards[Math.min(idx, Math.max(0, cards.length - 1))];
  if (!card) return null;

  const isLearned = learnedWords.includes(card.word);

  return (
    <div className="max-w-xl mx-auto space-y-4">
      <div className="flex items-center justify-between text-xs text-[#555C5A] font-mono-num">
        <span>
          بطاقة {idx + 1} / {cards.length}
        </span>
        <span>اضغط على البطاقة لقلبها ورؤية الترجمة</span>
      </div>

      <button
        type="button"
        onClick={() => setFlipped((f) => !f)}
        className={`w-full min-h-[290px] rounded-[32px] p-8 border-2 transition-all cursor-pointer flex flex-col items-center justify-center gap-4 text-center ${
          flipped
            ? 'bg-[#E2EFED] border-[#2D736B]'
            : 'bg-white border-[#E3E6DF] hover:border-[#2D736B]/50'
        }`}
      >
        <span className="text-6xl" aria-hidden="true">
          {card.emoji}
        </span>

        {!flipped ? (
          <>
            <p className="font-en text-4xl font-bold text-[#1B1F1E]">{card.word}</p>
            <p className="text-sm font-semibold text-[#2D736B]">({card.approx})</p>
            <p className="text-xs text-[#555C5A]">اضغط هنا لقلب البطاقة ↻</p>
          </>
        ) : (
          <>
            <p className="text-3xl font-bold text-[#1B4944]">{card.arabic}</p>
            <p className="font-en text-base text-[#1B1F1E] font-medium bg-white/80 px-4 py-2 rounded-2xl">
              {card.exampleEn}
            </p>
            <p className="text-sm text-[#555C5A]">{card.exampleAr}</p>
            <p className="text-xs text-[#2D736B]">{card.tip}</p>
          </>
        )}
      </button>

      <div className="flex flex-wrap items-center justify-center gap-2.5">
        <SpeakButton text={card.word} label="استمع" />
        <SpeakButton text={card.word} label="ببطء" slow />
        <SpeakButton text={card.exampleEn} label="اسمع الجملة" />

        <button
          type="button"
          onClick={() => {
            if (!isLearned) onLearnWord(card.word);
            else playCorrectSound(soundEnabled);
          }}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-bold rounded-full border transition-colors cursor-pointer ${
            isLearned
              ? 'bg-[#2D736B] text-white border-[#2D736B]'
              : 'bg-[#F3A712] text-[#1B1F1E] border-[#F3A712] hover:bg-[#D9910A]'
          }`}
        >
          <Sparkles className="w-4 h-4" aria-hidden="true" />
          <span>{isLearned ? 'تعلمتها ✓' : 'تعلّمت هذه الكلمة (+5)'}</span>
        </button>
      </div>

      <div className="flex items-center justify-between pt-2">
        <button
          type="button"
          onClick={() => {
            setFlipped(false);
            setIdx((i) => (i - 1 + cards.length) % cards.length);
          }}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold bg-white border border-[#E3E6DF] hover:bg-[#ECEEE9] rounded-xl cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
          <span>البطاقة السابقة</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setFlipped(false);
            setIdx((i) => (i + 1) % cards.length);
          }}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-white bg-[#2D736B] hover:bg-[#235C56] rounded-xl cursor-pointer"
        >
          <span>البطاقة التالية</span>
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

/* ==================== 2. Picture Match Game ==================== */
function PictureMatchGame({
  cards,
  roundSeed,
  soundEnabled,
  onWin,
  onMiss,
  onNewRound,
}: {
  cards: VocabVisualCard[];
  roundSeed: number;
  soundEnabled: boolean;
  onWin: () => void;
  onMiss: () => void;
  onNewRound: () => void;
}) {
  const roundCards = useMemo(
    () => shuffleArray(cards, roundSeed * 37 + cards.length + 7).slice(0, 4),
    [cards, roundSeed]
  );
  const shuffledRight = useMemo(
    () => shuffleArray(roundCards, roundSeed * 59 + roundCards.length + 23),
    [roundCards, roundSeed]
  );

  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const [msg, setMsg] = useState<string>('');

  const handlePickEmoji = (card: VocabVisualCard) => {
    if (!selectedWord) return;
    if (selectedWord === card.word) {
      const next = [...matched, selectedWord];
      setMatched(next);
      setSelectedWord(null);
      setMsg(`رائع! ${card.word} = ${card.arabic}`);
      speakEnglish(card.word, 0.92);
      if (next.length === roundCards.length) {
        onWin();
      } else {
        playCorrectSound(soundEnabled);
      }
    } else {
      setMsg(`قريب جدًا! جرّب صورة أخرى لكلمة ${selectedWord}.`);
      onMiss();
    }
  };

  const done = matched.length === roundCards.length && roundCards.length > 0;

  return (
    <div className="max-w-2xl mx-auto bg-white border border-[#E3E6DF] rounded-[28px] p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-[#1B1F1E]">وصّل كل كلمة بالصورة المناسبة لها 🖼️</h2>
          <p className="text-xs text-[#555C5A]">اضغط على الكلمة الإنجليزية أولًا ثم اضغط على صورتها.</p>
        </div>
        <button
          type="button"
          onClick={onNewRound}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#ECEEE9] hover:bg-[#E3E6DF] rounded-full cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>جولة جديدة</span>
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-3">
          {roundCards.map((c) => {
            const isDone = matched.includes(c.word);
            const isActive = selectedWord === c.word;
            return (
              <button
                key={c.word}
                type="button"
                disabled={isDone}
                onClick={() => {
                  setSelectedWord(c.word);
                  speakEnglish(c.word, 0.92);
                }}
                className={`w-full min-h-[68px] px-4 py-3 rounded-2xl border-2 font-en text-lg font-bold transition-all ${
                  isDone
                    ? 'bg-[#E2EFED] border-[#2D736B] text-[#1B4944]'
                    : isActive
                    ? 'bg-[#FDF2DA] border-[#F3A712] text-[#7A4F01] scale-[1.02] cursor-pointer'
                    : 'bg-white border-[#E3E6DF] text-[#1B1F1E] hover:border-[#2D736B] cursor-pointer'
                }`}
              >
                {c.word} {isDone && '✓'}
              </button>
            );
          })}
        </div>

        <div className="space-y-3">
          {shuffledRight.map((c) => {
            const isDone = matched.includes(c.word);
            return (
              <button
                key={c.word}
                type="button"
                disabled={isDone || !selectedWord}
                onClick={() => handlePickEmoji(c)}
                className={`w-full min-h-[68px] px-4 py-2 rounded-2xl border-2 flex items-center justify-center gap-3 transition-all ${
                  isDone
                    ? 'bg-[#E2EFED] border-[#2D736B]/50 opacity-75'
                    : selectedWord
                    ? 'bg-white border-[#2D736B]/40 hover:bg-[#E2EFED] cursor-pointer'
                    : 'bg-[#F7F7F2] border-[#E3E6DF] cursor-not-allowed'
                }`}
              >
                <span className="text-3xl" aria-hidden="true">
                  {c.emoji}
                </span>
                <span className="text-xs font-semibold text-[#555C5A]">{c.arabic}</span>
              </button>
            );
          })}
        </div>
      </div>

      {msg && (
        <div
          className={`rounded-2xl px-4 py-3 text-sm font-semibold text-center ${
            done ? 'bg-[#E2EFED] text-[#1B4944]' : 'bg-[#FDF2DA] text-[#7A4F01]'
          }`}
        >
          {done ? 'Excellent! 🏆 أنهيت الجولة وحصلت على +25 نقطة ونجمة!' : msg}
        </div>
      )}
    </div>
  );
}

/* ==================== 3. Listening Game ==================== */
function ListeningGame({
  cards,
  roundSeed,
  soundEnabled,
  onWin,
  onMiss,
  onNewRound,
}: {
  cards: VocabVisualCard[];
  roundSeed: number;
  soundEnabled: boolean;
  onWin: () => void;
  onMiss: () => void;
  onNewRound: () => void;
}) {
  const options = useMemo(
    () => shuffleArray(cards, roundSeed * 71 + 31).slice(0, 4),
    [cards, roundSeed]
  );
  const target = useMemo(() => options[0], [options]);
  const displayOptions = useMemo(
    () => shuffleArray(options, roundSeed * 97 + 53),
    [options, roundSeed]
  );
  const [picked, setPicked] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'right' | 'wrong'>('idle');

  if (!target) return null;

  const handlePick = (word: string) => {
    setPicked(word);
    if (word === target.word) {
      setStatus('right');
      onWin();
    } else {
      setStatus('wrong');
      onMiss();
    }
  };

  return (
    <div className="max-w-2xl mx-auto bg-white border border-[#E3E6DF] rounded-[28px] p-6 sm:p-8 space-y-6 text-center">
      <div className="space-y-1">
        <h2 className="text-xl font-bold text-[#1B1F1E]">استمع واختر الكلمة الصحيحة 🎧</h2>
        <p className="text-xs text-[#555C5A]">
          اضغط على زر الاستماع، ثم اختر الكلمة التي سمعتها!
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => speakEnglish(target.word, 0.92)}
          className="inline-flex items-center gap-2 px-7 py-4 text-base font-bold text-white bg-[#2D736B] hover:bg-[#235C56] rounded-full cursor-pointer shadow-sm"
        >
          <Volume2 className="w-5 h-5" />
          <span>شغّل الصوت</span>
        </button>

        <button
          type="button"
          onClick={() => speakEnglish(target.word, 0.72)}
          className="inline-flex items-center gap-2 px-5 py-4 text-sm font-bold text-[#7A4F01] bg-[#FDF2DA] hover:bg-[#F9E3AE] border border-[#F3A712]/40 rounded-full cursor-pointer"
        >
          <span>ببطء 🐢</span>
        </button>
      </div>

      <p className="text-xs text-[#555C5A]">
        تلميح المعنى: <span className="font-bold text-[#1B1F1E]">{target.arabic}</span>{' '}
        <span aria-hidden="true">{target.emoji}</span>
      </p>

      <div className="grid grid-cols-2 gap-3">
        {displayOptions.map((opt) => {
          const isPicked = picked === opt.word;
          const isCorrectChoice = status === 'right' && opt.word === target.word;
          return (
            <button
              key={opt.word}
              type="button"
              onClick={() => handlePick(opt.word)}
              className={`min-h-[64px] rounded-2xl border-2 font-en text-xl font-bold transition-colors cursor-pointer ${
                isCorrectChoice
                  ? 'bg-[#E2EFED] border-[#2D736B] text-[#1B4944]'
                  : isPicked
                  ? 'bg-[#FDF2DA] border-[#F3A712] text-[#7A4F01]'
                  : 'bg-[#F7F7F2] border-[#E3E6DF] text-[#1B1F1E] hover:border-[#2D736B]'
              }`}
            >
              {opt.word}
            </button>
          );
        })}
      </div>

      {status !== 'idle' && (
        <div
          className={`rounded-2xl p-4 text-sm font-semibold space-y-2 ${
            status === 'right'
              ? 'bg-[#E2EFED] text-[#1B4944]'
              : 'bg-[#FDF2DA] text-[#7A4F01]'
          }`}
        >
          <p>
            {status === 'right'
              ? `Great job! ⭐ سمعت كلمة ${target.word} (${target.arabic}) بشكل صحيح (+20 نقطة)!`
              : `قريب جدًا! استمع مرة أخرى ببطء وركّز على أول حرف (${target.word[0]}).`}
          </p>
          {status === 'right' && (
            <button
              type="button"
              onClick={onNewRound}
              className="px-5 py-2 text-xs font-bold bg-[#2D736B] text-white rounded-full cursor-pointer"
            >
              كلمة أخرى ←
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/* ==================== 4. Letter Scramble Game ==================== */
function LetterScrambleGame({
  cards,
  roundSeed,
  onWin,
  onMiss,
  onNewRound,
}: {
  cards: VocabVisualCard[];
  roundSeed: number;
  soundEnabled: boolean;
  onWin: () => void;
  onMiss: () => void;
  onNewRound: () => void;
}) {
  const simpleCards = useMemo(
    () => cards.filter((c) => /^[a-zA-Z]{3,8}$/.test(c.word)),
    [cards]
  );
  const target = useMemo(
    () => shuffleArray(simpleCards, roundSeed * 83 + 41)[0] ?? simpleCards[0],
    [simpleCards, roundSeed]
  );

  const scrambled = useMemo(() => {
    if (!target) return [];
    const letters = target.word.toUpperCase().split('');
    let mixed = shuffleArray(letters, roundSeed * 29 + letters.length * 11);
    if (mixed.join('') === letters.join('') && letters.length > 1) {
      mixed = [...letters.slice(1), letters[0]];
    }
    return mixed;
  }, [target, roundSeed]);

  const [pickedIndices, setPickedIndices] = useState<number[]>([]);
  const [status, setStatus] = useState<'idle' | 'right' | 'wrong'>('idle');
  const [showHint, setShowHint] = useState(false);

  if (!target) return null;

  const builtWord = pickedIndices.map((i) => scrambled[i]).join('');

  const handleCheck = () => {
    if (builtWord.toLowerCase() === target.word.toLowerCase()) {
      setStatus('right');
      speakEnglish(target.word, 0.92);
      onWin();
    } else {
      setStatus('wrong');
      onMiss();
    }
  };

  return (
    <div className="max-w-2xl mx-auto bg-white border border-[#E3E6DF] rounded-[28px] p-6 sm:p-8 space-y-5 text-center">
      <div className="space-y-1">
        <h2 className="text-xl font-bold text-[#1B1F1E]">رتّب الحروف لتكوين الكلمة 🔤</h2>
        <p className="text-xs text-[#555C5A]">انقر على الحروف بالترتيب الصحيح.</p>
      </div>

      <div className="flex flex-col items-center gap-2 py-2">
        <span className="text-6xl" aria-hidden="true">
          {target.emoji}
        </span>
        <p className="text-lg font-bold text-[#1B1F1E]">{target.arabic}</p>
        <div className="flex items-center gap-2">
          <SpeakButton text={target.word} label="تلميح صوتي" compact />
          <button
            type="button"
            onClick={() => setShowHint((h) => !h)}
            className="px-3 py-1.5 text-xs font-semibold text-[#7A4F01] bg-[#FDF2DA] rounded-full cursor-pointer"
          >
            {showHint ? `أول حرف: ${target.word[0].toUpperCase()}` : 'أحتاج تلميحًا'}
          </button>
        </div>
      </div>

      <div
        dir="ltr"
        className="min-h-[68px] rounded-2xl bg-[#F7F7F2] border-2 border-dashed border-[#C7CCC8] p-3 flex flex-wrap items-center justify-center gap-2"
      >
        {pickedIndices.length === 0 ? (
          <span className="text-xs text-[#555C5A]" dir="rtl">
            ستظهر الكلمة التي تشكّلها هنا
          </span>
        ) : (
          pickedIndices.map((idx, pos) => (
            <button
              key={`${idx}-${pos}`}
              type="button"
              onClick={() => setPickedIndices((prev) => prev.filter((_, i) => i !== pos))}
              className="w-12 h-12 rounded-xl bg-[#2D736B] text-white font-en text-xl font-bold cursor-pointer"
            >
              {scrambled[idx]}
            </button>
          ))
        )}
      </div>

      <div dir="ltr" className="flex flex-wrap items-center justify-center gap-2.5">
        {scrambled.map((letter, idx) => {
          const used = pickedIndices.includes(idx);
          return (
            <button
              key={`${letter}-${idx}`}
              type="button"
              disabled={used}
              onClick={() => {
                setStatus('idle');
                setPickedIndices((prev) => [...prev, idx]);
              }}
              className={`w-12 h-12 rounded-xl border-2 font-en text-xl font-bold transition-colors ${
                used
                  ? 'bg-[#ECEEE9] border-[#E3E6DF] text-[#A3ABA6]'
                  : 'bg-white border-[#E3E6DF] hover:border-[#2D736B] hover:bg-[#E2EFED] text-[#1B1F1E] cursor-pointer'
              }`}
            >
              {letter}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
        <button
          type="button"
          onClick={handleCheck}
          disabled={pickedIndices.length !== scrambled.length}
          className="px-7 py-3 text-sm font-bold text-[#1B1F1E] bg-[#F3A712] hover:bg-[#D9910A] rounded-full disabled:opacity-40 cursor-pointer"
        >
          تحقّق من الكلمة
        </button>
        <button
          type="button"
          onClick={() => {
            setPickedIndices([]);
            setStatus('idle');
          }}
          className="px-5 py-3 text-sm font-semibold bg-[#ECEEE9] hover:bg-[#E3E6DF] rounded-full cursor-pointer"
        >
          مسح الحروف
        </button>
        <button
          type="button"
          onClick={onNewRound}
          className="px-5 py-3 text-sm font-semibold text-[#2D736B] hover:bg-[#E2EFED] rounded-full cursor-pointer"
        >
          كلمة جديدة ↻
        </button>
      </div>

      {status === 'right' && (
        <div className="rounded-2xl p-4 bg-[#E2EFED] text-[#1B4944] text-sm font-bold">
          Well done! ⭐ كتبت <span className="font-en">{target.word}</span> بشكل رائع (+20 نقطة)!
        </div>
      )}
      {status === 'wrong' && (
        <div className="rounded-2xl p-4 bg-[#FDF2DA] text-[#7A4F01] text-sm font-semibold">
          محاولة جميلة! جرّب إعادة الترتيب — تذكّر أن الكلمة تبدأ بحرف{' '}
          <span className="font-en font-bold">{target.word[0].toUpperCase()}</span>.
        </div>
      )}
    </div>
  );
}

/* ==================== 9. Unit Short Competition ==================== */
function UnitChallengeGame({
  unitFilter,
  roundSeed,
  soundEnabled,
  onQuestionResult,
  onComplete,
  onNewRound,
}: {
  unitFilter: UnitId | 'all';
  roundSeed: number;
  soundEnabled: boolean;
  onQuestionResult: (skill: SkillId, correct: boolean) => void;
  onComplete: (won: boolean) => void;
  onNewRound: () => void;
}) {
  const pool = useMemo(() => {
    const filtered =
      unitFilter === 'all' ? QUIZ_BANK : QUIZ_BANK.filter((q) => q.unitId === unitFilter);
    return shuffleArray(filtered, roundSeed * 101 + 19).slice(0, 5);
  }, [unitFilter, roundSeed]);

  const [idx, setIdx] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [finished, setFinished] = useState(false);

  const current = pool[idx];
  if (!current) return null;

  const unitLabel =
    unitFilter === 'all'
      ? 'تحدّي كل الوحدات'
      : BOOKLET_UNITS.find((u) => u.id === unitFilter)?.titleAr.split('،')[0] ?? 'الوحدة';

  const handleSelect = (optionIdx: number) => {
    if (picked !== null) return;
    setPicked(optionIdx);
    const isRight = optionIdx === current.correctIndex;
    onQuestionResult(current.skill, isRight);
    if (isRight) {
      setCorrectCount((c) => c + 1);
      playCorrectSound(soundEnabled);
    } else {
      playRetrySound(soundEnabled);
    }
  };

  const handleNext = () => {
    if (idx < pool.length - 1) {
      setIdx((i) => i + 1);
      setPicked(null);
      setShowHint(false);
    } else {
      setFinished(true);
      onComplete(correctCount >= 3);
    }
  };

  if (finished) {
    const passed = correctCount >= 3;
    return (
      <div className="max-w-2xl mx-auto bg-white border-2 border-[#F3A712]/60 rounded-[28px] p-7 sm:p-9 text-center space-y-5">
        <div className="flex justify-center">
          <MascotTutor mood={passed ? 'cheering' : 'waving'} size={86} />
        </div>
        <h2 className="text-2xl font-bold text-[#1B1F1E]">
          {correctCount === pool.length
            ? 'Awesome! 🏆 علامة كاملة في المسابقة!'
            : passed
            ? 'Great job! 🎉 ربحت مسابقة الوحدة!'
            : 'Keep learning! 💪 محاولة شجاعة، جرّب جولة جديدة!'}
        </h2>
        <div className="inline-flex items-baseline gap-2 bg-[#E2EFED] text-[#1B4944] px-8 py-4 rounded-3xl font-mono-num">
          <span className="text-4xl font-bold">{correctCount}</span>
          <span className="text-lg font-semibold">/ {pool.length}</span>
        </div>
        <p className="text-sm text-[#555C5A]">
          {passed
            ? 'حصلت على مكافأة +30 نقطة ونجمتين إضافيتين!'
            : 'كل محاولة تساعدك على الحفظ بشكل أقوى! أعد التحدّي الآن لتصل إلى 3/5 أو أكثر.'}
        </p>
        <button
          type="button"
          onClick={onNewRound}
          className="inline-flex items-center gap-2 px-7 py-3.5 text-sm font-bold text-[#1B1F1E] bg-[#F3A712] hover:bg-[#D9910A] rounded-full cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>جولة مسابقة جديدة</span>
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto bg-white border border-[#E3E6DF] rounded-[28px] p-6 sm:p-8 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <span className="text-xs font-bold text-[#2D736B]">🏆 مسابقة سريعة · {unitLabel}</span>
          <h2 className="text-lg font-bold text-[#1B1F1E]">
            الجولة {idx + 1} من {pool.length}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono-num font-bold bg-[#E2EFED] text-[#1B4944] px-3 py-1.5 rounded-full">
            النقاط: {correctCount} / {pool.length}
          </span>
          <button
            type="button"
            onClick={() => setShowHint((h) => !h)}
            className="text-xs font-bold text-[#7A4F01] bg-[#FDF2DA] px-3 py-1.5 rounded-full cursor-pointer"
          >
            {showHint ? 'إخفاء التلميح' : 'تلميح 💡'}
          </button>
        </div>
      </div>

      <div className="w-full h-2.5 bg-[#ECEEE9] rounded-full overflow-hidden">
        <div
          className="h-full bg-[#F3A712] rounded-full transition-all"
          style={{ width: `${((idx + 1) / pool.length) * 100}%` }}
        />
      </div>

      <p className="text-base font-bold text-[#1B1F1E] leading-relaxed">{current.promptAr}</p>

      <div className="bg-[#F7F7F2] rounded-2xl p-4 flex items-center justify-between gap-3">
        <p className="font-en text-lg font-semibold text-[#1B1F1E]">{current.questionEn}</p>
        <SpeakButton text={current.questionEn} compact label="اسمع" />
      </div>

      {showHint && (
        <div className="bg-[#FDF2DA] text-[#7A4F01] rounded-2xl px-4 py-3 text-sm">
          💡 {current.hintAr}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {current.options.map((opt, oIdx) => {
          const isPicked = picked === oIdx;
          const isRight = oIdx === current.correctIndex;
          let cls = 'bg-white border-[#E3E6DF] text-[#1B1F1E] hover:border-[#2D736B]';
          if (picked !== null) {
            if (isRight) cls = 'bg-[#E2EFED] border-[#2D736B] text-[#1B4944]';
            else if (isPicked) cls = 'bg-[#FDF2DA] border-[#F3A712] text-[#7A4F01]';
            else cls = 'bg-[#F7F7F2] border-[#E3E6DF] text-[#555C5A] opacity-70';
          }
          return (
            <button
              key={opt}
              type="button"
              onClick={() => handleSelect(oIdx)}
              disabled={picked !== null}
              className={`min-h-[54px] px-4 py-3 rounded-2xl border-2 font-en text-sm sm:text-base font-bold transition-colors cursor-pointer disabled:cursor-default ${cls}`}
            >
              {opt}
            </button>
          );
        })}
      </div>

      {picked !== null && (
        <div
          className={`rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border ${
            picked === current.correctIndex
              ? 'bg-[#E2EFED] border-[#2D736B]/40 text-[#1B4944]'
              : 'bg-[#FDF2DA] border-[#F3A712]/50 text-[#7A4F01]'
          }`}
        >
          <div className="text-sm leading-relaxed">
            <p className="font-bold">
              {picked === current.correctIndex
                ? 'Excellent! إجابة صحيحة ⭐'
                : `محاولة طيبة! الصحيح هو: ${current.options[current.correctIndex]}`}
            </p>
            <p className="text-xs mt-0.5">{current.explanationAr}</p>
          </div>
          <button
            type="button"
            onClick={handleNext}
            className="px-6 py-2.5 text-sm font-bold text-white bg-[#2D736B] hover:bg-[#235C56] rounded-full cursor-pointer shrink-0"
          >
            {idx < pool.length - 1 ? 'التالي ←' : 'عرض النتيجة 🏆'}
          </button>
        </div>
      )}
    </div>
  );
}
