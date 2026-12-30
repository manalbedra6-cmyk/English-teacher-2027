export type ViewTab =
  | 'student'
  | 'report'
  | 'lessons'
  | 'exercises'
  | 'games'
  | 'quizzes'
  | 'pronunciation'
  | 'progress'
  | 'tutor';

export type UnitId = 'family' | 'school' | 'games-food' | 'animals';

export type SkillId = 'reading' | 'writing' | 'listening' | 'speaking' | 'vocabulary' | 'grammar';

export type QuizDifficulty = 'easy' | 'medium';

export interface VocabItem {
  word: string;
  approx: string;
  tip: string;
  isExtra?: boolean;
  pageRef?: number;
}

export interface DialogueLine {
  speaker: string;
  english: string;
  hintAr: string;
}

export type ExerciseKind = 'fill' | 'reorder' | 'match' | 'choice' | 'truefalse';

export interface BaseExercise {
  id: string;
  unitId: UnitId;
  lessonId: string;
  pageRef: number;
  kind: ExerciseKind;
  promptAr: string;
  hintAr: string;
  simplerHintAr: string;
}

export interface FillExercise extends BaseExercise {
  kind: 'fill';
  sentenceBefore: string;
  sentenceAfter: string;
  maskedWord: string;
  answer: string;
  acceptAlternatives?: string[];
  meaningClueAr: string;
}

export interface ReorderExercise extends BaseExercise {
  kind: 'reorder';
  mode: 'words' | 'letters';
  tokens: string[];
  answerTokens: string[];
  correctDisplay: string;
}

export interface MatchExercise extends BaseExercise {
  kind: 'match';
  pairs: Array<{ left: string; right: string }>;
}

export interface ChoiceExercise extends BaseExercise {
  kind: 'choice';
  questionEn: string;
  options: string[];
  correctIndex: number;
  explanationAr: string;
}

export interface TrueFalseExercise extends BaseExercise {
  kind: 'truefalse';
  statementEn: string;
  isTrue: boolean;
  explanationAr: string;
}

export type Exercise =
  | FillExercise
  | ReorderExercise
  | MatchExercise
  | ChoiceExercise
  | TrueFalseExercise;

export interface BookletLesson {
  id: string;
  unitId: UnitId;
  pageRef: number;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  passage: string;
  guessQuestionAr: string;
  vocabulary: VocabItem[];
  dialogue: DialogueLine[];
  exercises: Exercise[];
}

export interface BookletUnit {
  id: UnitId;
  numberLabel: string;
  titleAr: string;
  titleEn: string;
  pagesLabel: string;
  descriptionAr: string;
}

export interface PronunciationCategory {
  id: string;
  titleAr: string;
  subtitleAr: string;
  ruleAr: string;
  items: VocabItem[];
}

export interface TutorMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: number;
  isError?: boolean;
  /** نتيجة جواب التلميذ، للون والصوت. */
  mood?: 'right' | 'retry';
  /** صورة أرفقها التلميذ (للعرض فقط، في ذاكرة الصفحة). */
  image?: string;
}

export interface PronunciationAssessment {
  clearAudio: boolean;
  silentLetterVoiced?: boolean;
  heardPhonemes?: string;
  score: number;
  ratingLabel: string;
  heardText: string;
  feedbackAr: string;
  tipAr: string;
  approxLine: string;
  repeatPromptAr: string;
}

export interface VocabVisualCard {
  word: string;
  arabic: string;
  emoji: string;
  approx: string;
  tip: string;
  exampleEn: string;
  exampleAr: string;
  unitId: UnitId;
  lessonId: string;
  pageRef: number;
}

export interface LessonEnrichment {
  objectiveAr: string;
  warmupAr: string;
  grammarTitleAr: string;
  grammarExplanationAr: string;
  grammarPatternEn: string;
  examples: Array<{ en: string; ar: string }>;
  vocabDetails: Record<
    string,
    { arabic: string; emoji: string; exampleEn: string; exampleAr: string }
  >;
  extraCards: Array<{
    word: string;
    arabic: string;
    emoji: string;
    approx: string;
    tip: string;
    exampleEn: string;
    exampleAr: string;
  }>;
  miniQuiz: Array<{
    id: string;
    questionAr: string;
    questionEn: string;
    options: string[];
    correctIndex: number;
    hintAr: string;
    explanationAr: string;
  }>;
  summaryPointsAr: string[];
}

export interface UnitReviewData {
  unitId: UnitId;
  titleAr: string;
  keyRulesAr: Array<{ title: string; rule: string; exampleEn: string }>;
  keyWords: Array<{ word: string; arabic: string; emoji: string }>;
  canDoChecklistAr: string[];
}

export interface QuizQuestion {
  id: string;
  unitId: UnitId;
  lessonId: string;
  difficulty: QuizDifficulty;
  skill: SkillId;
  promptAr: string;
  questionEn: string;
  options: string[];
  correctIndex: number;
  hintAr: string;
  explanationAr: string;
}

export interface QuizResultRecord {
  id: string;
  unitId: UnitId | 'all';
  difficulty: QuizDifficulty;
  score: number;
  total: number;
  scoreOutOf10: number;
  scoreOutOf20: number;
  starsEarned: number;
  weakLessonIds: string[];
  skillBreakdown?: Partial<Record<SkillId, { correct: number; total: number }>>;
  completedAt: number;
}

export interface StudentProgress {
  points: number;
  stars: number;
  streakDays: number;
  lastActiveDate: string;
  completedLessonIds: string[];
  learnedWords: string[];
  exerciseResults: Record<string, { attempts: number; correct: boolean; lastAt: number }>;
  quizResults: QuizResultRecord[];
  pronunciationCount: number;
  gamesWon: number;
  skillHits: Record<SkillId, { correct: number; total: number }>;
  soundEnabled: boolean;
  nickname: string;
  earnedBadges: string[];
}

export interface StudentProfileContext {
  completedCount: number;
  totalLessons: number;
  weakLessonTitles: string[];
  accuracyPct: number;
  levelLabel: string;
  suggestedDifficulty: 'easy' | 'medium';
}

