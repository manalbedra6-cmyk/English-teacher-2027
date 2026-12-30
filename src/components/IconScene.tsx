import { useEffect, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { UnitId } from '../types/lesson';
import { speakEnglish } from '../utils/speech';

interface WordIcon {
  icon: string;
  word: string;
  ar: string;
}

const SCENES: Record<UnitId, { look: string; words: WordIcon[] }> = {
  family: {
    look: 'bg-[#FDE3B0]',
    words: [
      { icon: '🏠', word: 'house', ar: 'منزل' },
      { icon: '👨‍⚕️', word: 'doctor', ar: 'طبيب' },
      { icon: '🧑‍🍳', word: 'baker', ar: 'خبّاز' },
      { icon: '🧑‍🌾', word: 'farmer', ar: 'فلّاح' },
      { icon: '🏥', word: 'hospital', ar: 'مستشفى' },
      { icon: '🧑‍🏫', word: 'teacher', ar: 'معلّم' },
    ],
  },
  school: {
    look: 'bg-[#CBE3DF]',
    words: [
      { icon: '🏫', word: 'school', ar: 'مدرسة' },
      { icon: '📕', word: 'book', ar: 'كتاب' },
      { icon: '✏️', word: 'pencil', ar: 'قلم رصاص' },
      { icon: '🎒', word: 'school bag', ar: 'محفظة' },
      { icon: '📏', word: 'ruler', ar: 'مسطرة' },
      { icon: '💻', word: 'computer', ar: 'حاسوب' },
    ],
  },
  'games-food': {
    look: 'bg-[#D7E8F5]',
    words: [
      { icon: '⚽', word: 'football', ar: 'كرة القدم' },
      { icon: '🪁', word: 'kite', ar: 'طائرة ورقية' },
      { icon: '🍌', word: 'banana', ar: 'موزة' },
      { icon: '🍎', word: 'apple', ar: 'تفاحة' },
      { icon: '🥕', word: 'carrot', ar: 'جزرة' },
      { icon: '🥛', word: 'milk', ar: 'حليب' },
    ],
  },
  animals: {
    look: 'bg-[#E3EBC4]',
    words: [
      { icon: '🦁', word: 'lion', ar: 'أسد' },
      { icon: '🐘', word: 'elephant', ar: 'فيل' },
      { icon: '🦒', word: 'giraffe', ar: 'زرافة' },
      { icon: '🐄', word: 'cow', ar: 'بقرة' },
      { icon: '🐑', word: 'sheep', ar: 'خروف' },
      { icon: '🐒', word: 'monkey', ar: 'قرد' },
    ],
  },
};

/** أيقونات كلمات الوحدة: الضغط يحرّك الأيقونة وينطق الكلمة ويُظهر معناها. */
export function IconScene({ unitId }: { unitId: UnitId }) {
  const { look, words } = SCENES[unitId];
  const [active, setActive] = useState<{ word: string; tap: number } | null>(null);

  useEffect(() => setActive(null), [unitId]);

  return (
    <div className={`rounded-[36px] p-4 sm:p-6 ${look}`}>
      <ul className="grid grid-cols-2 min-[360px]:grid-cols-3 md:grid-cols-6 gap-3 sm:gap-4">
        {words.map(({ icon, word, ar }) => {
          const on = active?.word === word;
          return (
            <li key={word}>
              <button
                type="button"
                aria-label={`استمع إلى ${word}، ${ar}`}
                onClick={() => {
                  setActive((a) => ({ word, tap: (a?.tap ?? 0) + 1 }));
                  speakEnglish(word);
                }}
                className={`group w-full h-full min-h-32 sm:min-h-40 p-3 rounded-[28px] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                  on ? 'bg-[#1B4944] text-white' : 'bg-white hover:bg-[#FDF2DA]'
                }`}
              >
                <span
                  key={on ? active.tap : 0}
                  aria-hidden="true"
                  className={`text-5xl sm:text-6xl leading-tight transition-transform group-hover:scale-110 ${
                    on ? 'icon-pop' : ''
                  }`}
                >
                  {icon}
                </span>
                <bdi className="text-lg sm:text-xl font-bold leading-tight">{word}</bdi>
                <span className="min-h-7 text-base sm:text-lg leading-tight flex items-center" aria-live="polite">
                  {on ? ar : <Volume2 className="w-5 h-5 text-[#2D736B]" aria-hidden="true" />}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** نسخة مصغّرة داخل بطاقة تُضغط كلها: تقفز الأيقونات عند المرور أو الضغط. */
export function IconStrip({ unitId, count = 4, className = '' }: { unitId: UnitId; count?: number; className?: string }) {
  const { look, words } = SCENES[unitId];
  return (
    <span
      aria-hidden="true"
      className={`@container flex items-center justify-evenly overflow-hidden ${look} ${className}`}
    >
      {words.slice(0, count).map(({ icon, word }, i) => (
        <span key={word} className="icon-hop text-[17cqw] leading-none" style={{ animationDelay: `${i * 70}ms` }}>
          {icon}
        </span>
      ))}
    </span>
  );
}
