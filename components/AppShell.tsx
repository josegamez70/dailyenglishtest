import React, { useEffect, useState } from 'react';
import { drawerCloseReason } from '../menuDrawer';
import { useRetroTheme } from '../retroTheme';
import { AcademyBadge } from './AcademyBadge';
import { PixelIcon } from './PixelIcon';
import { PixelArt } from './PixelArt';

export type ShellItem = 'lesson' | 'grammar' | 'tasks' | 'packs' | 'progress' | 'scoreboard' | 'saved' | 'vocabulary' | 'situations' | 'videoclub' | 'challenge' | 'legends' | 'academy' | 'profile' | 'join';

const baseItems: { id: ShellItem; label: string; labelEs?: string; path: string }[] = [
  { id: 'lesson', label: 'Reading / Listening', path: '/' },
  { id: 'grammar', label: 'Grammar', path: '/grammar' },
  { id: 'vocabulary', label: 'Vocabulary builder', path: '/vocabulary' },
  { id: 'situations', label: 'Real Life Situations', path: '/situations' },
  { id: 'videoclub', label: 'VHS Video Club', path: '/videoclub' },
  { id: 'challenge', label: 'Daily challenge', path: '/daily-challenge' },
  { id: 'scoreboard', label: 'Scoreboard', path: '/scoreboard' },
  { id: 'tasks', label: 'Tasks', path: '/tasks' },
  { id: 'packs', label: 'Task packs', path: '/task-packs' },
  { id: 'progress', label: 'My progress', path: '/progress' },
  { id: 'saved', label: 'Saved lessons', path: '/saved' },
  { id: 'legends', label: 'Retro Legends', path: '/retro-legends' },
  { id: 'profile', label: 'Profile', path: '/profile' },
];

const MENU_ICON: Record<string, string> = {
  lesson: 'reading_listening',
  grammar: 'grammar',
  vocabulary: 'vocabulary_builder',
  situations: 'practice_dialogue',
  challenge: 'daily_challenge',
  tasks: 'tasks',
  packs: 'task_packs',
  progress: 'my_progress',
  scoreboard: 'scoreboard',
  saved: 'saved_lessons',
  legends: 'achievements',
  profile: 'profile',
  academy: 'my_academy',
  help: 'how_it_works',
};

function Wordmark({ variant, iconSize, onHome }: { variant: 'header' | 'side'; iconSize?: number; onHome: () => void }) {
  return (
    <a
      href="/"
      aria-label="Go to home"
      onClick={(event) => {
        event.preventDefault();
        onHome();
      }}
      className={variant === 'header'
        ? 'home-logo retro-wordmark header-brand inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-1 font-fun leading-tight no-underline md:hidden'
        : 'home-logo retro-side-mark menu-title inline-flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-1 font-fun leading-tight no-underline'}
    >
      <PixelArt src="/icons/practice_reading.png" size={iconSize ?? (variant === 'header' ? 26 : 24)} />
      {variant === 'header' ? (
        <span className="header-brand-lines">
          <span className="block text-blue-800 dark:text-blue-300">Daily</span>
          <span className="block text-red-700 dark:text-red-400">English Test</span>
        </span>
      ) : (
        <span>
          <span className="text-blue-800 dark:text-blue-300">Daily </span>
          <span className="text-red-700 dark:text-red-400">English Test</span>
        </span>
      )}
    </a>
  );
}

function VhsTapeMark({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <rect x="2" y="6" width="20" height="12" rx="1.5" fill="#1f2937" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="8" cy="12" r="2.2" fill="none" stroke="#f8fafc" strokeWidth="1.4" />
      <circle cx="16" cy="12" r="2.2" fill="none" stroke="#f8fafc" strokeWidth="1.4" />
      <rect x="7" y="8" width="10" height="1.4" fill="#f8fafc" />
    </svg>
  );
}

