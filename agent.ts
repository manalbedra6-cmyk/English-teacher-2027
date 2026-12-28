/** منطق الوكيل التعليمي: التعليمات، الأدوات الثلاث، وحلقة الاستدعاء. لا يحفظ أي شيء على الخادم. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { GoogleGenAI, Interactions } from '@google/genai';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const read = (name: string) => fs.readFileSync(path.join(DIR, name), 'utf8');

// نص الأستاذة كما هو. يُعدَّل من الملف لا من الكود.
const SYSTEM_TEXT = read('system_instruction.txt').trim();

interface ErrorDef {
  code: string;
  concept: string;
  wrong: string;
  right: string;
  hint: string;
}
const ERROR_FILE = JSON.parse(read('errors.json')) as {
  errors: ErrorDef[];
  fallback: { code: string; concept: string };
};
const UNIT_MAP = JSON.parse(read('unit_map.json')) as {
  units: Record<string, number[]>;
  pages: Record<
    string,
    { tasks: Array<{ n: number; title: string; concepts: string[] }>; handwriting?: string }
  >;
};
const CODES = [...ERROR_FILE.errors.map((e) => e.code), ERROR_FILE.fallback.code];

export const MAX_ATTEMPTS = 3;
export type ConceptStatus = 'متقن' | 'ضعيف' | 'جديد';
const STATUSES: ConceptStatus[] = ['متقن', 'ضعيف', 'جديد'];

export interface ConceptEntry {
  code: string;
  status: ConceptStatus;
  errors: number;
  example: string;
}
export interface ToolEvent {
  tool: 'record_error' | 'save_progress' | 'session_report';
  code?: string;
  status?: ConceptStatus;
  example?: string;
}
export interface AgentRequest {
  mode?: 'listen' | 'write' | 'activity';
  unitId?: string;
  pageRef?: number;
  taskNo?: number;
  attempts?: number;
  isAnswer?: boolean;
  targetSentence?: string;
  localCheck?: string;
  pageImage?: string;
  concepts: ConceptEntry[];
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const int = (v: unknown, max: number) =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max ? v : undefined;

/** يتحقق من كل ما يرسله المتصفح قبل استعماله. */
export function parseAgentRequest(raw: unknown): AgentRequest {
  const b = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const mode = b.mode;
  const image = typeof b.pageImage === 'string' ? b.pageImage : '';
  const concepts: ConceptEntry[] = [];
  for (const item of Array.isArray(b.concepts) ? b.concepts.slice(0, 20) : []) {
    const c = (item ?? {}) as Record<string, unknown>;
    if (CODES.includes(c.code as string) && STATUSES.includes(c.status as ConceptStatus)) {
      concepts.push({
        code: c.code as string,
        status: c.status as ConceptStatus,
        errors: int(c.errors, 999) ?? 0,
        example: str(c.example, 120),
      });
    }
  }
  return {
    mode: mode === 'listen' || mode === 'write' || mode === 'activity' ? mode : undefined,
    unitId: Object.hasOwn(UNIT_MAP.units, str(b.unitId, 20)) ? str(b.unitId, 20) : undefined,
    pageRef: int(b.pageRef, 500),
    taskNo: int(b.taskNo, 10),
    attempts: int(b.attempts, 99),
    isAnswer: b.isAnswer === true,
    targetSentence: str(b.targetSentence, 200) || undefined,
    localCheck: str(b.localCheck, 200) || undefined,
    pageImage: image.length > 100 && /^[A-Za-z0-9+/=]+$/.test(image) ? image : undefined,
    concepts,
  };
}

const conceptName = (code: string) =>
  ERROR_FILE.errors.find((e) => e.code === code)?.concept ?? ERROR_FILE.fallback.concept;

