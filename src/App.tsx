/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpLeft,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ExternalLink,
  Gamepad2,
  Mic,
  Target,
  Trophy,
} from 'lucide-react';
import {
  ALL_EXERCISES,
  BOOKLET_LESSONS,
  BOOKLET_UNITS,
} from './data/bookletLessons';
import {
  BookletLesson,
  QuizResultRecord,
  SkillId,
  StudentProfileContext,
  StudentProgress,
  TutorMessage,
  UnitId,
  ViewTab,
} from './types/lesson';
import {
  AgentContext,
  AgentSession,
  applyToolEvents,
  emptySession,
  loadSession,
  saveSession,
  ToolEvent,
} from './utils/agentSession';
import { setBook, useBook } from './utils/book';
import { stopSpeaking } from './utils/speech';
import { refreshBox, useBox } from './utils/box';
import { LEVEL_NAMES, nextLevel } from './utils/level';
import {
  askProgressAgent,
  deletePupil,
  loadPupil,
  newPupil,
  PupilFile,
  pupilNames,
  savePupil,
  withToday,
} from './utils/pupil';
import {
  playCelebrateSound,
  playClickSound,
  playCorrectSound,
  playRetrySound,
  setSoundOn,
} from './utils/sound';
import {
  BADGE_DEFINITIONS,
  computeNewBadges,
  createInitialProgress,
  getLevelInfo,
  loadProgress,
  saveProgress,
} from './utils/storage';
import {
  AmberBurst,
  AmberUnderline,
  BrandMark,
  ChalkDoodles,
  TealSwirl,
} from './components/EduDoodles';
import { AgentWorkspace } from './components/AgentWorkspace';
import { BookPicker } from './components/BookPicker';
import { ExerciseCard } from './components/ExerciseCard';
import { GamesHub } from './components/GamesHub';
import { LessonReader } from './components/LessonReader';
import { MascotTutor } from './components/MascotTutor';
import { ProgressDashboard } from './components/ProgressDashboard';
import { PronunciationView } from './components/PronunciationView';
import { QuizzesView } from './components/QuizzesView';
import { BoxWork } from './components/BoxWork';
import { LevelTest, TestResult } from './components/LevelTest';
import { PupilCard } from './components/PupilCard';
import { StudentHome, StudentMode } from './components/StudentHome';
import { TeacherReport } from './components/TeacherReport';
import { TopBar } from './components/TopBar';
import { PUPIL_NAV, TEACHER_LINK } from './data/navigation';
import { TutorPanel } from './components/TutorPanel';
import { IconScene, IconStrip } from './components/IconScene';

