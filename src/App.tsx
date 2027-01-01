import { useState, useEffect, lazy, Suspense, useCallback, useRef } from 'react';
import {
  Layers, BookOpen, GraduationCap, Brain, HelpCircle,
  FileText, Globe, Search, Palette, ChevronDown,
} from 'lucide-react';
import { motion, MotionConfig } from 'motion/react';

import { Subject } from './types';
import { initAuth, googleSignIn, logout, resolveRedirectSignIn } from './auth';
import { THEMES, isLightTheme, resolveInitialTheme, type ThemeId } from './themes';
import TattvaLogo from './components/ui/TattvaLogo';
import BookSplash from './components/ui/BookSplash';
import BackgroundPaths from './components/ui/BackgroundPaths';
import CommandPalette, { type TabId } from './components/ui/CommandPalette';
import CodexMenu, { type ChapterItem } from './components/ui/CodexMenu';
import ThemePicker from './components/ui/ThemePicker';
import PageTurnTransition from './components/ui/PageTurnTransition';

const CoverageTracker = lazy(() => import('./components/CoverageTracker'));
const NotesEngine = lazy(() => import('./components/NotesEngine'));
const PYQManager = lazy(() => import('./components/PYQManager'));
const FlashcardsReview = lazy(() => import('./components/FlashcardsReview'));
const DoubtSolver = lazy(() => import('./components/DoubtSolver'));
const FormulaSheet = lazy(() => import('./components/FormulaSheet'));
const WorkspaceHub = lazy(() => import('./components/WorkspaceHub'));

const CHAPTERS: ChapterItem[] = [
  { id: 'coverage', chapter: '01', label: 'Syllabus Coverage', description: 'Upload PDFs, see readiness & start your study path', icon: Layers },
  { id: 'notes', chapter: '02', label: 'Grounded Notes', description: 'Distraction-free cited reading room with diagrams', icon: BookOpen },
  { id: 'pyqs', chapter: '03', label: 'PYQ Exam Paper', description: 'Build exact-mark mock papers from past exams', icon: GraduationCap },
  { id: 'flashcards', chapter: '04', label: 'Spaced Repetition', description: 'Focused 3D flip deck with SM-2 scheduling', icon: Brain },
  { id: 'doubt', chapter: '05', label: 'Socratic Q&A', description: 'Ask doubts answered solely from your textbooks', icon: HelpCircle },
  { id: 'formulas', chapter: '06', label: 'Formula Sheet', description: 'Clean equations and models extracted automatically', icon: FileText },
  { id: 'workspace', chapter: '07', label: 'Google Workspace', description: 'Optional Drive Picker & Classroom sync hub', icon: Globe },
];

