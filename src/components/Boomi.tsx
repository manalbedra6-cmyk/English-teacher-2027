import { useRef } from 'react';
import { useGaze } from '../utils/gaze';

/** بومي: فرخ بومة صغير يتعلّم من التلميذ. */
export function Boomi({ happy }: { happy: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  useGaze(ref, 8);
  return (
    <svg ref={ref} viewBox="0 0 120 120" aria-hidden="true" className="w-28 h-28 sm:w-36 sm:h-36 shrink-0">
      <path d="M28 34 22 12l20 12M92 34l6-22-20 12" fill="#D9910A" />
      <ellipse cx="60" cy="66" rx="42" ry="44" fill="#F3A712" />
      <ellipse cx="60" cy="82" rx="26" ry="24" fill="#FDF2DA" />
      <circle cx="43" cy="52" r="17" fill="#fff" />
      <circle cx="77" cy="52" r="17" fill="#fff" />
      {happy ? (
        <path d="M33 54q10-13 20 0M67 54q10-13 20 0" stroke="#1B1F1E" strokeWidth="5" fill="none" strokeLinecap="round" />
      ) : (
        <>
          {[43, 77].map((x) => (
            <g key={x} className="pupil">
              <circle cx={x} cy="52" r="7.5" fill="#1B1F1E" />
              <circle cx={x + 2.5} cy="49" r="2.4" fill="#fff" />
            </g>
          ))}
          {[43, 77].map((x) => (
            <circle key={x} className="lid" cx={x} cy="52" r="17" fill="#D9910A" />
          ))}
          <path d="M32 31q10-7 20-2M88 31q-10-7-20-2" stroke="#1B1F1E" strokeWidth="4" fill="none" strokeLinecap="round" />
        </>
      )}
      <path d="M53 66h14l-7 11z" fill="#B45309" />
      <path d="M44 110v7M52 110v7M68 110v7M76 110v7" stroke="#B45309" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}