function MenuMark() {
  const retro = useRetroTheme();
  if (retro) return <PixelIcon name="menu" size={20} />;
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

function NavLinks({
  active,
  onNavigate,
  onSignOut,
  signingOut,
  email,
  status,
  showAcademy,
  academyName,
  academyRole,
  displayName,
  layout = 'side',
  onHome,
}: {
  active: ShellItem;
  onNavigate: (path: string) => void;
  onSignOut: () => void;
  signingOut: boolean;
  email: string | null;
  status: string | null;
  showAcademy: boolean;
  academyName?: string | null;
  academyRole?: 'owner' | 'student' | null;
  displayName?: string | null;
  layout?: 'side' | 'drawer';
  onHome: () => void;
}) {
  const drawer = layout === 'drawer';
  const icon = drawer ? 34 : 24;
  const profile = baseItems[baseItems.length - 1];
  const items = showAcademy
    ? [
      ...baseItems.slice(0, -1),
      { id: 'academy' as const, label: 'My academy', path: '/academy', labelEs: undefined },
      profile,
    ]
    : baseItems;
  return (
    <div className={drawer ? 'menu-panel flex min-h-full flex-col' : 'flex min-h-full flex-col'}>
      <div className={drawer ? 'menu-head' : 'px-4 pt-4'}>
        <Wordmark variant="side" iconSize={icon} onHome={onHome} />
        {email && (
          <p
            className={drawer
              ? 'menu-email mt-3 font-semibold text-slate-900 dark:text-slate-50'
              : 'mt-3 truncate text-sm font-semibold text-slate-900 dark:text-slate-50'}
            title={drawer ? email : undefined}
          >{email}</p>
        )}
        {academyName != null ? (
          <div className={drawer ? 'menu-badge mt-3' : 'mt-3'}>
            <AcademyBadge name={academyName} displayName={displayName} email={email} compact role={academyRole === 'student' ? 'student' : 'owner'} person={academyRole === 'student'} />
          </div>
        ) : status ? (
          <p className={drawer ? 'menu-status mt-2 font-medium text-slate-700 dark:text-slate-200' : 'mt-1 text-sm font-medium text-slate-700 dark:text-slate-200'}>{status}</p>
        ) : null}
      </div>
      <nav className={drawer ? 'menu-nav mt-3 flex flex-col' : 'mt-4 flex flex-col gap-1 px-2'} aria-label="App">
        {items.map((item) => {
          const selected = item.id === active;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={selected ? 'page' : undefined}
              onClick={() => onNavigate(item.path)}
              className={drawer
                ? `menu-item${selected ? ' menu-item-on' : ''}`
                : selected
                  ? 'inline-flex min-h-11 w-full items-center gap-2 rounded-lg bg-blue-700 px-3 py-3 text-left text-base font-bold text-white'
                  : 'inline-flex min-h-11 w-full items-center gap-2 rounded-lg px-3 py-3 text-left text-base font-semibold text-slate-900 hover:bg-slate-100 dark:text-slate-50 dark:hover:bg-slate-700'}
            >
              {item.id === 'videoclub'
                ? <VhsTapeMark size={icon} />
                : <PixelArt src={`/icons/${MENU_ICON[item.id] ?? 'profile'}.png`} size={icon} />}
              <span className="menu-label">{item.label}{item.labelEs ? <span className="mt-0.5 block text-sm font-normal">{item.labelEs}</span> : null}</span>
            </button>
          );
        })}
        {!showAcademy && academyRole !== 'student' && (
          <button
            type="button"
            onClick={() => onNavigate('/academy-sign-in')}
            className={drawer
              ? 'menu-item'
              : 'inline-flex min-h-11 w-full items-center gap-2 rounded-lg px-3 py-3 text-left text-base font-semibold text-slate-900 hover:bg-slate-100 dark:text-slate-50 dark:hover:bg-slate-700'}
          >
            <PixelArt src="/icons/my_academy.png" size={icon} />
            <span className="menu-label">Academy owners</span>
          </button>
        )}
      </nav>
      <div className={drawer ? 'menu-foot mt-auto border-t border-slate-300 dark:border-slate-600' : 'mt-auto border-t border-slate-300 px-4 py-4 dark:border-slate-600'}>
        <p className={drawer ? 'menu-foot-title' : 'text-sm font-semibold text-slate-700 dark:text-slate-200'}>Help / Legal</p>
        <div className={drawer ? 'flex flex-col' : 'mt-2 flex flex-col gap-1 text-sm'}>
          <a href={showAcademy ? '/help' : '/learn'} className={drawer ? 'menu-link' : 'inline-flex min-h-11 items-center gap-2 underline'}><PixelArt src="/icons/how_it_works.png" size={icon} />How it works</a>
          <a href="/legal" className={drawer ? 'menu-link' : 'inline-flex min-h-11 items-center gap-2 underline'}><PixelArt src="/icons/legal.png" size={icon} />Legal Notice</a>
          <a href="/privacy" className={drawer ? 'menu-link' : 'inline-flex min-h-11 items-center gap-2 underline'}><PixelArt src="/icons/privacy.png" size={icon} />Privacy</a>
          <a href="/terms" className={drawer ? 'menu-link' : 'inline-flex min-h-11 items-center gap-2 underline'}><PixelArt src="/icons/terms.png" size={icon} />Terms</a>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          disabled={signingOut}
          aria-busy={signingOut}
          className={drawer
            ? 'menu-item menu-signout'
            : 'mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg border-2 border-slate-900 px-3 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-100 dark:text-white dark:hover:bg-slate-700'}
        >
          <PixelArt src="/icons/sign_out.png" size={icon} />
          <span className="menu-label">{signingOut ? 'Signing out...' : 'Sign out'}</span>
        </button>
      </div>
    </div>
  );
}

