import errorsFile from '../../errors.json';
import unitMapFile from '../../unit_map.json';
import { UnitId } from '../types/lesson';
import { BOOKLET_LESSONS } from './bookletLessons';

export interface BookTask {
  n: number;
  title: string;
  /** شفهي أو كتابي */
  mode: string;
  concepts: string[];
}

export interface BookPage {
  competence: string;
  vocabulary: string[];
  rule: string;
  tasks: BookTask[];
  handwriting?: string;
}

const PAGES = unitMapFile.pages as Record<string, BookPage>;
const UNITS = unitMapFile.units as Record<UnitId, number[]>;

export const CONCEPTS = errorsFile.errors.map((e) => ({ code: e.code, concept: e.concept }));

export function conceptName(code: string): string {
  return CONCEPTS.find((c) => c.code === code)?.concept ?? errorsFile.fallback.concept;
}

/** مستويات next_hint الثلاثة لمفهوم. */
export function conceptHints(code: string): string[] {
  return errorsFile.errors.find((e) => e.code === code)?.levels ?? [];
}

export const unitPages = (unitId: UnitId): number[] => UNITS[unitId];
export const pageInfo = (page: number): BookPage => PAGES[String(page)];
export const pageTasks = (page: number): BookTask[] => PAGES[String(page)]?.tasks ?? [];

export interface PracticeSentence {
  text: string;
  page: number;
}

/** جمل قصيرة (3 إلى 8 كلمات) من نصوص الوحدة للاستماع والترديد. */
export function listenSentences(unitId: UnitId): PracticeSentence[] {
  const seen = new Set<string>();
  const out: PracticeSentence[] = [];
  for (const lesson of BOOKLET_LESSONS.filter((l) => l.unitId === unitId)) {
    const clean = lesson.passage.replace(/\b(Mr|Mrs)\./g, '$1');
    for (const raw of clean.match(/[^.!?\n]+[.!?]/g) ?? []) {
      const text = raw.trim();
      const count = text.split(/\s+/).length;
      if (count < 3 || count > 8 || /[:"“”]/.test(text) || seen.has(text)) continue;
      seen.add(text);
      out.push({ text, page: lesson.pageRef });
    }
  }
  return out;
}

/** كلمات مفردة من مفردات الوحدة للتدرّب على الخط. */
export function unitWords(unitId: UnitId): PracticeSentence[] {
  const seen = new Set<string>();
  return UNITS[unitId].flatMap((page) =>
    pageInfo(page).vocabulary.flatMap((text) => {
      if (!/^[A-Za-z]{3,10}$/.test(text) || seen.has(text)) return [];
      seen.add(text);
      return [{ text, page }];
    })
  );
}

/** جمل «My handwriting» من صفحات الوحدة للكتابة. */
export function writeSentences(unitId: UnitId): PracticeSentence[] {
  return UNITS[unitId].flatMap((page) => {
    const text = PAGES[String(page)]?.handwriting;
    return text ? [{ text, page }] : [];
  });
}
