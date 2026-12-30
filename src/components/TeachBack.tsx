import { FormEvent, useMemo, useState } from 'react';
import { conceptHints, conceptName } from '../data/agentData';
import { isRight, pickTeachItems } from '../data/teachBack';
import { Boomi } from './Boomi';
import { ConceptRecord, ToolEvent } from '../utils/agentSession';

interface TeachBackProps {
  concepts: ConceptRecord[];
  onToolEvents: (events: ToolEvent[]) => void;
  onBack: () => void;
}

type Step = 'fix' | 'why' | 'done';

export function TeachBack({ concepts, onToolEvents, onBack }: TeachBackProps) {
  // نختار الأسئلة مرة واحدة عند البدء، من أخطاء التلميذ نفسه.
  const [items] = useState(() =>
    pickTeachItems(
      [...concepts]
        .filter((c) => c.status !== 'متقن')
        .sort((a, b) => b.errors - a.errors)
        .map((c) => c.code)
    )
  );
  const [mine] = useState(() => new Set(concepts.filter((c) => c.status !== 'متقن').map((c) => c.code)));
  const [round, setRound] = useState(0);
  const [step, setStep] = useState<Step>('fix');
  const [answer, setAnswer] = useState('');
  const [tries, setTries] = useState(0);
  const [message, setMessage] = useState('');
  const [taught, setTaught] = useState<string[]>([]);

  const item = items[round];
  const reasons = useMemo(() => {
    if (!item) return [];
    const shift = (round + item.code.length) % 3;
    return item.reasons.map((_, i) => item.reasons[(i + shift) % 3]);
  }, [item, round]);

  if (!item) {
    return (
      <section className="max-w-2xl mx-auto bg-white border border-[#E3E6DF] rounded-[32px] p-8 text-center space-y-5">
        <div className="flex justify-center">
          <Boomi happy />
        </div>
        <h2 className="text-3xl font-bold">
          {taught.length ? 'شكرًا يا معلّمي!' : 'سأعيد المحاولة غدًا!'}
        </h2>
        {taught.length > 0 && (
          <div className="space-y-2">
            <p className="text-xl">تعلّمت منك:</p>
            <ul className="text-xl font-bold text-[#2D736B] space-y-1">
              {taught.map((c) => (
                <li key={c}>{conceptName(c)}</li>
              ))}
            </ul>
          </div>
        )}
        <button
          type="button"
          onClick={onBack}
          className="min-h-14 px-8 text-xl font-bold rounded-2xl bg-[#F3A712] hover:bg-[#D9910A] cursor-pointer"
        >
          رجوع
        </button>
      </section>
    );
  }

  const next = () => {
    setRound((r) => r + 1);
    setStep('fix');
    setAnswer('');
    setTries(0);
    setMessage('');
  };

  const check = (e: FormEvent) => {
    e.preventDefault();
    const text = answer.trim();
    if (!text) return;
    if (isRight(text, item)) {
      setStep('why');
      setMessage('');
      return;
    }
    const n = tries + 1;
    setTries(n);
    if (n >= 3) {
      onToolEvents([
        {
          tool: 'record_error',
          args: { code: item.code, word: text, source: 'أنا المعلّم' },
          result: { ok: true, code: item.code, status: 'ضعيف' },
          code: item.code,
          status: 'ضعيف',
          example: text,
        },
      ]);
      setMessage(`نتعلّمها معًا: ${item.answers[0]}`);
      setStep('done');
      return;
    }
    setMessage(conceptHints(item.code)[n - 1] ?? 'انظر إلى الجملة كلمة كلمة.');
  };

  const chooseReason = (reason: string) => {
    if (reason !== item.reasons[0]) {
      setTries((t) => t + 1);
      setMessage('بومي لم يقتنع. اختر سببًا آخر.');
      return;
    }
    // «متقن» فقط إن صحّح وشرح السبب من أول مرة.
    if (tries === 0) {
      onToolEvents([
        {
          tool: 'save_progress',
          args: { concept: item.code, status: 'متقن', source: 'أنا المعلّم' },
          result: { ok: true, concept: item.code, status: 'متقن' },
          code: item.code,
          status: 'متقن',
          example: item.answers[0],
        },
      ]);
    }
    setTaught((t) => (t.includes(item.code) ? t : [...t, item.code]));
    setMessage('فهمت! لن أنساها.');
    setStep('done');
  };

  const big =
    'min-h-16 px-6 text-xl font-bold rounded-2xl cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed';

  return (
    <section className="max-w-3xl mx-auto bg-white border border-[#E3E6DF] rounded-[32px] p-5 sm:p-8 space-y-6">
      <p className="text-lg text-[#555C5A]">
        الدرس {round + 1} من {items.length}
        {mine.has(item.code) && ' · من أخطائك اليوم'}
      </p>
      <div className="flex items-center gap-4">
        <Boomi happy={step === 'done' && taught.includes(item.code)} />
        <div className="flex-1 bg-[#FDF2DA] rounded-3xl p-5 space-y-2">
          <p dir="auto" className="font-en text-2xl sm:text-3xl font-bold">
            {item.say}
          </p>
          <p className="text-xl">هل هذا صحيح يا معلّمي؟</p>
        </div>
      </div>

      {step === 'fix' && (
        <form onSubmit={check} className="space-y-3">
          <label htmlFor="teach-answer" className="block text-xl font-bold">
            {item.ask}
          </label>
          <input
            id="teach-answer"
            dir="ltr"
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            value={answer}
            maxLength={120}
            onChange={(e) => setAnswer(e.target.value)}
            className="w-full min-h-16 px-5 text-2xl bg-[#F7F7F2] border-2 border-[#E3E6DF] rounded-2xl"
          />
          <button type="submit" disabled={!answer.trim()} className={`${big} w-full bg-[#F3A712] hover:bg-[#D9910A]`}>
            علّم بومي
          </button>
        </form>
      )}

      {step === 'why' && (
        <div className="space-y-3">
          <p className="text-xl font-bold">أحسنت التصحيح! لكن لماذا؟</p>
          {reasons.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => chooseReason(r)}
              className={`${big} w-full text-right bg-[#E2EFED] hover:bg-[#D3E6E3] text-[#1B4944]`}
            >
              {r}
            </button>
          ))}
        </div>
      )}

      {message && (
        <p role="status" dir="auto" className="text-xl leading-9 bg-[#ECEEE9] rounded-2xl p-4">
          {message}
        </p>
      )}

      {step === 'done' && (
        <button type="button" onClick={next} className={`${big} w-full bg-[#2D736B] hover:bg-[#235C56] text-white`}>
          {round + 1 < items.length ? 'الدرس التالي' : 'انتهيت'}
        </button>
      )}
    </section>
  );
}
