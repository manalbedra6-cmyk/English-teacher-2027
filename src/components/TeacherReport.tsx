import { ReactNode, useState } from 'react';
import { Download } from 'lucide-react';
import { CONCEPTS, conceptName } from '../data/agentData';
import { downloadCsv, todayStamp } from '../utils/files';
import { BookMap } from './BookMap';
import { BoxManager } from './BoxManager';
import { CheckCard } from './CheckCard';
import { ChoiceRow } from './ChoiceRow';
import {
  buildCsv,
  CheckAnswer,
  ConceptRecord,
  ConceptStatus,
  sessionSummary,
  ToolLogEntry,
} from '../utils/agentSession';
import { ToolLog } from './ToolLog';

interface TeacherReportProps {
  nickname: string;
  concepts: ConceptRecord[];
  log: ToolLogEntry[];
  checks: CheckAnswer[];
  onCheck: (index: number, answer: CheckAnswer) => void;
  onEndSession: () => void;
  pupilCard: ReactNode;
}

const STYLE: Record<ConceptStatus, string> = {
  متقن: 'bg-[#E2EFED] text-[#1B4944]',
  ضعيف: 'bg-[#FDF2DA] text-[#7A4F01]',
  جديد: 'bg-[#ECEEE9] text-[#1B1F1E]',
};

const time = (ms: number) =>
  new Date(ms).toLocaleTimeString('fr-DZ', { hour: '2-digit', minute: '2-digit' });

export function TeacherReport({
  nickname,
  concepts,
  log,
  checks,
  onCheck,
  onEndSession,
  pupilCard,
}: TeacherReportProps) {
  const [tab, setTab] = useState<'pupil' | 'box' | 'report' | 'check' | 'map'>('pupil');
  const [confirming, setConfirming] = useState(false);
  const order = [...CONCEPTS.map((c) => c.code), 'E0'];
  const rows = [...concepts].sort((a, b) => order.indexOf(a.code) - order.indexOf(b.code));
  const untested = CONCEPTS.filter((c) => !concepts.some((r) => r.code === c.code));
  const sum = sessionSummary(rows, conceptName);

  const exportCsv = () => {
    const day = todayStamp();
    const csv = buildCsv([
      ['التاريخ', 'الاسم المستعار', 'الرمز', 'المفهوم', 'الحالة', 'عدد الأخطاء', 'مثال', 'الصفحة', 'الوقت'],
      ...rows.map((r) => [
        day,
        nickname,
        r.code,
        conceptName(r.code),
        r.status,
        String(r.errors),
        r.example,
        r.page ? String(r.page) : '',
        time(r.updatedAt),
      ]),
    ]);
    downloadCsv('teacher-report', csv);
  };

  const btn = 'min-h-12 px-6 text-lg font-bold rounded-2xl cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">تقرير المعلّم</h1>
          <p className="text-lg text-[#555C5A]">ملف محفوظ على هذا الجهاز{nickname ? ` · ${nickname}` : ''}</p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          disabled={rows.length === 0}
          hidden={tab !== 'report'}
          className={`${btn} [&[hidden]]:hidden bg-[#2D736B] hover:bg-[#235C56] text-white inline-flex items-center gap-2`}
        >
          <Download className="w-5 h-5" aria-hidden="true" />
          تصدير CSV
        </button>
      </div>

      <ChoiceRow
        label="أقسام التقرير"
        options={[
          { id: 'pupil', label: 'ملف التلميذ' },
          { id: 'box', label: 'صندوق التمارين' },
          { id: 'report', label: 'المفاهيم' },
          { id: 'check', label: 'بطاقة التحقق' },
          { id: 'map', label: 'خريطة الكتاب' },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'pupil' ? (
        pupilCard
      ) : tab === 'box' ? (
        <BoxManager />
      ) : tab === 'map' ? (
        <BookMap />
      ) : tab === 'check' ? (
        <CheckCard checks={checks} log={log} onChange={onCheck} />
      ) : rows.length === 0 ? (
        <p className="bg-white border border-[#E3E6DF] rounded-[26px] p-10 text-xl text-center">
          لا توجد نتائج بعد. تظهر هنا عندما يسجّل الوكيل مفهومًا أثناء الجلسة.
        </p>
      ) : (
        <>
          <div className="bg-white border border-[#E3E6DF] rounded-[26px] overflow-x-auto">
            <table className="w-full text-right text-lg">
              <thead className="bg-[#ECEEE9]">
                <tr>
                  {['الرمز', 'المفهوم', 'الحالة', 'الأخطاء', 'مثال من التلميذ', 'الصفحة'].map((h) => (
                    <th key={h} scope="col" className="px-5 py-3.5 font-bold whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEEE9]">
                {rows.map((r) => (
                  <tr key={r.code}>
                    <td className="px-5 py-3.5">{r.code}</td>
                    <td className="px-5 py-3.5 min-w-52">{conceptName(r.code)}</td>
                    <td className="px-5 py-3.5">
                      <span className={`px-4 py-1 rounded-full font-bold ${STYLE[r.status]}`}>
                        {r.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">{r.errors}</td>
                    <td className="px-5 py-3.5 min-w-44">
                      <bdi>{r.example || '—'}</bdi>
                    </td>
                    <td className="px-5 py-3.5">{r.page ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="bg-[#E2EFED] rounded-2xl px-5 py-4 text-lg leading-9">
            أتقن: {sum.mastered.join('، ') || '—'} | ضعيف: {sum.weak.join('، ') || '—'} | جديد:{' '}
            {sum.fresh.join('، ') || '—'} | الخطوة التالية: {sum.next}
          </p>
          {untested.length > 0 && (
            <p className="text-base text-[#555C5A]">
              لم تُختبر بعد: {untested.map((c) => c.concept).join('، ')}
            </p>
          )}
        </>
      )}

      {tab !== 'map' && tab !== 'box' && <ToolLog log={log} />}

      <div className="border-t border-[#E3E6DF] pt-5 flex flex-wrap items-center gap-3">
        {confirming ? (
          <>
            <span className="text-lg">ستُغلق المحادثة وبطاقة التحقق والكتاب. يبقى ملف التلميذ محفوظًا. متأكد؟</span>
            <button
              type="button"
              onClick={onEndSession}
              className={`${btn} bg-[#B91C1C] hover:bg-[#991B1B] text-white`}
            >
              نعم، أنهِ الجلسة
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className={`${btn} bg-white border border-[#E3E6DF]`}
            >
              إلغاء
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className={`${btn} bg-white border border-[#E3E6DF] hover:bg-[#ECEEE9]`}
          >
            إنهاء الجلسة
          </button>
        )}
      </div>
    </div>
  );
}
