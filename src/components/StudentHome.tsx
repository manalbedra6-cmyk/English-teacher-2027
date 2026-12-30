import { useState } from 'react';
import { BookOpenCheck, Headphones, Package, PencilLine } from 'lucide-react';
import { BOOKLET_UNITS } from '../data/bookletLessons';
import { UnitId } from '../types/lesson';
import { Level, LEVEL_NAMES } from '../utils/level';
import { PupilPlan } from '../utils/pupil';
import { Boomi } from './Boomi';
import { MascotTutor } from './MascotTutor';
import { IconScene, IconStrip } from './IconScene';

export type StudentMode = 'listen' | 'write' | 'activity' | 'teach' | 'box';

const NICKNAMES = ['نجمة', 'أسد', 'قمر', 'نسر', 'وردة', 'بحر'];

interface StudentHomeProps {
  nickname: string;
  onNickname: (name: string) => void;
  unitId: UnitId | null;
  onUnit: (unitId: UnitId | null) => void;
  onMode: (mode: StudentMode) => void;
  /** ملفات محفوظة على هذا الجهاز. */
  saved: string[];
  level: Level | null;
  plan: PupilPlan | null;
}

const MODES = [
  { id: 'listen' as const, title: 'أسمع وأتكلّم', text: 'أسمع الجملة ثم أقولها.', Icon: Headphones, look: 'bg-[#2D736B] text-white', chip: 'bg-white/15' },
  { id: 'write' as const, title: 'أكتب', text: 'أكتب ما أسمع، وأحسّن خطي.', Icon: PencilLine, look: 'bg-[#F3A712] text-[#1B1F1E]', chip: 'bg-white/35' },
  { id: 'activity' as const, title: 'أحلّ النشاطات', text: 'من كتابي، أو نشاط أصوّره.', Icon: BookOpenCheck, look: 'bg-[#CBE3DF] text-[#1B4944]', chip: 'bg-white/60' },
  { id: 'box' as const, title: 'صندوق التمارين', text: 'أحلّ تمارين الأستاذة.', Icon: Package, look: 'bg-[#2F6DB5] text-white', chip: 'bg-white/15' },
];

const RIBBON_WORDS = ['Listen', 'Speak', 'Read', 'Write', 'Think', 'Try again'];

/** الشريط البرتقالي أمام البومة وعليه أفعال التعلّم. */
function Ribbon() {
  const half = (
    <span className="flex shrink-0">
      {RIBBON_WORDS.map((w) => (
        <span key={w} className="px-6 sm:px-8">
          {w}
        </span>
      ))}
    </span>
  );
  return (
    <div
      aria-hidden="true"
      dir="ltr"
      className="absolute -inset-x-6 bottom-[9%] -rotate-3 bg-[#F3A712] py-2.5 overflow-hidden"
    >
      <div className="ribbon-flow flex w-max text-2xl sm:text-3xl font-bold text-[#1B1F1E]">
        {half}
        {half}
      </div>
    </div>
  );
}

const card =
  'rounded-[32px] text-right cursor-pointer transition-transform duration-150 hover:-translate-y-1 active:translate-y-0.5';

