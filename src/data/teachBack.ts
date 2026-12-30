/** «أنا المعلّم»: بومي يخطئ، والتلميذ يصحّح ويشرح السبب. الشرح للآخرين يثبّت المفهوم. */
export interface TeachItem {
  code: string;
  say: string;
  ask: string;
  answers: string[];
  /** المقارنة حرفية (الحروف الكبيرة والعلامات) لمفهوم E10 فقط. */
  exact?: boolean;
  /** السبب الأول هو الصحيح، ويُخلط الترتيب عند العرض. */
  reasons: [string, string, string];
}

const FIX = 'اكتب الجملة صحيحة لبومي.';

export const TEACH_ITEMS: TeachItem[] = [
  { code: 'E8', say: 'I have 9 years.', ask: FIX, answers: ['I am 9 years old', 'I am nine years old', "I'm 9 years old", "I'm nine years old", 'I am 9', 'I am nine'], reasons: ['لأننا نستعمل am مع العمر.', 'لأن 9 عدد صغير.', 'لأن الجملة سؤال.'] },
  { code: 'E4', say: 'He work in a clinic.', ask: FIX, answers: ['He works in a clinic'], reasons: ['لأن الفعل مع he يأخذ s.', 'لأن clinic كلمة طويلة.', 'لأنهم أكثر من واحد.'] },
  { code: 'E4', say: 'Sherine have a dog.', ask: FIX, answers: ['Sherine has a dog'], reasons: ['لأننا نقول has مع she.', 'لأن الكلب أبيض.', 'لأن الجملة طويلة.'] },
  { code: 'E9', say: 'I have two book.', ask: FIX, answers: ['I have two books', 'I have 2 books'], reasons: ['لأنهما أكثر من واحد.', 'لأن book تبدأ بـ b.', 'لأن الجملة سؤال.'] },
  { code: 'E9', say: 'I see three child.', ask: FIX, answers: ['I see three children', 'I see 3 children'], reasons: ['لأن child تتغير كلها في الجمع.', 'لأن child تأخذ s دائمًا.', 'لأنه طفل واحد.'] },
  { code: 'E3', say: 'This are hens.', ask: FIX, answers: ['These are hens'], reasons: ['لأنها أكثر من دجاجة.', 'لأن الدجاجة بعيدة.', 'لأنها دجاجة واحدة.'] },
  { code: 'E3', say: 'I have a apple.', ask: FIX, answers: ['I have an apple'], reasons: ['لأن apple تبدأ بصوت متحرك.', 'لأن التفاحة حمراء.', 'لأنهما تفاحتان.'] },
  { code: 'E5', say: 'This is myschoolbag.', ask: FIX, answers: ['This is my schoolbag', 'This is my school bag'], reasons: ['لأن my كلمة وحدها.', 'لأن المحفظة كبيرة.', 'لأن الجملة سؤال.'] },
  { code: 'E6', say: 'I have a dook.', ask: FIX, answers: ['I have a book'], reasons: ['لأن بطن b إلى اليمين.', 'لأن بطن b إلى اليسار.', 'لأن الكتاب جديد.'] },
  { code: 'E7', say: 'I have tree brothers.', ask: FIX, answers: ['I have three brothers'], reasons: ['لأن الرقم 3 فيه صوت th.', 'لأن الشجرة كبيرة.', 'لأن الإخوة صغار.'] },
  { code: 'E1', say: 'أقرأ know هكذا: «كِنو».', ask: 'أي حرف في know لا ننطقه؟', answers: ['k'], reasons: ['لأن k هنا يُكتب ولا يُنطق.', 'لأن الكلمة قصيرة.', 'لأن know اسم شخص.'] },
  { code: 'E2', say: 'أقرأ hat و hate بالصوت نفسه.', ask: 'أي كلمة صوتها أطول؟', answers: ['hate'], reasons: ['لأن e في آخرها يطيل الصوت.', 'لأنها تبدأ بـ h.', 'لأن حروفها كبيرة.'] },
  { code: 'E10', say: 'i am from algeria.', ask: FIX, answers: ['I am from Algeria'], exact: true, reasons: ['لأن I واسم البلد بحرف كبير.', 'لأن البلد بعيد.', 'لأن الجملة قصيرة.'] },
  { code: 'E10', say: 'I dont eat chips.', ask: FIX, answers: ["I don't eat chips", 'I do not eat chips'], exact: true, reasons: ['لأن العلامة مكان حرف محذوف.', 'لأن chips كثيرة.', 'لأن الجملة سؤال.'] },
];

const DEFAULTS = ['E8', 'E4', 'E9', 'E3'];
export const TEACH_ROUNDS = 4;

/** نبدأ بما أخطأ فيه التلميذ في هذه الجلسة، ثم نكمل بأخطاء شائعة. */
export function pickTeachItems(weakCodes: string[]): TeachItem[] {
  const codes = [...new Set([...weakCodes, ...DEFAULTS])];
  const first = codes.flatMap((c) => TEACH_ITEMS.find((i) => i.code === c) ?? []);
  return first.slice(0, TEACH_ROUNDS);
}

export function isRight(answer: string, item: TeachItem): boolean {
  const clean = (s: string) => {
    const t = s.replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim().replace(/\s*[.!?]+$/, '');
    return item.exact ? t : t.toLowerCase();
  };
  return item.answers.some((a) => clean(a) === clean(answer));
}
