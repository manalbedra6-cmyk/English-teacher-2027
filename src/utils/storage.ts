import { SkillId, StudentProgress } from '../types/lesson';

const STORAGE_KEY = 'smart_english_4ap_progress_v1';

export const ENCOURAGEMENT_MESSAGES = [
  { en: 'Excellent!', ar: 'ممتاز يا بطل!' },
  { en: 'Well done!', ar: 'أحسنت عملًا!' },
  { en: 'Great job!', ar: 'عمل رائع!' },
  { en: 'Keep learning!', ar: 'واصل التعلّم!' },
  { en: 'Awesome!', ar: 'مدهش جدًا!' },
  { en: 'You are a star!', ar: 'أنت نجم!' },
];

export function pickEncouragement(seed = Date.now()): { en: string; ar: string } {
  return ENCOURAGEMENT_MESSAGES[Math.abs(seed) % ENCOURAGEMENT_MESSAGES.length];
}

export const BADGE_DEFINITIONS: Array<{
  id: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  emoji: string;
  check: (p: StudentProgress) => boolean;
}> = [
  {
    id: 'first-word',
    titleAr: 'أول كلمة',
    titleEn: 'First Word',
    descriptionAr: 'تعلّم 3 كلمات جديدة',
    emoji: '🌱',
    check: (p) => p.learnedWords.length >= 3,
  },
  {
    id: 'first-lesson',
    titleAr: 'خطوة أولى',
    titleEn: 'First Lesson',
    descriptionAr: 'أكمل درسك الأول',
    emoji: '📘',
    check: (p) => p.completedLessonIds.length >= 1,
  },
  {
    id: 'word-collector',
    titleAr: 'جامع الكلمات',
    titleEn: 'Word Collector',
    descriptionAr: 'تعلّم 15 كلمة إنجليزية',
    emoji: '📚',
    check: (p) => p.learnedWords.length >= 15,
  },
  {
    id: 'gamer-kid',
    titleAr: 'لاعب ذكي',
    titleEn: 'Smart Player',
    descriptionAr: 'اربح 3 ألعاب تعليمية',
    emoji: '🎮',
    check: (p) => p.gamesWon >= 3,
  },
  {
    id: 'quiz-star',
    titleAr: 'نجم الاختبارات',
    titleEn: 'Quiz Star',
    descriptionAr: 'احصل على 8/10 أو أكثر في اختبار',
    emoji: '⭐',
    check: (p) => p.quizResults.some((q) => q.scoreOutOf10 >= 8),
  },
  {
    id: 'voice-hero',
    titleAr: 'بطل النطق',
    titleEn: 'Voice Hero',
    descriptionAr: 'سجّل وقيّم نطقك بصوتك مرة واحدة على الأقل',
    emoji: '🎙️',
    check: (p) => p.pronunciationCount >= 1,
  },
  {
    id: 'lesson-explorer',
    titleAr: 'مستكشف الكتيّب',
    titleEn: 'Booklet Explorer',
    descriptionAr: 'أكمل 4 دروس كاملة',
    emoji: '🧭',
    check: (p) => p.completedLessonIds.length >= 4,
  },
  {
    id: 'point-champion',
    titleAr: 'بطل النقاط',
    titleEn: 'XP Champion',
    descriptionAr: 'اجمع 200 نقطة تعلّم',
    emoji: '🏆',
    check: (p) => p.points >= 200,
  },
];

export const LEVELS: Array<{
  minPoints: number;
  titleAr: string;
  titleEn: string;
  emoji: string;
}> = [
  { minPoints: 0, titleAr: 'مبتدئ نشيط', titleEn: 'Starter', emoji: '🌱' },
  { minPoints: 60, titleAr: 'مستكشف الكلمات', titleEn: 'Explorer', emoji: '🧭' },
  { minPoints: 150, titleAr: 'متعلّم واثق', titleEn: 'Learner', emoji: '📘' },
  { minPoints: 300, titleAr: 'نجم الإنجليزية', titleEn: 'English Star', emoji: '⭐' },
  { minPoints: 500, titleAr: 'بطل السنة الرابعة', titleEn: '4AP Champion', emoji: '🏆' },
];

