import { useEffect, useRef, useState } from 'react';
import {
  Loader2,
  Mic,
  RotateCcw,
  Send,
  ShieldCheck,
  Square,
} from 'lucide-react';
import { PronunciationAssessment } from '../types/lesson';

interface VoicePronunciationRecorderProps {
  targetText: string;
  pageRef?: number;
  isExtra?: boolean;
  onAssessed?: (targetText: string, assessment: PronunciationAssessment) => void;
  titleAr?: string;
}

const MAX_RECORD_SECONDS = 15;

function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type));
}

function formatSeconds(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `00:${s < 10 ? `0${s}` : s}`;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('read_failed'));
    reader.readAsDataURL(blob);
  });
}

function writeAscii(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i += 1) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

async function encodeBlobToWav16k(blob: Blob): Promise<{ blob: Blob; mimeType: string }> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    return { blob, mimeType: blob.type || 'audio/webm' };
  }

  const audioCtx = new AudioCtx();
  try {
    const arrayBuffer = await blob.arrayBuffer();
    const decoded = await audioCtx.decodeAudioData(arrayBuffer);

    const targetRate = 16000;
    const duration = decoded.duration;
    const offlineLength = Math.max(1, Math.ceil(duration * targetRate));
    const offline = new OfflineAudioContext(1, offlineLength, targetRate);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start(0);
    const rendered = await offline.startRendering();
    const samples = rendered.getChannelData(0);

    // Peak-normalize gently so quiet child recordings stay crisp for acoustic onset detection.
    let peak = 0;
    for (let i = 0; i < samples.length; i += 1) {
      const abs = Math.abs(samples[i]);
      if (abs > peak) peak = abs;
    }
    const gain = peak > 0.01 && peak < 0.7 ? Math.min(4, 0.8 / peak) : 1;

    const buffer = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(buffer);
    writeAscii(view, 0, 'RIFF');
    view.setUint32(4, 36 + samples.length * 2, true);
    writeAscii(view, 8, 'WAVE');
    writeAscii(view, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, targetRate, true);
    view.setUint32(28, targetRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeAscii(view, 36, 'data');
    view.setUint32(40, samples.length * 2, true);

    let offset = 44;
    for (let i = 0; i < samples.length; i += 1) {
      const s = Math.max(-1, Math.min(1, samples[i] * gain));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }

    return { blob: new Blob([buffer], { type: 'audio/wav' }), mimeType: 'audio/wav' };
  } catch {
    return { blob, mimeType: blob.type || 'audio/webm' };
  } finally {
    void audioCtx.close().catch(() => undefined);
  }
}

