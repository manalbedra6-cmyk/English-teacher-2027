import { ReactNode, useMemo, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, FileUp, Volume2 } from 'lucide-react';
import { listenSentences, pageTasks, unitPages, writeSentences } from '../data/agentData';
import { PronunciationAssessment, TutorMessage, UnitId } from '../types/lesson';
import {
  AgentContext,
  compareSentence,
  ConceptRecord,
  ToolEvent,
  ToolLogEntry,
} from '../utils/agentSession';
import { useBook } from '../utils/book';
import { Level } from '../utils/level';
import { isSpeechSupported, speakSlowThenNormal } from '../utils/speech';
import { AgentChat } from './AgentChat';
import { BookPicker } from './BookPicker';
import { ChoiceRow } from './ChoiceRow';
import { HandwritingWork } from './HandwritingWork';
import { OwnActivityWork } from './OwnActivityWork';
import { PdfPage } from './PdfPage';
import { TeachBack } from './TeachBack';
import { ToolLogPanel } from './ToolLog';
import { StudentMode } from './StudentHome';
import { VoicePronunciationRecorder } from './VoicePronunciationRecorder';

export interface AgentWorkspaceProps {
  mode: StudentMode;
  unitId: UnitId;
  messages: TutorMessage[];
  isLoading: boolean;
  attempts: Record<string, number>;
  log: ToolLogEntry[];
  concepts: ConceptRecord[];
  onToolEvents: (events: ToolEvent[]) => void;
  onSend: (text: string, ctx: AgentContext) => void;
  onResetAttempts: (key: string) => void;
  onSpoken: (target: string, page: number, result: PronunciationAssessment) => void;
  onBack: () => void;
  level: Level | null;
  box: ReactNode;
}

const TITLES: Record<StudentMode, string> = {
  listen: 'أسمع وأتكلّم',
  write: 'أكتب',
  activity: 'أحلّ النشاطات',
  teach: 'أنا المعلّم',
  box: 'صندوق التمارين',
};

const START =
  'مرحبًا، أنا جاهز. ابدأ بالتشخيص السريع: كلمات من الوحدة لأقرأها، ثم جملة فيها خطأ مقصود.';

const navBtn =
  'min-h-14 px-4 text-lg font-bold rounded-2xl bg-white border border-[#E3E6DF] hover:bg-[#ECEEE9] disabled:opacity-40 cursor-pointer inline-flex items-center gap-1.5';

function ListenButton({ text }: { text: string }) {
  const [failed, setFailed] = useState(!isSpeechSupported());
  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => setFailed(!speakSlowThenNormal(text))}
        className="w-full min-h-16 px-6 text-2xl font-bold rounded-2xl bg-[#2D736B] hover:bg-[#235C56] text-white cursor-pointer inline-flex items-center justify-center gap-3"
      >
        <Volume2 className="w-7 h-7" aria-hidden="true" />
        استمع
      </button>
      {failed && (
        <p role="alert" className="text-lg text-[#7A4F01]">
          متصفحك لا يقرأ الجملة. اطلب من أستاذك أن يقرأها.
        </p>
      )}
    </div>
  );
}