export default function App() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('coverage');
  const [authError, setAuthError] = useState<string | null>(null);

  const [showSplash, setShowSplash] = useState(true);
  const [splashKey, setSplashKey] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [themePickerOpen, setThemePickerOpen] = useState(false);

  // Page-turn transition state
  const [turning, setTurning] = useState(false);
  const [turnKey, setTurnKey] = useState(0);
  const [turnDir, setTurnDir] = useState<1 | -1>(1);
  const [turnTarget, setTurnTarget] = useState<ChapterItem>(CHAPTERS[0]);
  const turnTimerRef = useRef<number | undefined>(undefined);
  const turnEndRef = useRef<number | undefined>(undefined);

  const [theme, setTheme] = useState<ThemeId>(() => resolveInitialTheme());

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    if (isLightTheme(theme)) {
      root.classList.add('light');
    } else {
      root.classList.remove('light');
    }
    localStorage.setItem('tattva-theme', theme);
    localStorage.setItem('theme', isLightTheme(theme) ? 'light' : 'dark');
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
      window.clearTimeout(turnTimerRef.current);
      window.clearTimeout(turnEndRef.current);
    };
  }, []);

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
        msg = 'Sign-in cancelled. Local mode remains active.';
      } else if (code.includes('unauthorized-domain') || code.includes('400')) {
        msg = 'Domain not authorized in Firebase Auth settings.';
      } else if (code.includes('user-cancelled') || code.includes('admin-restricted')) {
        msg = 'Google OAuth blocked sign-in.';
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

  // Signature Book Page-Turn navigation between chapters
  const navigateTo = useCallback(
    (nextTab: TabId) => {
      if (nextTab === activeTab) return;
      const fromIdx = CHAPTERS.findIndex((c) => c.id === activeTab);
      const toIdx = CHAPTERS.findIndex((c) => c.id === nextTab);
      const nextChapter = CHAPTERS[toIdx] || CHAPTERS[0];
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      window.clearTimeout(turnTimerRef.current);
      window.clearTimeout(turnEndRef.current);

      if (reduced) {
        setActiveTab(nextTab);
        window.scrollTo({ top: 0 });
        return;
      }

      setTurnDir(toIdx >= fromIdx ? 1 : -1);
      setTurnTarget(nextChapter);
      setTurnKey((k) => k + 1);
      setTurning(true);

      // Swap the underlying page exactly while the turning leaf covers the viewport
      turnTimerRef.current = window.setTimeout(() => {
        setActiveTab(nextTab);
        window.scrollTo({ top: 0 });
      }, 220);

      turnEndRef.current = window.setTimeout(() => {
        setTurning(false);
      }, 610);
    },
    [activeTab]
  );

  const handleReplaySplash = useCallback(() => {
    setSplashKey((k) => k + 1);
    setShowSplash(true);
  }, []);

  const handleSplashDone = useCallback(() => {
    setShowSplash(false);
  }, []);

  const currentChapter = CHAPTERS.find((c) => c.id === activeTab) || CHAPTERS[0];
  const currentThemeMeta = THEMES.find((t) => t.id === theme) || THEMES[0];

  return (
    <MotionConfig reducedMotion="user">
      {/* Opening 3D Hardcover Book Splash Screen */}
      {showSplash && (
        <BookSplash
          key={splashKey}
          onComplete={handleSplashDone}
          theme={isLightTheme(theme) ? 'light' : 'dark'}
        />
      )}

      {/* Signature 3D Book Page-Turn Transition Overlay */}
      <PageTurnTransition
        transitionKey={turnKey}
        direction={turnDir}
        chapterLabel={turnTarget.label}
        chapterNumber={turnTarget.chapter}
        active={turning}
      />

      {/* Full-Canvas Codex Chapter Menu (opened by pressing the center TATTVA Logo) */}
      <CodexMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        chapters={CHAPTERS}
        activeTab={activeTab}
        onSelectTab={navigateTo}
        theme={theme}
        onSelectTheme={setTheme}
        onOpenSearch={() => setPaletteOpen(true)}
        onReplaySplash={handleReplaySplash}
      />

      <div id="tattva-app" className="atelier-backdrop relative min-h-screen flex flex-col text-ink">
        <BackgroundPaths count={22} spread={0.85} angle={-7} speed={0.42} />

        {/* ─── CENTERED-LOGO TOP HEADER (NO SIDEBAR!) ─── */}
        <header
          className="no-print sticky top-0 z-30 w-full px-4 sm:px-7 py-3"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg) 82%, transparent)',
            borderBottom: '1px solid var(--border)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
          }}
        >
          <div className="mx-auto max-w-[1320px] grid grid-cols-3 items-center gap-3">
            {/* LEFT: Current Chapter indicator + Subject Switcher */}
            <div className="flex items-center gap-2.5 min-w-0 justify-self-start">
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                className="hidden md:flex items-center gap-2 rounded-full px-3 py-1.5 text-left transition-colors hover:bg-[var(--surface-hover)] cursor-pointer"
                title="Open chapter menu"
              >
                <span className="font-mono text-[11px] font-medium text-accent">
                  {currentChapter.chapter}
                </span>
                <span className="text-xs font-medium text-ink truncate max-w-[150px]">
                  {currentChapter.label}
                </span>
              </button>

              {selectedSubject && subjects.length > 0 && activeTab !== 'pyqs' && (
                <select
                  aria-label="Active subject"
                  value={selectedSubject.id}
                  onChange={(e) => {
                    const found = subjects.find((s) => s.id === e.target.value);
                    if (found) setSelectedSubject(found);
                  }}
                  className="folio-input tattava-select hidden sm:block max-w-[190px] rounded-full py-1.5 pl-3.5 text-xs font-medium cursor-pointer"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} · {s.name}
                    </option>
                  ))}
                </select>
              )}

              {/* Mobile tiny chapter number chip */}
              <span className="sm:hidden font-mono text-[11px] font-medium text-accent">
                Ch. {currentChapter.chapter}
              </span>
            </div>

            {/* CENTER: Interactive TATTVA LOGO BUTTON → Opens Codex Menu */}
            <div className="justify-self-center">
              <motion.button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-haspopup="dialog"
                aria-label="Open TATTVA navigation menu"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.96 }}
                className="group relative flex items-center gap-2.5 rounded-full px-4 sm:px-5 py-2 transition-all cursor-pointer"
                style={{
                  backgroundColor: menuOpen ? 'var(--accent-soft)' : 'var(--surface)',
                  border: `1px solid ${menuOpen ? 'var(--accent)' : 'var(--border-strong)'}`,
                  boxShadow: 'var(--shadow-card)',
                }}
              >
                <span className="text-accent transition-transform duration-300 group-hover:rotate-6">
                  <TattvaLogo size={24} />
                </span>
                <span className="font-serif text-lg sm:text-[21px] font-medium tracking-[0.2em] text-ink leading-none">
                  TATTVA
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-ink-muted transition-transform duration-200 ${
                    menuOpen ? 'rotate-180 text-accent' : ''
                  }`}
                />
              </motion.button>
            </div>

            {/* RIGHT: Theme Palette Popover + Search + Account */}
            <div className="relative flex items-center gap-2 justify-self-end">
              <button
                type="button"
                onClick={() => setThemePickerOpen((prev) => !prev)}
                aria-expanded={themePickerOpen}
                aria-label="Switch theme"
                className="folio-btn-ghost flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium cursor-pointer"
              >
                <Palette className="h-3.5 w-3.5 text-accent" />
                <span className="hidden lg:inline">{currentThemeMeta.name}</span>
              </button>

              <ThemePicker
                open={themePickerOpen}
                onClose={() => setThemePickerOpen(false)}
                theme={theme}
                onSelectTheme={setTheme}
              />

              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                aria-label="Open quick search"
                className="folio-btn-ghost flex items-center gap-1.5 rounded-full px-2.5 sm:px-3 py-1.5 text-xs cursor-pointer"
              >
                <Search className="h-3.5 w-3.5" />
                <kbd className="hidden md:inline font-mono text-[10px] text-ink-subtle">⌘K</kbd>
              </button>

              {user ? (
                <button
                  type="button"
                  onClick={() => navigateTo('workspace')}
                  title={user.displayName || user.email}
                  className="hidden sm:flex h-8 w-8 items-center justify-center rounded-full overflow-hidden border border-border-strong cursor-pointer"
                >
                  {user.photoURL ? (
                    <img src={user.photoURL} alt="Account" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                  ) : (
                    <span className="font-mono text-xs font-medium text-accent">
                      {user.email?.charAt(0).toUpperCase() || 'U'}
                    </span>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => navigateTo('workspace')}
                  className="hidden xl:inline-flex folio-btn-ghost rounded-full px-3 py-1.5 text-xs font-medium cursor-pointer"
                >
                  Sync
                </button>
              )}
            </div>
          </div>
          {authError && (
            <p className="mt-2 text-center font-mono text-[11px] text-warn">{authError}</p>
          )}
        </header>

        {/* ─── FULL-WIDTH CALM EDITORIAL WORKSPACE ─── */}
        <main className="relative z-10 mx-auto w-full max-w-[1220px] flex-1 px-4 sm:px-7 py-8 sm:py-10">
          <Suspense
            fallback={
              <div className="flex flex-col items-center justify-center py-32 gap-3">
                <div className="h-6 w-6 rounded-full border-2 border-border border-t-accent animate-spin" />
                <p className="font-mono text-xs uppercase tracking-[0.16em] text-ink-muted">
                  Turning page…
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
                onNavigate={navigateTo}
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
        </main>

        {/* Subtle Bottom Chapter Footer */}
        <footer className="no-print relative z-10 mx-auto w-full max-w-[1220px] px-4 sm:px-7 pb-8 pt-2">
          <div
            className="flex flex-wrap items-center justify-between gap-3 pt-5 text-xs text-ink-subtle"
            style={{ borderTop: '1px solid var(--border)' }}
          >
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="hover:text-ink transition-colors cursor-pointer"
            >
              Press the <strong className="font-medium text-ink-muted">TATTVA</strong> emblem anytime to open the chapter menu
            </button>
            <span className="font-mono text-[11px]">
              Ch. {currentChapter.chapter} · {currentThemeMeta.name}
            </span>
          </div>
        </footer>
      </div>

      {/* Cmd+K Command Palette */}
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        subjects={subjects}
        selectedSubject={selectedSubject}
        onSelectSubject={setSelectedSubject}
        onSelectTab={navigateTo}
        theme={theme}
        onSelectTheme={setTheme}
        onReplaySplash={handleReplaySplash}
      />
    </MotionConfig>
  );
}