export function VoicePronunciationRecorder({
  targetText,
  pageRef,
  isExtra = false,
  onAssessed,
  titleAr = 'سجّل صوتك ليسمعك المعلّم',
}: VoicePronunciationRecorderProps) {
  const [phase, setPhase] = useState<'idle' | 'recording' | 'ready' | 'analyzing'>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [recordedMime, setRecordedMime] = useState<string>('audio/webm');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [assessment, setAssessment] = useState<PronunciationAssessment | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const stopStreamTracks = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  const revokeUrl = () => {
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
  };

  const resetAll = () => {
    clearTimer();
    stopStreamTracks();
    revokeUrl();
    setPhase('idle');
    setElapsedSec(0);
    setAudioUrl(null);
    setAudioBlob(null);
    setErrorMsg('');
    setAssessment(null);
  };

  useEffect(() => {
    resetAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetText]);

  useEffect(() => {
    return () => {
      clearTimer();
      stopStreamTracks();
      revokeUrl();
    };
  }, []);

  const stopRecording = () => {
    clearTimer();
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    }
  };

  const startRecording = async () => {
    setErrorMsg('');
    setAssessment(null);
    revokeUrl();
    setAudioUrl(null);
    setAudioBlob(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setErrorMsg('متصفحك الحالي لا يدعم تسجيل الصوت. جرّب استخدام متصفح حديث مثل Chrome أو Safari.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const preferredMime = pickMimeType();
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      const finalMime = recorder.mimeType || preferredMime || 'audio/webm';
      setRecordedMime(finalMime);
      chunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        clearTimer();
        stopStreamTracks();
        const blob = new Blob(chunksRef.current, { type: finalMime });
        if (blob.size < 250) {
          setPhase('idle');
          setErrorMsg('التسجيل كان قصيرًا جدًا. اضغط على «سجّل» ثم انطق الكلمة بوضوح.');
          return;
        }
        const url = URL.createObjectURL(blob);
        audioUrlRef.current = url;
        setAudioBlob(blob);
        setAudioUrl(url);
        setPhase('ready');
      };

      recorder.onerror = () => {
        clearTimer();
        stopStreamTracks();
        setPhase('idle');
        setErrorMsg('حدث تعثّر أثناء تسجيل الصوت. تأكد من عمل الميكروفون ثم أعد المحاولة.');
      };

      recorder.start();
      setElapsedSec(0);
      setPhase('recording');

      let seconds = 0;
      timerRef.current = window.setInterval(() => {
        seconds += 1;
        setElapsedSec(seconds);
        if (seconds >= MAX_RECORD_SECONDS) {
          stopRecording();
        }
      }, 1000);
    } catch {
      stopStreamTracks();
      setPhase('idle');
      setErrorMsg(
        'لم نتمكن من فتح الميكروفون. اسمح للموقع باستخدام الميكروفون من شريط المتصفح ثم جرّب مرة أخرى.'
      );
    }
  };

  const handleAssess = async () => {
    if (!audioBlob || !targetText.trim()) return;
    setPhase('analyzing');
    setErrorMsg('');

    try {
      const normalized = await encodeBlobToWav16k(audioBlob);
      const audioBase64 = await blobToBase64(normalized.blob);
      const response = await fetch('/api/pronunciation/assess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64,
          mimeType: normalized.mimeType || recordedMime,
          targetText: targetText.trim(),
          pageRef,
          isExtra,
        }),
      });

      const data = (await response.json()) as PronunciationAssessment & { error?: string };
      if (!response.ok || data.error) {
        setPhase('ready');
        setErrorMsg(
          data.error ?? 'تعذّر تقييم التسجيل الصوتي الآن. حاول الإرسال مرة أخرى.'
        );
        return;
      }

      setAssessment(data);
      setPhase('ready');
      onAssessed?.(targetText, data);
    } catch {
      setPhase('ready');
      setErrorMsg('تعذّر الاتصال بالخادم لإرسال التسجيل. تحقّق من الاتصال وأعد المحاولة.');
    }
  };

  const ratingStyle =
    !assessment || !assessment.clearAudio || assessment.silentLetterVoiced
      ? 'bg-[#FDF2DA] border-[#F3A712]/50 text-[#7A4F01]'
      : assessment.score >= 4
      ? 'bg-[#E2EFED] border-[#2D736B]/40 text-[#1B4944]'
      : 'bg-[#F7F7F2] border-[#E3E6DF] text-[#1B1F1E]';

  return (
    <div className="bg-[#ECEEE9] rounded-2xl p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <p className="text-xl font-bold text-[#1B1F1E]">{titleAr}</p>
          <p className="text-xs text-[#555C5A]">
            انطق الكلمة أو الجملة:{' '}
            <span className="font-en font-semibold text-[#1B1F1E]">{targetText}</span>
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-[#555C5A]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#2D736B] shrink-0" aria-hidden="true" />
          <span>التسجيل لا يُحفظ على الخادم</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {phase === 'idle' && (
          <button
            type="button"
            onClick={() => void startRecording()}
            className="inline-flex items-center gap-2 min-h-14 px-6 py-3 text-lg font-bold text-white bg-[#2D736B] hover:bg-[#235C56] rounded-full transition-colors cursor-pointer whitespace-nowrap"
          >
            <Mic className="w-4 h-4" aria-hidden="true" />
            <span>سجّل</span>
          </button>
        )}

        {phase === 'recording' && (
          <>
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex items-center gap-2 min-h-14 px-6 py-3 text-lg font-bold text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded-full transition-colors cursor-pointer whitespace-nowrap"
            >
              <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              <span>إيقاف التسجيل</span>
            </button>
            <span className="text-xs font-mono-num text-[#B91C1C] font-medium">
              جاري التسجيل · {formatSeconds(elapsedSec)} / {formatSeconds(MAX_RECORD_SECONDS)}
            </span>
          </>
        )}

        {(phase === 'ready' || phase === 'analyzing') && (
          <>
            <button
              type="button"
              onClick={() => void handleAssess()}
              disabled={phase === 'analyzing' || !audioBlob}
              className="inline-flex items-center gap-2 min-h-14 px-6 py-3 text-lg font-bold text-[#1B1F1E] bg-[#F3A712] hover:bg-[#D9910A] rounded-full transition-colors disabled:opacity-55 cursor-pointer whitespace-nowrap"
            >
              {phase === 'analyzing' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>المعلّم يستمع…</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>أرسل إلى المعلّم</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => void startRecording()}
              disabled={phase === 'analyzing'}
              className="inline-flex items-center gap-1.5 min-h-14 px-5 py-3 text-lg font-medium text-[#1B1F1E] bg-white hover:bg-[#F7F7F2] border border-[#E3E6DF] rounded-full transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>إعادة التسجيل</span>
            </button>
          </>
        )}
      </div>

      {audioUrl && phase !== 'recording' && (
        <div className="pt-1">
          <audio
            controls
            src={audioUrl}
            aria-label="استمع إلى تسجيلك"
            className="w-full h-10"
          />
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="text-lg text-[#7A4F01] bg-[#FDF2DA] border border-[#F3A712]/40 rounded-xl px-3.5 py-2.5 leading-relaxed"
        >
          {errorMsg}
        </div>
      )}

      {assessment && (
        <p role="status" className={`rounded-2xl border p-4 text-lg leading-9 ${ratingStyle}`}>
          {assessment.feedbackAr || 'استمع مرة أخرى ثم أعد المحاولة.'}
        </p>
      )}
    </div>
  );
}
