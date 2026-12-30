import { BoxQuestion } from '../types/box';

/** اختبار البداية: من السهل إلى الصعب. icon صورة رمزية، و say كلمة تُسمع ولا تُكتب. */
export interface TestItem extends BoxQuestion {
  icon?: string;
  say?: string;
  /** رموز كبيرة بدل الكلمات. */
  iconOptions?: boolean;
}

const q = (id: string, rest: Partial<TestItem> & Pick<TestItem, 'ask' | 'options' | 'answers'>): TestItem => ({
  id, kind: 'choice', level: 1, text: '', hint: '', code: 'E0', ...rest,
});

export const LEVEL_TEST: TestItem[] = [
  q('t1', { ask: 'استمع، ثم اختر الصورة.', say: 'cow', iconOptions: true, options: ['🐄', '🦁', '🐑'], answers: ['🐄'] }),
  q('t2', { ask: 'استمع، ثم اختر الكلمة.', say: 'book', options: ['pencil', 'book', 'school'], answers: ['book'] }),
  q('t3', { ask: 'ما هذا بالإنجليزية؟', icon: '🏫', options: ['house', 'hospital', 'school'], answers: ['school'] }),
  q('t4', { ask: 'أكمل الجملة.', text: 'I … nine years old.', options: ['have', 'am'], answers: ['am'], code: 'E8' }),
  q('t5', { ask: 'أكمل الجملة.', text: 'She … in a hospital.', options: ['works', 'work'], answers: ['works'], code: 'E4' }),
  q('t6', { ask: 'كم كتابًا ترى؟', icon: '📕📕', options: ['two book', 'two books'], answers: ['two books'], code: 'E9' }),
  q('t7', { kind: 'order', level: 2, ask: 'رتّب الكلمات.', options: ['I', 'am', 'from', 'Algeria'], answers: ['I am from Algeria'] }),
  q('t8', { kind: 'write', level: 2, ask: 'استمع، ثم اكتب الكلمة.', say: 'lion', options: [], answers: ['lion'] }),
  q('t9', { kind: 'write', level: 3, ask: 'أكمل بكلمة واحدة.', icon: '👦👧👦', text: 'one child, three …', options: [], answers: ['children'], code: 'E9' }),
  q('t10', { kind: 'order', level: 3, ask: 'رتّب الكلمات.', options: ['My', 'father', 'works', 'in', 'a', 'hospital'], answers: ['My father works in a hospital'], code: 'E4' }),
];
