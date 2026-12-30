import { useMemo, useState } from 'react';
import { Award, BookOpen, Compass, Printer, RotateCcw, Star, Trophy } from 'lucide-react';
import { BOOKLET_LESSONS, BOOKLET_UNITS } from '../data/bookletLessons';
import { SkillId, StudentProgress, UnitId, ViewTab } from '../types/lesson';
import { BADGE_DEFINITIONS, getLevelInfo, SKILL_LABELS_AR } from '../utils/storage';
import { MascotTutor } from './MascotTutor';

interface ProgressDashboardProps {
  progress: StudentProgress;
  onOpenLesson: (lessonId: string) => void;
  onNavigate?: (tab: ViewTab, unitId?: UnitId) => void;
  onUpdateNickname: (name: string) => void;
  onResetProgress: () => void;
}

export function ProgressDashboard({
  progress,
  onOpenLesson,
  onNavigate,
  onUpdateNickname,
  onResetProgress,
}: ProgressDashboardProps) {
  const [showCert, setShowCert] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const levelInfo = getLevelInfo(progress.points);
  const progressPct = Math.round(
    (progress.completedLessonIds.length / Math.max(1, BOOKLET_LESSONS.length)) * 100
  );

  // Identify lessons needing review: from wrong exercises or weak quiz results
  const lessonsToReview = useMemo(() => {
    const ids = new Set<string>();
    for (const q of progress.quizResults) {
      for (const lid of q.weakLessonIds) ids.add(lid);
    }
    for (const lesson of BOOKLET_LESSONS) {
      const hasWrong = lesson.exercises.some(
        (ex) => progress.exerciseResults[ex.id] && !progress.exerciseResults[ex.id].correct
      );
      if (hasWrong) ids.add(lesson.id);
    }
    return BOOKLET_LESSONS.filter((l) => ids.has(l.id));
  }, [progress.quizResults, progress.exerciseResults]);

  const skillOrder: SkillId[] = [
    'reading',
    'writing',
    'listening',
    'speaking',
    'vocabulary',
    'grammar',
  ];

  const canPrintCert =
    progress.completedLessonIds.length >= 1 ||
    progress.quizResults.some((q) => q.scoreOutOf10 >= 6) ||
    progress.points >= 50;

  const weakestSkill = useMemo(() => {
    const candidates = (Object.entries(progress.skillHits) as Array<
      [SkillId, { correct: number; total: number }]
    >)
      .filter(([, s]) => s.total > 0)
      .map(([skill, s]) => ({ skill, pct: Math.round((s.correct / s.total) * 100), total: s.total }))
      .sort((a, b) => a.pct - b.pct);
    return candidates[0] ?? null;
  }, [progress.skillHits]);

  const nextUnfinishedLesson = useMemo(
    () => BOOKLET_LESSONS.find((l) => !progress.completedLessonIds.includes(l.id)) ?? null,
    [progress.completedLessonIds]
  );

  return (
    <div className="space-y-6">
      {/* Top Level & Welcome Card */}
      <section className="bg-[#2D736B] text-white rounded-[30px] p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-4 text-center md:text-right">
          <MascotTutor mood="cheering" size={82} />
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[#FDF2DA]">
              المستوى {levelInfo.levelNumber} · <span className="font-en">{levelInfo.current.titleEn}</span>
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold">
              {progress.nickname ? `أهلًا يا ${progress.nickname}!` : 'لوحة تقدّم البطل!'}
            </h1>
            <p className="text-sm text-white/85">
              لقبك الحالي: <strong>{levelInfo.current.emoji} {levelInfo.current.titleAr}</strong>
            </p>
          </div>
        </div>

        <div className="w-full md:w-72 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono-num">
            <span>{progress.points} XP</span>
            <span>
              {levelInfo.next ? `التالي: ${levelInfo.next.minPoints} XP` : 'أعلى مستوى! 🏆'}
            </span>
          </div>
          <div className="w-full h-3.5 bg-white/20 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#F3A712] rounded-full transition-all"
              style={{ width: `${levelInfo.pct}%` }}
            />
          </div>
          <p className="text-[11px] text-white/80">
            استمر في إكمال الدروس والألعاب لجمع المزيد من النجوم!
          </p>
        </div>
      </section>

      {/* 4 Key Stats */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E3E6DF] rounded-3xl p-5 space-y-1">
          <p className="text-xs text-[#555C5A]">الدروس المكتملة</p>
          <p className="text-3xl font-bold text-[#2D736B] font-mono-num">
            {progress.completedLessonIds.length} / {BOOKLET_LESSONS.length}
          </p>
          <div className="w-full h-2 bg-[#ECEEE9] rounded-full overflow-hidden mt-2">
            <div className="h-full bg-[#2D736B]" style={{ width: `${progressPct}%` }} />
          </div>
        </div>

        <div className="bg-white border border-[#E3E6DF] rounded-3xl p-5 space-y-1">
          <p className="text-xs text-[#555C5A]">نسبة التقدّم</p>
          <p className="text-3xl font-bold text-[#1B1F1E] font-mono-num">{progressPct}%</p>
          <p className="text-xs text-[#555C5A]">من كتيّب My World in Words</p>
        </div>

        <div className="bg-white border border-[#E3E6DF] rounded-3xl p-5 space-y-1">
          <p className="text-xs text-[#555C5A]">الكلمات التي تعلمتها</p>
          <p className="text-3xl font-bold text-[#2D736B] font-mono-num">
            {progress.learnedWords.length}
          </p>
          <p className="text-xs text-[#555C5A]">كلمة محفوظة</p>
        </div>

        <div className="bg-white border border-[#E3E6DF] rounded-3xl p-5 space-y-1">
          <p className="text-xs text-[#555C5A]">النجوم والأيام المتتالية</p>
          <p className="text-3xl font-bold text-[#D9910A] font-mono-num flex items-center gap-1.5">
            <Star className="w-6 h-6 fill-[#F3A712] text-[#F3A712]" />
            {progress.stars}
          </p>
          <p className="text-xs text-[#555C5A]">🔥 {progress.streakDays} يوم نشاط</p>
        </div>
      </section>

      {/* Smart Adaptive Next Step & Per-Unit Breakdown */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-[#FDF2DA] border border-[#F3A712]/50 rounded-[28px] p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs font-bold text-[#7A4F01] inline-flex items-center gap-1.5">
              <Compass className="w-4 h-4" />
              <span>توصية المعلّم الذكي لك الآن</span>
            </p>
            <h2 className="text-lg font-bold text-[#1B1F1E]">
              {lessonsToReview.length > 0
                ? `راجع درس «${lessonsToReview[0].titleAr}»`
                : weakestSkill && weakestSkill.pct < 75
                ? `لنقوّي مهارة ${SKILL_LABELS_AR[weakestSkill.skill].ar} معًا!`
                : nextUnfinishedLesson
                ? `تابع رحلتك: ${nextUnfinishedLesson.titleAr}`
                : 'مبروك! أكملت كل الدروس — جرّب اختبارًا شاملًا!'}
            </h2>
            <p className="text-xs text-[#7A4F01]/90 leading-relaxed">
              {lessonsToReview.length > 0
                ? 'لاحظت أنك احتجت مساعدة في هذا الدرس. مراجعة سريعة ستجعلك تتقنه بثقة!'
                : weakestSkill && weakestSkill.pct < 75
                ? `دقتك الحالية في ${SKILL_LABELS_AR[weakestSkill.skill].ar} هي ${weakestSkill.pct}%. جولة لعبة أو اختبار سهل سترفع مستواك سريعًا!`
                : 'خطوتك التالية جاهزة لتجمع نقاطًا ونجومًا إضافية!'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {lessonsToReview.length > 0 ? (
              <button
                type="button"
                onClick={() => onOpenLesson(lessonsToReview[0].id)}
                className="px-5 py-2.5 text-xs font-bold bg-[#2D736B] text-white rounded-full cursor-pointer hover:bg-[#235C56]"
              >
                افتح الدرس للمراجعة ←
              </button>
            ) : nextUnfinishedLesson ? (
              <button
                type="button"
                onClick={() => onOpenLesson(nextUnfinishedLesson.id)}
                className="px-5 py-2.5 text-xs font-bold bg-[#2D736B] text-white rounded-full cursor-pointer hover:bg-[#235C56]"
              >
                ابدأ الدرس ←
              </button>
            ) : null}
            {onNavigate && (
              <button
                type="button"
                onClick={() =>
                  onNavigate(
                    weakestSkill?.skill === 'speaking'
                      ? 'pronunciation'
                      : weakestSkill?.skill === 'listening' || weakestSkill?.skill === 'vocabulary'
                      ? 'games'
                      : 'quizzes'
                  )
                }
                className="px-5 py-2.5 text-xs font-bold bg-white text-[#1B1F1E] border border-[#F3A712]/60 rounded-full cursor-pointer hover:bg-[#F7F7F2]"
              >
                تدرّب الآن
              </button>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E3E6DF] rounded-[28px] p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#1B1F1E]">تقدّمك حسب الوحدات الأربعة</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {BOOKLET_UNITS.map((unit) => {
              const unitLessons = BOOKLET_LESSONS.filter((l) => l.unitId === unit.id);
              const done = unitLessons.filter((l) => progress.completedLessonIds.includes(l.id)).length;
              const pct = Math.round((done / Math.max(1, unitLessons.length)) * 100);
              return (
                <div
                  key={unit.id}
                  className="bg-[#F7F7F2] border border-[#E3E6DF] rounded-2xl p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#1B1F1E] truncate">
                      {unit.titleAr.split('،')[0]}
                    </span>
                    <span className="text-xs font-mono-num font-bold text-[#2D736B]">
                      {done}/{unitLessons.length}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-white rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#2D736B] rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  {onNavigate && (
                    <button
                      type="button"
                      onClick={() => onNavigate('quizzes', unit.id)}
                      className="text-[11px] font-bold text-[#2D736B] hover:underline cursor-pointer"
                    >
                      مراجعة واختبار الوحدة ←
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Skills Mastery & Weak Lessons */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 bg-white border border-[#E3E6DF] rounded-[28px] p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#1B1F1E]">المهارات التي أتقنتها 💪</h2>
          <div className="space-y-3.5">
            {skillOrder.map((skill) => {
              const meta = SKILL_LABELS_AR[skill];
              const stat = progress.skillHits[skill];
              const pct =
                skill === 'speaking'
                  ? Math.min(100, progress.pronunciationCount * 25)
                  : stat.total > 0
                  ? Math.round((stat.correct / stat.total) * 100)
                  : 0;
              return (
                <div key={skill} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>
                      {meta.emoji} {meta.ar}{' '}
                      <span className="font-en text-[#555C5A]">({meta.en})</span>
                    </span>
                    <span className="font-mono-num text-[#2D736B]">{pct}%</span>
                  </div>
                  <div className="w-full h-2.5 bg-[#ECEEE9] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        pct >= 70 ? 'bg-[#2D736B]' : pct >= 40 ? 'bg-[#F3A712]' : 'bg-[#A3ABA6]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-[#E3E6DF] rounded-[28px] p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#1B1F1E]">دروس تحتاج إلى مراجعة 🔎</h2>
          {lessonsToReview.length === 0 ? (
            <div className="bg-[#E2EFED] rounded-2xl p-4 text-sm text-[#1B4944] leading-relaxed">
              عمل رائع! لا توجد دروس ضعيفة مسجّلة حاليًا. جرّب اختبارًا جديدًا أو لعبة لمتابعة التقدّم!
            </div>
          ) : (
            <div className="space-y-2.5">
              {lessonsToReview.map((lesson) => (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => onOpenLesson(lesson.id)}
                  className="w-full text-right bg-[#FDF2DA] hover:bg-[#F9E3AE] border border-[#F3A712]/40 rounded-2xl px-4 py-3 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div>
                    <p className="text-sm font-bold text-[#7A4F01]">{lesson.titleAr}</p>
                    <p className="text-xs text-[#7A4F01]/80 font-mono-num">ص {lesson.pageRef}</p>
                  </div>
                  <span className="text-xs font-bold text-[#1B1F1E] whitespace-nowrap">
                    راجع الدرس ←
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Badges */}
      <section className="bg-white border border-[#E3E6DF] rounded-[28px] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Trophy className="w-5 h-5 text-[#F3A712]" />
          <h2 className="text-lg font-bold text-[#1B1F1E]">الشارات والجوائز</h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {BADGE_DEFINITIONS.map((b) => {
            const earned = progress.earnedBadges.includes(b.id);
            return (
              <div
                key={b.id}
                className={`rounded-2xl p-4 border text-center space-y-1.5 transition-all ${
                  earned
                    ? 'bg-[#FDF2DA] border-[#F3A712]'
                    : 'bg-[#F7F7F2] border-[#E3E6DF] opacity-60 grayscale'
                }`}
              >
                <span className="text-3xl block" aria-hidden="true">
                  {b.emoji}
                </span>
                <p className="text-sm font-bold text-[#1B1F1E]">{b.titleAr}</p>
                <p className="text-[11px] text-[#555C5A]">{b.descriptionAr}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Quiz Results History */}
      <section className="bg-white border border-[#E3E6DF] rounded-[28px] p-6 space-y-4">
        <h2 className="text-lg font-bold text-[#1B1F1E]">سجل نتائج الاختبارات</h2>
        {progress.quizResults.length === 0 ? (
          <p className="text-sm text-[#555C5A]">
            لم تُنجز اختبارًا بعد. اذهب إلى تبويب «الاختبارات» للحصول على أول علامة ونجوم!
          </p>
        ) : (
          <div className="divide-y divide-[#ECEEE9]">
            {progress.quizResults.slice(0, 8).map((q) => {
              const unitLabel =
                q.unitId === 'all'
                  ? 'اختبار شامل'
                  : BOOKLET_UNITS.find((u) => u.id === q.unitId)?.titleAr.split('،')[0] ?? 'وحدة';
              return (
                <div
                  key={q.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm"
                >
                  <div>
                    <span className="font-bold text-[#1B1F1E]">{unitLabel}</span>
                    <span className="mx-2 text-[#C7CCC8]">·</span>
                    <span className="text-xs text-[#555C5A]">
                      {q.difficulty === 'easy' ? 'سهل' : 'متوسط'}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 font-mono-num text-xs">
                    <span className="font-bold text-[#2D736B]">{q.scoreOutOf10} / 10</span>
                    <span className="text-[#555C5A]">({q.scoreOutOf20} / 20)</span>
                    <span className="text-[#D9910A]">⭐ {q.starsEarned}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Learned Words */}
      <section className="bg-white border border-[#E3E6DF] rounded-[28px] p-6 space-y-3">
        <h2 className="text-lg font-bold text-[#1B1F1E] flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-[#2D736B]" />
          <span>الكلمات التي تعلمتها ({progress.learnedWords.length})</span>
        </h2>
        {progress.learnedWords.length === 0 ? (
          <p className="text-sm text-[#555C5A]">
            اضغط على زر «تعلّمت هذه الكلمة» داخل الدروس أو البطاقات التعليمية لحفظ كلماتك هنا!
          </p>
        ) : (
          <div className="flex flex-wrap gap-2" dir="ltr">
            {progress.learnedWords.map((w) => (
              <span
                key={w}
                className="font-en px-3.5 py-1.5 text-sm font-semibold rounded-full bg-[#E2EFED] text-[#1B4944]"
              >
                {w}
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Certificate of Appreciation */}
      <section className="bg-white border border-[#E3E6DF] rounded-[28px] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-[#F3A712]" />
            <h2 className="text-lg font-bold text-[#1B1F1E]">شهادة تقدير وتشجيع 🎓</h2>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              key={progress.nickname}
              defaultValue={progress.nickname}
              maxLength={24}
              onBlur={(e) => onUpdateNickname(e.target.value)}
              placeholder="اسم مستعار أو رمز…"
              className="px-3.5 py-2 text-xs bg-[#F7F7F2] border border-[#E3E6DF] rounded-xl text-[#1B1F1E]"
            />
            <button
              type="button"
              onClick={() => setShowCert((s) => !s)}
              disabled={!canPrintCert}
              className="px-4 py-2 text-xs font-bold bg-[#F3A712] text-[#1B1F1E] rounded-xl disabled:opacity-45 cursor-pointer"
            >
              {showCert ? 'إخفاء الشهادة' : 'عرض الشهادة'}
            </button>
          </div>
        </div>

        <p className="text-[11px] text-[#555C5A]">
          تذكير آمن: اكتب اسمًا مستعارًا أو رمزًا، لا اسمك الحقيقي.
        </p>

        {!canPrintCert && (
          <p className="text-xs text-[#7A4F01] bg-[#FDF2DA] rounded-xl px-4 py-2.5">
            أكمل درسًا واحدًا أو اجمع 50 نقطة أو احصل على 6/10 في اختبار لفتح شهادة التقدير!
          </p>
        )}

        {showCert && canPrintCert && (
          <div className="print-certificate border-4 border-[#F3A712] bg-[#FDFDF9] rounded-[28px] p-8 text-center space-y-4">
            <p className="font-en text-xs uppercase tracking-widest text-[#2D736B] font-bold">
              Certificate of Achievement · 4AP English
            </p>
            <h3 className="text-2xl sm:text-3xl font-bold text-[#1B1F1E]">شهادة تقدير وتشجيع</h3>
            <p className="text-sm text-[#555C5A]">يمنح معلّم الإنجليزية الذكي هذه الشهادة للبطل / البطلة:</p>
            <p className="text-3xl font-bold text-[#2D736B]">
              {progress.nickname || 'نجم السنة الرابعة ابتدائي'}
            </p>
            <p className="text-sm text-[#1B1F1E]">
              لتفوّقه وحماسه في تعلّم اللغة الإنجليزية وجمعه{' '}
              <strong className="font-mono-num">{progress.points}</strong> نقطة و{' '}
              <strong className="font-mono-num">{progress.stars}</strong> نجمة!
            </p>
            <p className="font-en text-base font-bold text-[#D9910A]">
              Excellent work! Keep learning! 🌟
            </p>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold bg-[#2D736B] text-white rounded-full cursor-pointer print:hidden"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة الشهادة</span>
            </button>
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-end gap-2 print:hidden">
        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 text-xs text-[#555C5A] hover:text-[#B91C1C] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>إعادة تعيين التقدّم</span>
          </button>
        ) : (
          <div className="bg-[#FDF2DA] border border-[#F3A712]/50 rounded-2xl px-4 py-2.5 flex flex-wrap items-center gap-3 text-xs text-[#7A4F01]">
            <span className="font-semibold">هل أنت متأكد من تصفير النقاط والتقدّم والبدء من جديد؟</span>
            <button
              type="button"
              onClick={() => {
                onResetProgress();
                setConfirmReset(false);
              }}
              className="px-3.5 py-1.5 rounded-full bg-[#B91C1C] text-white font-bold cursor-pointer"
            >
              نعم، ابدأ من جديد
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="px-3.5 py-1.5 rounded-full bg-white border border-[#E3E6DF] text-[#1B1F1E] font-bold cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
