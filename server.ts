import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { buildSystemInstruction, hideTarget, parseAgentRequest, runAgent } from './agent.ts';
import { deleteSet, EXERCISES_DIR, listSets, readSheet, saveSet } from './exercises.ts';
import { parseStudentFile, runProgressAgent } from './progressAgent.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

// Shared module-scope clients (audio transcription requires v1beta).
const sharedAi = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const audioAi = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

let heliumCooldownUntil = 0; const slowLimit = (ms: number) => new Promise<never>((_, no) => setTimeout(() => no(new Error('Gemini too slow')), ms));

function isRateLimitError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const record = err as { status?: number; name?: string; message?: string };
  if (record.status === 429 || record.name === 'RateLimitError') return true;
  return typeof record.message === 'string' && record.message.includes('429');
}

function getSharedAi(apiKey: string): GoogleGenAI {
  return (
    sharedAi ??
    new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  );
}

function getAudioAi(apiKey: string): GoogleGenAI {
  return (
    audioAi ??
    new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  );
}

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/m4a',
  'audio/ogg',
  'audio/wav',
  'audio/mpeg',
  'audio/mp3',
  'audio/aac',
]);

function normalizeAudioMimeType(raw?: string): string {
  if (!raw || typeof raw !== 'string') return 'audio/webm';
  const base = raw.split(';')[0].trim().toLowerCase();
  if (base === 'audio/x-m4a') return 'audio/mp4';
  if (ALLOWED_AUDIO_MIME_TYPES.has(base)) return base;
  return 'audio/webm';
}

interface BlindAcousticResult {
  clearAudio: boolean;
  firstSound: string;
  lastSound: string;
  syllables: number;
  literalSpelling: string;
  ipa: string;
  hasInitialK: boolean;
  hasInitialW: boolean;
  hasInitialH: boolean;
  hasMedialGH: boolean;
  hasMedialT: boolean;
  hasFinalB: boolean;
  hasTrailingExtraVowel: boolean;
}

interface SilentLetterRule {
  silentLetters: string;
  expectedIpa: string;
  expectedSyllables: number;
  approxAr: string;
  binaryQuestion: string;
  binaryDetectedLabel: string;
  binaryReasonAr: string;
  detectVoiced: (blind: BlindAcousticResult, isSingleWord: boolean) => string | null;
}

function normFirst(blind: BlindAcousticResult): string {
  return `${blind.firstSound || ''} ${blind.ipa.replace(/^\/|\/$/g, '').slice(0, 2)}`.toLowerCase();
}

