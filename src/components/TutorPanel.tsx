import { FormEvent, useEffect, useRef, useState } from 'react';
import { RotateCcw, Send, ShieldCheck } from 'lucide-react';
import { BookletLesson, TutorMessage } from '../types/lesson';
import { MascotTutor } from './MascotTutor';

interface TutorPanelProps {
  lesson: BookletLesson | null;
  messages: TutorMessage[];
  onSendMessage: (text: string) => Promise<void>;
  onResetChat: () => void;
  isLoading: boolean;
  compact?: boolean;
  draftPrompt?: string;
  onConsumeDraft?: () => void;
}

const QUICK_PROMPTS_WITH_LESSON = [
  'ساعدني في قراءة أول جملة بالتقريب الكتابي.',
  'أعطني تمرينًا واحدًا قصيرًا من هذا النص.',
  'لنبدأ حوارًا قصيرًا بجملتين من هذا الدرس.',
  'اسألني عن معنى كلمة صعبة في هذا النص لأخمّنها.',
];

const QUICK_PROMPTS_GENERAL = [
  'أعطني تمرينًا قصيرًا مناسبًا لمستواي.',
  'اشرح لي نطق كلمة Three و Mother مع تلميح لطيف.',
  'ساعدني في اكتشاف نقاط ضعفي واقترح درسًا للمراجعة.',
  'لنراجع أسماء الحيوانات في الصفحة 46.',
];

export function TutorPanel({
  lesson,
  messages,
  onSendMessage,
  onResetChat,
  isLoading,
  compact = false,
  draftPrompt,
  onConsumeDraft,
}: TutorPanelProps) {
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (draftPrompt) {
      setInput(draftPrompt);
      onConsumeDraft?.();
    }
  }, [draftPrompt, onConsumeDraft]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;
    setInput('');
    await onSendMessage(trimmed);
  };

  const quickPrompts = lesson ? QUICK_PROMPTS_WITH_LESSON : QUICK_PROMPTS_GENERAL;

  return (
    <section
      aria-label="المعلّم الذكي"
      className={`bg-white border border-[#E3E6DF] rounded-[26px] flex flex-col overflow-hidden ${
        compact ? 'h-[580px]' : 'h-[620px]'
      }`}
    >
      <div className="px-5 py-4 bg-[#2D736B] text-white flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <MascotTutor size={48} />
          <div className="min-w-0">
            <h2 className="text-base font-bold text-white truncate">المعلّم الذكي</h2>
            <p className="text-xs text-white/80 truncate">
              {lesson ? (
                <>
                  الدرس الحالي: {lesson.titleAr} ·{' '}
                  <span className="font-mono-num">ص {lesson.pageRef}</span>
                </>
              ) : (
                'مرجعنا كتيّب My World in Words · ردود قصيرة خطوة بخطوة'
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onResetChat}
          disabled={isLoading || messages.length === 0}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white/90 hover:text-white hover:bg-white/15 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
          title="محادثة جديدة"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>محادثة جديدة</span>
        </button>
      </div>

      <div className="px-5 py-2.5 bg-[#ECEEE9] border-b border-[#E3E6DF] flex items-center gap-2 text-xs text-[#555C5A]">
        <ShieldCheck className="w-4 h-4 text-[#2D736B] shrink-0" aria-hidden="true" />
        <span>
          لا تكتب اسمك الكامل أو عنوانك أو مدرستك. للتدرّب على النطق استخدم زر «سجّل»؛ التسجيل لا يُحفظ على الخادم.
        </span>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
        {messages.length === 0 && (
          <div className="space-y-4">
            <div className="bg-[#F7F7F2] border border-[#E3E6DF] rounded-2xl p-4 text-sm leading-relaxed text-[#1B1F1E] flex items-center gap-3">
              <MascotTutor mood="waving" size={56} />
              <div>
                <p>
                  مرحبًا بك يا بطل! <span className="font-en font-semibold text-[#2D736B]">Welcome!</span>{' '}
                  سنجلس معًا ونتعلّم الإنجليزية خطوة بخطوة من كتيّب{' '}
                  <span className="font-en font-semibold">My World in Words</span>.
                </p>
                <p className="mt-1.5 text-[#555C5A]">
                  اسألني أي سؤال بحرية أو اختر أحد الأسئلة السريعة بالأسفل!
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void onSendMessage(prompt)}
                  disabled={isLoading}
                  className="text-right px-4 py-2.5 text-sm text-[#1B1F1E] bg-white hover:bg-[#E2EFED] border border-[#E3E6DF] hover:border-[#2D736B]/50 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div key={msg.id} className={`flex ${isUser ? 'justify-start' : 'justify-end'}`}>
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-7 whitespace-pre-wrap ${
                  isUser
                    ? 'bg-[#2D736B] text-white'
                    : msg.isError
                    ? 'bg-[#FDF2DA] text-[#7A4F01] border border-[#F3A712]/40'
                    : 'bg-[#ECEEE9] text-[#1B1F1E]'
                }`}
              >
                {msg.text}
              </div>
            </div>
          );
        })}

        {isLoading && (
          <div className="flex justify-end">
            <div className="bg-[#ECEEE9] rounded-2xl px-4 py-3 text-sm text-[#555C5A]">
              المعلّم يكتب لك ردًا قصيرًا…
            </div>
          </div>
        )}

        <div ref={endRef} />
      </div>

      <form
        onSubmit={handleSubmit}
        className="p-3 sm:p-4 border-t border-[#E3E6DF] bg-[#F7F7F2] flex items-center gap-2"
      >
        <label htmlFor="tutor-input" className="sr-only">
          رسالتك للمعلّم
        </label>
        <input
          id="tutor-input"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="اكتب سؤالك أو إجابتك هنا…"
          maxLength={600}
          className="flex-1 min-w-0 px-4 py-2.5 text-sm bg-white border border-[#E3E6DF] rounded-xl text-[#1B1F1E] placeholder:text-[#555C5A] transition-colors"
        />
        <button
          type="submit"
          disabled={isLoading || input.trim().length === 0}
          className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-[#1B1F1E] bg-[#F3A712] hover:bg-[#D9910A] rounded-xl transition-colors disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Send className="w-4 h-4" aria-hidden="true" />
          <span>إرسال</span>
        </button>
      </form>
    </section>
  );
}
