import { useMemo, useState } from 'react';
import { Check, Lightbulb, Undo2, Volume2 } from 'lucide-react';
import { TestItem } from '../data/levelTest';
import { playCorrectSound, playRetrySound } from '../utils/sound';
import { speakEnglish } from '../utils/speech';

interface QuestionPlayProps {
  item: TestItem;
  image?: string;
  /** 1 في اختبار المستوى، و 3 في الصندوق. */
  maxTries: number;
  onDone: (firstTry: boolean) => void;
}

const LOOKS = [
  'bg-[#2D736B] text-white border-[#1B4944]',
  'bg-[#F3A712] text-[#1B1F1E] border-[#B87A05]',
  'bg-[#2F6DB5] text-white border-[#1D4A80]',
  'bg-[#C8432B] text-white border-[#8C2A18]',
];
const key3d =
  'cursor-pointer border-b-[6px] active:border-b-2 active:translate-y-1 transition-[transform,border-width,opacity] duration-100 disabled:cursor-default';

const clean = (s: string) =>
  s.toLowerCase().replace(/[’‘`]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();

function shuffle<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** نجوم ملوّنة تنفجر عند الجواب الصحيح. */
export function Burst() {
  return (
    <span aria-hidden="true" className="burst">
      {Array.from({ length: 12 }, (_, i) => (
        <i key={i} style={{ ['--a' as string]: `${i * 30}deg` }}>
          {['⭐', '🎉', '💛', '✨'][i % 4]}
        </i>
      ))}
    </span>
  );
}

/** سؤال واحد كبير: اضغط، أو رتّب، أو اكتب. */
export function QuestionPlay({ item, image, maxTries, onDone }: QuestionPlayProps) {
  const [tries, setTries] = useState(0);
  const [wrong, setWrong] = useState<string[]>([]);
  const [state, setState] = useState<'ask' | 'right' | 'shown'>('ask');
  const [picked, setPicked] = useState<number[]>([]);
  const [typed, setTyped] = useState('');
  const options = useMemo(() => {
    const mixed = shuffle(item.options);
    // لا نعرض الجملة مرتّبة من البداية.
    return item.kind === 'order' && clean(mixed.join(' ')) === clean(item.answers[0]) ? mixed.reverse() : mixed;
  }, [item]);

  const test = maxTries === 1;
  const say = item.say ?? item.text.replace(/…|\.{3}|_+/g, ' ');

  const judge = (answer: string) => {
    if (state !== 'ask') return;
    const ok =
      item.kind === 'choice' ? answer === item.answers[0] : item.answers.some((a) => clean(a) === clean(answer));
    if (test) {
      playCorrectSound(true);
      onDone(ok);
      return;
    }
    if (ok) {
      setState('right');
      playCorrectSound(true);
      if (/[a-z]/i.test(item.answers[0])) window.setTimeout(() => speakEnglish(item.answers[0]), 500);
      return;
    }
    playRetrySound(true);
    setTries(tries + 1);
    setWrong([...wrong, answer]);
    setPicked([]);
    if (tries + 1 >= maxTries) setState('shown');
  };

  const finished = state !== 'ask';

  return (
    <div data-quiet className="space-y-6">
      {image && (
        <img src={image} alt="ورقة التمرين" className="w-full max-h-[460px] object-contain rounded-3xl bg-white" />
      )}
      <div className="text-center space-y-3">
        <h2 className="text-3xl sm:text-4xl font-extrabold">{item.ask}</h2>
        {item.icon && <p className="text-7xl sm:text-8xl leading-tight">{item.icon}</p>}
        {item.text && (
          <p dir="ltr" className="font-en text-3xl sm:text-4xl font-bold leading-snug whitespace-pre-line">
            {item.text}
          </p>
        )}
        {/[a-z]/i.test(say) && (
          <button
            type="button"
            onClick={() => speakEnglish(say, 0.72)}
            className={`${key3d} min-h-16 px-8 text-2xl font-bold rounded-3xl bg-white border-2 border-[#2D736B] text-[#1B4944] inline-flex items-center gap-3`}
          >
            <Volume2 className="w-8 h-8" aria-hidden="true" />
            استمع
          </button>
        )}
      </div>

      {item.kind === 'choice' && (
        <div dir="ltr" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {options.map((o, i) => (
            <button
              key={o}
              type="button"
              disabled={finished || wrong.includes(o)}
              onClick={() => judge(o)}
              className={`${key3d} ${LOOKS[i % 4]} min-h-20 px-5 py-3 rounded-3xl font-bold ${
                item.iconOptions ? 'text-6xl' : 'text-2xl sm:text-3xl'
              } ${wrong.includes(o) ? 'shake opacity-30' : ''} ${
                finished && o !== item.answers[0] ? 'opacity-30' : ''
              }`}
            >
              <bdi>{o}</bdi>
            </button>
          ))}
        </div>
      )}

      {item.kind === 'order' && !finished && (
        <div dir="ltr" className="space-y-4">
          <div
            key={tries}
            className={`min-h-20 p-3 rounded-3xl border-[3px] border-dashed border-[#2D736B] bg-white flex flex-wrap items-center justify-center gap-2.5 text-2xl sm:text-3xl font-bold ${
              tries ? 'shake' : ''
            }`}
          >
            {picked.map((i) => (
              <span key={i}>{options[i]}</span>
            ))}
            {picked.length > 0 && (
              <button
                type="button"
                aria-label="احذف آخر كلمة"
                onClick={() => setPicked(picked.slice(0, -1))}
                className="w-12 h-12 rounded-full bg-[#ECEEE9] inline-flex items-center justify-center cursor-pointer"
              >
                <Undo2 className="w-6 h-6" />
              </button>
            )}
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            {options.map((w, i) => (
              <button
                key={i}
                type="button"
                disabled={picked.includes(i)}
                onClick={() => {
                  const next = [...picked, i];
                  setPicked(next);
                  if (next.length === options.length) judge(next.map((n) => options[n]).join(' '));
                }}
                className={`${key3d} ${LOOKS[i % 4]} min-h-16 px-6 rounded-3xl text-2xl sm:text-3xl font-bold disabled:opacity-25`}
              >
                {w}
              </button>
            ))}
          </div>
        </div>
      )}

      {item.kind === 'write' && !finished && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (typed.trim()) judge(typed);
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <input
            dir="ltr"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            aria-label="جوابي"
            maxLength={120}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            className="flex-1 min-w-0 min-h-20 px-6 text-3xl font-bold text-center bg-white border-[3px] border-[#2D736B] rounded-3xl"
          />
          <button
            type="submit"
            disabled={!typed.trim()}
            className={`${key3d} ${LOOKS[1]} min-h-20 px-8 rounded-3xl text-2xl font-bold disabled:opacity-45`}
          >
            جوابي
          </button>
        </form>
      )}

      <div aria-live="polite">
        {state === 'ask' && tries > 0 && (
          <p className="text-2xl font-bold text-center bg-[#FDF2DA] text-[#7A4F01] rounded-3xl p-5">
            <Lightbulb className="inline w-7 h-7 ml-2" aria-hidden="true" />
            {item.hint || 'حاول مرة أخرى. استمع أولًا.'}
          </p>
        )}
        {finished && (
          <div
            className={`relative rounded-3xl p-6 text-center space-y-4 ${
              state === 'right' ? 'bg-[#CBE3DF] text-[#1B4944]' : 'bg-[#FDF2DA] text-[#7A4F01]'
            }`}
          >
            {state === 'right' && <Burst />}
            <p className="text-3xl font-extrabold">{state === 'right' ? 'أحسنت!' : 'الجواب هو:'}</p>
            <p dir="ltr" className="font-en text-3xl font-bold">
              {item.answers[0]}
            </p>
            <button
              type="button"
              autoFocus
              onClick={() => onDone(state === 'right' && tries === 0)}
              className={`${key3d} ${LOOKS[0]} min-h-16 px-10 rounded-3xl text-2xl font-bold inline-flex items-center gap-2`}
            >
              <Check className="w-7 h-7" aria-hidden="true" />
              التالي
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
