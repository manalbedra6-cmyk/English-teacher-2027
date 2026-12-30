import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, Lightbulb, Send, Volume2, VolumeX } from 'lucide-react';
import { TutorMessage } from '../types/lesson';
import { speakEnglish, speakReply, stopSpeaking } from '../utils/speech';
import { MascotTutor } from './MascotTutor';
import { Burst } from './QuestionPlay';

interface AgentChatProps {
  messages: TutorMessage[];
  isLoading: boolean;
  /** isAnswer = محاولة تُحسب. طلب التلميح والسؤال لا يُحسبان. */
  onSend: (text: string, isAnswer: boolean) => void;
  attempts: number;
  onNextQuestion: () => void;
  startLabel: string;
  startMessage: string;
  answerPlaceholder?: string;
}

const READ_KEY = 'english4ap_read_aloud';
const readPref = () => {
  try {
    return window.localStorage.getItem(READ_KEY) !== 'off';
  } catch {
    return true;
  }
};

/** الكلمات الإنجليزية في رد المعلّمة أزرار: اضغط لتسمع. */
function ReplyLine({ line }: { line: string }) {
  return (
    <p dir="auto">
      {line.split(/([A-Za-z][A-Za-z0-9'’ -]*[A-Za-z0-9]|[A-Za-z])/).map((part, i) =>
        i % 2 ? (
          <button
            key={i}
            type="button"
            data-quiet
            dir="ltr"
            aria-label={`استمع إلى ${part}`}
            onClick={() => speakEnglish(part, 0.72)}
            className="inline px-2 mx-0.5 rounded-xl bg-white text-[#1B4944] font-bold border-b-[3px] border-[#F3A712] hover:bg-[#FDF2DA] cursor-pointer"
          >
            {part}
          </button>
        ) : (
          part
        )
      )}
    </p>
  );
}

export function AgentChat({
  messages,
  isLoading,
  onSend,
  attempts,
  onNextQuestion,
  startLabel,
  startMessage,
  answerPlaceholder = 'اكتب جوابك هنا…',
}: AgentChatProps) {
  const [input, setInput] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const [readAloud, setReadAloud] = useState(readPref);
  const last = messages.at(-1);
  const spokenRef = useRef(last?.id);

  // يقرأ الرد الجديد بصوت مسموع، فالتلميذ لا يتعب من القراءة.
  useEffect(() => {
    if (!last || last.id === spokenRef.current) return;
    spokenRef.current = last.id;
    if (readAloud && last.role === 'assistant' && !last.isError) speakReply(last.text);
  }, [last, readAloud]);

  const toggleRead = () => {
    const next = !readAloud;
    setReadAloud(next);
    if (!next) stopSpeaking();
    try {
      window.localStorage.setItem(READ_KEY, next ? 'on' : 'off');
    } catch {
      // يبقى الاختيار لهذه الصفحة فقط
    }
  };

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, isLoading]);

  const submit = (isAnswer: boolean) => {
    const text = input.trim();
    if (!text || isLoading) return;
    setInput('');
    onSend(text, isAnswer);
  };

  const big =
    'min-h-14 px-5 py-3 text-lg font-bold rounded-2xl transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer inline-flex items-center justify-center gap-2';

  return (
    <section
      aria-label="حوار الوكيل"
      className="bg-white border border-[#E3E6DF] rounded-[26px] flex flex-col overflow-hidden"
    >
      <div className="px-5 py-3.5 bg-[#2D736B] text-white flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <MascotTutor
            size={60}
            mood={isLoading ? 'thinking' : last?.mood === 'right' ? 'cheering' : 'happy'}
          />
          <h2 className="text-2xl font-bold">معلّمتي</h2>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-base">محاولاتي: {attempts}</span>
          <button
            type="button"
            onClick={toggleRead}
            aria-pressed={readAloud}
            aria-label="قراءة رد المعلّمة بصوت مسموع"
            title={readAloud ? 'المعلّمة تتكلّم' : 'المعلّمة صامتة'}
            className="w-12 h-12 rounded-full bg-white/15 hover:bg-white/25 inline-flex items-center justify-center cursor-pointer"
          >
            {readAloud ? <Volume2 className="w-6 h-6" /> : <VolumeX className="w-6 h-6" />}
          </button>
        </div>
      </div>

      <div
        ref={listRef}
        aria-live="polite"
        className="h-[340px] sm:h-[400px] overflow-y-auto px-4 sm:px-5 py-4 space-y-3"
      >
        {messages.length === 0 && (
          <div className="space-y-4 text-center pt-8">
            <p className="text-xl text-[#1B1F1E]">مرحبًا! نتعلّم خطوة خطوة.</p>
            <button
              type="button"
              disabled={isLoading}
              onClick={() => onSend(startMessage, false)}
              className={`${big} bg-[#F3A712] hover:bg-[#D9910A] text-[#1B1F1E]`}
            >
              {startLabel}
            </button>
          </div>
        )}
        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-start' : 'justify-end'}`}>
            <div
              className={`relative max-w-[92%] rounded-3xl px-5 py-3.5 text-xl leading-10 ${
                m.role === 'user'
                  ? 'bg-[#2D736B] text-white'
                  : m.isError
                  ? 'bg-[#FDF2DA] text-[#7A4F01]'
                  : m.mood === 'right'
                  ? 'bg-[#CBE3DF] text-[#1B1F1E]'
                  : m.mood === 'retry'
                  ? 'bg-[#FCE4B4] text-[#1B1F1E]'
                  : 'bg-[#ECEEE9] text-[#1B1F1E]'
              }`}
            >
              {m.mood === 'right' && m === last && <Burst />}
              {m.image && (
                <img src={m.image} alt="صورة أرسلتها" className="max-h-48 rounded-xl mb-2 bg-white" />
              )}
              {m.text
                .replace(/\*\*/g, '')
                .split('\n')
                .filter((line) => line.trim())
                .map((line, i) =>
                  m.role === 'assistant' ? (
                    <ReplyLine key={i} line={line} />
                  ) : (
                    <p key={i} dir="auto">
                      {line}
                    </p>
                  )
                )}
              {m.role === 'assistant' && !m.isError && (
                <button
                  type="button"
                  data-quiet
                  onClick={() => speakReply(m.text)}
                  className="mt-2 min-h-11 px-4 text-base font-bold rounded-full bg-[#F3A712] hover:bg-[#D9910A] text-[#1B1F1E] inline-flex items-center gap-2 cursor-pointer"
                >
                  <Volume2 className="w-5 h-5" aria-hidden="true" />
                  اسمعها
                </button>
              )}
            </div>
          </div>
        ))}
        {isLoading && (
          <p role="status" className="text-lg text-[#555C5A] text-left">
            المعلّمة تفكّر…
          </p>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(true);
        }}
        className="p-4 border-t border-[#E3E6DF] bg-[#F7F7F2] space-y-3"
      >
        <label htmlFor="agent-input" className="sr-only">
          جوابي
        </label>
        <input
          id="agent-input"
          dir={input ? 'auto' : 'rtl'}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          maxLength={400}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={answerPlaceholder}
          className="w-full min-h-14 px-4 text-xl bg-white border border-[#E3E6DF] rounded-2xl"
        />
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className={`${big} col-span-2 bg-[#F3A712] hover:bg-[#D9910A] text-[#1B1F1E]`}
          >
            <Send className="w-5 h-5" aria-hidden="true" />
            هذا جوابي
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={() =>
              input.trim() ? submit(false) : onSend('أحتاج تلميحًا صغيرًا.', false)
            }
            className={`${big} bg-[#E2EFED] hover:bg-[#D3E6E3] text-[#1B4944]`}
          >
            <Lightbulb className="w-5 h-5" aria-hidden="true" />
            {input.trim() ? 'أسأل فقط' : 'تلميح'}
          </button>
          <button
            type="button"
            disabled={isLoading || messages.length === 0}
            onClick={onNextQuestion}
            className={`${big} bg-white hover:bg-[#ECEEE9] text-[#1B1F1E] border border-[#E3E6DF]`}
          >
            السؤال التالي
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </form>
    </section>
  );
}
