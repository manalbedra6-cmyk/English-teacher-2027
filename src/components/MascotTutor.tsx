import { useRef } from 'react';
import { Volume2 } from 'lucide-react';
import { useGaze } from '../utils/gaze';
import { speakEnglish } from '../utils/speech';

export type MascotMood = 'happy' | 'cheering' | 'thinking' | 'waving';

interface MascotTutorProps {
  mood?: MascotMood;
  size?: number;
  className?: string;
}

/** Friendly cartoon owl/teacher smart tutor mascot tailored for 4AP kids. */
export function MascotTutor({ mood = 'happy', size = 68, className = '' }: MascotTutorProps) {
  const isCheering = mood === 'cheering';
  const isThinking = mood === 'thinking';
  const isWaving = mood === 'waving';
  const ref = useRef<SVGSVGElement>(null);
  useGaze(ref, 5);

  return (
    <svg
      ref={ref}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {/* Soft glow circle behind mascot */}
      <circle cx="50" cy="54" r="42" fill="#E2EFED" />

      {/* Graduation / Tutor cap */}
      <polygon points="50,8 82,20 50,30 18,20" fill="#1B4944" />
      <rect x="34" y="23" width="32" height="8" rx="3" fill="#2D736B" />
      <path d="M78,22 V36" stroke="#F3A712" strokeWidth="3" strokeLinecap="round" />
      <circle cx="78" cy="37" r="3.5" fill="#F3A712" />

      {/* Body */}
      <ellipse cx="50" cy="64" rx="28" ry="27" fill="#2D736B" />
      <ellipse cx="50" cy="70" rx="19" ry="18" fill="#F7F7F2" />

      {/* Little feet */}
      <path d="M38 89 H46 M54 89 H62" stroke="#F3A712" strokeWidth="4.5" strokeLinecap="round" />

      {/* Wings */}
      {isCheering ? (
        <>
          <path
            d="M24 58 C10 46 8 34 15 28 C21 24 27 36 28 50"
            fill="#235C56"
          />
          <path
            d="M76 58 C90 46 92 34 85 28 C79 24 73 36 72 50"
            fill="#235C56"
          />
        </>
      ) : isWaving ? (
        <>
          <ellipse cx="22" cy="64" rx="7" ry="14" transform="rotate(14 22 64)" fill="#235C56" />
          <path
            d="M75 58 C89 48 93 36 86 30 C80 26 73 38 72 52"
            fill="#235C56"
          />
        </>
      ) : (
        <>
          <ellipse cx="22" cy="66" rx="7" ry="14" transform="rotate(16 22 66)" fill="#235C56" />
          <ellipse cx="78" cy="66" rx="7" ry="14" transform="rotate(-16 78 66)" fill="#235C56" />
        </>
      )}

      {/* Eye patches */}
      <circle cx="38" cy="49" r="11" fill="white" />
      <circle cx="62" cy="49" r="11" fill="white" />

      {/* Glasses */}
      <circle cx="38" cy="49" r="11" stroke="#F3A712" strokeWidth="2.8" />
      <circle cx="62" cy="49" r="11" stroke="#F3A712" strokeWidth="2.8" />
      <path d="M49 49 H51" stroke="#F3A712" strokeWidth="2.8" strokeLinecap="round" />

      {/* Eyes */}
      {isCheering ? (
        <>
          <path d="M33 49 Q38 43 43 49" stroke="#1B1F1E" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M57 49 Q62 43 67 49" stroke="#1B1F1E" strokeWidth="2.8" strokeLinecap="round" />
        </>
      ) : (
        <>
          {[38, 62].map((x) => (
            <g key={x} className={isThinking ? undefined : 'pupil'} transform={isThinking ? 'translate(2 -4)' : undefined}>
              <circle cx={x} cy="49" r="5" fill="#1B1F1E" />
              <circle cx={x + 1.8} cy="47" r="1.7" fill="white" />
            </g>
          ))}
          {/* جفنان: يرمشان، ويُغلقان إن توقف التلميذ طويلًا */}
          {[38, 62].map((x) => (
            <circle key={x} className="lid" cx={x} cy="49" r="9.8" fill="#2D736B" />
          ))}
          <g className="zzz" fill="#1B4944" fontWeight="800" aria-hidden="true">
            <text x="80" y="50" fontSize="11">z</text>
            <text x="87" y="41" fontSize="8">z</text>
          </g>
        </>
      )}

      {/* Rosy cheeks */}
      <circle cx="29" cy="58" r="3.5" fill="#F9C7C7" opacity="0.7" />
      <circle cx="71" cy="58" r="3.5" fill="#F9C7C7" opacity="0.7" />

      {/* Beak / friendly smile */}
      <polygon points="50,53 45,60 55,60" fill="#F3A712" />
      {!isThinking && (
        <path
          d="M44 64 Q50 69 56 64"
          stroke="#2D736B"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      )}

      {/* Book badge on belly */}
      <rect x="41" y="70" width="18" height="12" rx="2.5" fill="#FDF2DA" stroke="#F3A712" strokeWidth="1.8" />
      <line x1="50" y1="70" x2="50" y2="82" stroke="#F3A712" strokeWidth="1.6" />

      {/* Sparkles when cheering */}
      {isCheering && (
        <>
          <circle cx="14" cy="18" r="3" fill="#F3A712" />
          <circle cx="88" cy="20" r="2.8" fill="#F3A712" />
          <circle cx="24" cy="12" r="2" fill="#2D736B" />
        </>
      )}
    </svg>
  );
}

interface SpeakButtonProps {
  text: string;
  label?: string;
  slow?: boolean;
  compact?: boolean;
  className?: string;
}

export function SpeakButton({
  text,
  label = 'استمع',
  slow = false,
  compact = false,
  className = '',
}: SpeakButtonProps) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        speakEnglish(text, slow ? 0.72 : 0.92);
      }}
      title={slow ? 'استمع ببطء' : 'استمع للنطق'}
      aria-label={slow ? `استمع ببطء إلى ${text}` : `استمع إلى ${text}`}
      className={`inline-flex items-center justify-center gap-1.5 rounded-full font-semibold transition-colors cursor-pointer whitespace-nowrap ${
        compact
          ? 'px-2.5 py-1.5 text-xs'
          : 'px-3.5 py-2 text-xs sm:text-sm'
      } ${
        slow
          ? 'bg-[#FDF2DA] text-[#7A4F01] hover:bg-[#F9E3AE] border border-[#F3A712]/40'
          : 'bg-[#E2EFED] text-[#1B4944] hover:bg-[#CBE3DF] border border-[#2D736B]/30'
      } ${className}`}
    >
      <Volume2 className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} aria-hidden="true" />
      {label && <span>{label}</span>}
    </button>
  );
}