export function AppShell({
  active,
  onNavigate,
  onSignOut,
  email,
  status,
  showAcademy,
  academyName,
  academyRole,
  displayName,
  children,
  menuOpen = false,
}: {
  active: ShellItem;
  onNavigate: (path: string) => void;
  onSignOut: () => void | Promise<void>;
  email: string | null;
  status: string | null;
  showAcademy: boolean;
  /** Set when this person belongs to an academy. Empty still shows a short Academy badge. */
  academyName?: string | null;
  academyRole?: 'owner' | 'student' | null;
  displayName?: string | null;
  children: React.ReactNode;
  /** Screenshot hook. The live menu still opens from the header button. */
  menuOpen?: boolean;
}) {
  const [open, setOpen] = useState(Boolean(menuOpen));
  const [signingOut, setSigningOut] = useState(false);
  const retro = useRetroTheme();
  const headerBadge = academyName != null
    ? <AcademyBadge name={academyName} displayName={displayName} email={email} compact fitWidth role={academyRole === 'student' ? 'student' : 'owner'} person={academyRole === 'student'} />
    : email
      ? <AcademyBadge name="" displayName={displayName} email={email} compact fitWidth individual onPress={() => onNavigate('/profile')} />
      : null;
  const go = (path: string) => {
    setOpen(false);
    onNavigate(path);
  };
  const leave = () => {
    if (signingOut) return;
    setSigningOut(true);
    void Promise.resolve(onSignOut()).finally(() => setSigningOut(false));
  };

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (drawerCloseReason({ key: event.key, outside: false })) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-900 dark:text-slate-50 md:pl-64">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col overflow-y-auto overscroll-contain border-r border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-800 md:flex">
        <NavLinks active={active} onNavigate={go} onHome={() => go('/')} onSignOut={leave} signingOut={signingOut} email={email} status={status} showAcademy={showAcademy} academyName={academyName} academyRole={academyRole} displayName={displayName} />
      </aside>
      <div className="flex min-h-screen flex-col">
        <div className="sticky top-0 z-20 flex flex-col gap-1 border-b border-slate-300 bg-slate-100 px-3 py-2 dark:border-slate-600 dark:bg-slate-900 md:hidden">
          <div className="header-row flex min-w-0 items-center gap-1.5">
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setOpen(true)}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border-2 border-slate-900 dark:border-slate-100 md:hidden"
            >
              <MenuMark />
            </button>
            <Wordmark variant="header" onHome={() => onNavigate('/')} />
            {headerBadge && <div className="header-badge">{headerBadge}</div>}
          </div>
        </div>
        <div className="flex flex-1 flex-col px-3 py-4 sm:px-5">{children}</div>
      </div>
      {open && (
        <div className="fixed inset-0 z-40 overflow-hidden md:hidden">
          <button
            type="button"
            aria-label="Close menu"
            data-press="off"
            className="menu-backdrop absolute inset-0 bg-slate-900/50"
            onClick={() => {
              if (drawerCloseReason({ outside: true })) setOpen(false);
            }}
          />
          {/* The page behind stays put. Touch scrolling stays on this panel, not on the body. */}
          <aside className="menu-drawer absolute left-0 top-0 bg-white shadow-xl dark:bg-slate-800">
            <NavLinks layout="drawer" active={active} onNavigate={go} onHome={() => go('/')} onSignOut={leave} signingOut={signingOut} email={email} status={status} showAcademy={showAcademy} academyName={academyName} academyRole={academyRole} displayName={displayName} />
          </aside>
        </div>
      )}
    </div>
  );
}
