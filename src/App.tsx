import { useState, useEffect, lazy, Suspense, useCallback } from 'react';
import {
  Layers, BookOpen, GraduationCap, Brain, HelpCircle,
  FileText, Globe, Sun, Moon, Search, Menu, X, RotateCcw,
} from 'lucide-react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';

import { Subject } from './types';
import { initAuth, googleSignIn, logout, resolveRedirectSignIn } from './auth';
import TattvaLogo from './components/ui/TattvaLogo';
import BookSplash from './components/ui/BookSplash';
import BackgroundPaths from './components/ui/BackgroundPaths';
import CommandPalette, { type TabId } from './components/ui/CommandPalette';

const CoverageTracker = lazy(() => import('./components/CoverageTracker'));
const NotesEngine = lazy(() => import('./components/NotesEngine'));
const PYQManager = lazy(() => import('./components/PYQManager'));
const FlashcardsReview = lazy(() => import('./components/FlashcardsReview'));
const DoubtSolver = lazy(() => import('./components/DoubtSolver'));
const FormulaSheet = lazy(() => import('./components/FormulaSheet'));
const WorkspaceHub = lazy(() => import('./components/WorkspaceHub'));

interface NavItem {
  id: TabId;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}

const CORE_NAV: NavItem[] = [
  { id: 'coverage', label: 'Syllabus Coverage', subtitle: 'Ingestion, taxonomy & calibrated completeness', icon: Layers },
  { id: 'notes', label: 'Grounded Notes', subtitle: 'Citation-verified study notes & visual flows', icon: BookOpen },
  { id: 'pyqs', label: 'PYQ Exam Paper', subtitle: 'Historical questions & exact-mark paper assembly', icon: GraduationCap },
  { id: 'flashcards', label: 'Spaced Repetition', subtitle: 'SuperMemo-2 active recall studio', icon: Brain },
  { id: 'doubt', label: 'Socratic Q&A', subtitle: 'Textbook-bounded dialogue with page references', icon: HelpCircle },
  { id: 'formulas', label: 'Formula Sheet', subtitle: 'Extracted equations, models & algorithms', icon: FileText },
];

const INTEGRATION_NAV: NavItem[] = [
  { id: 'workspace', label: 'Google Workspace', subtitle: 'Drive Picker & Classroom syllabus sync', icon: Globe },
];

const ALL_NAV = [...CORE_NAV, ...INTEGRATION_NAV];