export function StudentHome({ nickname, onNickname, unitId, onUnit, onMode, saved, level, plan }: StudentHomeProps) {
  const [typed, setTyped] = useState('');

  if (!nickname) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-14 items-center">
        <div className="space-y-6">
          <div className="space-y-2">
            <h1 className="text-5xl sm:text-6xl font-extrabold leading-[1.15] text-balance">
              أهلًا! بماذا نناديك؟
            </h1>
            <p className="text-2xl text-[#555C5A]">اختر اسمًا مستعارًا، لا اسمك الحقيقي.</p>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[...new Set([...saved, ...NICKNAMES])].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => onNickname(n)}
                className={`min-h-20 px-2 text-2xl sm:text-3xl font-bold rounded-3xl border-2 hover:bg-[#F3A712] hover:border-[#F3A712] cursor-pointer transition-colors ${
                  saved.includes(n) ? 'bg-[#CBE3DF] border-[#2D736B]' : 'bg-white border-[#E3E6DF]'
                }`}
              >
                {n}
                {saved.includes(n) && <span className="block text-base">أكمل ⭐</span>}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (typed.trim()) onNickname(typed.trim());
            }}
            className="flex gap-3"
          >
            <label htmlFor="nick" className="sr-only">
              رمز من اختيارك
            </label>
            <input
              id="nick"
              value={typed}
              maxLength={12}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="أو رمز، مثل A7"
              className="flex-1 min-w-0 min-h-16 px-5 text-2xl bg-white border-2 border-[#E3E6DF] rounded-3xl"
            />
            <button
              type="submit"
              disabled={!typed.trim()}
              className="min-h-16 px-8 text-2xl font-bold rounded-3xl bg-[#2D736B] hover:bg-[#235C56] text-white disabled:opacity-45 cursor-pointer"
            >
              هيا
            </button>
          </form>
        </div>
        <div className="relative max-lg:order-first h-[300px] sm:h-[420px] lg:h-[600px] rounded-[40px] bg-[#CBE3DF] overflow-hidden">
          <div className="absolute inset-x-0 bottom-[14%] top-[6%] flex items-center justify-center">
            <MascotTutor mood="waving" size={420} className="h-full w-auto max-w-[86%]" />
          </div>
          <Ribbon />
        </div>
      </div>
    );
  }

  const unit = BOOKLET_UNITS.find((u) => u.id === unitId);

  if (!unit) {
    return (
      <div className="space-y-8">
        <h1 className="text-4xl sm:text-5xl font-extrabold">أهلًا {nickname}! ماذا نتعلّم اليوم؟</h1>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {BOOKLET_UNITS.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => onUnit(u.id)}
              className={`${card} flex flex-col bg-white overflow-hidden border-2 border-[#E3E6DF] hover:border-[#F3A712]`}
            >
              <IconStrip unitId={u.id} className="w-full aspect-[5/2]" />
              <span className="block px-6 py-4">
                <span className="block text-2xl sm:text-3xl font-bold">{u.titleAr}</span>
                <span className="block text-xl text-[#555C5A]">
                  <bdi>{u.titleEn}</bdi>
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <h1 className="text-3xl sm:text-5xl font-extrabold">
          {unit.titleAr}
          {level && (
            <span className="inline-block align-middle mx-3 px-4 py-1 text-xl rounded-full bg-[#F3A712]">
              المستوى {level}: {LEVEL_NAMES[level]}
            </span>
          )}
        </h1>
        <button
          type="button"
          onClick={() => onUnit(null)}
          className="min-h-12 text-xl font-bold text-[#2D736B] underline underline-offset-8 decoration-2 cursor-pointer"
        >
          تغيير الوحدة
        </button>
      </div>
      {plan && (
        <button
          type="button"
          onClick={() => onMode(plan.next)}
          className={`${card} w-full flex items-center gap-4 p-4 sm:p-5 bg-white border-[3px] border-[#F3A712]`}
        >
          <MascotTutor mood="waving" size={88} />
          <span className="flex-1">
            <span className="block text-2xl sm:text-3xl font-extrabold">{plan.message}</span>
            <span className="block text-xl text-[#2D736B] font-bold">اضغط لنبدأ</span>
          </span>
        </button>
      )}
      <IconScene unitId={unit.id} />
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        {MODES.map(({ id, title, text, Icon, look, chip }) => (
          <button
            key={id}
            type="button"
            onClick={() => onMode(id)}
            className={`${card} ${look} flex md:flex-col items-center md:items-start md:justify-between gap-5 p-6 md:min-h-[230px]`}
          >
            <span className={`w-20 h-20 rounded-3xl ${chip} flex items-center justify-center shrink-0`}>
              <Icon className="w-11 h-11" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-3xl font-extrabold">{title}</span>
              <span className="block text-xl">{text}</span>
            </span>
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => onMode('teach')}
        className={`${card} w-full flex items-center gap-5 p-5 sm:p-6 bg-[#FDF2DA] border-2 border-[#F3A712]`}
      >
        <Boomi happy={false} />
        <span>
          <span className="block text-3xl font-extrabold">أنا المعلّم</span>
          <span className="block text-xl">بومي يخطئ مثلنا. صحّح له واشرح السبب.</span>
        </span>
      </button>
    </div>
  );
}