function startsWithK(blind: BlindAcousticResult): boolean {
  if (blind.hasInitialK) return true;
  const first = (blind.firstSound || '').trim().toLowerCase();
  const ipa = (blind.ipa || '').trim().replace(/^[/[\s]+/, '').toLowerCase();
  const lit = (blind.literalSpelling || '').trim().toLowerCase();
  return (
    /^(k|c|g|q|kuh|ka|ke|ki|ko|kə)/.test(first) ||
    /^(k|ɡ|g)/.test(ipa) ||
    /^(k|c)[\s-]*n|^(ka|ke|ki|ku|kə)[\s-]*n/.test(lit)
  );
}

function startsWithW(blind: BlindAcousticResult): boolean {
  if (blind.hasInitialW) return true;
  const first = (blind.firstSound || '').trim().toLowerCase();
  const ipa = (blind.ipa || '').trim().replace(/^[/[\s]+/, '').toLowerCase();
  const lit = (blind.literalSpelling || '').trim().toLowerCase();
  return (
    /^(w|wuh|wa|we|wo|wə)/.test(first) ||
    /^w/.test(ipa) ||
    /^w[\s-]*r|^w[\s-]*h/.test(lit)
  );
}

function hasExtraFinalVowel(blind: BlindAcousticResult, expectedSyllables: number, isSingleWord: boolean): boolean {
  if (blind.hasTrailingExtraVowel) return true;
  const ipa = (blind.ipa || '').trim().replace(/[\/\[\]\s]+$/g, '').toLowerCase();
  if (isSingleWord && blind.syllables > expectedSyllables && /[aeiouəɪʊɛɔæʌe]$/.test(ipa)) {
    return true;
  }
  return false;
}

const K_SILENT_Q =
  'Listen strictly to the VERY FIRST consonant sound when speech begins. Is there ANY audible hard K, C, G, "kuh", or "ka" sound before the nasal "n" sound? Do not guess spelling. Answer ONLY one word: YES or NO.';
const W_SILENT_Q =
  'Listen strictly to the VERY FIRST sound when speech begins. Is there a DISTINCT extra "w" consonant or "wuh"/"wa" syllable pronounced before the "r" sound (like "wuh-rite" or "wa-right")? A normal English "r" sound alone counts as NO. Answer ONLY one word: YES or NO.';
const FINAL_E_Q =
  'Listen strictly to the VERY END of the spoken word after the final consonant. Is there an extra voiced vowel sound (like "eh", "uh", "ee", or "a") pronounced after the consonant? Answer ONLY one word: YES or NO.';

const SILENT_LETTER_RULES: Record<string, SilentLetterRule> = {
  knife: {
    silentLetters: 'k (في البداية) و e (في النهاية)',
    expectedIpa: '/naɪf/',
    expectedSyllables: 1,
    approxAr: 'نَايْف',
    binaryQuestion: K_SILENT_Q,
    binaryDetectedLabel: 'k-nife',
    binaryReasonAr:
      'سُمِع صوت حرف k الصامت في بداية الكلمة. في knife لا ننطق k أبدًا، بل نبدأ بصوت n مباشرة: نايف (تقريب كتابي فقط).',
    detectVoiced: (blind, isSingleWord) => {
      if (startsWithK(blind)) {
        return 'سُمِع صوت حرف k الصامت في بداية الكلمة. في knife لا ننطق k أبدًا، بل نبدأ بصوت n مباشرة: نايف (تقريب كتابي فقط).';
      }
      if (hasExtraFinalVowel(blind, 1, isSingleWord)) {
        return 'سُمِعت حركة زائدة في نهاية الكلمة مكان حرف e الصامت. ننتهي عند صوت f مباشرة: نايف (تقريب كتابي فقط).';
      }
      return null;
    },
  },
  know: {
    silentLetters: 'k (في البداية)',
    expectedIpa: '/noʊ/',
    expectedSyllables: 1,
    approxAr: 'نُو',
    binaryQuestion: K_SILENT_Q,
    binaryDetectedLabel: 'k-now',
    binaryReasonAr: 'سُمِع صوت حرف k الصامت في بداية الكلمة. في know نبدأ بصوت n مباشرة.',
    detectVoiced: (blind) =>
      startsWithK(blind)
        ? 'سُمِع صوت حرف k الصامت في بداية الكلمة. في know نبدأ بصوت n مباشرة.'
        : null,
  },
  knee: {
    silentLetters: 'k (في البداية)',
    expectedIpa: '/niː/',
    expectedSyllables: 1,
    approxAr: 'نِي',
    binaryQuestion: K_SILENT_Q,
    binaryDetectedLabel: 'k-nee',
    binaryReasonAr: 'سُمِع صوت حرف k الصامت في بداية الكلمة. في knee نبدأ بصوت n مباشرة.',
    detectVoiced: (blind) =>
      startsWithK(blind)
        ? 'سُمِع صوت حرف k الصامت في بداية الكلمة. في knee نبدأ بصوت n مباشرة.'
        : null,
  },
  knock: {
    silentLetters: 'k (الأولى في البداية)',
    expectedIpa: '/nɒk/',
    expectedSyllables: 1,
    approxAr: 'نُوكْ',
    binaryQuestion: K_SILENT_Q,
    binaryDetectedLabel: 'k-nock',
    binaryReasonAr: 'سُمِع صوت حرف k الصامت في بداية الكلمة. نبدأ بصوت n وننطق k في النهاية فقط.',
    detectVoiced: (blind) =>
      startsWithK(blind)
        ? 'سُمِع صوت حرف k الصامت في بداية الكلمة. نبدأ بصوت n وننطق k في النهاية فقط.'
        : null,
  },
  write: {
    silentLetters: 'w (في البداية) و e (في النهاية)',
    expectedIpa: '/raɪt/',
    expectedSyllables: 1,
    approxAr: 'رَايْت',
    binaryQuestion: W_SILENT_Q,
    binaryDetectedLabel: 'w-rite',
    binaryReasonAr:
      'سُمِع صوت حرف w الصامت في بداية الكلمة. في write نبدأ بصوت r مباشرة: رايت (تقريب كتابي فقط).',
    detectVoiced: (blind, isSingleWord) => {
      if (startsWithW(blind)) {
        return 'سُمِع صوت حرف w الصامت في بداية الكلمة. في write نبدأ بصوت r مباشرة: رايت (تقريب كتابي فقط).';
      }
      if (hasExtraFinalVowel(blind, 1, isSingleWord)) {
        return 'سُمِعت حركة زائدة في نهاية الكلمة مكان حرف e الصامت. نتوقف عند صوت t مباشرة.';
      }
      return null;
    },
  },
  wrong: {
    silentLetters: 'w (في البداية)',
    expectedIpa: '/rɒŋ/',
    expectedSyllables: 1,
    approxAr: 'رُونْغ',
    binaryQuestion: W_SILENT_Q,
    binaryDetectedLabel: 'w-rong',
    binaryReasonAr: 'سُمِع صوت حرف w الصامت في بداية الكلمة. في wrong نبدأ بصوت r مباشرة.',
    detectVoiced: (blind) =>
      startsWithW(blind)
        ? 'سُمِع صوت حرف w الصامت في بداية الكلمة. في wrong نبدأ بصوت r مباشرة.'
        : null,
  },
  who: {
    silentLetters: 'w (في البداية)',
    expectedIpa: '/huː/',
    expectedSyllables: 1,
    approxAr: 'هُو',
    binaryQuestion: W_SILENT_Q,
    binaryDetectedLabel: 'w-ho',
    binaryReasonAr:
      'سُمِع صوت حرف w الصامت في بداية الكلمة. في who نبدأ بصوت h مباشرة: هو (تقريب كتابي فقط).',
    detectVoiced: (blind) =>
      startsWithW(blind)
        ? 'سُمِع صوت حرف w الصامت في بداية الكلمة. في who نبدأ بصوت h مباشرة: هو (تقريب كتابي فقط).'
        : null,
  },
  white: {
    silentLetters: 'e (في النهاية)',
    expectedIpa: '/waɪt/',
    expectedSyllables: 1,
    approxAr: 'وَايْت',
    binaryQuestion: FINAL_E_Q,
    binaryDetectedLabel: 'white-eh',
    binaryReasonAr: 'سُمِعت حركة زائدة في نهاية الكلمة مكان حرف e الصامت. نتوقف عند صوت t مباشرة.',
    detectVoiced: (blind, isSingleWord) =>
      hasExtraFinalVowel(blind, 1, isSingleWord)
        ? 'سُمِعت حركة زائدة في نهاية الكلمة مكان حرف e الصامت. نتوقف عند صوت t مباشرة.'
        : null,
  },
  daughter: {
    silentLetters: 'gh (في الوسط)',
    expectedIpa: '/ˈdɔːtər/',
    expectedSyllables: 2,
    approxAr: 'دُوتَر',
    binaryQuestion:
      'Listen strictly to the middle of the spoken word between the first vowel and the "t". Is there ANY audible "g", "gh", "k", "kh", or "h" consonant sound in the middle? Answer ONLY one word: YES or NO.',
    binaryDetectedLabel: 'daugh-ter',
    binaryReasonAr:
      'سُمِع صوت الحرفين الصامتين gh في وسط الكلمة. في daughter لا ننطق gh أبدًا: دوتر (تقريب كتابي فقط).',
    detectVoiced: (blind) => {
      const ipa = (blind.ipa || '').toLowerCase();
      if (blind.hasMedialGH || /[ɡgxɣ]/.test(ipa) || /k/.test(ipa.slice(1, -1))) {
        return 'سُمِع صوت الحرفين الصامتين gh في وسط الكلمة. في daughter لا ننطق gh أبدًا: دوتر (تقريب كتابي فقط).';
      }
      return null;
    },
  },
  listen: {
    silentLetters: 't (في الوسط)',
    expectedIpa: '/ˈlɪsən/',
    expectedSyllables: 2,
    approxAr: 'لِسِن',
    binaryQuestion:
      'Listen strictly to the middle of the spoken word between "s" and "n". Is there an audible crisp "t" consonant stop pronounced? Answer ONLY one word: YES or NO.',
    binaryDetectedLabel: 'lis-ten',
    binaryReasonAr: 'سُمِع صوت حرف t الصامت في وسط الكلمة. في listen نمرّ من s إلى n دون t.',
    detectVoiced: (blind) =>
      blind.hasMedialT || /st/.test((blind.ipa || '').toLowerCase())
        ? 'سُمِع صوت حرف t الصامت في وسط الكلمة. في listen نمرّ من s إلى n دون t.'
        : null,
  },
  lamb: {
    silentLetters: 'b (في النهاية)',
    expectedIpa: '/læm/',
    expectedSyllables: 1,
    approxAr: 'لَامْ',
    binaryQuestion:
      'Listen strictly to the very end of the spoken word after the "m" sound. Is there an audible "b" consonant burst at the end? Answer ONLY one word: YES or NO.',
    binaryDetectedLabel: 'lam-b',
    binaryReasonAr: 'سُمِع صوت حرف b الصامت في نهاية الكلمة. في lamb نتوقف عند صوت m.',
    detectVoiced: (blind) =>
      blind.hasFinalB || /b$/.test((blind.lastSound || '').trim().toLowerCase())
        ? 'سُمِع صوت حرف b الصامت في نهاية الكلمة. في lamb نتوقف عند صوت m.'
        : null,
  },
  hour: {
    silentLetters: 'h (في البداية)',
    expectedIpa: '/aʊər/',
    expectedSyllables: 1,
    approxAr: 'آوَر',
    binaryQuestion:
      'Listen strictly to the very start of the spoken word. Is there an audible breathy "h" consonant sound before the vowel? Answer ONLY one word: YES or NO.',
    binaryDetectedLabel: 'h-our',
    binaryReasonAr: 'سُمِع صوت حرف h الصامت في بداية الكلمة. في hour نبدأ بصوت المد مباشرة.',
    detectVoiced: (blind) =>
      blind.hasInitialH || /^h/.test(normFirst(blind))
        ? 'سُمِع صوت حرف h الصامت في بداية الكلمة. في hour نبدأ بصوت المد مباشرة.'
        : null,
  },
  name: {
    silentLetters: 'e (في النهاية)',
    expectedIpa: '/neɪm/',
    expectedSyllables: 1,
    approxAr: 'نَيْم',
    binaryQuestion: FINAL_E_Q,
    binaryDetectedLabel: 'name-eh',
    binaryReasonAr: 'سُمِعت حركة زائدة في نهاية الكلمة مكان حرف e الصامت.',
    detectVoiced: (blind, isSingleWord) =>
      hasExtraFinalVowel(blind, 1, isSingleWord)
        ? 'سُمِعت حركة زائدة في نهاية الكلمة مكان حرف e الصامت.'
        : null,
  },
  kite: {
    silentLetters: 'e (في النهاية)',
    expectedIpa: '/kaɪt/',
    expectedSyllables: 1,
    approxAr: 'كَايْت',
    binaryQuestion: FINAL_E_Q,
    binaryDetectedLabel: 'kite-eh',
    binaryReasonAr: 'سُمِعت حركة زائدة في نهاية الكلمة مكان حرف e الصامت.',
    detectVoiced: (blind, isSingleWord) =>
      hasExtraFinalVowel(blind, 1, isSingleWord)
        ? 'سُمِعت حركة زائدة في نهاية الكلمة مكان حرف e الصامت.'
        : null,
  },
  five: {
    silentLetters: 'e (في النهاية)',
    expectedIpa: '/faɪv/',
    expectedSyllables: 1,
    approxAr: 'فَايْفْ (والنهاية باهتزاز v)',
    binaryQuestion: FINAL_E_Q,
    binaryDetectedLabel: 'five-eh',
    binaryReasonAr: 'سُمِعت حركة زائدة في نهاية الكلمة مكان حرف e الصامت.',
    detectVoiced: (blind, isSingleWord) =>
      hasExtraFinalVowel(blind, 1, isSingleWord)
        ? 'سُمِعت حركة زائدة في نهاية الكلمة مكان حرف e الصامت.'
        : null,
  },
  nose: {
    silentLetters: 'e (في النهاية)',
    expectedIpa: '/noʊz/',
    expectedSyllables: 1,
    approxAr: 'نُوزْ',
    binaryQuestion: FINAL_E_Q,
    binaryDetectedLabel: 'nose-eh',
    binaryReasonAr: 'سُمِعت حركة زائدة في نهاية الكلمة مكان حرف e الصامت.',
    detectVoiced: (blind, isSingleWord) =>
      hasExtraFinalVowel(blind, 1, isSingleWord)
        ? 'سُمِعت حركة زائدة في نهاية الكلمة مكان حرف e الصامت.'
        : null,
  },
  bookcase: {
    silentLetters: 'e (في النهاية)',
    expectedIpa: '/ˈbʊkkeɪs/',
    expectedSyllables: 2,
    approxAr: 'بُكْ-كَيْس',
    binaryQuestion: FINAL_E_Q,
    binaryDetectedLabel: 'bookcase-eh',
    binaryReasonAr: 'سُمِعت حركة زائدة في نهاية الكلمة مكان حرف e الصامت.',
    detectVoiced: (blind, isSingleWord) =>
      hasExtraFinalVowel(blind, 2, isSingleWord)
        ? 'سُمِعت حركة زائدة في نهاية الكلمة مكان حرف e الصامت.'
        : null,
  },
};

function findMatchingSilentLetterRules(targetText: string): Array<{ word: string; rule: SilentLetterRule }> {
  const tokens = targetText
    .toLowerCase()
    .replace(/[^a-z'\s-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const seen = new Set<string>();
  const matches: Array<{ word: string; rule: SilentLetterRule }> = [];
  for (const token of tokens) {
    if (seen.has(token)) continue;
    const rule = SILENT_LETTER_RULES[token];
    if (rule) {
      seen.add(token);
      matches.push({ word: token, rule });
    }
  }
  return matches;
}

const BOOKLET_SUMMARY = `
كتيّب القراءة المرفق: "My World in Words — Reading Comprehension — 4th Grade Primary School" (المجرى Al Madjra، 52 صفحة PDF؛ نصوص القراءة في الصفحات 6 إلى 50، مع تكرار ص 33 لنص ص 22).
محتوى الصفحات المعتمدة (لا تخترع نصوصًا أو أرقام صفحات غير مذكورة):
- ص 6: Serine (10 سنوات، Al Amir Primary School، Annaba، Algeria)، الجد Ahmed، الجدة Zahra، الوالدان Samir و Karima، العمة Farida، الأخ Amir، الأخت الصغيرة Farah.
- ص 7: Mr Abdel Karim (baker، Algiers)، Amine (45، doctor، Al Chifa Hospital)، Samir (38، carpenter، carpentry)، Salima (35، nurse، clinic).
- ص 8: Serine (10، Algeria/Algerian)، Emily (11، Britain/British)، Sherine (Palestine/Palestinian، Jerusalem). اللغات: Arabic, French, English. سؤال: How old are you?
- ص 9: Firas (11، Palestinian، Jerusalem)، الأب Maher (teacher، 45)، الأم Fatima (housewife، 30)، الأخ Karim، الأخت Sherine. صوت th: Mother/This مقابل Tooth/Thursday.
- ص 10: Sarah (10، Algeria)، أخوان: Sami (14) و Walid (20).
- ص 11: Salima (29، cook، restaurant)، ابن الأخ Samir (13)، ابنة الأخت Lina (10).
- ص 12: Samir (9)، الأب Karim (baker، bakery)، الأم Rime (dentist، clinic)، الجدة Zahra، الأخ Rami (cook، restaurant)، الأخت Farah (teacher).
- ص 13: Sherine تتحدث عن صديقتها Serine (9، Algerian، Algiers، الأب Mr Kamel bus driver، الأم Mrs Salima housewife). سؤال: Where are you from?
- ص 14: Serine و Sherine (10، Palestine، الأب Maher architect، الأم Fatima tailor، كلب أبيض Fulful). صوت th: Father/Brother مقابل Three/Thank.
- ص 15: Mr Samir (policeman، Algiers)، Amine (17)، Lina (16)، Rami (baker، 25)، Farah (19، painting).
- ص 16: Lina والعمة Fatima (40، doctor، clinic، stethoscope).
- ص 17: Sandra (British، desk، computer، twelve pens، two pencils، colored pencils، copybooks، bookcase on the right of desk، 15 books). الاتجاهات: on the right of, on the left of, behind, in front of.
- ص 18: Fadi (Egypt/Egyptian، 20 classrooms، 5 labs، library، 2 computer rooms، canteen، classroom number 6 on the right of headmaster's office). قوافٍ: Glue/Blue, Pen/Ten, White/Night, Computer/Ruler.
- ص 19: Lina (10، Algeria، Al Manar Primary School، صديقتها Fatima، حقيبة خضراء، 3 copybooks، 2 books، أقلام زرقاء وخضراء وحمراء، white slate، قسم 5).
- ص 20: Adam والجد في المزرعة (cows, sheep, potatoes, tomatoes، يتحدث Arabic/French/English).
- ص 21: Mrs Zahra وأحفادها: Rami (20، painter)، Adam (30، doctor، clinic)، Farah (27، nurse، El Chifa Hospital).
- ص 22 (ومكرر في ص 33): عطلة الصيف في الحديقة، Sarah (12، trampoline)، Serine (happy، swinging)، Lina (excited، flying kite). صوت مثل good: cook.
- ص 23: نهاية الأسبوع في الحديقة مع Sami و Amir (hide and seek, football, kites).
- ص 24: محادثة إلكترونية بين Lina و Sandra (mathematics, Arabic, history, science).
- ص 25: Lina و Farah في المدرسة (library, canteen, big courtyard with trees and flowers). صوت مثل book: pull, look.
- ص 26: Mr Samir المدير (Al Nadjah Primary School، مكتب بني، كرسي رمادي). سؤال: Where is the lab? It is behind the library. تمييز /u:/ (blue, school) و /u/ (book, put).
- ص 27: Mrs Fatima معلمة الإنجليزية (Al Manar، 20 تلميذًا، قسم 6).
- ص 28: الجمعة في الملعب خلف البيت (swinging, trampoline, sliding, seesaw, football). صوت مثل room: blue, shoes, school.
- ص 29: الجدة Fatoum (nice, funny, sudoku, reading, stories). قوافٍ: Game/Name, Swing/Spring, Football/Small.
- ص 30: المنزل الساعة 6 مساءً (video games, chess, watching TV, balcony). Indoor/Outdoor. سؤال: What are you doing?
- ص 31: Fadi في غزة، الفصل المفضل summer، السباحة والألعاب الخارجية مع 10 cousins.
- ص 32: مساء شتوي بارد، ألعاب داخلية مع Reda و Lina (video games, sudoku).
- ص 34: Mrs Fatouma في المطبخ (potatoes, tomatoes, lettuce, onions, fish, oranges, bananas). Sweets give a toothache.
- ص 35: السبت في مطعم Al Dar، Lina وخالتها Samira، lunch (couscous with vegetables and chicken، spaghetti with tomato sauce and cheese). صوت ch: chips, cheese, lunch, chocolate.
- ص 36: Riyad (sporty, football, fresh fruits and vegetables، لا chips/sweets/soda). صوت sh: fish, dish, shark.
- ص 37: Mary في الحديقة و Fatima في النادي الرياضي (gym, workouts, running).
- ص 38: Fadi و Adam (Al Nadjah Primary School، football on Saturdays).
- ص 39: مزرعة جد Nada الكبيرة (horses, turkeys, rabbits). This is a rabbit. These are hens.
- ص 40: Sami و Rami في المزرعة (ducks, hens, sheep). صغار الحيوانات: Foal, Chick, Lamb, Calf.
- ص 41: حساء الشتاء (onions, tomatoes, potatoes, lamb meat، 2 oranges، 1 banana، soda -> toothache and stomachache).
- ص 42: Samir و Rami: What's up? headache, runny nose, sore throat, soup, water, aspirin. صوت مثل sick: drink, ill.
- ص 43: الجدة في Al Shifaa Clinic (fever, runny nose, sore throat, soup, orange juice, aspirin, cough syrup). I have a headache. صوت مثل sneeze: treatment, teeth.
- ص 44: Samir (9) يرسم الفيلة (big, grey, fruits, grass, wild animals). That is a crocodile.
- ص 45: أحجيتان: حيوانات المزرعة والحيوانات البرية (lions, foxes, monkeys, elephants in jungle).
- ص 46: Sherine تقرأ عن الحيوانات البرية: Lions/tigers = meat/carnivores؛ Zebras/giraffes = grass/herbivores. صوت مثل bird: burn, turkey.
- ص 47: عطلة الصيف في الريف (calm, beautiful, cattle, sheep, chicken, barn). صوت مثل horse: small, short.
- ص 48: اتصال Rami (في المزرعة) و James (في حديقة الحيوانات: giraffes, lions, monkeys, gorillas).
- ص 49: فقرة Serine عن البقر (cow female, bull male, calf baby, cattle group, herbivores).
- ص 50: Rami يقرأ عن الأسود (wild animals, jungle, zoo, meat, carnivores, fur, long tail). Giraffes are herbivores.
`.trim();

interface IncomingMessage {
  role: 'user' | 'assistant';
  text: string;
}

const app = express();
app.set('trust proxy', 1);

// الرابط العام يستعمل مفتاح صاحب المشروع، فنحدّ عدد الطلبات لكل زائر وفي اليوم كله.
const hits = new Map<string, number[]>();
let dayCount = { day: '', n: 0 };
app.use('/api', (req, res, next) => {
  if (!isProduction || req.method === 'GET') return next();
  const now = Date.now();
  const mine = (hits.get(req.ip ?? '') ?? []).filter((t) => now - t < 60_000);
  const day = new Date().toISOString().slice(0, 10);
  if (dayCount.day !== day) dayCount = { day, n: 0 };
  if (mine.length >= 20 || dayCount.n >= 800) {
    res.status(429).json({ error: 'طلبات كثيرة الآن. انتظر دقيقة ثم أعد المحاولة.' });
    return;
  }
  mine.push(now);
  dayCount.n += 1;
  if (hits.size > 2000) hits.clear();
  hits.set(req.ip ?? '', mine);
  next();
});

// الحفظ يرسل صور الملف كلها دفعة واحدة، فله حد أكبر، وهو متاح على حاسوب صاحب المشروع فقط.
if (!isProduction) app.use('/api/exercises/save', express.json({ limit: '60mb' }));
app.use(express.json({ limit: '6mb' }));

app.get('/api/exercises', (_req, res) => {
  res.json({ sets: listSets(), canSave: !isProduction });
});

app.post('/api/exercises/read', async (req, res) => {
  const { photo, text } = (req.body ?? {}) as { photo?: unknown; text?: unknown };
  const sheet = {
    photo: typeof photo === 'string' && /^[A-Za-z0-9+/=]{100,}$/.test(photo) ? photo : undefined,
    text: typeof text === 'string' && text.trim() ? text.trim().slice(0, 12000) : undefined,
  };
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || (!sheet.photo && !sheet.text)) {
    res.status(400).json({ error: apiKey ? 'الملف فارغ.' : 'مفتاح Gemini غير مضبوط.' });
    return;
  }
  try {
    let result: Awaited<ReturnType<typeof readSheet>> | null = null;
    if (Date.now() >= heliumCooldownUntil) {
      try {
        result = await readSheet(getSharedAi(apiKey), 'gemini-helium', sheet);
      } catch (err) {
        if (!isRateLimitError(err)) throw err;
        heliumCooldownUntil = Date.now() + 15 * 60 * 1000;
      }
    }
    res.json(result ?? (await readSheet(getSharedAi(apiKey), 'gemini-3.5-flash-lite', sheet)));
  } catch (err) {
    console.error('Exercise import error:', err);
    res.status(isRateLimitError(err) ? 429 : 502).json({
      error: isRateLimitError(err)
        ? 'انتهى الحد المجاني لـ Gemini الآن. انتظر قليلًا ثم أعد المحاولة.'
        : 'تعذّرت قراءة هذه الصفحة. أعد المحاولة.',
    });
  }
});

app.post('/api/exercises/save', (req, res) => {
  const set = isProduction ? null : saveSet(req.body);
  if (!set) {
    res.status(400).json({ error: 'تعذّر حفظ هذا الفصل.' });
    return;
  }
  res.json({ set });
});

app.delete('/api/exercises/:id', (req, res) => {
  res.status(!isProduction && deleteSet(req.params.id) ? 200 : 400).json({});
});

app.use('/exercises', express.static(EXERCISES_DIR));

app.post('/api/progress-agent', async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(503).json({ error: 'مفتاح Gemini غير مضبوط.' });
    return;
  }
  try {
    res.json(await runProgressAgent(getSharedAi(apiKey), 'gemini-3.5-flash-lite', parseStudentFile(req.body)));
  } catch (err) {
    console.error('Progress agent error:', err);
    res.status(502).json({ error: 'تعذّر تحديث الخطة.' });
  }
});

app.post('/api/tutor', async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'مفتاح الخدمة غير مضبوط حاليًا. يُرجى التحقق من إعدادات المفاتيح ثم المحاولة مجددًا.',
      });
      return;
    }

    const body = req.body as {
      messages?: IncomingMessage[];
      lessonContext?: {
        pageRef?: number;
        titleAr?: string;
        titleEn?: string;
        passage?: string;
      };
    };

    const messages = Array.isArray(body?.messages) ? body.messages : [];
    const cleaned = messages
      .filter(
        (m): m is IncomingMessage =>
          Boolean(m) &&
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.text === 'string' &&
          m.text.trim().length > 0
      )
      .slice(-12)
      .map((m) => ({
        role: m.role,
        text: m.text.trim().slice(0, 800),
      }));

    if (cleaned.length === 0 || cleaned[cleaned.length - 1].role !== 'user') {
      res.status(400).json({ error: 'اكتب رسالتك أولًا لنبدأ معًا.' });
      return;
    }

    const ai = getSharedAi(apiKey);
    const agentReq = parseAgentRequest((req.body as { agent?: unknown }).agent);
    const systemInstruction = buildSystemInstruction(agentReq, BOOKLET_SUMMARY, body.lessonContext);

    const history = cleaned.map((msg, i) =>
      msg.role === 'user'
        ? {
            type: 'user_input' as const,
            content: [
              ...(i === cleaned.length - 1 && agentReq.photo
                ? [{ type: 'image' as const, data: agentReq.photo, mime_type: 'image/jpeg' as const }]
                : []),
              { type: 'text' as const, text: msg.text },
            ],
          }
        : { type: 'model_output' as const, content: [{ type: 'text' as const, text: msg.text }] }
    );

    let result: Awaited<ReturnType<typeof runAgent>> = { reply: '', events: [] };
    if (Date.now() >= heliumCooldownUntil) {
      try {
        result = await Promise.race([runAgent(ai, 'gemini-helium', 'low', systemInstruction, history, agentReq), slowLimit(12_000)]);
      } catch (heliumErr) {
        if ([400, 401, 403].includes((heliumErr as { status?: number }).status ?? 0)) throw heliumErr;
        heliumCooldownUntil = Date.now() + 15 * 60 * 1000;
        console.warn('gemini-helium rate limited in /api/tutor; switching to gemini-3.5-flash-lite.');
      }
    }
    if (!result.reply) {
      // نبدأ من جديد بالنموذج البديل حتى لا تُسجَّل نتيجة الأداة مرتين.
      result = await Promise.race([runAgent(ai, 'gemini-3.5-flash-lite', 'minimal', systemInstruction, history, agentReq), slowLimit(40_000)]);
    }
    const replyText = hideTarget(result.reply, agentReq);

    if (!replyText) {
      res.status(502).json({
        error: 'تعذّر الحصول على رد واضح من المعلّم الآن. حاول إرسال سؤالك مرة أخرى.',
      });
      return;
    }

    res.json({ reply: replyText, toolEvents: result.events });
  } catch (err: unknown) {
    console.error('Tutor API error:', err);
    const status = (err as { status?: number })?.status;
    if (status === 429 || isRateLimitError(err)) {
      res.status(429).json({
        error: 'تم استهلاك الحد اليومي المجاني للخدمة مؤقتًا. يمكنك ترقية المفتاح في الإعدادات (Settings > Secrets) أو المحاولة لاحقًا.',
      });
      return;
    }
    if (status === 401 || status === 403 || status === 400) {
      res.status(502).json({
        error: 'تعذّر الاتصال بخدمة المعلّم الذكي. تأكد من صلاحية مفتاح الخدمة في الإعدادات.',
      });
      return;
    }
    res.status(500).json({
      error: 'حدث تعثّر مؤقت أثناء الاتصال بالمعلّم. أعد المحاولة بعد قليل.',
    });
  }
});

