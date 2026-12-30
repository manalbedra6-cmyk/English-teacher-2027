/** Decorative hand-drawn SVG accents echoing the warm classroom editorial motif. */

export function BrandMark() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M9 5.5C5 8.8 4.5 16.5 9.2 21.2C10.5 22.5 12.2 23.3 13.8 23.5"
        stroke="#2D736B"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M19 5.5C23 8.8 23.5 16.5 18.8 21.2C17.5 22.5 15.8 23.3 14.2 23.5"
        stroke="#F3A712"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function AmberUnderline({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 260 22"
      fill="none"
      aria-hidden="true"
      preserveAspectRatio="none"
      className={`pointer-events-none select-none ${className}`}
    >
      <path
        d="M4 15.5C68 5.5 168 3.5 256 12.5"
        stroke="#F3A712"
        strokeWidth="6.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function AmberBurst({ className = '' }: { className?: string }) {
  return (
    <svg
      width="62"
      height="56"
      viewBox="0 0 62 56"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    >
      <path d="M12 44L4 22" stroke="#F3A712" strokeWidth="5.5" strokeLinecap="round" />
      <path d="M31 38L34 8" stroke="#F3A712" strokeWidth="5.5" strokeLinecap="round" />
      <path d="M47 45L58 31" stroke="#F3A712" strokeWidth="5.5" strokeLinecap="round" />
    </svg>
  );
}

export function TealSwirl({ className = '' }: { className?: string }) {
  return (
    <svg
      width="92"
      height="54"
      viewBox="0 0 92 54"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    >
      <path
        d="M84 11C69 34 45 45 31 31C23 23 30 10 40 16C48 21 38 40 12 42"
        stroke="#2D736B"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M19 34L9 42L21 48"
        stroke="#2D736B"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TealStarburst({ className = '' }: { className?: string }) {
  return (
    <svg
      width="34"
      height="34"
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    >
      <path d="M18 3V33" stroke="#2D736B" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M3 18H33" stroke="#2D736B" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M7.5 7.5L28.5 28.5" stroke="#2D736B" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M28.5 7.5L7.5 28.5" stroke="#2D736B" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function ChalkDoodles({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 320 220"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    >
      <path
        d="M36 150C54 132 76 130 92 146C106 132 128 134 142 152V196C124 184 104 186 92 198C74 184 54 184 36 196V150Z"
        stroke="white"
        strokeOpacity="0.28"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M92 146V198" stroke="white" strokeOpacity="0.28" strokeWidth="2" />
      <path
        d="M210 56L266 28L252 84L234 66L210 56Z"
        stroke="white"
        strokeOpacity="0.25"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M234 66L266 28"
        stroke="white"
        strokeOpacity="0.25"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="182" cy="48" r="14" stroke="white" strokeOpacity="0.2" strokeWidth="2" />
      <path
        d="M174 48L180 54L191 41"
        stroke="white"
        strokeOpacity="0.2"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M24 62L64 36M32 78L72 52"
        stroke="white"
        strokeOpacity="0.16"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <rect
        x="236"
        y="148"
        width="56"
        height="40"
        rx="6"
        stroke="white"
        strokeOpacity="0.22"
        strokeWidth="2"
      />
      <path
        d="M246 164H282M246 174H270"
        stroke="white"
        strokeOpacity="0.22"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
