import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Menu, Star, Volume2, VolumeX, X } from 'lucide-react';
import { NavLink, PUPIL_NAV, TEACHER_LINK } from '../data/navigation';
import { ViewTab } from '../types/lesson';
import { MascotTutor } from './MascotTutor';

interface TopBarProps {
  activeTab: ViewTab;
  onSelectTab: (tab: ViewTab) => void;
  points: number;
  stars: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
}

/** بطاقة قسم: أيقونة ملوّنة، ثم الاسم وما يفعله فيه التلميذ. */
function NavCard({ link, active, onSelect }: { link: NavLink; active: boolean; onSelect: (t: ViewTab) => void }) {
  const { Icon } = link;
  return (
    <button
      type="button"
      aria-current={active ? 'page' : undefined}
      onClick={() => onSelect(link.id)}
      className={`w-full p-2.5 rounded-2xl flex items-center gap-3 text-right cursor-pointer ${
        active ? 'bg-[#E2EFED]' : 'hover:bg-[#F1F3EE]'
      }`}
    >
      <span className={`w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center ${link.look}`}>
        <Icon className="w-6 h-6" aria-hidden="true" />
      </span>
      <span>
        <span className="block text-lg font-bold leading-snug text-[#1B1F1E]">{link.label}</span>
        <span className="block text-base leading-snug text-[#555C5A]">{link.text}</span>
      </span>
    </button>
  );
}

export function TopBar({ activeTab, onSelectTab, points, stars, soundEnabled, onToggleSound }: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [group, setGroup] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const navRef = useRef<HTMLElement>(null);

  // يختفي الشريط عند النزول ليترك المكان للدرس، ويعود عند الصعود.
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) < 8) return;
      setHidden(y > last && y > 120);
      last = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // القوائم تُغلق بـ Escape، أو بالضغط خارجها، أو عند تغيّر حجم الشاشة.
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 64rem)');
    const close = () => {
      setMenuOpen(false);
      setGroup(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    const onDown = (e: PointerEvent) => {
      if (!navRef.current?.contains(e.target as Node)) setGroup(null);
    };
    wide.addEventListener('change', close);
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => {
      wide.removeEventListener('change', close);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
    };
  }, []);

  const select = (tab: ViewTab) => {
    setMenuOpen(false);
    setGroup(null);
    onSelectTab(tab);
  };

  const round =
    'w-11 h-11 rounded-full hover:bg-[#ECEEE9] flex items-center justify-center cursor-pointer shrink-0';
  const item = (on: boolean) =>
    `h-11 px-4 xl:px-5 rounded-full text-lg font-bold whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
      on ? 'bg-[#CBE3DF] text-[#1B4944]' : 'text-[#3B4341] hover:bg-[#ECEEE9]'
    }`;
  const TeacherIcon = TEACHER_LINK.Icon;

  return (
    <header
      onFocus={() => setHidden(false)}
      className={`sticky top-0 z-30 bg-white border-b border-[#E3E6DF] print:hidden transition-transform duration-200 ${
        hidden && !menuOpen && !group ? '-translate-y-full' : ''
      }`}
    >
      <div className="max-w-[1200px] 2xl:max-w-[1440px] mx-auto px-4 sm:px-6 h-16 sm:h-[76px] flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => select('student')}
          className="inline-flex items-center gap-2 text-lg sm:text-xl font-extrabold whitespace-nowrap min-w-0 cursor-pointer"
        >
          <MascotTutor size={52} />
          <span className="truncate">معلّم الإنجليزية</span>
        </button>

        <nav ref={navRef} aria-label="التنقل الرئيسي" className="hidden lg:flex items-center gap-1 xl:gap-2">
          {PUPIL_NAV.map((entry) => {
            if (!('links' in entry)) {
              return (
                <button
                  key={entry.id}
                  type="button"
                  aria-current={activeTab === entry.id ? 'page' : undefined}
                  onClick={() => select(entry.id)}
                  className={item(activeTab === entry.id)}
                >
                  {entry.label}
                </button>
              );
            }
            const open = group === entry.label;
            return (
              <div key={entry.label} className="relative">
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setGroup(open ? null : entry.label)}
                  className={item(open || entry.links.some((l) => l.id === activeTab))}
                >
                  {entry.label}
                  <ChevronDown
                    className={`w-5 h-5 transition-transform ${open ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>
                {open && (
                  <div className="absolute top-full right-0 mt-3 w-80 p-2 bg-white border border-[#E3E6DF] rounded-3xl shadow-[0_18px_40px_-12px_rgba(27,73,68,0.28)] space-y-1">
                    {entry.links.map((l) => (
                      <NavCard key={l.id} link={l} active={activeTab === l.id} onSelect={select} />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => select('progress')}
            aria-label={`نجومي ${stars}، ونقاطي ${points}`}
            title={`${points} XP`}
            className="inline-flex items-center gap-1 h-11 px-3 rounded-full hover:bg-[#ECEEE9] text-lg font-bold cursor-pointer"
          >
            <Star className="w-6 h-6 fill-[#F3A712] text-[#F3A712]" aria-hidden="true" />
            {stars}
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'كتم المؤثرات الصوتية' : 'تشغيل المؤثرات الصوتية'}
            title={soundEnabled ? 'الصوت مُفعّل' : 'الصوت مكتوم'}
            className={`${round} max-[359px]:hidden`}
          >
            {soundEnabled ? (
              <Volume2 className="w-6 h-6 text-[#2D736B]" aria-hidden="true" />
            ) : (
              <VolumeX className="w-6 h-6 text-[#555C5A]" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            aria-current={activeTab === 'report' ? 'page' : undefined}
            onClick={() => select('report')}
            className={`hidden lg:inline-flex h-11 px-4 items-center gap-2 text-base font-bold rounded-full whitespace-nowrap cursor-pointer border-2 border-[#2D736B] ${
              activeTab === 'report' ? 'bg-[#2D736B] text-white' : 'text-[#1B4944] hover:bg-[#E2EFED]'
            }`}
          >
            <TeacherIcon className="w-5 h-5" aria-hidden="true" />
            {TEACHER_LINK.label}
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-controls="site-menu"
            aria-label={menuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            className={`${round} lg:hidden bg-[#ECEEE9]`}
          >
            {menuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          id="site-menu"
          aria-label="القائمة"
          className="lg:hidden absolute inset-x-0 top-full bg-white border-b border-[#E3E6DF] shadow-lg max-h-[calc(100dvh-4rem)] overflow-y-auto"
        >
          <div className="p-4 sm:px-6 sm:columns-2 gap-6">
            {[
              { label: 'أنا', links: PUPIL_NAV.filter((e): e is NavLink => !('links' in e)) },
              ...PUPIL_NAV.filter((e) => 'links' in e),
              { label: 'للأستاذة', links: [TEACHER_LINK] },
            ].map((g) => (
              <section key={g.label} className="break-inside-avoid pb-4">
                <h2 className="px-2.5 pb-1 text-base font-bold text-[#2D736B]">{g.label}</h2>
                {g.links.map((l) => (
                  <NavCard key={l.id} link={l} active={activeTab === l.id} onSelect={select} />
                ))}
              </section>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
