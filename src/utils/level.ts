/** قواعد المستوى. يستعملها المتصفح ووكيل المتابعة معًا، فلا يغيّر النموذج المستوى من عنده. */
export type Level = 1 | 2 | 3;

export const LEVEL_NAMES: Record<Level, string> = { 1: 'سهل', 2: 'متوسط', 3: 'صعب' };
export const LEVEL_WINDOW = 8;

export const toLevel = (v: unknown): Level | undefined => (v === 1 || v === 2 || v === 3 ? v : undefined);

/** 90% فأكثر: صعب. 60% فأكثر: متوسط. وإلا سهل. */
export function levelFromTest(right: number, total: number): Level {
  const share = total > 0 ? right / total : 0;
  return share >= 0.9 ? 3 : share >= 0.6 ? 2 : 1;
}

/** آخر 8 أجوبة من أول محاولة: 7 صحيحة ترفع درجة واحدة، و 2 أو أقل تنزل درجة واحدة. */
export function nextLevel(level: Level, recent: boolean[]): Level {
  if (recent.length < LEVEL_WINDOW) return level;
  const right = recent.slice(-LEVEL_WINDOW).filter(Boolean).length;
  const next = right >= 7 ? level + 1 : right <= 2 ? level - 1 : level;
  return Math.min(3, Math.max(1, next)) as Level;
}
