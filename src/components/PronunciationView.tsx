import { useState } from 'react';
import { MessageSquare, Mic } from 'lucide-react';
import { PRONUNCIATION_CATEGORIES } from '../data/pronunciationGuide';
import { PronunciationAssessment, VocabItem } from '../types/lesson';
import { SpeakButton } from './MascotTutor';
import { VoicePronunciationRecorder } from './VoicePronunciationRecorder';

interface PronunciationViewProps {
  onAskTutorAboutWord: (word: string, pageRef?: number) => void;
  onPronunciationDone?: () => void;
}

export function PronunciationView({
  onAskTutorAboutWord,
  onPronunciationDone,
}: PronunciationViewProps) {
  const [selectedCategoryId, setSelectedCategoryId] = useState(PRONUNCIATION_CATEGORIES[0].id);
  const [activePracticeItem, setActivePracticeItem] = useState<VocabItem>(
    PRONUNCIATION_CATEGORIES[0].items[0]
  );
  const [scoresMap, setScoresMap] = useState<Record<string, number>>({});
  const [customText, setCustomText] = useState('');
  const [usingCustom, setUsingCustom] = useState(false);

  const category =
    PRONUNCIATION_CATEGORIES.find((c) => c.id === selectedCategoryId) ??
    PRONUNCIATION_CATEGORIES[0];

  const handleSelectCategory = (categoryId: string) => {
    setSelectedCategoryId(categoryId);
    const nextCat = PRONUNCIATION_CATEGORIES.find((c) => c.id === categoryId);
    if (nextCat && nextCat.items[0]) {
      setActivePracticeItem(nextCat.items[0]);
      setUsingCustom(false);
    }
  };

  const handleAssessed = (word: string, assessment: PronunciationAssessment) => {
    if (assessment.clearAudio && assessment.score > 0) {
      setScoresMap((prev) => ({ ...prev, [word]: assessment.score }));
      onPronunciationDone?.();
    }
  };

  const evaluatedCount = Object.keys(scoresMap).length;
  const currentTarget =
    usingCustom && customText.trim() ? customText.trim() : activePracticeItem.word;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[#E3E6DF]">
        <div className="space-y-1.5 max-w-2xl">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#1B1F1E] text-balance">
            التدريب الصوتي وتصحيح النطق
          </h1>
          <p className="text-sm sm:text-base text-[#555C5A] leading-relaxed">
            اختر كلمة من الكتيّب أو اكتب كلمة قصيرة، ثم سجّل صوتك ليسمعك المعلّم ويقدّم لك ملاحظة واحدة لطيفة.
            ننبّه على الكلمات من خارج الكتيّب بعبارة «كلمة إضافية».
          </p>
        </div>

        <p className="text-xs text-[#555C5A] font-mono-num whitespace-nowrap">
          {evaluatedCount === 0
            ? 'لم تقيّم كلمة بصوتك بعد'
            : `كلمات قيّمتها بصوتك: ${evaluatedCount}`}
        </p>
      </div>

      <section className="bg-white border border-[#E3E6DF] rounded-[26px] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-lg font-bold text-[#1B1F1E]">استوديو النطق</h2>
            <p className="text-xs text-[#555C5A]">
              {usingCustom && customText.trim()
                ? 'عبارة خاصة كتبتها بنفسك'
                : activePracticeItem.isExtra
                ? 'كلمة إضافية (من خارج الكتيّب للتوضيح)'
                : `من الكتيّب · ص ${activePracticeItem.pageRef}`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="custom-pron-word" className="sr-only">
              اكتب كلمة أو جملة إنجليزية قصيرة للتدريب
            </label>
            <input
              id="custom-pron-word"
              type="text"
              dir="ltr"
              maxLength={120}
              value={customText}
              onChange={(e) => {
                setCustomText(e.target.value);
                setUsingCustom(e.target.value.trim().length > 0);
              }}
              placeholder="Or type any English word…"
              className="w-52 sm:w-64 px-3.5 py-2 text-sm font-en bg-[#F7F7F2] border border-[#E3E6DF] rounded-xl text-[#1B1F1E] placeholder:text-[#555C5A] focus:bg-white"
            />
          </div>
        </div>

        {!usingCustom && (
          <div className="bg-[#E2EFED] border border-[#2D736B]/25 rounded-2xl px-4 py-3 text-sm leading-relaxed text-[#1B1F1E] flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-en font-semibold">{activePracticeItem.word}</span>
              <span className="mx-2 text-[#555C5A]">·</span>
              <span className="font-semibold text-[#1B4944]">({activePracticeItem.approx})</span>
              <span className="mx-2 text-[#555C5A]">·</span>
              <span className="text-[#1B1F1E]/85">{activePracticeItem.tip}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <SpeakButton text={activePracticeItem.word} compact label="اسمع" />
              <SpeakButton text={activePracticeItem.word} compact slow label="ببطء" />
            </div>
          </div>
        )}

        <VoicePronunciationRecorder
          targetText={currentTarget}
          pageRef={usingCustom ? undefined : activePracticeItem.pageRef}
          isExtra={usingCustom ? true : Boolean(activePracticeItem.isExtra)}
          onAssessed={handleAssessed}
        />
      </section>

      <div
        role="tablist"
        aria-label="أقسام النطق"
        className="flex flex-wrap gap-1.5 p-1.5 bg-[#ECEEE9] rounded-2xl"
      >
        {PRONUNCIATION_CATEGORIES.map((cat) => {
          const isActive = cat.id === selectedCategoryId;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleSelectCategory(cat.id)}
              className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive ? 'bg-[#2D736B] text-white' : 'text-[#555C5A] hover:text-[#1B1F1E]'
              }`}
            >
              {cat.titleAr}
            </button>
          );
        })}
      </div>

      <section className="bg-white border border-[#E3E6DF] rounded-[26px] p-6 space-y-5">
        <div className="space-y-1 pb-4 border-b border-[#ECEEE9]">
          <h2 className="text-xl font-bold text-[#1B1F1E]">{category.titleAr}</h2>
          <p className="text-xs text-[#555C5A]">{category.subtitleAr}</p>
          <p className="text-sm text-[#1B1F1E]/85 pt-2 leading-relaxed">{category.ruleAr}</p>
        </div>

        <div className="divide-y divide-[#ECEEE9]">
          {category.items.map((item) => {
            const isSelected = !usingCustom && activePracticeItem.word === item.word;
            const recordedScore = scoresMap[item.word];
            return (
              <div
                key={item.word}
                className={`py-4 first:pt-1 last:pb-1 flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                  isSelected ? 'bg-[#F7F7F2] -mx-3 px-3 rounded-2xl' : ''
                }`}
              >
                <div className="text-sm sm:text-base leading-relaxed text-[#1B1F1E]">
                  <span className="font-en font-semibold text-lg text-[#1B1F1E]">{item.word}</span>
                  <span className="mx-2 text-[#A3ABA6]">·</span>
                  <span className="font-semibold text-[#2D736B]">({item.approx})</span>
                  <span className="mx-2 text-[#A3ABA6]">·</span>
                  <span className="text-[#555C5A]">{item.tip}</span>
                  <span className="block text-xs text-[#555C5A] mt-1">
                    {item.isExtra
                      ? 'كلمة إضافية (من خارج الكتيّب للتوضيح)'
                      : `من الكتيّب · ص ${item.pageRef}`}
                    {recordedScore ? (
                      <span className="font-mono-num text-[#2D736B] font-semibold">
                        {' '}
                        · تدرّبت عليها في هذه الجلسة
                      </span>
                    ) : null}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <SpeakButton text={item.word} compact label="اسمع" />
                  <button
                    type="button"
                    onClick={() => {
                      setActivePracticeItem(item);
                      setUsingCustom(false);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full border transition-colors whitespace-nowrap cursor-pointer ${
                      isSelected
                        ? 'bg-[#2D736B] border-[#2D736B] text-white'
                        : 'bg-white border-[#E3E6DF] text-[#1B1F1E] hover:bg-[#E2EFED] hover:border-[#2D736B]'
                    }`}
                  >
                    <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isSelected ? 'قيد التدريب' : 'سجّل ونقّط'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onAskTutorAboutWord(item.word, item.pageRef)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#2D736B] hover:bg-[#E2EFED] rounded-full transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>مثال إضافي</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
