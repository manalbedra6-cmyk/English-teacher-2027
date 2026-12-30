import type { Level } from '../utils/level';

/** تمرين واحد في صندوق التمارين. */
export interface BoxQuestion {
  id: string;
  /** اختيار، ترتيب كلمات، أو كتابة. */
  kind: 'choice' | 'order' | 'write';
  level: Level;
  /** المطلوب بالعربية، جملة قصيرة. */
  ask: string;
  /** النص الإنجليزي للسؤال، وقد يكون فارغًا. */
  text: string;
  /** اختيارات choice، أو كلمات order. */
  options: string[];
  answers: string[];
  hint: string;
  /** رمز المفهوم E1…E10 أو E0. */
  code: string;
  /** رقم الصورة في الملف إن كان السؤال يحتاجها. */
  image?: number;
}

/** ملف واحد أضافته الأستاذة = فصل واحد. */
export interface BoxSet {
  id: string;
  title: string;
  createdAt: number;
  images: string[];
  questions: BoxQuestion[];
}
