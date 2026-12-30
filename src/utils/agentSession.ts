import { UnitId } from '../types/lesson';

/** حالة الوكيل لجلسة واحدة فقط: sessionStorage يُمحى عند إغلاق التبويب، ولا شيء يُحفظ على الخادم. */
export type ConceptStatus = 'متقن' | 'ضعيف' | 'جديد';

export interface ConceptRecord {
  code: string;
  status: ConceptStatus;
  errors: number;
  example: string;
  page?: number;
  updatedAt: number;
}

export interface AgentSession {
  unitId: UnitId | null;
  concepts: ConceptRecord[];
  /** سجل استدعاءات الأدوات: الاسم والمعاملات والنتيجة. */
  log: ToolLogEntry[];
  /** بطاقة التحقق: جواب المجرّب عن أسئلة الأستاذة. */
  checks: CheckAnswer[];
}

export interface CheckAnswer {
  ok: boolean | null;
  note: string;
}

export interface ToolLogEntry {
  tool: string;
  args: Record<string, unknown>;
  result: Record<string, unknown>;
  at: number;
}

export interface ToolEvent {
  tool: string;
  args: Record<string, unknown>;
  result: Record<string, unknown>;
  code?: string;
  status?: ConceptStatus;
  example?: string;
}

/** ما ترسله شاشات الوكيل مع رسالة التلميذ. */
export interface AgentContext {
  mode: 'listen' | 'write' | 'activity' | 'handwriting' | 'own';
  unitId: UnitId;
  pageRef?: number;
  taskNo?: number;
  isAnswer: boolean;
  attemptKey: string;
  targetSentence?: string;
  localCheck?: string;
  pageImage?: string;
  /** خط التلميذ أو نشاط صوّره (JPEG base64). */
  photo?: string;
  pastedText?: string;
}


const KEY = 'smart_english_4ap_agent_session';

export const emptySession = (): AgentSession => ({ unitId: null, concepts: [], log: [], checks: [] });

export function loadSession(): AgentSession {
  try {
    const raw = JSON.parse(window.sessionStorage.getItem(KEY) ?? 'null') as AgentSession | null;
    if (raw && Array.isArray(raw.concepts)) return { ...emptySession(), ...raw };
  } catch {
    // التخزين غير متاح: نبدأ جلسة فارغة
  }
  return emptySession();
}

export function saveSession(session: AgentSession): void {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(session));
  } catch {
    // نكتفي بذاكرة الصفحة
  }
}

export function applyToolEvents(
  session: AgentSession,
  events: ToolEvent[],
  page?: number
): AgentSession {
  let concepts = session.concepts;
  for (const ev of events) {
    if (!ev.code || !ev.status) continue;
    const prev = concepts.find((c) => c.code === ev.code);
    const next: ConceptRecord = {
      code: ev.code,
      status: ev.status,
      errors: (prev?.errors ?? 0) + (ev.tool === 'record_error' ? 1 : 0),
      example: ev.example || prev?.example || '',
      page: page ?? prev?.page,
      updatedAt: Date.now(),
    };
    concepts = [...concepts.filter((c) => c.code !== ev.code), next];
  }
  const now = Date.now();
  const log = [
    ...session.log,
    ...events.map(({ tool, args, result }) => ({ tool, args, result, at: now })),
  ].slice(-100);
  return { ...session, concepts, log };
}

const words = (s: string) =>
  s.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9' -]/g, ' ').split(/\s+/).filter(Boolean);

/** مقارنة دقيقة بين ما كتبه التلميذ والجملة المطلوبة، تُرسل إلى الوكيل كحقيقة ثابتة. */
export function compareSentence(answer: string, target: string): { exact: boolean; note: string } {
  const a = answer.trim().replace(/\s+/g, ' ').replace(/[’‘]/g, "'");
  if (a === target) return { exact: true, note: 'مطابق تمامًا.' };
  const got = words(a);
  const want = words(target);
  if (got.join(' ') === want.join(' ')) {
    return {
      exact: false,
      note: 'الكلمات كلها صحيحة، لكن الحرف الكبير أو علامة الترقيم أو المسافة غير مطابقة (E10).',
    };
  }
  if (got.join('') === want.join('')) {
    return { exact: false, note: 'الحروف صحيحة، لكنه فصل كلمة أو وصل كلمتين خطأً (E5).' };
  }
  const i = want.findIndex((w, idx) => got[idx] !== w);
  if (i === -1) return { exact: false, note: 'كتب كلمات زائدة في آخر الجملة.' };
  return {
    exact: false,
    note: `أول اختلاف عند الكلمة رقم ${i + 1}: كتب "${got[i] ?? '(ناقصة)'}" والمطلوب "${want[i]}".`,
  };
}

export function sessionSummary(concepts: ConceptRecord[], nameOf: (code: string) => string) {
  const list = (st: ConceptStatus) =>
    concepts.filter((c) => c.status === st).map((c) => nameOf(c.code));
  const mastered = list('متقن');
  const weak = list('ضعيف');
  const fresh = list('جديد');
  const target = weak[0] ?? fresh[0];
  return {
    mastered,
    weak,
    fresh,
    next: target ? `مراجعة «${target}» بعد يومين` : concepts.length ? 'الانتقال إلى صفحة جديدة' : '—',
  };
}

/** فاصلة منقوطة: هي فاصل Excel في إعدادات الجزائر. و BOM لتظهر العربية سليمة. */
export function buildCsv(rows: string[][]): string {
  const cell = (v: string) => {
    const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  return '\uFEFF' + rows.map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n';
}
