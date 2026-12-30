import { useState } from 'react';
import { Camera } from 'lucide-react';
import { AgentChat } from './AgentChat';
import type { AgentWorkspaceProps } from './AgentWorkspace';
import { PhotoPicker } from './PhotoPicker';

/** نشاط يحضره التلميذ: نص ملصق أو صورة من ورقة. */
export function OwnActivityWork(props: AgentWorkspaceProps) {
  const { unitId, messages, isLoading, attempts, onSend, onResetAttempts } = props;
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState('');
  const key = 'own';
  const ready = Boolean(photo || text.trim());

  const send = (message: string, isAnswer: boolean) =>
    onSend(message, {
      mode: 'own',
      unitId,
      isAnswer: isAnswer && ready,
      attemptKey: key,
      photo: photo || undefined,
      pastedText: text.trim() || undefined,
    });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
      <section className="bg-white border border-[#E3E6DF] rounded-[26px] p-5 sm:p-7 space-y-5">
        <label className="block space-y-2">
          <span className="text-xl font-bold">الصق نص النشاط</span>
          <textarea
            dir="auto"
            rows={6}
            maxLength={3000}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              onResetAttempts(key);
            }}
            placeholder="Fill in the gaps: She ... a nurse."
            className="w-full p-4 text-lg bg-[#F7F7F2] border border-[#E3E6DF] rounded-2xl"
          />
        </label>
        <PhotoPicker
          onPhoto={(jpeg) => {
            setPhoto(jpeg);
            onResetAttempts(key);
          }}
          className="w-full min-h-14 px-5 text-lg font-bold rounded-2xl bg-[#E2EFED] hover:bg-[#D3E6E3] text-[#1B4944] inline-flex items-center justify-center gap-2"
        >
          <Camera className="w-6 h-6" aria-hidden="true" />
          {photo ? 'صورة أخرى' : 'أو صوّر النشاط'}
        </PhotoPicker>
        {photo && (
          <div className="space-y-2">
            <img
              src={`data:image/jpeg;base64,${photo}`}
              alt="النشاط الذي صوّرته"
              className="w-full max-h-[420px] object-contain rounded-2xl border border-[#E3E6DF]"
            />
            <button
              type="button"
              onClick={() => setPhoto('')}
              className="min-h-12 px-5 text-lg font-bold rounded-2xl hover:bg-[#ECEEE9] cursor-pointer"
            >
              إزالة الصورة
            </button>
          </div>
        )}
        <button
          type="button"
          disabled={!ready || isLoading}
          onClick={() => send('أحضرت نشاطًا. اشرح لي المطلوب، ثم أعطني الخطوة الأولى.', false)}
          className="w-full min-h-16 px-6 text-xl font-bold rounded-2xl bg-[#F3A712] hover:bg-[#D9910A] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
        >
          ابدأ نشاطي
        </button>
      </section>
      <AgentChat
        messages={messages}
        isLoading={isLoading}
        attempts={attempts[key] ?? 0}
        onSend={send}
        onNextQuestion={() => {
          onResetAttempts(key);
          send('أنهيت هذا السؤال. ننتقل إلى السؤال التالي في نشاطي.', false);
        }}
        startLabel="كيف أبدأ؟"
        startMessage="عندي نشاط من خارج الكتيّب. ماذا أفعل أولًا؟"
      />
    </div>
  );
}
