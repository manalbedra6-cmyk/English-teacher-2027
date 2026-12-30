import { useState } from 'react';
import { Download } from 'lucide-react';
import { pageInfo, unitPages } from '../data/agentData';
import { BOOKLET_UNITS } from '../data/bookletLessons';
import { UnitId } from '../types/lesson';
import { buildCsv } from '../utils/agentSession';
import { downloadCsv } from '../utils/files';
import { ChoiceRow } from './ChoiceRow';

const HEAD = ['الصفحة', 'الكفاءة', 'المفردات', 'القاعدة', 'النشاطات'];

function tasksText(page: number): string[] {
  return pageInfo(page).tasks.map(
    (t) => `${t.n}. ${t.mode}${t.concepts.length ? ` (${t.concepts.join('، ')})` : ''}`
  );
}

export function BookMap() {
  const [unitId, setUnitId] = useState<UnitId>('family');

  const exportAll = () =>
    downloadCsv(
      'book-map',
      buildCsv([
        ['الوحدة', ...HEAD],
        ...BOOKLET_UNITS.flatMap((u) =>
          unitPages(u.id).map((p) => {
            const i = pageInfo(p);
            return [
              u.titleAr,
              String(p),
              i.competence,
              i.vocabulary.join(', '),
              i.rule,
              i.tasks.map((t, k) => `${tasksText(p)[k]}: ${t.title}`).join(' | '),
            ];
          })
        ),
      ])
    );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ChoiceRow
          label="اختر الوحدة"
          options={BOOKLET_UNITS.map((u) => ({ id: u.id, label: u.titleAr }))}
          value={unitId}
          onChange={setUnitId}
        />
        <button
          type="button"
          onClick={exportAll}
          className="min-h-12 px-6 text-lg font-bold rounded-2xl bg-[#2D736B] hover:bg-[#235C56] text-white inline-flex items-center gap-2 cursor-pointer"
        >
          <Download className="w-5 h-5" aria-hidden="true" />
          تصدير الخريطة
        </button>
      </div>
      <div className="bg-white border border-[#E3E6DF] rounded-[26px] overflow-x-auto">
        <table className="w-full text-right text-base">
          <thead className="bg-[#ECEEE9]">
            <tr>
              {HEAD.map((h) => (
                <th key={h} scope="col" className="px-4 py-3.5 font-bold whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#ECEEE9] align-top">
            {unitPages(unitId).map((p) => {
              const i = pageInfo(p);
              return (
                <tr key={p}>
                  <td className="px-4 py-3 font-bold">{p}</td>
                  <td className="px-4 py-3 min-w-44">{i.competence}</td>
                  <td dir="ltr" className="px-4 py-3 min-w-56 text-left">
                    {i.vocabulary.join(', ')}
                  </td>
                  <td dir="auto" className="px-4 py-3 min-w-52">
                    {i.rule}
                  </td>
                  <td className="px-4 py-3 min-w-32 whitespace-nowrap">
                    {tasksText(p).map((t) => (
                      <span key={t} className="block">
                        {t}
                      </span>
                    ))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
