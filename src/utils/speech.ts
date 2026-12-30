/** Safe English Text-to-Speech helper using the browser Web Speech API. */

export function isSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.speechSynthesis !== 'undefined' &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

export function stopSpeaking() {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore
  }
}

function pickEnglishVoice(): SpeechSynthesisVoice | null {
  if (!isSpeechSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  return (
    voices.find((v) => v.lang.toLowerCase() === 'en-gb') ??
    voices.find((v) => v.lang.toLowerCase() === 'en-us') ??
    voices.find((v) => v.lang.toLowerCase().startsWith('en-')) ??
    null
  );
}

export function speakEnglish(text: string, rate: 0.6 | 0.72 | 0.92 | 1 = 0.92): boolean {
  if (!isSpeechSupported()) return false;
  const clean = text.trim();
  if (!clean) return false;

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(clean);
    const voice = pickEnglishVoice();
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    } else {
      utterance.lang = 'en-GB';
    }
    utterance.rate = rate;
    utterance.pitch = 1.05;
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

/** يقرأ الجملة بطيئًا ثم بسرعة عادية. */
export function speakSlowThenNormal(text: string, onEnd?: () => void): boolean {
  if (!speakEnglish(text, 0.6)) return false;
  const again = new SpeechSynthesisUtterance(text.trim());
  const voice = pickEnglishVoice();
  if (voice) again.voice = voice;
  again.lang = voice?.lang ?? 'en-GB';
  again.rate = 0.95;
  again.onend = () => onEnd?.();
  again.onerror = () => onEnd?.();
  window.speechSynthesis.speak(again);
  return true;
}

export const hasArabicVoice = (): boolean =>
  isSpeechSupported() && window.speechSynthesis.getVoices().some((v) => v.lang.toLowerCase().startsWith('ar'));

/** يقرأ رد المعلّمة: العربية بصوت عربي والإنجليزية بصوت إنجليزي. بلا صوت عربي يقرأ الإنجليزية فقط. */
export function speakReply(text: string): void {
  if (!isSpeechSupported()) return;
  stopSpeaking();
  const arabic = window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith('ar'));
  const english = pickEnglishVoice();
  for (const part of text.replace(/[*«»"“”()]/g, ' ').match(/[A-Za-z][A-Za-z0-9' ,.!?-]*|[^A-Za-z]+/g) ?? []) {
    const isEn = /^[A-Za-z]/.test(part);
    if (!/[\p{L}\p{N}]/u.test(part) || (!isEn && !arabic)) continue;
    const u = new SpeechSynthesisUtterance(part.trim());
    u.voice = isEn ? english : arabic ?? null;
    u.lang = isEn ? english?.lang ?? 'en-GB' : arabic?.lang ?? 'ar';
    u.rate = isEn ? 0.8 : 0.95;
    u.pitch = 1.1;
    window.speechSynthesis.speak(u);
  }
}
