import { conceptName } from '../data/agentData';
import { StudentProgress } from '../types/lesson';
import { ConceptRecord, ToolEvent } from './agentSession';
import { Level } from './level';

/** ملف التلميذ: يبقى في متصفح هذا الجهاز باسم مستعار، ولا يُحفظ على الخادم. */
export interface PupilPlan {
  focus: string[];
  next: 'listen' | 'write' | 'activity' | 'teach' | 'box';
  message: string;
  at: number;
  by: 'وكيل المتابعة' | 'قاعدة التطبيق';
}

export interface PupilFile {
  name: string;
  level: Level | null;
  test: { right: number; total: number; at: number } | null;
  /** صحة أول محاولة في آخر التمارين، لحساب المستوى. */
  recent: boolean[];
  concepts: ConceptRecord[];
  progress: StudentProgress | null;
  box: Record<string, { title: string; right: number; total: number; at: number }>;
  days: string[];
  plan: PupilPlan | null;
}

const PREFIX = 'english4ap_pupil:';

export const newPupil = (name: string): PupilFile => ({
  name,
  level: null,
  test: null,
  recent: [],
  concepts: [],
  progress: null,
  box: {},
  days: [],
  plan: null,
});

export function loadPupil(name: string): PupilFile | null {
  if (!name) return null;
  try {
    const raw = JSON.parse(window.localStorage.getItem(PREFIX + name) ?? 'null') as PupilFile | null;
    return raw && Array.isArray(raw.concepts) ? { ...newPupil(name), ...raw, name } : null;
  } catch {
    return null;
  }
}

export function savePupil(file: PupilFile): void {
  try {
    window.localStorage.setItem(PREFIX + file.name, JSON.stringify(file));
  } catch {
    // التخزين غير متاح: يبقى الملف في ذاكرة الصفحة
  }
}

export function deletePupil(name: string): void {
  try {
    window.localStorage.removeItem(PREFIX + name);
  } catch {
    // لا شيء
  }
}

export function pupilNames(): string[] {
  try {
    return Object.keys(window.localStorage)
      .filter((k) => k.startsWith(PREFIX))
      .map((k) => k.slice(PREFIX.length));
  } catch {
    return [];
  }
}

export function withToday(file: PupilFile): PupilFile {
  const d = new Date();
  const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return file.days.includes(day) ? file : { ...file, days: [...file.days, day].slice(-60) };
}

const NEXT_BY_CODE: Record<string, PupilPlan['next']> = {
  E1: 'listen', E2: 'listen', E7: 'listen',
  E5: 'write', E6: 'write', E10: 'write',
  E3: 'teach', E4: 'teach', E8: 'teach', E9: 'teach',
};

/** خطة احتياطية بلا إنترنت أو عند انتهاء حصة Gemini. */
function rulePlan(file: PupilFile): PupilPlan {
  const weak =
    file.concepts.find((c) => c.status === 'ضعيف') ?? file.concepts.find((c) => c.status === 'جديد');
  return {
    focus: weak ? [weak.code] : [],
    next: weak ? NEXT_BY_CODE[weak.code] ?? 'activity' : 'activity',
    message: weak ? 'نتدرّب قليلًا على ما وجدناه صعبًا.' : 'أنت جاهز لنشاط جديد من كتابك.',
    at: Date.now(),
    by: 'قاعدة التطبيق',
  };
}

export async function askProgressAgent(
  file: PupilFile,
  boxAvailable: boolean
): Promise<{ plan: PupilPlan; events: ToolEvent[] }> {
  try {
    const res = await fetch('/api/progress-agent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        level: file.level,
        test: file.test,
        days: file.days.length,
        concepts: file.concepts.map((c) => ({ ...c, concept: conceptName(c.code) })),
        box: Object.values(file.box),
        boxAvailable,
      }),
    });
    const data = (await res.json()) as { plan?: Omit<PupilPlan, 'at' | 'by'> | null; events?: ToolEvent[] };
    if (res.ok && data.plan) {
      return { plan: { ...data.plan, at: Date.now(), by: 'وكيل المتابعة' }, events: data.events ?? [] };
    }
  } catch {
    // نكمل بالخطة الاحتياطية
  }
  return { plan: rulePlan(file), events: [] };
}
