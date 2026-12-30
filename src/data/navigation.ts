import {
  AudioLines,
  BookOpen,
  ClipboardCheck,
  Gamepad2,
  House,
  LucideIcon,
  MessageCircleQuestion,
  PencilRuler,
  School,
  Trophy,
} from 'lucide-react';
import { ViewTab } from '../types/lesson';

export interface NavLink {
  id: ViewTab;
  label: string;
  text: string;
  Icon: LucideIcon;
  look: string;
}
export type NavEntry = NavLink | { label: string; links: NavLink[] };

const link = (id: ViewTab, label: string, text: string, Icon: LucideIcon, look: string): NavLink => ({
  id, label, text, Icon, look,
});

const teal = 'bg-[#CBE3DF] text-[#1B4944]';
const amber = 'bg-[#FCE4B4] text-[#7A4F01]';
const blue = 'bg-[#D7E8F5] text-[#1D4A80]';
const coral = 'bg-[#F9DCD5] text-[#8C2A18]';

/** أربعة أبواب للتلميذ بدل تسعة. */
export const PUPIL_NAV: NavEntry[] = [
  link('student', 'الرئيسية', 'أتعلّم مع معلّمتي', House, teal),
  {
    label: 'أتعلّم',
    links: [
      link('lessons', 'الدروس', 'دروس الكتيّب خطوة خطوة', BookOpen, teal),
      link('pronunciation', 'النطق', 'أسمع الأصوات وأسجّل صوتي', AudioLines, blue),
      link('tutor', 'اسأل المعلّم', 'أسأل عن أي كلمة من الدرس', MessageCircleQuestion, amber),
    ],
  },
  {
    label: 'أتدرّب',
    links: [
      link('games', 'الألعاب', 'ألعب بالكلمات وأجمع النجوم', Gamepad2, coral),
      link('exercises', 'التدريبات', 'أكمل وأرتّب وأوصّل', PencilRuler, amber),
      link('quizzes', 'الاختبارات', 'أختبر ما تعلّمت', ClipboardCheck, teal),
    ],
  },
  link('progress', 'تقدّمي', 'نقاطي وشاراتي', Trophy, amber),
];

/** باب الأستاذة منفصل عن أبواب التلميذ. */
export const TEACHER_LINK = link('report', 'فضاء الأستاذة', 'ملف التلميذ وصندوق التمارين', School, blue);