function SentenceWork(props: AgentWorkspaceProps & { mode: 'listen' | 'write' }) {
  const { mode, unitId, messages, isLoading, attempts, onSend, onResetAttempts, onSpoken } = props;
  const items = useMemo(
    () => {
      const all = mode === 'listen' ? listenSentences(unitId) : writeSentences(unitId);
      // السهل يأخذ الجمل القصيرة، والصعب يأخذ الطويلة.
      const size = (s: { text: string }) => s.text.split(' ').length;
      const mine =
        props.level === 1 ? all.filter((s) => size(s) <= 5) : props.level === 3 ? all.filter((s) => size(s) >= 6) : all;
      return mine.length >= 3 ? mine : all;
    },
    [mode, unitId, props.level]
  );
  const [idx, setIdx] = useState(0);
  const item = items[idx];
  const key = `${mode}:${item.page}:${item.text}`;

  const go = (next: number) => {
    onResetAttempts(key);
    setIdx((next + items.length) % items.length);
  };

  const send = (text: string, isAnswer: boolean) => {
    // جواب بالعربية (مثل جواب «لماذا؟») ليس محاولة كتابة، فلا يُقارن بالجملة.
    const check = isAnswer && /[a-z]/i.test(text) ? compareSentence(text, item.text) : null;
    onSend(text, {
      mode,
      unitId,
      pageRef: item.page,
      isAnswer: Boolean(check),
      attemptKey: key,
      targetSentence: item.text,
      localCheck: check?.note,
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
      <section className="bg-white border border-[#E3E6DF] rounded-[26px] p-5 sm:p-7 space-y-5">
        <p className="text-lg text-[#555C5A]">
          صفحة {item.page} · الجملة {idx + 1} من {items.length}
        </p>
        {mode === 'listen' ? (
          <p dir="ltr" className="font-en text-3xl sm:text-4xl font-bold text-center leading-snug py-5">
            {item.text}
          </p>
        ) : (
          <p className="text-2xl font-bold text-center py-5">
            استمع مرتين، ثم اكتب ما سمعت في خانة الجواب.
          </p>
        )}
        <ListenButton key={item.text} text={item.text} />
        {mode === 'listen' && (
          <>
            <VoicePronunciationRecorder
              targetText={item.text}
              pageRef={item.page}
              titleAr="الآن قلها أنت"
              onAssessed={(target, result) => onSpoken(target, item.page, result)}
            />
            <p className="text-lg text-[#555C5A]">
              لا يعمل الميكروفون؟ اكتب ما سمعت في خانة الجواب.
            </p>
          </>
        )}
        <div className="flex justify-between gap-3">
          <button type="button" className={navBtn} onClick={() => go(idx - 1)}>
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
            السابقة
          </button>
          <button type="button" className={navBtn} onClick={() => go(idx + 1)}>
            التالية
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </section>
      <AgentChat
        messages={messages}
        isLoading={isLoading}
        attempts={attempts[key] ?? 0}
        onSend={send}
        onNextQuestion={() => go(idx + 1)}
        startLabel="ابدأ مع معلّمتي"
        startMessage={props.level ? 'مرحبًا، أنا جاهز. أعطني خطوتي الأولى.' : START}
        answerPlaceholder="اكتب ما سمعت…"
      />
    </div>
  );
}

function ActivityWork(props: AgentWorkspaceProps) {
  const { unitId, messages, isLoading, attempts, onSend, onResetAttempts } = props;
  const book = useBook();
  const pages = unitPages(unitId);
  const [page, setPage] = useState(pages[0]);
  const [taskNo, setTaskNo] = useState(1);
  const [pageCount, setPageCount] = useState(0);
  const [image, setImage] = useState<{ page: number; data: string } | null>(null);

  const tasks = pageTasks(page);
  const pos = pages.indexOf(page);
  const key = `activity:${page}:${taskNo}`;

  const openPage = (next: number) => {
    setPage(next);
    setTaskNo(1);
  };

  const send = (text: string, isAnswer: boolean) =>
    onSend(text, {
      mode: 'activity',
      unitId,
      pageRef: page,
      taskNo,
      isAnswer,
      attemptKey: key,
      pageImage: image?.page === page ? image.data : undefined,
    });

  const askTask = `أريد أن أبدأ نشاط ${taskNo} صفحة ${page}.`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            className={navBtn}
            disabled={pos <= 0}
            onClick={() => openPage(pages[pos - 1])}
          >
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
            <span className="max-sm:sr-only">السابقة</span>
          </button>
          <label className="text-lg font-bold inline-flex items-center gap-2">
            صفحة
            <select
              value={page}
              onChange={(e) => openPage(Number(e.target.value))}
              className="min-h-14 px-4 text-xl bg-white border border-[#E3E6DF] rounded-2xl"
            >
              {pages.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className={navBtn}
            disabled={pos >= pages.length - 1}
            onClick={() => openPage(pages[pos + 1])}
          >
            <span className="max-sm:sr-only">التالية</span>
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="bg-white border border-[#E3E6DF] rounded-[26px] overflow-hidden">
          {book ? (
            pageCount > 0 && page > pageCount ? (
              <p className="p-8 text-xl text-center">هذا الملف ليس فيه صفحة {page}.</p>
            ) : (
              <PdfPage
                book={book}
                page={page}
                onPageCount={setPageCount}
                onImage={(p, data) => setImage({ page: p, data })}
              />
            )
          ) : (
            <div className="p-8 sm:p-12 text-center space-y-5">
              <p className="text-2xl font-bold">افتح كتابك أولًا</p>
              <p className="text-lg text-[#555C5A]">
                اختر ملف PDF للكتيّب من الجهاز. يبقى في المتصفح ولا يُحفظ على الخادم، وتُرسل الصفحة
                المعروضة فقط إلى المعلّم الذكي عند السؤال.
              </p>
              <BookPicker className="min-h-16 px-8 text-xl font-bold rounded-2xl bg-[#F3A712] hover:bg-[#D9910A] inline-flex items-center justify-center gap-3">
                <FileUp className="w-6 h-6" aria-hidden="true" />
                اختر الكتاب
              </BookPicker>
            </div>
          )}
        </div>
      </section>

      <div className="space-y-4 lg:sticky lg:top-24">
        <div className="space-y-2.5">
          <div role="group" aria-label="اختر النشاط" className="flex flex-wrap gap-2.5">
            {tasks.map((t) => (
              <button
                key={t.n}
                type="button"
                aria-pressed={t.n === taskNo}
                onClick={() => setTaskNo(t.n)}
                className={`min-h-14 px-5 text-lg font-bold rounded-2xl border-2 cursor-pointer ${
                  t.n === taskNo
                    ? 'bg-[#2D736B] border-[#2D736B] text-white'
                    : 'bg-white border-[#E3E6DF] hover:border-[#2D736B]'
                }`}
              >
                نشاط {t.n}
              </button>
            ))}
          </div>
          <p dir="ltr" className="font-en text-lg text-[#555C5A]">
            {tasks.find((t) => t.n === taskNo)?.title}
          </p>
          {messages.length > 0 && (
            <button
              type="button"
              disabled={isLoading}
              onClick={() => send(askTask, false)}
              className="min-h-12 px-5 text-lg font-bold rounded-2xl bg-[#E2EFED] hover:bg-[#D3E6E3] text-[#1B4944] disabled:opacity-45 cursor-pointer"
            >
              ابدأ نشاط {taskNo}
            </button>
          )}
        </div>
        <AgentChat
          messages={messages}
          isLoading={isLoading}
          attempts={attempts[key] ?? 0}
          onSend={send}
          onNextQuestion={() => {
            onResetAttempts(key);
            send('أنهيت هذا السؤال. ننتقل إلى السؤال التالي في النشاط نفسه.', false);
          }}
          startLabel={`ابدأ نشاط ${taskNo}`}
          startMessage={askTask}
        />
      </div>
    </div>
  );
}

export function AgentWorkspace(props: AgentWorkspaceProps) {
  const { mode, onBack } = props;
  const [writeTab, setWriteTab] = useState<'dictation' | 'hand'>('dictation');
  const [activityTab, setActivityTab] = useState<'book' | 'own'>('book');
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-4xl font-extrabold">{TITLES[mode]}</h1>
        <button type="button" onClick={onBack} className={navBtn}>
          <ArrowRight className="w-5 h-5" aria-hidden="true" />
          رجوع
        </button>
      </div>
      {mode === 'write' && (
        <ChoiceRow
          label="نوع الكتابة"
          options={[
            { id: 'dictation', label: 'أكتب ما أسمع' },
            { id: 'hand', label: 'أحسّن خطي' },
          ]}
          value={writeTab}
          onChange={setWriteTab}
        />
      )}
      {mode === 'activity' && (
        <ChoiceRow
          label="مصدر النشاط"
          options={[
            { id: 'book', label: 'من كتابي' },
            { id: 'own', label: 'نشاط أحضره أنا' },
          ]}
          value={activityTab}
          onChange={setActivityTab}
        />
      )}
      {mode === 'box' ? (
        props.box
      ) : mode === 'teach' ? (
        <TeachBack concepts={props.concepts} onToolEvents={props.onToolEvents} onBack={onBack} />
      ) : mode === 'activity' ? (
        activityTab === 'own' ? (
          <OwnActivityWork {...props} />
        ) : (
          <ActivityWork {...props} />
        )
      ) : mode === 'write' && writeTab === 'hand' ? (
        <HandwritingWork {...props} />
      ) : (
        <SentenceWork key={mode} {...props} mode={mode} />
      )}
      <ToolLogPanel log={props.log} />
    </div>
  );
}