export function getLevelInfo(points: number) {
  let currentIdx = 0;
  for (let i = 0; i < LEVELS.length; i += 1) {
    if (points >= LEVELS[i].minPoints) currentIdx = i;
  }
  const current = LEVELS[currentIdx];
  const next = LEVELS[currentIdx + 1] ?? null;
  const span = next ? next.minPoints - current.minPoints : 1;
  const pct = next ? Math.min(100, Math.round(((points - current.minPoints) / span) * 100)) : 100;
  return { current, next, pct, levelNumber: currentIdx + 1 };
}

export const SKILL_LABELS_AR: Record<SkillId, { ar: string; en: string; emoji: string }> = {
  reading: { ar: 'القراءة', en: 'Reading', emoji: '📖' },
  writing: { ar: 'الكتابة', en: 'Writing', emoji: '✍️' },
  listening: { ar: 'الاستماع', en: 'Listening', emoji: '🎧' },
  speaking: { ar: 'التحدث والنطق', en: 'Speaking', emoji: '🗣️' },
  vocabulary: { ar: 'المفردات', en: 'Vocabulary', emoji: '🗂️' },
  grammar: { ar: 'القواعد', en: 'Grammar', emoji: '🧩' },
};

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function createInitialProgress(): StudentProgress {
  return {
    points: 0,
    stars: 0,
    streakDays: 1,
    lastActiveDate: todayIso(),
    completedLessonIds: [],
    learnedWords: [],
    exerciseResults: {},
    quizResults: [],
    pronunciationCount: 0,
    gamesWon: 0,
    skillHits: {
      reading: { correct: 0, total: 0 },
      writing: { correct: 0, total: 0 },
      listening: { correct: 0, total: 0 },
      speaking: { correct: 0, total: 0 },
      vocabulary: { correct: 0, total: 0 },
      grammar: { correct: 0, total: 0 },
    },
    soundEnabled: true,
    nickname: '',
    earnedBadges: [],
  };
}

/** التقدّم لجلسة واحدة فقط (sessionStorage)، ونمسح ما حفظته النسخة القديمة بشكل دائم. */
export function loadProgress(): StudentProgress {
  if (typeof window === 'undefined') return createInitialProgress();
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialProgress();
    const parsed = JSON.parse(raw) as Partial<StudentProgress>;
    const base = createInitialProgress();

    const today = todayIso();
    let streakDays = typeof parsed.streakDays === 'number' ? parsed.streakDays : 1;
    if (parsed.lastActiveDate && parsed.lastActiveDate !== today) {
      const prevTime = Date.parse(parsed.lastActiveDate);
      const currTime = Date.parse(today);
      const diffDays = Number.isFinite(prevTime) ? Math.round((currTime - prevTime) / 86400000) : 0;
      if (diffDays === 1) streakDays += 1;
      else if (diffDays > 1) streakDays = 1;
    }

    return {
      ...base,
      ...parsed,
      streakDays,
      lastActiveDate: today,
      completedLessonIds: Array.isArray(parsed.completedLessonIds)
        ? parsed.completedLessonIds
        : [],
      learnedWords: Array.isArray(parsed.learnedWords) ? parsed.learnedWords : [],
      exerciseResults:
        parsed.exerciseResults && typeof parsed.exerciseResults === 'object'
          ? parsed.exerciseResults
          : {},
      quizResults: Array.isArray(parsed.quizResults) ? parsed.quizResults : [],
      skillHits: {
        ...base.skillHits,
        ...(parsed.skillHits ?? {}),
      },
      earnedBadges: Array.isArray(parsed.earnedBadges) ? parsed.earnedBadges : [],
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      nickname: typeof parsed.nickname === 'string' ? parsed.nickname : '',
    };
  } catch {
    return createInitialProgress();
  }
}

export function saveProgress(progress: StudentProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

export function computeNewBadges(progress: StudentProgress): string[] {
  const newlyEarned: string[] = [];
  for (const badge of BADGE_DEFINITIONS) {
    if (!progress.earnedBadges.includes(badge.id) && badge.check(progress)) {
      newlyEarned.push(badge.id);
    }
  }
  return newlyEarned;
}
