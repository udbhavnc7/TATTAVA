import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search, Layers, BookOpen, GraduationCap, Brain, HelpCircle,
  FileText, Globe, Sun, Moon, BookMarked, CornerDownLeft,
} from 'lucide-react';
import type { Subject } from '../../types';

export type TabId = 'coverage' | 'notes' | 'pyqs' | 'flashcards' | 'doubt' | 'formulas' | 'workspace';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  subjects: Subject[];
  selectedSubject: Subject | null;
  onSelectSubject: (s: Subject) => void;
  onSelectTab: (tab: TabId) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onReplaySplash: () => void;
}

interface PaletteItem {
  id: string;
  group: 'Navigation' | 'Courses' | 'Actions';
  label: string;
  hint?: string;
  icon: React.ComponentType<{ className?: string }>;
  onRun: () => void;
}

export function CommandPalette({
  open,
  onClose,
  subjects,
  selectedSubject,
  onSelectSubject,
  onSelectTab,
  theme,
  onToggleTheme,
  onReplaySplash,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const items = useMemo<PaletteItem[]>(() => {
    const nav: PaletteItem[] = [
      { id: 'tab-coverage', group: 'Navigation', label: 'Syllabus Coverage', hint: 'Progress & upload', icon: Layers, onRun: () => onSelectTab('coverage') },
      { id: 'tab-notes', group: 'Navigation', label: 'Grounded Notes', hint: 'RAG study reader', icon: BookOpen, onRun: () => onSelectTab('notes') },
      { id: 'tab-pyqs', group: 'Navigation', label: 'PYQ Exam Paper', hint: 'Assembler & archive', icon: GraduationCap, onRun: () => onSelectTab('pyqs') },
      { id: 'tab-flashcards', group: 'Navigation', label: 'Spaced Repetition', hint: 'SM-2 deck review', icon: Brain, onRun: () => onSelectTab('flashcards') },
      { id: 'tab-doubt', group: 'Navigation', label: 'Socratic Q&A', hint: 'Cited doubt solver', icon: HelpCircle, onRun: () => onSelectTab('doubt') },
      { id: 'tab-formulas', group: 'Navigation', label: 'Formula Sheet', hint: 'Equations table', icon: FileText, onRun: () => onSelectTab('formulas') },
      { id: 'tab-workspace', group: 'Navigation', label: 'Google Workspace', hint: 'Drive & Classroom', icon: Globe, onRun: () => onSelectTab('workspace') },
    ];

    const courses: PaletteItem[] = subjects.map((s) => ({
      id: `sub-${s.id}`,
      group: 'Courses',
      label: `${s.code} — ${s.name}`,
      hint: selectedSubject?.id === s.id ? 'Active' : 'Switch',
      icon: BookMarked,
      onRun: () => onSelectSubject(s),
    }));

    const actions: PaletteItem[] = [
      {
        id: 'act-theme',
        group: 'Actions',
        label: theme === 'dark' ? 'Switch to Paper Light theme' : 'Switch to Obsidian Dark theme',
        hint: 'Appearance',
        icon: theme === 'dark' ? Sun : Moon,
        onRun: onToggleTheme,
      },
      {
        id: 'act-splash',
        group: 'Actions',
        label: 'Replay opening book sequence',
        hint: 'Intro',
        icon: BookOpen,
        onRun: onReplaySplash,
      },
    ];

    return [...nav, ...courses, ...actions];
  }, [subjects, selectedSubject, theme, onSelectSubject, onSelectTab, onToggleTheme, onReplaySplash]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) => i.label.toLowerCase().includes(q) || (i.hint || '').toLowerCase().includes(q) || i.group.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    if (activeIndex >= filtered.length) {
      setActiveIndex(Math.max(0, filtered.length - 1));
    }
  }, [filtered.length, activeIndex]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].onRun();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, filtered, activeIndex, onClose]);

  const groups: Array<PaletteItem['group']> = ['Navigation', 'Courses', 'Actions'];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[14vh]"
          style={{ backgroundColor: 'rgba(6, 6, 8, 0.56)', backdropFilter: 'blur(6px)' }}
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-2xl"
            style={{
              backgroundColor: 'var(--surface)',
              border: '1px solid var(--border-strong)',
              boxShadow: 'var(--shadow-pop)',
            }}
          >
            <div className="flex items-center gap-3 px-4 py-3.5" style={{ borderBottom: '1px solid var(--border)' }}>
              <Search className="h-4 w-4 text-ink-muted shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                placeholder="Jump to module, course, or action..."
                className="w-full bg-transparent text-sm text-ink placeholder:text-ink-subtle focus:outline-none"
              />
              <kbd className="rounded px-1.5 py-0.5 font-mono text-[10px] text-ink-muted border border-border">
                ESC
              </kbd>
            </div>

            <div className="max-h-[52vh] overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <p className="py-10 text-center text-xs text-ink-muted font-mono">No matching commands.</p>
              ) : (
                groups.map((group) => {
                  const groupItems = filtered.filter((item) => item.group === group);
                  if (!groupItems.length) return null;
                  return (
                    <div key={group} className="mb-2 last:mb-0">
                      <p className="px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-subtle">
                        {group}
                      </p>
                      {groupItems.map((item) => {
                        const globalIdx = filtered.indexOf(item);
                        const active = globalIdx === activeIndex;
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onMouseEnter={() => setActiveIndex(globalIdx)}
                            onClick={() => {
                              item.onRun();
                              onClose();
                            }}
                            className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-xs transition-colors cursor-pointer"
                            style={{
                              backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                              color: active ? 'var(--ink)' : 'var(--ink-secondary)',
                            }}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <Icon
                                className={`h-4 w-4 shrink-0 ${active ? 'text-accent' : 'text-ink-muted'}`}
                              />
                              <span className="truncate font-medium">{item.label}</span>
                            </span>
                            <span className="flex items-center gap-1.5 shrink-0 font-mono text-[10px] text-ink-muted">
                              {item.hint}
                              {active && <CornerDownLeft className="h-3 w-3 text-accent" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default CommandPalette;