export default function App() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('coverage');
  const [authError, setAuthError] = useState<string | null>(null);

  const [showSplash, setShowSplash] = useState(true);
  const [splashKey, setSplashKey] = useState(0);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('theme') as 'dark' | 'light') || 'dark';
    }
    return 'dark';
  });

  useEffect(() => {
    if (theme === 'light') {
      document.documentElement.classList.add('light');
    } else {
      document.documentElement.classList.remove('light');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const [user, setUser] = useState<any>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);

  useEffect(() => {
    fetchSubjects();

    let active = true;
    let unsubscribeAuth: (() => void) | null = null;

    const registerAuthListener = () => {
      if (unsubscribeAuth) return;
      unsubscribeAuth = initAuth(
        (currentUser, token) => {
          if (active) {
            setUser(currentUser);
            setAccessToken(token);
          }
        },
        () => {
          if (active) {
            setUser(null);
            setAccessToken(null);
          }
        }
      );
    };

    resolveRedirectSignIn()
      .then((result) => {
        if (!active) return;
        if (result) {
          setUser(result.user);
          setAccessToken(result.accessToken);
        }
        registerAuthListener();
      })
      .catch((err) => {
        console.error('Failed to resolve redirect sign-in:', err);
        if (active) registerAuthListener();
      });

    return () => {
      active = false;
      if (unsubscribeAuth) unsubscribeAuth();
    };
  }, []);

  // Global Cmd/Ctrl + K command palette shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const fetchSubjects = async () => {
    try {
      const res = await fetch('/api/subjects');
      const data = await res.json();
      setSubjects(data);
      if (data.length > 0 && !selectedSubject) {
        setSelectedSubject(data[0]);
      }
    } catch (e) {
      console.error('Failed to fetch subjects:', e);
    }
  };

  const handleLogin = async () => {
    try {
      setAuthError(null);
      await googleSignIn();
    } catch (err: any) {
      console.error('[Auth] Login failed:', err);
      setUser(null);
      setAccessToken(null);
      const code = err?.code || err?.message || '';
      let msg = 'Google sign-in failed. Please try again.';
      if (code.includes('popup-closed') || code.includes('cancelled')) {
        msg = 'Sign-in cancelled. Local mode remains fully active.';
      } else if (code.includes('unauthorized-domain') || code.includes('400')) {
        msg = 'Domain not authorized in Firebase Auth settings.';
      } else if (code.includes('user-cancelled') || code.includes('admin-restricted')) {
        msg = 'Google OAuth blocked sign-in. Publish OAuth app or add test user.';
      }
      setAuthError(msg);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      setUser(null);
      setAccessToken(null);
    } catch (err) {
      console.error('Logout failed:', err);
    }
  };

  const handleReplaySplash = useCallback(() => {
    setSplashKey((k) => k + 1);
    setShowSplash(true);
  }, []);

  const handleSplashDone = useCallback(() => {
    setShowSplash(false);
  }, []);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const handleSelectTab = useCallback((tab: TabId) => {
    setActiveTab(tab);
    setMobileNavOpen(false);
  }, []);

  const currentNav = ALL_NAV.find((n) => n.id === activeTab) || CORE_NAV[0];

  const renderNavButton = (item: NavItem) => {
    const Icon = item.icon;
    const isActive = activeTab === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handleSelectTab(item.id)}
        className={`group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] transition-colors cursor-pointer ${
          isActive ? 'text-ink font-medium' : 'text-ink-muted hover:text-ink-secondary'
        }`}
      >
        {isActive && (
          <motion.span
            layoutId="nav-active-pill"
            transition={{ type: 'spring', stiffness: 420, damping: 36 }}
            className="absolute inset-0 rounded-xl"
            style={{
              backgroundColor: 'var(--surface-hover)',
              border: '1px solid var(--border-strong)',
            }}
          />
        )}
        {isActive && (
          <motion.span
            layoutId="nav-active-bar"
            transition={{ type: 'spring', stiffness: 420, damping: 36 }}
            className="absolute left-0 top-2.5 bottom-2.5 w-[2px] rounded-full"
            style={{ backgroundColor: 'var(--accent)' }}
          />
        )}
        <Icon
          className={`relative z-10 h-4 w-4 shrink-0 transition-colors ${
            isActive ? 'text-accent' : 'text-ink-subtle group-hover:text-ink-muted'
          }`}
        />
        <span className="relative z-10 truncate">{item.label}</span>
      </button>
    );
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-5">
      <div className="space-y-8">
        {/* Brand mark — click to replay opening book splash */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={handleReplaySplash}
            className="group flex items-center gap-3 text-left cursor-pointer"
            title="Replay opening book animation"
          >
            <span
              className="flex h-9 w-9 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-105"
              style={{
                backgroundColor: 'var(--accent-soft)',
                border: '1px solid var(--accent-border)',
                color: 'var(--accent)',
              }}
            >
              <TattvaLogo size={24} />
            </span>
            <div className="leading-none">
              <span className="block font-serif text-[21px] font-semibold tracking-[0.22em] text-ink">
                TATTVA
              </span>
              <span className="mt-1 block font-mono text-[9px] uppercase tracking-[0.2em] text-ink-subtle">
                Study Codex
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="rounded-lg p-1.5 text-ink-muted hover:text-ink lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation groups */}
        <nav className="space-y-6" aria-label="Workspace modules">
          <div className="space-y-1">
            <p className="px-3 pb-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
              Academic
            </p>
            {CORE_NAV.map(renderNavButton)}
          </div>

          <div className="space-y-1">
            <p className="px-3 pb-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
              Connect
            </p>
            {INTEGRATION_NAV.map(renderNavButton)}
          </div>
        </nav>
      </div>

      {/* Bottom utilities */}
      <div className="space-y-3 pt-5" style={{ borderTop: '1px solid var(--border)' }}>
        {/* Account card */}
        {user ? (
          <div className="folio-inset flex items-center gap-2.5 rounded-xl p-2.5">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt="Account avatar"
                referrerPolicy="no-referrer"
                className="h-7 w-7 rounded-full border border-border shrink-0 object-cover"
              />
            ) : (
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[11px] font-mono font-medium text-accent">
                {user.email?.charAt(0).toUpperCase() || 'U'}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-ink">
                {user.displayName || user.email}
              </p>
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ok">
                Workspace Synced
              </p>
            </div>
          </div>
        ) : (
          <div className="folio-inset rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-ink">Local Mode</p>
                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-subtle">
                  No sign-in required
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogin}
                className="folio-btn-ghost shrink-0 rounded-lg px-2.5 py-1 font-mono text-[10px] cursor-pointer"
              >
                Link
              </button>
            </div>
            {authError && (
              <p className="font-mono text-[10px] leading-snug text-warn">{authError}</p>
            )}
          </div>
        )}

        {/* Controls row */}
        <div className="flex items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={handleToggleTheme}
            className="folio-btn-ghost flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 font-mono text-[10px] cursor-pointer"
            title={theme === 'dark' ? 'Switch to Paper Light mode' : 'Switch to Obsidian Dark mode'}
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-3.5 w-3.5 text-accent" />
                <span>Paper</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-accent" />
                <span>Obsidian</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleReplaySplash}
            className="folio-btn-ghost flex items-center justify-center rounded-lg p-1.5 cursor-pointer"
            title="Replay opening book animation"
            aria-label="Replay opening book animation"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex items-center justify-between px-1 font-mono text-[9px] uppercase tracking-[0.16em] text-ink-subtle">
          <span>Engine Ready</span>
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-ok" />
            v3.0
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <MotionConfig reducedMotion="user">
      {/* Cinematic Book-Opening Splash Screen */}
      {showSplash && (
        <BookSplash key={splashKey} onComplete={handleSplashDone} theme={theme} />
      )}

      <div id="tattva-app" className="atelier-backdrop relative min-h-screen flex text-ink">
        {/* Kokonut UI serene flowing hairline background */}
        <BackgroundPaths count={24} spread={0.85} angle={-8} speed={0.48} />

        {/* Desktop Sidebar */}
        <aside
          className="no-print sticky top-0 z-20 hidden h-screen w-[248px] shrink-0 lg:block"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--surface) 84%, transparent)',
            borderRight: '1px solid var(--border)',
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
          }}
        >
          {sidebarContent}
        </aside>

        {/* Mobile Drawer Sidebar */}
        <AnimatePresence>
          {mobileNavOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-40 lg:hidden"
              style={{ backgroundColor: 'rgba(6, 6, 8, 0.5)', backdropFilter: 'blur(4px)' }}
              onClick={() => setMobileNavOpen(false)}
            >
              <motion.aside
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ type: 'spring', stiffness: 380, damping: 36 }}
                onClick={(e) => e.stopPropagation()}
                className="h-full w-[264px]"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderRight: '1px solid var(--border-strong)',
                }}
              >
                {sidebarContent}
              </motion.aside>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Workspace Column */}
        <div className="relative z-10 flex min-w-0 flex-1 flex-col">
          {/* Minimal Sticky Header */}
          <header
            className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-4 px-5 md:px-8"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--bg) 78%, transparent)',
              borderBottom: '1px solid var(--border)',
              backdropFilter: 'blur(14px)',
              WebkitBackdropFilter: 'blur(14px)',
            }}
          >
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="folio-btn-ghost rounded-lg p-2 lg:hidden cursor-pointer"
                aria-label="Open navigation"
              >
                <Menu className="h-4 w-4" />
              </button>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate font-display text-[24px] leading-none text-ink tracking-tight">
                    {currentNav.label}
                  </h1>
                  {selectedSubject && (
                    <span className="hidden sm:inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-accent border border-accent-border bg-accent-soft">
                      {selectedSubject.code}
                    </span>
                  )}
                </div>
                <p className="mt-1 hidden truncate text-xs text-ink-muted sm:block">
                  {currentNav.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {/* Quick subject label when on secondary tabs */}
              {selectedSubject && activeTab !== 'coverage' && activeTab !== 'pyqs' && subjects.length > 0 && (
                <select
                  aria-label="Active subject"
                  value={selectedSubject.id}
                  onChange={(e) => {
                    const found = subjects.find((s) => s.id === e.target.value);
                    if (found) setSelectedSubject(found);
                  }}
                  className="folio-input tattava-select hidden md:block max-w-[200px] rounded-lg py-1.5 pl-3 font-mono text-[11px] cursor-pointer"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} — {s.name}
                    </option>
                  ))}
                </select>
              )}

              {/* Command Palette trigger */}
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="folio-btn-ghost flex items-center gap-2.5 rounded-xl px-3 py-1.5 text-xs text-ink-muted cursor-pointer"
                aria-label="Open command palette"
              >
                <Search className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Search</span>
                <kbd className="hidden sm:inline rounded px-1.5 py-0.5 font-mono text-[9px] text-ink-subtle border border-border">
                  ⌘K
                </kbd>
              </button>
            </div>
          </header>

          {/* Main Content Area */}
          <main className="mx-auto w-full max-w-[1440px] flex-1 px-5 py-6 md:px-8 md:py-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="w-full"
              >
                <Suspense
                  fallback={
                    <div className="flex flex-col items-center justify-center py-28 gap-3">
                      <div className="h-6 w-6 rounded-full border border-border border-t-accent animate-spin" />
                      <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-muted">
                        Loading folio…
                      </p>
                    </div>
                  }
                >
                  {activeTab === 'coverage' && (
                    <CoverageTracker
                      subjects={subjects}
                      selectedSubject={selectedSubject}
                      onSelectSubject={setSelectedSubject}
                      onRefreshSubjects={fetchSubjects}
                      accessToken={accessToken}
                    />
                  )}

                  {activeTab === 'notes' && (
                    <NotesEngine subjects={subjects} selectedSubject={selectedSubject} />
                  )}

                  {activeTab === 'pyqs' && (
                    <PYQManager subjects={subjects} selectedSubject={selectedSubject} />
                  )}

                  {activeTab === 'flashcards' && (
                    <FlashcardsReview subjects={subjects} selectedSubject={selectedSubject} />
                  )}

                  {activeTab === 'doubt' && (
                    <DoubtSolver subjects={subjects} selectedSubject={selectedSubject} />
                  )}

                  {activeTab === 'formulas' && (
                    <FormulaSheet subjects={subjects} selectedSubject={selectedSubject} />
                  )}

                  {activeTab === 'workspace' && (
                    <WorkspaceHub
                      subjects={subjects}
                      selectedSubject={selectedSubject}
                      user={user}
                      accessToken={accessToken}
                      onLogin={handleLogin}
                      onLogout={handleLogout}
                      onRefreshSubjects={fetchSubjects}
                    />
                  )}
                </Suspense>
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>

      {/* Cmd+K Command Palette */}
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        subjects={subjects}
        selectedSubject={selectedSubject}
        onSelectSubject={setSelectedSubject}
        onSelectTab={handleSelectTab}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onReplaySplash={handleReplaySplash}
      />
    </MotionConfig>
  );
}
