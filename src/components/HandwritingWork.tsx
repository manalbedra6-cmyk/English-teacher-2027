import { useMemo, useState } from 'react';
import { Camera } from 'lucide-react';
import { unitWords, writeSentences } from '../data/agentData';
import { AgentChat } from './AgentChat';
import type { AgentWorkspaceProps } from './AgentWorkspace';
import { ChoiceRow } from './ChoiceRow';
import { PhotoPicker } from './PhotoPicker';
import { WritingPad } from './WritingPad';

type Kind = 'letter' | 'word' | 'sentence';

const LETTERS = 'abcdefghijklmnopqrstuvwxyz'.split('').map((l) => `${l.toUpperCase()} ${l}`);
const KINDS: Array<{ id: Kind; label: string }> = [
  { id: 'letter', label: 'حرف' },
  { id: 'word', label: 'كلمة' },
  { id: 'sentence', label: 'جملة الكتيّب' },
];

export function HandwritingWork(props: AgentWorkspaceProps) {
  const { unitId, messages, isLoading, attempts, onSend, onResetAttempts } = props;
  const [kind, setKind] = useState<Kind>('letter');
  const [idx, setIdx] = useState(0);

  const items = useMemo<Array<{ text: string; page?: number }>>(() => {
    if (kind === 'letter') return LETTERS.map((text) => ({ text }));
    return kind === 'word' ? unitWords(unitId) : writeSentences(unitId);
  }, [kind, unitId]);

  const item = items[idx];
  const key = `handwriting:${item.text}`;

  const send = (text: string, photo?: string) =>
    onSend(text, {
      mode: 'handwriting',
      unitId,
      pageRef: item.page,
      isAnswer: Boolean(photo),
      attemptKey: key,
      targetSentence: item.text,
      photo,
    });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
      <section className="bg-white border border-[#E3E6DF] rounded-[26px] p-5 sm:p-7 space-y-5">
        <ChoiceRow
          label="ماذا تكتب؟"
          options={KINDS}
          value={kind}
          onChange={(k) => {
            setKind(k);
            setIdx(0);
          }}
        />
        <label className="flex items-center gap-3 text-lg font-bold">
          اختر
          <select
            value={idx}
            dir="ltr"
            onChange={(e) => setIdx(Number(e.target.value))}
            className="flex-1 min-w-0 min-h-14 px-4 text-xl bg-white border border-[#E3E6DF] rounded-2xl"
          >
            {items.map((it, i) => (
              <option key={it.text} value={i}>
                {it.text}
              </option>
            ))}
          </select>
        </label>

        {kind === 'sentence' ? (
          <div className="space-y-3">
            <p
              dir="ltr"
              className="text-2xl sm:text-3xl text-center leading-[2.2] py-3"
              style={{ fontFamily: 'var(--font-hand)' }}
            >
              {item.text}
            </p>
            <p className="text-lg text-center">اكتبها على ورقة مسطّرة، ثم صوّرها.</p>
          </div>
        ) : (
          <WritingPad
            model={item.text}
            disabled={isLoading}
            onSubmit={(jpeg) => send(`كتبت ${item.text} على اللوح. كيف خطي؟`, jpeg)}
          />
        )}

        <PhotoPicker
          disabled={isLoading}
          onPhoto={(jpeg) => send(`كتبت ${item.text} على الورقة. كيف خطي؟`, jpeg)}
          className="w-full min-h-14 px-5 text-lg font-bold rounded-2xl bg-[#E2EFED] hover:bg-[#D3E6E3] text-[#1B4944] inline-flex items-center justify-center gap-2"
        >
          <Camera className="w-6 h-6" aria-hidden="true" />
          صوّر ورقتي
        </PhotoPicker>
        <p className="text-base text-[#555C5A]">صوّر الكتابة وحدها، دون وجهك أو اسمك.</p>
      </section>
      <AgentChat
        messages={messages}
        isLoading={isLoading}
        attempts={attempts[key] ?? 0}
        onSend={(text) => send(text)}
        onNextQuestion={() => {
          onResetAttempts(key);
          setIdx((i) => (i + 1) % items.length);
        }}
        startLabel="كيف أمسك القلم؟"
        startMessage={`أريد أن أكتب ${item.text} بخط جميل. من أين أبدأ؟`}
        answerPlaceholder="اسأل عن الخط…"
      />
    </div>
  );
}
