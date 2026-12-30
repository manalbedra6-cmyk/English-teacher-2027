import { useRef, useState } from 'react';
import { PackagePlus, Trash2 } from 'lucide-react';
import { BoxSet } from '../types/box';
import { addFile, deleteBoxSet, saveBoxSet, useBox } from '../utils/box';
import { LEVEL_NAMES } from '../utils/level';
import { ACCEPT } from '../utils/importFile';

const KIND = { choice: 'اختيار', order: 'ترتيب', write: 'كتابة' };

/** صندوق الأستاذة: تضع الملفات، فيصبح كل ملف فصلًا من التمارين. */
export function BoxManager() {
  const { sets, local, canSave } = useBox();
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [removing, setRemoving] = useState('');
  const input = useRef<HTMLInputElement>(null);

  const add = async (files: File[]) => {
    if (busy || files.length === 0) return;
    const failed: string[] = [];
    for (const [i, file] of files.entries()) {
      const label = files.length > 1 ? `${file.name} (${i + 1} من ${files.length})` : file.name;
      try {
        await addFile(file, (step) => setBusy(`${label}: ${step}`));
      } catch (err) {
        failed.push(`${file.name}: ${err instanceof Error ? err.message : 'تعذّرت إضافته.'}`);
      }
    }
    setErrors(failed);
    setBusy('');
  };

  const change = (set: BoxSet, questions: BoxSet['questions']) =>
    void (questions.length ? saveBoxSet({ ...set, questions }) : deleteBoxSet(set.id)).catch((e: Error) =>
      setErrors([e.message])
    );

  return (
    <div className="space-y-6">
      <button
        type="button"
        disabled={Boolean(busy)}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void add([...e.dataTransfer.files]);
        }}
        className={`w-full min-h-56 p-8 rounded-[32px] border-4 border-dashed text-center cursor-pointer transition-colors ${
          over ? 'bg-[#F3A712] border-[#B87A05]' : 'bg-[#FDF2DA] border-[#F3A712] hover:bg-[#F9E3AE]'
        }`}
      >
        <PackagePlus className="w-16 h-16 mx-auto mb-3" aria-hidden="true" />
        <span role="status" className="block text-2xl font-extrabold">
          {busy || 'ضع هنا صور التمارين وملفاتها'}
        </span>
        <span className="block text-lg mt-1">
          {busy ? 'لا تغلق الصفحة.' : 'صور، PDF حتى 12 صفحة، Word، أو نص. يمكنك وضع عدة ملفات معًا.'}
        </span>
      </button>
      <input
        ref={input}
        type="file"
        multiple
        accept={ACCEPT}
        aria-label="ملفات التمارين"
        className="hidden"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = '';
          void add(files);
        }}
      />
      {errors.map((e) => (
        <p key={e} role="alert" className="text-lg bg-[#FDF2DA] text-[#7A4F01] rounded-2xl px-5 py-3">
          {e}
        </p>
      ))}
      <p className="text-lg text-[#555C5A]">
        {canSave
          ? 'تُحفظ التمارين في مجلد المشروع، وتظهر على الرابط بعد الرفع. راجع الأجوبة قبل أن يراها التلميذ.'
          : 'ما تضيفه هنا يبقى في هذا المتصفح فقط. راجع الأجوبة قبل أن يراها التلميذ.'}
      </p>

      {sets.map((s) => {
        const editable = canSave || local.includes(s.id);
        return (
          <details key={s.id} className="bg-white border border-[#E3E6DF] rounded-[26px] overflow-hidden">
            <summary className="px-6 py-4 text-xl font-bold cursor-pointer bg-[#ECEEE9]">
              <bdi>{s.title}</bdi> ({s.questions.length})
            </summary>
            <ol className="divide-y divide-[#ECEEE9]">
              {s.questions.map((q) => (
                <li key={q.id} className="px-6 py-4 flex items-start justify-between gap-4">
                  <div className="space-y-2 min-w-0">
                    <p className="text-lg">
                      <b>{q.ask}</b>{' '}
                      <span className="text-base text-[#555C5A]">
                        {KIND[q.kind]}، {LEVEL_NAMES[q.level]}
                      </span>
                    </p>
                    {q.text && (
                      <p dir="ltr" className="font-en text-lg text-left">
                        {q.text}
                      </p>
                    )}
                    {q.kind === 'choice' ? (
                      <div role="group" aria-label="الجواب الصحيح" className="flex flex-wrap gap-2">
                        {q.options.map((o) => (
                          <button
                            key={o}
                            type="button"
                            disabled={!editable}
                            aria-pressed={o === q.answers[0]}
                            onClick={() =>
                              change(s, s.questions.map((x) => (x === q ? { ...x, answers: [o] } : x)))
                            }
                            className={`min-h-11 px-4 rounded-full text-lg font-bold cursor-pointer disabled:cursor-default ${
                              o === q.answers[0] ? 'bg-[#2D736B] text-white' : 'bg-[#ECEEE9]'
                            }`}
                          >
                            {o === q.answers[0] ? '✓ ' : ''}
                            <bdi>{o}</bdi>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p dir="ltr" className="text-lg font-bold text-[#1B4944] text-left">
                        ✓ {q.answers.join(' / ')}
                      </p>
                    )}
                  </div>
                  {editable && (
                    <button
                      type="button"
                      aria-label={`احذف السؤال: ${q.ask}`}
                      onClick={() => change(s, s.questions.filter((x) => x !== q))}
                      className="w-11 h-11 shrink-0 rounded-full hover:bg-[#ECEEE9] inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-5 h-5" aria-hidden="true" />
                    </button>
                  )}
                </li>
              ))}
            </ol>
            {editable && (
              <div className="px-6 py-4 border-t border-[#ECEEE9]">
                <button
                  type="button"
                  onClick={() => (removing === s.id ? void deleteBoxSet(s.id) : setRemoving(s.id))}
                  className={`min-h-12 px-5 text-lg font-bold rounded-2xl cursor-pointer ${
                    removing === s.id ? 'bg-[#B91C1C] text-white' : 'bg-[#ECEEE9]'
                  }`}
                >
                  {removing === s.id ? 'نعم، احذف الفصل' : 'احذف الفصل'}
                </button>
              </div>
            )}
          </details>
        );
      })}
    </div>
  );
}