/** تعليمات الأستاذة + سياق اللحظة (الوحدة، الصفحة، عدد المحاولات، نتائج الجلسة). */
export function buildSystemInstruction(
  req: AgentRequest,
  bookletSummary: string,
  lesson?: { pageRef?: number; titleEn?: string; passage?: string }
): string {
  const out: string[] = [SYSTEM_TEXT, '', '=== سياق من التطبيق (ليس من كلام التلميذ) ==='];
  out.push(
    '- رقم الصفحة هو رقمها في ملف PDF، فالكتيّب لا يحمل أرقامًا مطبوعة. النشاط هو Task في الكتيّب.',
    '- رموز E1 إلى E10 للأدوات والمعلّم فقط، لا تذكرها للتلميذ.',
    '- التلميذ يرى زر «استمع» (بطيئًا ثم عاديًا) وزر «سجّل» في بطاقة «أسمع وأتكلّم».',
    '- إذا بدا التلميذ حزينًا أو خائفًا فأجبه بلطف وشجّعه على إخبار أستاذته أو والديه. إن ذكر معلومة شخصية فلا تتابع فيها وأعده إلى الدرس.',
    '- لا تصحّح الجملة بنفسك عند أول خطأ: دلّ على موضعه بتلميح واسأل.'
  );

  if (req.unitId) {
    const pages = UNIT_MAP.units[req.unitId];
    const codes = new Set(
      pages.flatMap((p) => UNIT_MAP.pages[p]?.tasks.flatMap((t) => t.concepts) ?? [])
    );
    out.push(`- خريطة الوحدة الحالية: الصفحات ${pages.join('، ')}.`);
    out.push(`- مفاهيم هذه الوحدة: ${[...codes].map((c) => `${c} ${conceptName(c)}`).join(' | ')}`);
  }

  const page = req.pageRef ? UNIT_MAP.pages[String(req.pageRef)] : undefined;
  if (req.pageRef) out.push(`- الصفحة المعروضة الآن: صفحة ${req.pageRef}.`);
  if (page) {
    out.push(
      `- نشاطاتها: ${page.tasks
        .map((t) => `نشاط ${t.n}: ${t.title}${t.concepts.length ? ` [${t.concepts.join(',')}]` : ''}`)
        .join(' ؛ ')}`
    );
  }
  if (req.taskNo) out.push(`- التلميذ يعمل الآن على نشاط ${req.taskNo} صفحة ${req.pageRef}.`);
  if (req.pageImage) out.push('- صورة الصفحة مرفقة مع آخر رسالة. اقرأ منها ولا تخمّن ما لا يظهر فيها.');
  else if (req.mode === 'activity')
    out.push('- لم تصلك صورة الصفحة. لا تدّعِ أنك تراها، واعتمد على نص الدرس وخريطة الوحدة فقط.');
  if (lesson?.passage) {
    out.push(`- نص الدرس (صفحة ${lesson.pageRef ?? '؟'}، ${lesson.titleEn ?? ''}): ${lesson.passage}`);
  }
  if (req.targetSentence) {
    out.push(
      `- الجملة المطلوبة من التلميذ: "${req.targetSentence}"${
        req.mode === 'write' ? ' (إملاء: سمعها ولم يرها مكتوبة)' : ''
      }.`
    );
  }
  if (req.localCheck) out.push(`- مقارنة آلية دقيقة لجوابه بالجملة المطلوبة: ${req.localCheck}`);

  if (req.attempts === undefined) {
    out.push(
      `- عدّ محاولات التلميذ من المحادثة. لا تعرض الحل النهائي قبل ${MAX_ATTEMPTS} محاولات فعلية منه.`
    );
  } else {
    out.push(
      `- عدد محاولاته في هذا السؤال: ${req.attempts}. ${
        req.attempts >= MAX_ATTEMPTS
          ? 'يمكنك الآن شرح الحل خطوة بخطوة إن بقي محتاجًا إليه.'
          : 'ممنوع عرض الحل النهائي الآن مهما طلب. التلميح والشرح ومثال مشابه متاحة دائمًا.'
      }`
    );
    out.push(
      req.isAnswer
        ? '- رسالته الأخيرة جواب: قيّمها.'
        : '- رسالته الأخيرة سؤال أو طلب مساعدة، وليست محاولة.'
    );
  }

  out.push(
    `- نتائج هذه الجلسة حتى الآن: ${
      req.concepts.length
        ? req.concepts.map((c) => `${c.code} ${conceptName(c.code)} = ${c.status}`).join(' | ')
        : 'لا شيء بعد، فالتشخيص السريع لم يُسجَّل.'
    }`
  );
  out.push('', bookletSummary);
  return out.join('\n');
}

const conceptParams = (statuses: ConceptStatus[]) => ({
  type: 'object',
  properties: {
    code: { type: 'string', enum: CODES, description: 'رمز المفهوم، و E0 إن لم يطابق شيئًا' },
    status: { type: 'string', enum: statuses },
    example: { type: 'string', description: 'ما كتبه أو قاله التلميذ فعلًا، دون معلومات شخصية' },
  },
  required: ['code', 'status'],
});