app.post('/api/pronunciation/assess', async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'مفتاح الخدمة غير مضبوط حاليًا. يُرجى التحقق من إعدادات المفاتيح ثم المحاولة مجددًا.',
      });
      return;
    }

    const body = req.body as {
      audioBase64?: string;
      mimeType?: string;
      targetText?: string;
      pageRef?: number;
      isExtra?: boolean;
    };

    const audioBase64 = typeof body?.audioBase64 === 'string' ? body.audioBase64.trim() : '';
    const targetText = typeof body?.targetText === 'string' ? body.targetText.trim().slice(0, 220) : '';
    const mimeType = normalizeAudioMimeType(body?.mimeType);
    const pageRef = typeof body?.pageRef === 'number' ? body.pageRef : undefined;
    const isExtra = Boolean(body?.isExtra);

    if (!targetText) {
      res.status(400).json({ error: 'اختر كلمة أو جملة للتدرب عليها أولًا.' });
      return;
    }
    if (!audioBase64 || audioBase64.length < 200) {
      res.status(400).json({ error: 'التسجيل قصير جدًا. جرّب التسجيل لمدة ثانية أو أكثر ثم أرسله.' });
      return;
    }
    if (audioBase64.length > 5_200_000) {
      res.status(413).json({ error: 'حجم التسجيل كبير. سجّل قراءة قصيرة (أقل من 15 ثانية) ثم أعد المحاولة.' });
      return;
    }

    const ai = getSharedAi(apiKey);
    const sourceLabel = isExtra
      ? 'كلمة إضافية من خارج الكتيّب'
      : pageRef
      ? `من كتيّب My World in Words ص ${pageRef}`
      : 'كلمة أو جملة للتدريب';

    // PASS 1 — BLIND acoustic phonetic analysis (NO targetText revealed, zero spelling bias!).
    const blindSchema = {
      type: 'text' as const,
      mime_type: 'application/json' as const,
      schema: {
        type: 'object',
        properties: {
          clearAudio: { type: 'boolean' },
          firstSound: { type: 'string' },
          lastSound: { type: 'string' },
          syllables: { type: 'integer' },
          literalSpelling: { type: 'string' },
          ipa: { type: 'string' },
          hasInitialK: { type: 'boolean' },
          hasInitialW: { type: 'boolean' },
          hasInitialH: { type: 'boolean' },
          hasMedialGH: { type: 'boolean' },
          hasMedialT: { type: 'boolean' },
          hasFinalB: { type: 'boolean' },
          hasTrailingExtraVowel: { type: 'boolean' },
        },
        required: [
          'clearAudio',
          'firstSound',
          'lastSound',
          'syllables',
          'literalSpelling',
          'ipa',
          'hasInitialK',
          'hasInitialW',
          'hasInitialH',
          'hasMedialGH',
          'hasMedialT',
          'hasFinalB',
          'hasTrailingExtraVowel',
        ],
      },
    };

    const blindPrompt = `
You are a strict forensic phonetician listening to a short audio clip of a child speaking English.
You are NOT given any target word. Do NOT guess standard English spelling or auto-correct mispronunciations!
If the clip is silence, static, breathing, or unintelligible noise with no clear speech, set clearAudio=false and leave string fields empty / booleans false / syllables=0.
Otherwise set clearAudio=true and report strictly what is physically audible in the waveform:
- firstSound: exact very first consonant or vowel sound heard (e.g. "k", "kuh", "n", "w", "wuh", "r", "h", "p", "b", "f", "v", "th", "s"). If ANY brief /k/ burst or velar click precedes /n/, you MUST report "k" or "kuh", NOT "n".
- lastSound: exact very last audible sound (e.g. "f", "t", "e", "eh", "m", "b", "n", "z", "s").
- syllables: integer count of spoken syllables (e.g. "naif" = 1, "kuh-naif" = 2, "nai-feh" = 2).
- literalSpelling: write literally the sounds heard in simple letters (e.g. "nife", "knaif", "kuh-naif", "rite", "w-rite", "naimeh").
- ipa: exact narrow IPA transcription enclosed in slashes (e.g. "/naɪf/" vs "/knaɪf/" vs "/kənaɪf/").
- hasInitialK: true if ANY /k/, /g/, /kə/, /kɪ/ onset sound is heard before /n/ or at the start.
- hasInitialW: true if ANY /w/, /wə/, /ʊ/ lip-rounded onset sound is heard before /r/ or /h/ at the start.
- hasInitialH: true if an audible /h/ breathy consonant starts the clip.
- hasMedialGH: true if ANY /g/, /k/, /x/, /ɣ/, or /h/ sound is heard in the middle of the word.
- hasMedialT: true if an audible /t/ stop is heard between /s/ and /ən/ or /n/.
- hasFinalB: true if an audible /b/ sound is heard at the end after /m/.
- hasTrailingExtraVowel: true if ANY extra vowel sound (like "eh", "e", "a", "i", /ə/, /ɛ/, /ɪ/) is voiced after the final consonant (e.g. "nai-feh", "nai-meh", "kai-teh").
`.trim();

    const targetWords = targetText
      .toLowerCase()
      .replace(/[^a-z'\s-]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
    const isSingleWord = targetWords.length === 1;
    const matchedSilentRules = findMatchingSilentLetterRules(targetText);
    const primarySilentMatch = isSingleWord ? matchedSilentRules[0] : undefined;

    // Run Pass 1 (blind acoustic description) AND laser-focused 1-word binary silent-letter check in parallel!
    const [blindRes, binaryCheckText] = await Promise.all([
      ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: [
          {
            type: 'audio' as const,
            data: audioBase64,
            mime_type: mimeType,
          },
          {
            type: 'text' as const,
            text: blindPrompt,
          },
        ],
        generation_config: {
          thinking_level: 'low',
        },
        response_format: blindSchema,
        store: false,
      }),
      primarySilentMatch
        ? ai.interactions
            .create({
              model: 'gemini-3.5-flash-lite',
              input: [
                {
                  type: 'audio' as const,
                  data: audioBase64,
                  mime_type: mimeType,
                },
                {
                  type: 'text' as const,
                  text: primarySilentMatch.rule.binaryQuestion,
                },
              ],
              generation_config: {
                thinking_level: 'low',
              },
              store: false,
            })
            .then((r) => (r.output_text ?? '').trim().toUpperCase())
        : Promise.resolve(''),
    ]);

    const blindRaw = blindRes.output_text?.trim();
    if (!blindRaw) {
      res.status(502).json({
        error: 'تعذّر تحليل الصوت الآن. جرّب إرسال التسجيل مرة أخرى.',
      });
      return;
    }

    const blind = JSON.parse(blindRaw) as BlindAcousticResult;

    if (!blind.clearAudio) {
      res.json({
        clearAudio: false,
        silentLetterVoiced: false,
        heardPhonemes: '',
        score: 0,
        ratingLabel: 'جرّب مجددًا',
        heardText: '',
        feedbackAr: 'لم أسمع جيدًا، أعد التسجيل.',
        tipAr: 'انتظر نصف ثانية بعد الضغط على «سجّل» ثم انطق الكلمة بوضوح.',
        approxLine: '',
        repeatPromptAr: 'جرّب التسجيل مرة أخرى الآن.',
      });
      return;
    }

    // DETERMINISTIC SILENT-LETTER CHECK (combines laser-focused binary acoustic probe + blind IPA check!).
    const binaryCaught = Boolean(primarySilentMatch && /^YES\b/.test(binaryCheckText));
    let detectedSilentReason: string | null = binaryCaught
      ? primarySilentMatch!.rule.binaryReasonAr
      : null;

    if (!detectedSilentReason) {
      for (const match of matchedSilentRules) {
        const reason = match.rule.detectVoiced(blind, isSingleWord);
        if (reason) {
          detectedSilentReason = reason;
          break;
        }
      }
    }

    const displayHeardText =
      binaryCaught && primarySilentMatch
        ? primarySilentMatch.rule.binaryDetectedLabel
        : String(blind.literalSpelling || '');

    // PASS 2 — Pedagogical scoring & gentle Arabic feedback using the LOCKED blind acoustic evidence.
    const coachSchema = {
      type: 'text' as const,
      mime_type: 'application/json' as const,
      schema: {
        type: 'object',
        properties: {
          score: { type: 'integer' },
          ratingLabel: { type: 'string' },
          feedbackAr: { type: 'string' },
          tipAr: { type: 'string' },
          approxLine: { type: 'string' },
          repeatPromptAr: { type: 'string' },
        },
        required: [
          'score',
          'ratingLabel',
          'feedbackAr',
          'tipAr',
          'approxLine',
          'repeatPromptAr',
        ],
      },
    };

    const coachPrompt = `
أنت معلّم إنجليزية صبور لتلميذ في السنة الرابعة ابتدائي (9–10 سنوات).
لقد تم تحليل تسجيل التلميذ الصوتي **بشكل أعمى** (دون معرفة الكلمة المطلوبة مسبقًا) فكانت الأصوات الفعلية التي نطقها التلميذ هي:
- النطق الحرفي المسموع: "${displayHeardText}"
- الرموز الصوتية الفعلية (IPA): "${blind.ipa}"
- أول صوت مسموع: "${blind.firstSound}" | آخر صوت مسموع: "${blind.lastSound}" | عدد المقاطع: ${blind.syllables}

والكلمة أو الجملة المطلوبة من التلميذ هي:
- الهدف: "${targetText}" (${sourceLabel})
${
  primarySilentMatch
    ? `- النطق الصوتي الصحيح للهدف (حيث الحرف الصامت لا يُنطق): ${primarySilentMatch.rule.expectedIpa}`
    : ''
}
${
  detectedSilentReason
    ? `\nتنبيه إلزامي من الفحص الصوتي الحرفي: ${detectedSilentReason}\nيجب أن يكون score بين 1 و 2 فقط و ratingLabel = "انتبه للحرف الصامت".`
    : primarySilentMatch
    ? `\nنتيجة الفحص الصوتي للحرف الصامت: لم يُسمَع أي حرف صامت منطوق! إذا طابق "${blind.ipa}" النطق الصحيح ${primarySilentMatch.rule.expectedIpa} (مثل nife لـ knife أو rite لـ write)، فامنح التلميذ 4 أو 5 وامدحه لأن الحرف الصامت بقي صامتًا فعلًا، ولا تقل له انتبه للحرف الصامت كأنه أخطأ.`
    : ''
}

المطلوب منك إخراج تقييم صادق ولطيف ومختصر وفق هذه القواعد:
1. قارن النطق الفعلي المسموع بالهدف الصوتي الصحيح (تذكّر أن "nife" هو النطق الصحيح لكلمة "knife"، و"rite" هو النطق الصحيح لكلمة "write"). إذا تطابق الصوت الفعلي دون نطق حروف صامتة ودون اختلاف أصوات رئيسية (مثل p/b أو v/f أو th أو حركة قصيرة/طويلة)، امنح 4 أو 5 مع ratingLabel = "نطق ممتاز!" أو "رائع يا بطل".
2. إذا وُجد اختلاف في صوت واحد مهم أو حرف صامت منطوق، امنح 1–2 للحرف الصامت أو 2–3 لاختلاف صوت واحد.
3. لا تستخدم كلمة «خطأ» أبدًا في أي حقل! صحّح بلطف وبتركيز على صوت واحد.
4. في approxLine اكتب في سطر واحد فقط: الكلمة + تقريبها بالعربية بين قوسين مع عبارة «تقريب كتابي فقط» + نصيحة واحدة قصيرة.
5. لا تدّعِ أنك تتذكر جلسات سابقة ولا تطلب معلومات شخصية.
6. اكتب كل شيء بعربية مبسطة ودافئة (سطر أو سطرين لكل حقل).
7. feedbackAr هي الملاحظة الوحيدة التي يراها التلميذ: ملاحظة واحدة فقط عن الوضوح أو المقاطع. إن كان النطق مفهومًا ولو غير مثالي فاقبله. لا تذكر درجة ولا تقل «نطقك خطأ»، بل «استمع مرة أخرى».
`.trim();

    const coachRes = await ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      input: coachPrompt,
      generation_config: {
        thinking_level: 'minimal',
      },
      response_format: coachSchema,
      store: false,
    });

    const coachRaw = coachRes.output_text?.trim();
    if (!coachRaw) {
      res.status(502).json({
        error: 'تعذّر إكمال تقييم النطق الآن. جرّب إرسال التسجيل مرة أخرى.',
      });
      return;
    }

    const coach = JSON.parse(coachRaw) as {
      score: number;
      ratingLabel: string;
      feedbackAr: string;
      tipAr: string;
      approxLine: string;
      repeatPromptAr: string;
    };

    const silentLetterVoiced = Boolean(detectedSilentReason);
    let safeScore = Math.max(1, Math.min(5, Math.round(Number(coach.score) || 1)));
    let ratingLabel = String(coach.ratingLabel || 'بداية جميلة');
    let feedbackAr = String(coach.feedbackAr || '');

    // Enforce deterministic score cap when a silent letter was acoustically detected.
    if (silentLetterVoiced && detectedSilentReason) {
      safeScore = Math.min(safeScore, 2);
      ratingLabel = 'انتبه للحرف الصامت';
      if (!feedbackAr.includes(detectedSilentReason.slice(0, 20))) {
        feedbackAr = detectedSilentReason;
      }
    }

    const detectedIpaMap: Record<string, string> = {
      knife: '/knaɪf/',
      know: '/knoʊ/',
      knee: '/kniː/',
      knock: '/knɒk/',
      write: '/wraɪt/',
      wrong: '/wrɒŋ/',
      who: '/whuː/',
    };

    const heardPhonemes =
      binaryCaught && primarySilentMatch && detectedIpaMap[primarySilentMatch.word]
        ? detectedIpaMap[primarySilentMatch.word]
        : String(blind.ipa || '').trim();

    res.json({
      clearAudio: true,
      silentLetterVoiced,
      heardPhonemes,
      score: safeScore,
      ratingLabel,
      heardText: displayHeardText,
      feedbackAr,
      tipAr: String(coach.tipAr || ''),
      approxLine: String(coach.approxLine || ''),
      repeatPromptAr: String(coach.repeatPromptAr || ''),
    });
  } catch (err: unknown) {
    console.error('Pronunciation assess error:', err);
    const status = (err as { status?: number })?.status;
    if (status === 429 || isRateLimitError(err)) {
      res.status(429).json({
        error: 'تم الوصول إلى الحد اليومي المجاني للطلبات. يُرجى ترقية المفتاح في الإعدادات (Settings > Secrets) أو المحاولة لاحقًا.',
      });
      return;
    }
    if (status === 401 || status === 403 || status === 400) {
      res.status(502).json({
        error: 'تعذّر الاتصال بخدمة تقييم الصوت. تأكد من صلاحية مفتاح الخدمة في الإعدادات.',
      });
      return;
    }
    res.status(500).json({
      error: 'حدث تعثّر مؤقت أثناء تقييم التسجيل الصوتي. أعد المحاولة بعد قليل.',
    });
  }
});

async function startServer() {
  if (isProduction) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    if (!process.env.NO_SYNC) void import('./sync.ts').then((m) => m.startSync());
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