/** خلفية الصفحة تتلوّن بلون الوحدة. */
const UNIT_TINT = {
  none: 'bg-[#F7F7F2]',
  family: 'bg-[#FFF3D6]',
  school: 'bg-[#E3F2EF]',
  'games-food': 'bg-[#E6F1FB]',
  animals: 'bg-[#F0F5DA]',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<ViewTab>('student');
  const [studentMode, setStudentMode] = useState<StudentMode | null>(null);
  const [session, setSession] = useState<AgentSession>(loadSession);
  const [attempts, setAttempts] = useState<Record<string, number>>({});
  // يتغيّر عند مسح المحادثة أو إنهاء الجلسة، فيُهمل أي رد وصل متأخرًا.
  const chatEpochRef = useRef(0);
  const book = useBook();
  const [selectedUnitFilter, setSelectedUnitFilter] = useState<UnitId | 'all'>('all');
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);

  const [exerciseUnitFilter, setExerciseUnitFilter] = useState<UnitId | 'all'>('all');
  const [currentExerciseIdx, setCurrentExerciseIdx] = useState(0);
  const [answeredMap, setAnsweredMap] = useState<Record<string, boolean>>({});

  const [tutorLessonId, setTutorLessonId] = useState<string>('');
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [isTutorLoading, setIsTutorLoading] = useState(false);

  const [progress, setProgress] = useState<StudentProgress>(() => loadProgress());
  const [pupil, setPupil] = useState<PupilFile | null>(() => {
    const name = loadProgress().nickname;
    return name ? withToday(loadPupil(name) ?? newPupil(name)) : null;
  });
  const [skippedTest, setSkippedTest] = useState(false);
  const [planning, setPlanning] = useState(false);
  const { sets: boxSets } = useBox();
  const [quizInitialUnit, setQuizInitialUnit] = useState<UnitId | 'all'>('all');
  const [toast, setToast] = useState<{ emoji: string; title: string; subtitle: string } | null>(
    null
  );
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  useEffect(() => {
    saveSession(session);
  }, [session]);

  // ملف التلميذ يُحفظ مع كل تغيير، فيجده في المرة القادمة.
  useEffect(() => {
    if (pupil) savePupil({ ...pupil, concepts: session.concepts, progress });
  }, [pupil, session.concepts, progress]);

  useEffect(() => {
    void refreshBox();
  }, []);

  useEffect(() => {
    setSoundOn(progress.soundEnabled);
  }, [progress.soundEnabled]);

  // نقرة خفيفة مع كل زر، إلا الأزرار التي لها صوتها.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = e.target instanceof Element ? e.target.closest('button') : null;
      if (el && !el.closest('[data-quiet]')) playClickSound(true);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  useEffect(() => {
    stopSpeaking();
  }, [activeTab, studentMode]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = (emoji: string, title: string, subtitle: string) => {
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    setToast({ emoji, title, subtitle });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3400);
  };

  const applyProgressUpdate = (updater: (prev: StudentProgress) => StudentProgress) => {
    setProgress((prev) => {
      const updated = updater(prev);
      const newlyEarned = computeNewBadges(updated);
      if (newlyEarned.length > 0) {
        const badge = BADGE_DEFINITIONS.find((b) => b.id === newlyEarned[0]);
        if (badge) {
          showToast(badge.emoji, `شارة جديدة: ${badge.titleAr}!`, 'Excellent! واصل التقدّم 🎉');
          playCelebrateSound(updated.soundEnabled);
        }
        return {
          ...updated,
          earnedBadges: [...updated.earnedBadges, ...newlyEarned],
        };
      }
      return updated;
    });
  };

  const activeLesson: BookletLesson | null = useMemo(
    () => BOOKLET_LESSONS.find((l) => l.id === activeLessonId) ?? null,
    [activeLessonId]
  );

  const nextLesson = useMemo(() => {
    if (!activeLessonId) return null;
    const idx = BOOKLET_LESSONS.findIndex((l) => l.id === activeLessonId);
    if (idx < 0 || idx >= BOOKLET_LESSONS.length - 1) return null;
    return { id: BOOKLET_LESSONS[idx + 1].id, titleAr: BOOKLET_LESSONS[idx + 1].titleAr };
  }, [activeLessonId]);

  const tutorContextLesson: BookletLesson | null = useMemo(() => {
    if (activeTab === 'lessons' && activeLesson) return activeLesson;
    if (tutorLessonId) {
      return BOOKLET_LESSONS.find((l) => l.id === tutorLessonId) ?? null;
    }
    return null;
  }, [activeLesson, activeTab, tutorLessonId]);

  const studentProfile: StudentProfileContext = useMemo(() => {
    const results = Object.values(progress.exerciseResults);
    const total = results.length;
    const correct = results.filter((r) => r.correct).length;
    const accuracyPct = total > 0 ? Math.round((correct / total) * 100) : 70;

    const weakIds = new Set<string>();
    for (const q of progress.quizResults) {
      q.weakLessonIds.forEach((id) => weakIds.add(id));
    }
    for (const lesson of BOOKLET_LESSONS) {
      if (
        lesson.exercises.some(
          (ex) => progress.exerciseResults[ex.id] && !progress.exerciseResults[ex.id].correct
        )
      ) {
        weakIds.add(lesson.id);
      }
    }

    const weakLessonTitles = BOOKLET_LESSONS.filter((l) => weakIds.has(l.id))
      .slice(0, 3)
      .map((l) => `${l.titleAr} (ص ${l.pageRef})`);

    const levelInfo = getLevelInfo(progress.points);

    return {
      completedCount: progress.completedLessonIds.length,
      totalLessons: BOOKLET_LESSONS.length,
      weakLessonTitles,
      accuracyPct,
      levelLabel: levelInfo.current.titleAr,
      suggestedDifficulty: accuracyPct >= 75 ? 'medium' : 'easy',
    };
  }, [progress]);

  const filteredLessons = useMemo(() => {
    if (selectedUnitFilter === 'all') return BOOKLET_LESSONS;
    return BOOKLET_LESSONS.filter((l) => l.unitId === selectedUnitFilter);
  }, [selectedUnitFilter]);

  const filteredExercises = useMemo(() => {
    if (exerciseUnitFilter === 'all') return ALL_EXERCISES;
    return ALL_EXERCISES.filter((ex) => ex.unitId === exerciseUnitFilter);
  }, [exerciseUnitFilter]);

  const currentExercise =
    filteredExercises[Math.min(currentExerciseIdx, Math.max(0, filteredExercises.length - 1))] ??
    null;

  const answeredCount = Object.keys(answeredMap).length;
  const correctCount = Object.values(answeredMap).filter(Boolean).length;

  const handleAnswered = (exerciseId: string, correct: boolean) => {
    setAnsweredMap((prev) => ({ ...prev, [exerciseId]: correct }));
    const ex = ALL_EXERCISES.find((e) => e.id === exerciseId);
    const skill: SkillId =
      ex?.kind === 'fill' || ex?.kind === 'reorder'
        ? 'writing'
        : ex?.kind === 'match'
        ? 'vocabulary'
        : 'reading';

    applyProgressUpdate((prev) => {
      const prevEx = prev.exerciseResults[exerciseId];
      const alreadySolved = Boolean(prevEx?.correct);
      const gain = correct && !alreadySolved ? 10 : 0;
      return {
        ...prev,
        points: prev.points + gain,
        exerciseResults: {
          ...prev.exerciseResults,
          [exerciseId]: {
            attempts: (prevEx?.attempts ?? 0) + 1,
            correct: alreadySolved || correct,
            lastAt: Date.now(),
          },
        },
        skillHits: {
          ...prev.skillHits,
          [skill]: {
            correct: prev.skillHits[skill].correct + (correct ? 1 : 0),
            total: prev.skillHits[skill].total + 1,
          },
        },
      };
    });
  };

  const handleLearnWord = (word: string) => {
    applyProgressUpdate((prev) => {
      if (prev.learnedWords.includes(word)) return prev;
      return {
        ...prev,
        points: prev.points + 5,
        learnedWords: [...prev.learnedWords, word],
        skillHits: {
          ...prev.skillHits,
          vocabulary: {
            correct: prev.skillHits.vocabulary.correct + 1,
            total: prev.skillHits.vocabulary.total + 1,
          },
        },
      };
    });
  };

  const handleCompleteLesson = (lessonId: string) => {
    applyProgressUpdate((prev) => {
      if (prev.completedLessonIds.includes(lessonId)) return prev;
      showToast('🎉', 'Well done! أنهيت الدرس!', 'حصلت على +30 نقطة ونجمتين!');
      return {
        ...prev,
        points: prev.points + 30,
        stars: prev.stars + 2,
        completedLessonIds: [...prev.completedLessonIds, lessonId],
      };
    });
  };

  const handleGameReward = (opts: {
    points: number;
    stars?: number;
    gameWon?: boolean;
    skill?: SkillId;
    correct?: boolean;
  }) => {
    applyProgressUpdate((prev) => {
      const nextSkillHits = opts.skill
        ? {
            ...prev.skillHits,
            [opts.skill]: {
              correct: prev.skillHits[opts.skill].correct + (opts.correct ? 1 : 0),
              total: prev.skillHits[opts.skill].total + 1,
            },
          }
        : prev.skillHits;

      return {
        ...prev,
        points: prev.points + opts.points,
        stars: prev.stars + (opts.stars ?? 0),
        gamesWon: prev.gamesWon + (opts.gameWon ? 1 : 0),
        skillHits: nextSkillHits,
      };
    });
  };

  const handleFinishQuiz = (record: QuizResultRecord) => {
    applyProgressUpdate((prev) => {
      const nextSkillHits = { ...prev.skillHits };
      if (record.skillBreakdown) {
        for (const [skillKey, stat] of Object.entries(record.skillBreakdown) as Array<
          [SkillId, { correct: number; total: number }]
        >) {
          nextSkillHits[skillKey] = {
            correct: nextSkillHits[skillKey].correct + stat.correct,
            total: nextSkillHits[skillKey].total + stat.total,
          };
        }
      }
      return {
        ...prev,
        points: prev.points + record.score * 10,
        stars: prev.stars + record.starsEarned,
        quizResults: [record, ...prev.quizResults].slice(0, 30),
        skillHits: nextSkillHits,
      };
    });
  };

  const handlePronunciationDone = () => {
    applyProgressUpdate((prev) => ({
      ...prev,
      points: prev.points + 10,
      pronunciationCount: prev.pronunciationCount + 1,
      skillHits: {
        ...prev.skillHits,
        speaking: {
          correct: prev.skillHits.speaking.correct + 1,
          total: prev.skillHits.speaking.total + 1,
        },
      },
    }));
  };

  const handleResetChat = () => {
    chatEpochRef.current += 1;
    setMessages([]);
    setIsTutorLoading(false);
  };

  const resetAttempts = (key: string) => setAttempts((prev) => ({ ...prev, [key]: 0 }));

  const openPupil = (name: string) => {
    const file = withToday(loadPupil(name) ?? newPupil(name));
    handleResetChat();
    setAttempts({});
    setSkippedTest(false);
    setStudentMode(null);
    setPupil(file);
    setProgress((prev) => ({
      ...(file.progress ?? createInitialProgress()),
      nickname: name,
      soundEnabled: prev.soundEnabled,
    }));
    setSession((prev) => ({ ...prev, unitId: null, concepts: file.concepts, log: [] }));
  };

  const renamePupil = (name: string) => {
    const next = name.trim();
    if (!next || next === pupil?.name) return;
    if (!pupil || loadPupil(next)) return openPupil(next);
    deletePupil(pupil.name);
    setPupil({ ...pupil, name: next });
    setProgress((prev) => ({ ...prev, nickname: next }));
  };

  /** وكيل المتابعة يقرأ الملف ويكتب الخطة القادمة. */
  const updatePlan = async (file: PupilFile) => {
    setPlanning(true);
    const { plan, events } = await askProgressAgent(file, boxSets.length > 0);
    setPlanning(false);
    // ربما تبدّل التلميذ أثناء الانتظار.
    setPupil((prev) => (prev?.name === file.name ? { ...prev, plan } : prev));
    if (events.length > 0) {
      setSession((prev) => ({ ...prev, log: applyToolEvents(prev, events).log }));
    }
  };

  const handleTestDone = (result: TestResult | null) => {
    if (!pupil) return;
    if (!result) {
      setSkippedTest(true);
      return;
    }
    const { level, right, total, missed } = result;
    const tested = applyToolEvents(session, [
      {
        tool: 'level_test',
        args: { right, total },
        result: { ok: true, level },
      },
      ...missed.map((code) => ({
        tool: 'save_progress',
        args: { concept: code, status: 'جديد', source: 'اختبار المستوى' },
        result: { ok: true },
        code,
        status: 'جديد' as const,
      })),
    ]);
    const file: PupilFile = { ...pupil, level, recent: [], test: { right, total, at: Date.now() } };
    setSession(tested);
    setPupil(file);
    applyProgressUpdate((prev) => ({ ...prev, points: prev.points + right * 5, stars: prev.stars + 1 }));
    void updatePlan({ ...file, concepts: tested.concepts });
  };

  const handleBoxAnswer = (code: string, firstTry: boolean, example: string) => {
    const known = session.concepts.find((c) => c.code === code);
    const event: ToolEvent = {
      tool: 'box_answer',
      args: { code, answer: example },
      result: { ok: true, firstTry },
    };
    // خطأ في أول محاولة = ضعيف. وصواب في مفهوم كان ضعيفًا = متقن.
    if (code !== 'E0' && !firstTry) Object.assign(event, { code, status: 'ضعيف', example });
    else if (code !== 'E0' && known && known.status !== 'متقن') Object.assign(event, { code, status: 'متقن' });
    setSession((prev) => applyToolEvents(prev, [event]));
    setPupil((prev) => prev && { ...prev, recent: [...prev.recent, firstTry].slice(-20) });
    applyProgressUpdate((prev) => ({ ...prev, points: prev.points + (firstTry ? 10 : 3) }));
  };

  const handleBoxFinish = (set: { id: string; title: string }, right: number, total: number) => {
    if (!pupil) return;
    // آخر جواب أُضيف في التحديث نفسه، لذلك نحسب المستوى داخل setPupil.
    setPupil((prev) => {
      if (!prev) return prev;
      const best = prev.box[set.id];
      const level = nextLevel(prev.level ?? 1, prev.recent);
      return {
        ...prev,
        level,
        recent: level === prev.level ? prev.recent : [],
        box:
          best && best.right / best.total > right / total
            ? prev.box
            : { ...prev.box, [set.id]: { title: set.title, right, total, at: Date.now() } },
      };
    });
    setPlanDue((n) => n + 1);
    applyProgressUpdate((prev) => ({ ...prev, stars: prev.stars + 1 }));
  };

  // بعد إنهاء فصل من الصندوق: الخطة تُبنى على الملف بعد تحديثه.
  const [planDue, setPlanDue] = useState(0);
  const levelRef = useRef(pupil?.level);
  useEffect(() => {
    if (planDue > 0 && pupil) void updatePlan({ ...pupil, concepts: session.concepts });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planDue]);
  useEffect(() => {
    if (planDue > 0 && pupil?.level && levelRef.current && pupil.level > levelRef.current) {
      showToast('🚀', `انتقلت إلى المستوى ${pupil.level}: ${LEVEL_NAMES[pupil.level]}!`, 'Great job!');
    }
    levelRef.current = pupil?.level;
  }, [pupil?.level, planDue]);

  const handleEndSession = () => {
    setPupil(null);
    handleResetChat();
    setSession(emptySession());
    setAttempts({});
    setProgress(createInitialProgress());
    setAnsweredMap({});
    setBook(null);
    setTutorLessonId('');
    setActiveLessonId(null);
    setStudentMode(null);
    setActiveTab('student');
  };

  const handleSendMessage = async (text: string, agent?: AgentContext) => {
    const trimmed = text.trim();
    if (!trimmed || isTutorLoading) return;

    const userMsg: TutorMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      createdAt: Date.now(),
      image: agent?.photo ? `data:image/jpeg;base64,${agent.photo}` : undefined,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setIsTutorLoading(true);
    const epoch = chatEpochRef.current;

    const attemptCount = agent ? (attempts[agent.attemptKey] ?? 0) + (agent.isAnswer ? 1 : 0) : 0;
    if (agent?.isAnswer) {
      setAttempts((prev) => ({ ...prev, [agent.attemptKey]: attemptCount }));
    }

    try {
      const lessonForCall = agent
        ? BOOKLET_LESSONS.find((l) => l.pageRef === agent.pageRef) ?? null
        : tutorContextLesson;
      const response = await fetch('/api/tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory
            .filter((m) => !m.isError)
            .slice(-12)
            .map((m) => ({ role: m.role, text: m.text })),
          lessonContext: lessonForCall
            ? {
                pageRef: lessonForCall.pageRef,
                titleAr: lessonForCall.titleAr,
                titleEn: lessonForCall.titleEn,
                passage: lessonForCall.passage,
              }
            : undefined,
          agent: {
            unitId: session.unitId ?? lessonForCall?.unitId,
            pageRef: lessonForCall?.pageRef,
            ...agent,
            attempts: agent ? attemptCount : undefined,
            level: pupil?.level ?? undefined,
            concepts: session.concepts,
          },
        }),
      });

      const data = (await response.json()) as {
        reply?: string;
        error?: string;
        toolEvents?: ToolEvent[];
      };
      if (epoch !== chatEpochRef.current) return;

      if (!response.ok || !data.reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            text:
              data.error ??
              'تعذّر الوصول إلى رد المعلّم الآن. حاول إرسال رسالتك مرة أخرى بعد لحظات.',
            createdAt: Date.now(),
            isError: true,
          },
        ]);
        return;
      }

      const events = data.toolEvents ?? [];
      if (events.length > 0) {
        setSession((prev) =>
          applyToolEvents(prev, events, agent?.pageRef ?? lessonForCall?.pageRef)
        );
        if (agent && events.some((e) => e.tool === 'save_progress' && e.status === 'متقن')) {
          resetAttempts(agent.attemptKey);
        }
      }

      const mood = events.some((e) => e.tool === 'record_error' && e.result.ok !== false)
        ? ('retry' as const)
        : events.some((e) => e.tool === 'save_progress' && e.status === 'متقن')
        ? ('right' as const)
        : undefined;
      if (mood === 'right') playCorrectSound(true);
      if (mood === 'retry') playRetrySound(true);

      setMessages((prev) => [
        ...prev,
        {
          mood,
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply!,
          createdAt: Date.now(),
        },
      ]);
    } catch {
      if (epoch !== chatEpochRef.current) return;
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: 'تعذّر الاتصال بالخادم الآن. يمكنك التدرب في الألعاب أو الاختبارات أو مراجعة الكلمات حتى يعود الاتصال.',
          createdAt: Date.now(),
          isError: true,
        },
      ]);
    } finally {
      if (epoch === chatEpochRef.current) setIsTutorLoading(false);
    }
  };

  const handleOpenLesson = (lessonId: string) => {
    playClickSound(progress.soundEnabled);
    setActiveLessonId(lessonId);
    setTutorLessonId(lessonId);
    setActiveTab('lessons');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectUnitCard = (unitId: UnitId) => {
    setSelectedUnitFilter(unitId);
    setActiveLessonId(null);
    const listEl = document.getElementById('lessons-list-section');
    listEl?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleAskTutorFromAnywhere = (prompt: string, lessonId?: string) => {
    if (lessonId) setTutorLessonId(lessonId);
    setActiveTab('tutor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    void handleSendMessage(prompt);
  };

  const handleAskPronunciationWord = (word: string, pageRef?: number) => {
    const prompt = pageRef
      ? `اشرح لي نطق كلمة "${word}" من الكتيّب ص ${pageRef} مع تقريب كتابي عربي ونصيحة واحدة قصيرة، ثم اطلب مني تكرارها.`
      : `اشرح لي نطق كلمة "${word}" (كلمة إضافية من خارج الكتيّب) مع تقريب كتابي عربي ونصيحة واحدة قصيرة.`;
    handleAskTutorFromAnywhere(prompt);
  };

  const overallPct = Math.round(
    (progress.completedLessonIds.length / Math.max(1, BOOKLET_LESSONS.length)) * 100
  );

  const handleNavigateFromDashboard = (tab: ViewTab, unitId?: UnitId) => {
    playClickSound(progress.soundEnabled);
    if (tab === 'quizzes') {
      setQuizInitialUnit(unitId ?? 'all');
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div
      className={`min-h-screen flex flex-col text-[#1B1F1E] transition-colors duration-500 ${
        activeTab === 'student' && pupil ? UNIT_TINT[session.unitId ?? 'none'] : 'bg-[#F7F7F2]'
      }`}
    >
      <TopBar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          playClickSound(progress.soundEnabled);
          if (tab === 'quizzes') setQuizInitialUnit('all');
          if (tab === 'tutor' && activeLesson) setTutorLessonId(activeLesson.id);
          setActiveTab(tab);
          if (tab !== 'lessons') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }}
        points={progress.points}
        stars={progress.stars}
        soundEnabled={progress.soundEnabled}
        onToggleSound={() =>
          setProgress((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
        }
      />

      {/* Celebratory Badge / Lesson Toast */}
      {toast && (
        <div
          role="status"
          className="animate-toast-in fixed bottom-5 left-5 z-50 bg-[#1B1F1E] text-white px-5 py-3.5 rounded-2xl shadow-lg flex items-center gap-3 border border-[#F3A712]/60 print:hidden"
        >
          <span className="text-2xl" aria-hidden="true">
            {toast.emoji}
          </span>
          <div>
            <p className="text-sm font-bold text-[#FDF2DA]">{toast.title}</p>
            <p className="text-xs text-white/80">{toast.subtitle}</p>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-[1200px] 2xl:max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {activeTab === 'student' &&
          (pupil && !pupil.level && !skippedTest ? (
            <LevelTest key={pupil.name} nickname={pupil.name} onDone={handleTestDone} />
          ) : studentMode && session.unitId && progress.nickname ? (
            <AgentWorkspace
              mode={studentMode}
              unitId={session.unitId}
              messages={messages}
              isLoading={isTutorLoading}
              attempts={attempts}
              log={session.log}
              concepts={session.concepts}
              onToolEvents={(events) => setSession((prev) => applyToolEvents(prev, events))}
              onSend={(text, ctx) => void handleSendMessage(text, ctx)}
              onResetAttempts={resetAttempts}
              onSpoken={(target, page, result) => {
                if (result.silentLetterVoiced) {
                  setSession((prev) =>
                    applyToolEvents(
                      prev,
                      [
                        {
                          tool: 'record_error',
                          args: { code: 'E1', word: target, source: 'تسجيل صوتي' },
                          result: { ok: true, code: 'E1', status: 'ضعيف' },
                          code: 'E1',
                          status: 'ضعيف',
                          example: target,
                        },
                      ],
                      page
                    )
                  );
                }
                if (result.clearAudio) handlePronunciationDone();
              }}
              onBack={() => setStudentMode(null)}
              level={pupil?.level ?? null}
              box={
                <BoxWork
                  level={pupil?.level ?? 1}
                  results={pupil?.box ?? {}}
                  onAnswer={handleBoxAnswer}
                  onFinish={handleBoxFinish}
                />
              }
            />
          ) : (
            <StudentHome
              nickname={progress.nickname}
              onNickname={openPupil}
              saved={pupilNames()}
              level={pupil?.level ?? null}
              plan={pupil?.plan ?? null}
              unitId={session.unitId}
              onUnit={(unitId) => setSession((prev) => ({ ...prev, unitId }))}
              onMode={(mode) => {
                setStudentMode(mode);
                window.scrollTo({ top: 0 });
              }}
            />
          ))}

        {activeTab === 'report' && (
          <TeacherReport
            nickname={progress.nickname}
            concepts={session.concepts}
            log={session.log}
            checks={session.checks}
            onCheck={(index, answer) =>
              setSession((prev) => {
                const checks = Array.from(
                  { length: Math.max(prev.checks.length, index + 1) },
                  (_, i) => prev.checks[i] ?? { ok: null, note: '' }
                );
                checks[index] = answer;
                return { ...prev, checks };
              })
            }
            onEndSession={handleEndSession}
            pupilCard={
              <PupilCard
                key={pupil?.name ?? ''}
                pupil={pupil}
                names={pupilNames()}
                planning={planning}
                onOpen={openPupil}
                onPlan={() => pupil && void updatePlan({ ...pupil, concepts: session.concepts })}
                onLevel={(level) => setPupil((prev) => prev && { ...prev, level, recent: [] })}
                onRetest={() => {
                  setPupil((prev) => prev && { ...prev, level: null });
                  setSkippedTest(false);
                  setStudentMode(null);
                  setActiveTab('student');
                }}
                onDelete={() => {
                  if (pupil) deletePupil(pupil.name);
                  handleEndSession();
                }}
              />
            }
          />
        )}

        {activeTab === 'lessons' && activeLesson && (
          <LessonReader
            lesson={activeLesson}
            onBack={() => setActiveLessonId(null)}
            onAnswered={handleAnswered}
            messages={messages}
            onSendMessage={handleSendMessage}
            onResetChat={handleResetChat}
            isTutorLoading={isTutorLoading}
            isCompleted={progress.completedLessonIds.includes(activeLesson.id)}
            onCompleteLesson={handleCompleteLesson}
            learnedWords={progress.learnedWords}
            onLearnWord={handleLearnWord}
            soundEnabled={progress.soundEnabled}
            nextLesson={nextLesson}
            onOpenNextLesson={handleOpenLesson}
            onPronunciationDone={handlePronunciationDone}
          />
        )}

        {activeTab === 'lessons' && !activeLesson && (
          <div className="space-y-16 sm:space-y-20">
            {/* Hero Split Section */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-stretch">
              <div className="lg:col-span-7 flex flex-col justify-between gap-8 relative">
                <div className="space-y-5 relative pt-2">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E2EFED] text-xs font-bold text-[#1B4944]">
                    <span>🇩🇿 السنة الرابعة ابتدائي (4AP) ·</span>
                    <span className="font-en">My World in Words</span>
                  </div>

                  <h1 className="text-4xl sm:text-[3.1rem] font-bold text-[#1B1F1E] leading-[1.18] text-balance relative">
                    تعلّم الإنجليزية{' '}
                    <span className="relative inline-block">
                      خطوة بخطوة
                      <AmberUnderline className="absolute -bottom-2 inset-x-0 w-full h-3.5" />
                    </span>
                  </h1>

                  <p className="text-base text-[#555C5A] leading-8 max-w-xl">
                    منصّتك الذكية الممتعة: دروس مرتبة من 9 خطوات، بطاقات كلمات بالصور والنطق، 9 ألعاب ومسابقات تفاعلية، اختبارات تلقائية، ومعلّم ذكي يشجّعك دائمًا.
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-2 relative">
                    <button
                      type="button"
                      onClick={() => handleOpenLesson('family-p6')}
                      className="inline-flex items-center gap-2 px-7 py-3.5 text-sm font-bold text-[#1B1F1E] bg-[#F3A712] hover:bg-[#D9910A] rounded-full transition-colors cursor-pointer whitespace-nowrap shadow-sm"
                    >
                      <span>ابدأ الدرس الأول</span>
                      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('games');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-bold text-white bg-[#2D736B] hover:bg-[#235C56] rounded-full transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Gamepad2 className="w-4 h-4" aria-hidden="true" />
                      <span>العب وتعلّم</span>
                    </button>

                    {book ? (
                    <a
                      href={book.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-3 py-3 text-xs sm:text-sm font-medium text-[#2D736B] hover:text-[#1B1F1E] transition-colors whitespace-nowrap"
                    >
                      <ExternalLink className="w-4 h-4" aria-hidden="true" />
                      <span>الكتيّب (52 ص)</span>
                    </a>
                    ) : (
                      <BookPicker className="inline-flex items-center gap-2 px-3 py-3 text-xs sm:text-sm font-medium text-[#2D736B] hover:text-[#1B1F1E] whitespace-nowrap">
                        <ExternalLink className="w-4 h-4" aria-hidden="true" />
                        <span>افتح الكتيّب من جهازك</span>
                      </BookPicker>
                    )}

                    <TealSwirl className="hidden lg:block absolute left-0 -bottom-8 w-24" />
                  </div>
                </div>

                {/* Two Compact Highlight Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('tutor');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="group bg-[#ECEEE9] hover:bg-[#E3E6DF] rounded-3xl p-4 flex items-center gap-4 text-right transition-colors cursor-pointer"
                  >
                    <MascotTutor mood="waving" size={76} />
                    <div className="space-y-1 min-w-0">
                      <p className="text-sm font-bold text-[#1B1F1E] leading-snug">
                        معلّم ذكي <span className="text-[#2D736B]">صبور</span> يرافقك دائمًا
                      </p>
                      <p className="text-2xl font-bold text-[#1B1F1E] font-mono-num">
                        {BOOKLET_LESSONS.length}
                      </p>
                      <p className="text-xs text-[#555C5A]">درسًا تفاعليًا بـ 9 خطوات</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('progress');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="relative bg-[#ECEEE9] hover:bg-[#E3E6DF] rounded-3xl p-4 flex flex-col justify-between gap-2 text-right transition-colors cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="w-24 h-16 rounded-2xl overflow-hidden bg-[#2D736B]/15 shrink-0">
                        <IconStrip unitId="school" count={3} className="w-full h-full" />
                      </div>
                      <span className="w-11 h-11 rounded-2xl bg-[#F7F7F2] flex items-center justify-center text-[#F3A712] shrink-0">
                        <Trophy className="w-5 h-5" aria-hidden="true" />
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span>تقدّمك الحالي</span>
                        <span className="font-mono-num text-[#2D736B]">{overallPct}%</span>
                      </div>
                      <div className="w-full h-2 bg-white rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#2D736B] rounded-full"
                          style={{ width: `${overallPct}%` }}
                        />
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Left Visual Composition */}
              <div className="lg:col-span-5 relative flex items-end justify-center min-h-[380px] sm:min-h-[440px]">
                <AmberBurst className="absolute top-2 right-2 sm:right-6 w-14 h-12 z-20" />
                <div className="absolute top-10 left-0 w-[68%] h-[46%] rounded-3xl bg-[#2D736B] overflow-hidden">
                  <ChalkDoodles className="w-full h-full opacity-90" />
                </div>
                <div className="absolute bottom-0 inset-x-2 h-[50%] rounded-3xl bg-[#2D736B] overflow-hidden">
                  <ChalkDoodles className="w-full h-full scale-x-[-1] opacity-85" />
                </div>
                <div className="hidden sm:block absolute bottom-8 -right-2 w-12 h-24 rounded-2xl bg-[#F3A712]" />
                <div className="relative z-10 w-[78%] max-w-[340px] aspect-square mb-8 rounded-3xl overflow-hidden border-4 border-[#F7F7F2] bg-[#FDF2DA] flex items-center justify-center">
                  <MascotTutor mood="cheering" size={280} />
                </div>
              </div>
            </section>

            {/* 4 Quick Feature Cards */}
            <section className="space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-end">
                <div className="md:col-span-7 relative">
                  <h2 className="text-3xl sm:text-[2.25rem] font-bold text-[#1B1F1E] leading-tight text-balance">
                    طريقة أسهل للتعلّم{' '}
                    <span className="relative inline-block">
                      والإتقان
                      <AmberUnderline className="absolute -bottom-1.5 inset-x-0 w-full h-3" />
                    </span>
                  </h2>
                </div>
                <div className="md:col-span-5">
                  <p className="text-sm sm:text-base text-[#555C5A] leading-7">
                    اختر المسار الذي تحبه الآن: ألعاب تعليمية، اختبارات تلقائية، نطق صوتي، أو قراءة الدروس بـ 9 خطوات.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                <button
                  type="button"
                  onClick={() => {
                    const el = document.getElementById('units-section');
                    el?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="group bg-[#ECEEE9] hover:bg-[#E5E8E1] rounded-[28px] p-6 text-right flex flex-col justify-between min-h-[220px] transition-colors cursor-pointer"
                >
                  <div className="space-y-2.5">
                    <h3 className="text-lg font-bold text-[#1B1F1E]">دروس بـ 9 خطوات</h3>
                    <p className="text-xs sm:text-sm text-[#555C5A] leading-relaxed">
                      هدف، تمهيد، صور ونطق، قاعدة مبسطة، أمثلة، نشاط واختبار وملخص.
                    </p>
                  </div>
                  <div className="flex items-end justify-between pt-5">
                    <BookOpen className="w-9 h-9 text-[#2D736B] stroke-[1.6]" />
                    <span className="w-10 h-10 rounded-2xl bg-[#F7F7F2] group-hover:bg-[#FDF2DA] flex items-center justify-center text-[#F3A712]">
                      <ArrowUpLeft className="w-5 h-5" />
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('games');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="group bg-[#ECEEE9] hover:bg-[#E5E8E1] rounded-[28px] p-6 text-right flex flex-col justify-between min-h-[220px] transition-colors cursor-pointer"
                >
                  <div className="space-y-2.5">
                    <h3 className="text-lg font-bold text-[#1B1F1E]">9 ألعاب ومسابقات</h3>
                    <p className="text-xs sm:text-sm text-[#555C5A] leading-relaxed">
                      توصيل بالصور، استمع واختر، ترتيب الحروف والجمل، مسابقة الوحدة، وبطاقات Flashcards.
                    </p>
                  </div>
                  <div className="flex items-end justify-between pt-5">
                    <Gamepad2 className="w-9 h-9 text-[#2D736B] stroke-[1.6]" />
                    <span className="w-10 h-10 rounded-2xl bg-[#F7F7F2] group-hover:bg-[#FDF2DA] flex items-center justify-center text-[#F3A712]">
                      <ArrowUpLeft className="w-5 h-5" />
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('quizzes');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="group bg-[#ECEEE9] hover:bg-[#E5E8E1] rounded-[28px] p-6 text-right flex flex-col justify-between min-h-[220px] transition-colors cursor-pointer"
                >
                  <div className="space-y-2.5">
                    <h3 className="text-lg font-bold text-[#1B1F1E]">اختبارات من 10 أو 20</h3>
                    <p className="text-xs sm:text-sm text-[#555C5A] leading-relaxed">
                      مستوى سهل ومتوسط، تصحيح تلقائي، وتقرير يوضح نقاط قوتك ومراجعاتك.
                    </p>
                  </div>
                  <div className="flex items-end justify-between pt-5">
                    <ClipboardCheck className="w-9 h-9 text-[#2D736B] stroke-[1.6]" />
                    <span className="w-10 h-10 rounded-2xl bg-[#F7F7F2] group-hover:bg-[#FDF2DA] flex items-center justify-center text-[#F3A712]">
                      <ArrowUpLeft className="w-5 h-5" />
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('pronunciation');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="group bg-[#ECEEE9] hover:bg-[#E5E8E1] rounded-[28px] p-6 text-right flex flex-col justify-between min-h-[220px] transition-colors cursor-pointer"
                >
                  <div className="space-y-2.5">
                    <h3 className="text-lg font-bold text-[#1B1F1E]">استوديو النطق</h3>
                    <p className="text-xs sm:text-sm text-[#555C5A] leading-relaxed">
                      استمع للنطق العادي والبطيء، وسجّل صوتك ليتحقّق المعلّم من الحروف الصامتة.
                    </p>
                  </div>
                  <div className="flex items-end justify-between pt-5">
                    <Mic className="w-9 h-9 text-[#2D736B] stroke-[1.6]" />
                    <span className="w-10 h-10 rounded-2xl bg-[#F7F7F2] group-hover:bg-[#FDF2DA] flex items-center justify-center text-[#F3A712]">
                      <ArrowUpLeft className="w-5 h-5" />
                    </span>
                  </div>
                </button>
              </div>
            </section>

            {/* Visual Bento Stats */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              <div className="lg:col-span-12">
                <IconScene unitId="school" />
              </div>

              <div className="lg:col-span-12 grid grid-cols-2 sm:grid-cols-12 gap-4">
                <div className="col-span-1 sm:col-span-7 relative bg-[#2D736B] text-white rounded-[28px] p-6 flex flex-col justify-between overflow-hidden min-h-[155px]">
                  <ChalkDoodles className="absolute inset-0 w-full h-full opacity-55" />
                  <p className="relative z-10 text-4xl font-bold font-mono-num">52</p>
                  <p className="relative z-10 text-sm text-white/90">
                    صفحة من كتيّب My World in Words
                  </p>
                </div>
                <div className="col-span-1 sm:col-span-5 relative bg-[#F3A712] text-[#1B1F1E] rounded-[28px] p-6 flex flex-col justify-between min-h-[155px]">
                  <p className="text-4xl font-bold font-mono-num">4</p>
                  <p className="text-sm font-medium text-[#1B1F1E]/85">وحدات دراسية مع مراجعات شاملة</p>
                </div>
                <div className="col-span-1 sm:col-span-5 bg-[#F3A712] text-[#1B1F1E] rounded-[28px] p-6 flex flex-col justify-between min-h-[155px]">
                  <p className="text-4xl font-bold font-mono-num">9</p>
                  <p className="text-sm font-medium text-[#1B1F1E]/85">ألعاب ومسابقات وبطاقات تعليمية</p>
                </div>
                <div className="col-span-1 sm:col-span-7 relative bg-[#2D736B] text-white rounded-[28px] p-6 flex flex-col justify-between overflow-hidden min-h-[155px]">
                  <ChalkDoodles className="absolute inset-0 w-full h-full scale-x-[-1] opacity-55" />
                  <p className="relative z-10 text-4xl font-bold font-mono-num">
                    {ALL_EXERCISES.length}
                  </p>
                  <p className="relative z-10 text-sm text-white/90">
                    تمرينًا تفاعليًا مع تلميحات لطيفة
                  </p>
                </div>
              </div>
            </section>

            {/* 4 Booklet Units Section */}
            <section id="units-section" className="space-y-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-2xl sm:text-3xl font-bold text-[#1B1F1E]">
                  وحدات الكتيّب الأربعة
                </h2>
                <span className="text-xs text-[#555C5A] font-mono-num">
                  نصوص القراءة: الصفحات 6–50 (ص 33 مكررة لص 22)
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {BOOKLET_UNITS.map((unit) => {
                  const unitLessons = BOOKLET_LESSONS.filter((l) => l.unitId === unit.id);
                  const doneCount = unitLessons.filter((l) =>
                    progress.completedLessonIds.includes(l.id)
                  ).length;
                  const isSelected = selectedUnitFilter === unit.id;
                  return (
                    <button
                      key={unit.id}
                      type="button"
                      onClick={() => handleSelectUnitCard(unit.id)}
                      className={`text-right bg-white rounded-[24px] overflow-hidden border transition-colors flex flex-col cursor-pointer group ${
                        isSelected
                          ? 'border-[#2D736B]'
                          : 'border-[#E3E6DF] hover:border-[#2D736B]/50'
                      }`}
                    >
                      <div className="aspect-[5/2] w-full overflow-hidden">
                        <IconStrip unitId={unit.id} className="w-full h-full" />
                      </div>
                      <div className="p-4 flex-1 flex flex-col justify-between space-y-2.5">
                        <div className="space-y-1">
                          <p className="text-xs text-[#555C5A]">
                            {unit.numberLabel} ·{' '}
                            <span className="font-mono-num">{unit.pagesLabel}</span>
                          </p>
                          <h3 className="text-base font-bold text-[#1B1F1E]">{unit.titleAr}</h3>
                          <p className="text-xs text-[#555C5A] leading-relaxed">
                            {unit.descriptionAr}
                          </p>
                        </div>
                        <p className="text-xs font-semibold text-[#2D736B] pt-1 font-mono-num">
                          مكتمل: {doneCount} / {unitLessons.length} دروس
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Lessons List Section */}
            <section id="lessons-list-section" className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="text-2xl sm:text-3xl font-bold text-[#1B1F1E]">اختر درسًا للبدء</h2>
                <div className="flex flex-wrap items-center gap-1 p-1 bg-[#ECEEE9] rounded-xl">
                  <button
                    type="button"
                    onClick={() => setSelectedUnitFilter('all')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      selectedUnitFilter === 'all'
                        ? 'bg-[#2D736B] text-white'
                        : 'text-[#555C5A] hover:text-[#1B1F1E]'
                    }`}
                  >
                    الكل
                  </button>
                  {BOOKLET_UNITS.map((unit) => (
                    <button
                      key={unit.id}
                      type="button"
                      onClick={() => setSelectedUnitFilter(unit.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                        selectedUnitFilter === unit.id
                          ? 'bg-[#2D736B] text-white'
                          : 'text-[#555C5A] hover:text-[#1B1F1E]'
                      }`}
                    >
                      {unit.titleAr.split('،')[0]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-[#E3E6DF] rounded-[24px] divide-y divide-[#ECEEE9] overflow-hidden">
                {selectedUnitFilter !== 'all' && (
                  <div className="px-5 py-3.5 bg-[#E2EFED]/60 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#1B4944]">
                      بعد إكمال دروس هذه الوحدة، اختبر فهمك وراجع القواعد والكلمات المهمة!
                    </span>
                    <button
                      type="button"
                      onClick={() => handleNavigateFromDashboard('quizzes', selectedUnitFilter)}
                      className="px-4 py-1.5 text-xs font-bold text-white bg-[#2D736B] hover:bg-[#235C56] rounded-full cursor-pointer whitespace-nowrap"
                    >
                      مراجعة واختبار هذه الوحدة ←
                    </button>
                  </div>
                )}
                {filteredLessons.map((lesson) => {
                  const unit = BOOKLET_UNITS.find((u) => u.id === lesson.unitId);
                  const isDone = progress.completedLessonIds.includes(lesson.id);
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => handleOpenLesson(lesson.id)}
                      className="w-full text-right px-5 py-4 hover:bg-[#F7F7F2] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#555C5A]">
                          <span className="font-mono-num">ص {lesson.pageRef}</span>
                          <span aria-hidden="true">·</span>
                          <span>{unit?.titleAr}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">{lesson.exercises.length} تمارين</span>
                          {isDone && (
                            <span className="inline-flex items-center gap-1 text-[#2D736B] font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              مكتمل
                            </span>
                          )}
                        </div>
                        <h3 className="text-base font-bold text-[#1B1F1E]">
                          {lesson.titleAr}{' '}
                          <span className="font-en text-sm font-normal text-[#555C5A]">
                            — {lesson.titleEn}
                          </span>
                        </h3>
                        <p className="text-sm text-[#555C5A] truncate">{lesson.summaryAr}</p>
                      </div>

                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2D736B] shrink-0 whitespace-nowrap">
                        <BookOpen className="w-4 h-4" aria-hidden="true" />
                        <span>{isDone ? 'مراجعة الدرس' : 'افتح الدرس'}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Bottom Call-To-Action Banner */}
            <section className="relative bg-[#2D736B] text-white rounded-[32px] p-7 sm:p-10 overflow-hidden">
              <ChalkDoodles className="absolute inset-0 w-full h-full opacity-40" />
              <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-8">
                <div className="flex items-center gap-5">
                  <MascotTutor size={96} className="hidden sm:block" />
                  <div className="space-y-2 text-center md:text-right">
                    <p className="text-xs font-medium text-[#FDF2DA]">تحدّي الأبطال</p>
                    <h2 className="text-2xl sm:text-3xl font-bold leading-snug text-balance">
                      هل أنت جاهز لربح النجوم والشارات؟
                    </h2>
                    <p className="text-sm text-white/85 max-w-md">
                      جرّب الألعاب التعليمية أو اختبر نفسك في اختبار الوحدة لتحصل على شهادة تقدير بلقبك!
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('quizzes');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-bold text-[#1B1F1E] bg-[#F3A712] hover:bg-[#D9910A] rounded-full transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Target className="w-4 h-4" aria-hidden="true" />
                    <span>ابدأ اختبارًا الآن</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('pronunciation');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-2 px-5 py-3.5 text-sm font-bold text-white bg-white/15 hover:bg-white/25 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Mic className="w-4 h-4" aria-hidden="true" />
                    <span>استوديو النطق</span>
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'games' && (
          <GamesHub
            soundEnabled={progress.soundEnabled}
            learnedWords={progress.learnedWords}
            onLearnWord={handleLearnWord}
            onReward={handleGameReward}
            onAskTutor={handleAskTutorFromAnywhere}
          />
        )}

        {activeTab === 'quizzes' && (
          <QuizzesView
            soundEnabled={progress.soundEnabled}
            suggestedDifficulty={studentProfile.suggestedDifficulty}
            initialUnit={quizInitialUnit}
            onFinishQuiz={handleFinishQuiz}
            onOpenLesson={handleOpenLesson}
          />
        )}

        {activeTab === 'progress' && (
          <ProgressDashboard
            progress={progress}
            onOpenLesson={handleOpenLesson}
            onNavigate={handleNavigateFromDashboard}
            onUpdateNickname={renamePupil}
            onResetProgress={() => {
              setProgress((prev) => ({ ...createInitialProgress(), nickname: prev.nickname }));
              setAnsweredMap({});
            }}
          />
        )}

        {activeTab === 'exercises' && (
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E3E6DF]">
              <div className="space-y-1">
                <h1 className="text-2xl sm:text-3xl font-bold text-[#1B1F1E]">
                  تمرين واحد في كل مرة
                </h1>
                <p className="text-sm text-[#555C5A]">
                  تدرّب على الإكمال والترتيب والتوصيل والفهم من نصوص الكتيّب.
                </p>
              </div>

              <div className="text-xs text-[#555C5A] font-mono-num whitespace-nowrap">
                {answeredCount === 0
                  ? 'لم تجب عن تمرين بعد'
                  : `إجاباتك الفعلية: ${correctCount} من ${answeredCount}`}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1 p-1 bg-[#ECEEE9] rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setExerciseUnitFilter('all');
                    setCurrentExerciseIdx(0);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    exerciseUnitFilter === 'all'
                      ? 'bg-[#2D736B] text-white'
                      : 'text-[#555C5A] hover:text-[#1B1F1E]'
                  }`}
                >
                  كل الوحدات
                </button>
                {BOOKLET_UNITS.map((unit) => (
                  <button
                    key={unit.id}
                    type="button"
                    onClick={() => {
                      setExerciseUnitFilter(unit.id);
                      setCurrentExerciseIdx(0);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      exerciseUnitFilter === unit.id
                        ? 'bg-[#2D736B] text-white'
                        : 'text-[#555C5A] hover:text-[#1B1F1E]'
                    }`}
                  >
                    {unit.titleAr.split('،')[0]}
                  </button>
                ))}
              </div>

              <span className="text-xs text-[#555C5A] font-mono-num whitespace-nowrap">
                تمرين {currentExerciseIdx + 1} / {filteredExercises.length}
              </span>
            </div>

            {currentExercise && (
              <ExerciseCard
                exercise={currentExercise}
                onAnswered={handleAnswered}
                onAskTutorAboutExercise={(prompt) =>
                  handleAskTutorFromAnywhere(prompt, currentExercise.lessonId)
                }
                soundEnabled={progress.soundEnabled}
              />
            )}

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setCurrentExerciseIdx((idx) => Math.max(0, idx - 1))}
                disabled={currentExerciseIdx === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-[#1B1F1E] bg-white border border-[#E3E6DF] hover:bg-[#ECEEE9] rounded-xl transition-colors disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
                <span>التمرين السابق</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setCurrentExerciseIdx((idx) =>
                    Math.min(filteredExercises.length - 1, idx + 1)
                  )
                }
                disabled={currentExerciseIdx >= filteredExercises.length - 1}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-white bg-[#2D736B] hover:bg-[#235C56] rounded-xl transition-colors disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                <span>التمرين التالي</span>
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {activeTab === 'pronunciation' && (
          <PronunciationView
            onAskTutorAboutWord={handleAskPronunciationWord}
            onPronunciationDone={handlePronunciationDone}
          />
        )}

        {activeTab === 'tutor' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <aside className="lg:col-span-4 bg-white border border-[#E3E6DF] rounded-[24px] p-5 space-y-5">
              <div className="space-y-1.5">
                <h1 className="text-xl font-bold text-[#1B1F1E]">
                  اختر الدرس الذي نتعلّم منه
                </h1>
                <p className="text-xs text-[#555C5A] leading-relaxed">
                  المعلّم يتكيّف مع مستواك الحالي (دقة إجاباتك:{' '}
                  <span className="font-mono-num font-bold text-[#2D736B]">
                    {studentProfile.accuracyPct}%
                  </span>
                  ) ويعطيك تلميحًا لطيفًا قبل الحل.
                </p>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="lesson-context-select"
                  className="text-xs font-medium text-[#1B1F1E] block"
                >
                  صفحة الكتيّب
                </label>
                <select
                  id="lesson-context-select"
                  value={tutorLessonId}
                  onChange={(e) => setTutorLessonId(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-[#F7F7F2] border border-[#E3E6DF] rounded-xl text-[#1B1F1E]"
                >
                  <option value="">كل صفحات الكتيّب (6–50)</option>
                  {BOOKLET_LESSONS.map((lesson) => (
                    <option key={lesson.id} value={lesson.id}>
                      ص {lesson.pageRef} — {lesson.titleAr}
                    </option>
                  ))}
                </select>
              </div>

              {studentProfile.weakLessonTitles.length > 0 && (
                <div className="bg-[#FDF2DA] border border-[#F3A712]/40 rounded-2xl p-3.5 space-y-1.5">
                  <p className="text-xs font-bold text-[#7A4F01]">
                    💡 دروس يقترح المعلّم مراجعتها:
                  </p>
                  <ul className="text-xs text-[#7A4F01] space-y-1">
                    {studentProfile.weakLessonTitles.map((t) => (
                      <li key={t}>• {t}</li>
                    ))}
                  </ul>
                </div>
              )}

              {tutorContextLesson && (
                <div className="bg-[#ECEEE9] rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs text-[#555C5A]">
                    <span>النص المرجعي</span>
                    <span className="font-mono-num">ص {tutorContextLesson.pageRef}</span>
                  </div>
                  <p dir="ltr" className="font-en text-xs leading-6 text-[#1B1F1E]">
                    {tutorContextLesson.passage}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleOpenLesson(tutorContextLesson.id)}
                    className="text-xs font-semibold text-[#2D736B] hover:underline cursor-pointer"
                  >
                    فتح صفحة الدرس كاملة ←
                  </button>
                </div>
              )}

              <div className="pt-3 border-t border-[#ECEEE9] space-y-1.5 text-xs text-[#555C5A] leading-relaxed">
                <p className="font-semibold text-[#1B1F1E]">تذكير لطيف</p>
                <p>إذا شعرت بالحزن أو الخوف في أي وقت، أخبر معلمتك أو والديك مباشرة.</p>
                <p>نقاطك ونجومك لهذه الجلسة فقط، دون أي بيانات شخصية.</p>
              </div>
            </aside>

            <div className="lg:col-span-8">
              <TutorPanel
                lesson={tutorContextLesson}
                messages={messages}
                onSendMessage={handleSendMessage}
                onResetChat={handleResetChat}
                isLoading={isTutorLoading}
              />
            </div>
          </div>
        )}
      </main>

      <footer className="bg-[#1F2120] text-[#E3E6DF] mt-6 print:hidden">
        <div className="max-w-[1200px] 2xl:max-w-[1440px] mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-white font-bold">
            <BrandMark />
            <span>معلّم الإنجليزية الذكي — 4AP</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-base text-[#C7CCC8]">
            {[...PUPIL_NAV, TEACHER_LINK]
              .flatMap((e) => ('links' in e ? e.links : [e]))
              .map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setActiveTab(id);
                    if (id === 'lessons') setActiveLessonId(null);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {label}
                </button>
              ))}
          </div>

          <span className="text-xs text-[#A3ABA6]">
            المرجع: <span className="font-en">My World in Words</span> (ص 6–50)
          </span>
        </div>
      </footer>
    </div>
  );
}