const TOOLS = [
  {
    type: 'function' as const,
    name: 'record_error',
    description: 'سجّل مفهومًا أخطأ فيه التلميذ: ضعيف إن سبق أن تعلّمه، وجديد إن لم يعرفه بعد.',
    parameters: conceptParams(['جديد', 'ضعيف']),
  },
  {
    type: 'function' as const,
    name: 'save_progress',
    description: 'سجّل حالة المفهوم بعد خطوة «أتحقّق».',
    parameters: conceptParams(STATUSES),
  },
  {
    type: 'function' as const,
    name: 'session_report',
    description: 'أعد كل المفاهيم المسجّلة في هذه الجلسة. يُستدعى في نهايتها.',
    parameters: { type: 'object', properties: {} },
  },
];

/** ينفّذ الأداة فعلًا على حالة الجلسة ويعيد نتيجتها إلى النموذج. */
export function applyTool(
  state: ConceptEntry[],
  name: string,
  args: Record<string, unknown>
): { result: Record<string, unknown>; event?: ToolEvent } {
  if (name === 'session_report') {
    return {
      result: {
        ok: true,
        concepts: state.map((c) => ({ ...c, concept: conceptName(c.code) })),
      },
      event: { tool: 'session_report' },
    };
  }
  if (name !== 'record_error' && name !== 'save_progress') {
    return { result: { ok: false, error: 'unknown tool' } };
  }
  const code = str(args?.code, 4);
  const status = args?.status as ConceptStatus;
  const allowed = name === 'record_error' ? ['جديد', 'ضعيف'] : STATUSES;
  if (!CODES.includes(code) || !allowed.includes(status)) {
    return { result: { ok: false, error: 'invalid code or status, nothing was recorded' } };
  }
  const example = str(args?.example, 120);
  let entry = state.find((c) => c.code === code);
  if (!entry) {
    entry = { code, status, errors: 0, example: '' };
    state.push(entry);
  }
  entry.status = status;
  if (name === 'record_error') entry.errors += 1;
  if (example) entry.example = example;
  return {
    result: { ok: true, recorded: { code, concept: conceptName(code), status } },
    event: { tool: name, code, status, example },
  };
}

/** لا يسمح بظهور جملة الإملاء كاملة قبل ثلاث محاولات، حتى لو أخطأ النموذج. */
export function hideTarget(reply: string, req: AgentRequest): string {
  if (req.mode !== 'write' || !req.targetSentence) return reply;
  if ((req.attempts ?? 0) >= MAX_ATTEMPTS || req.localCheck?.startsWith('مطابق')) return reply;
  const words = req.targetSentence.match(/[A-Za-z0-9']+/g) ?? [];
  if (words.length < 2) return reply;
  return reply.replace(new RegExp(words.join("[^A-Za-z0-9']+") + '[.?!]?', 'gi'), '……');
}

export async function runAgent(
  ai: GoogleGenAI,
  model: string,
  thinkingLevel: 'low' | 'minimal',
  systemInstruction: string,
  history: Interactions.Step[],
  req: AgentRequest
): Promise<{ reply: string; events: ToolEvent[] }> {
  const state = req.concepts.map((c) => ({ ...c }));
  const events: ToolEvent[] = [];
  const input = [...history];

  for (let round = 0; round < 4; round += 1) {
    const res = await ai.interactions.create({
      model,
      input,
      system_instruction: systemInstruction,
      tools: TOOLS,
      generation_config: {
        thinking_level: thinkingLevel,
        // الجولة الأخيرة للرد فقط، حتى لا تدور الأدوات بلا نهاية.
        tool_choice: round === 3 ? 'none' : 'auto',
      },
      store: false,
    });
    const steps = res.steps ?? [];
    const calls = steps.filter((s): s is Interactions.FunctionCallStep => s.type === 'function_call');
    if (calls.length === 0) return { reply: res.output_text?.trim() ?? '', events };

    input.push(...steps);
    for (const call of calls) {
      const { result, event } = applyTool(state, call.name, call.arguments ?? {});
      if (event) events.push(event);
      input.push({
        type: 'function_result',
        call_id: call.id,
        name: call.name,
        result,
        is_error: result.ok === false,
      });
    }
  }
  return { reply: '', events };
}
