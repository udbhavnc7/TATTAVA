import { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, ArrowUpRight, RotateCcw, Search, Check } from 'lucide-react';
import { THEMES, type ThemeId } from '../../themes';
import TattvaLogo from './TattvaLogo';
import type { TabId } from './CommandPalette';

export interface ChapterItem {
  id: TabId;
  chapter: string;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface CodexMenuProps {
  open: boolean;
  onClose: () => void;
  chapters: ChapterItem[];
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  theme: ThemeId;
  onSelectTheme: (id: ThemeId) => void;
  onOpenSearch: () => void;
  onReplaySplash: () => void;
}

/**
 * Full-canvas Codex Table of Contents overlay opened by pressing the center TATTVA Logo.
 * Gives effortless spatial navigation across all 7 chapters plus instant theme switching.
 */
export function CodexMenu({
  open,
  onClose,
  chapters,
  activeTab,
  onSelectTab,
  theme,
  onSelectTheme,
  onOpenSearch,
  onReplaySplash,
}: CodexMenuProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="TATTVA Navigation Menu"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-50 overflow-y-auto px-5 py-8 sm:px-8 sm:py-10"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg) 92%, transparent)',
            backdropFilter: 'blur(22px)',
            WebkitBackdropFilter: 'blur(22px)',
          }}
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.985 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="mx-auto max-w-5xl space-y-10"
          >
            {/* Top Bar inside Codex Menu */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="text-accent">
                  <TattvaLogo size={32} />
                </span>
                <div>
                  <p className="font-serif text-xl font-medium tracking-[0.16em] text-ink leading-none">
                    TATTVA
                  </p>
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted mt-1">
                    Table of Contents
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSearch();
                  }}
                  className="folio-btn-ghost flex items-center gap-2 rounded-full px-3.5 py-2 text-xs cursor-pointer"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Quick Jump</span>
                  <kbd className="font-mono text-[10px] text-ink-subtle hidden sm:inline">⌘K</kbd>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onReplaySplash();
                  }}
                  className="folio-btn-ghost flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs cursor-pointer"
                  title="Replay opening book animation"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Intro</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close menu"
                  className="folio-btn-primary flex h-10 w-10 items-center justify-center rounded-full cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Chapter Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {chapters.map((ch, i) => {
                const Icon = ch.icon;
                const active = ch.id === activeTab;
                return (
                  <motion.button
                    key={ch.id}
                    type="button"
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.04 + i * 0.035, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    onClick={() => {
                      onSelectTab(ch.id);
                      onClose();
                    }}
                    className="group relative flex flex-col justify-between gap-6 rounded-2xl p-6 text-left transition-all cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--surface)',
                      border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                      boxShadow: 'var(--shadow-card)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="flex h-10 w-10 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-105"
                          style={{
                            backgroundColor: active ? 'var(--accent)' : 'var(--surface-inset)',
                            color: active ? 'var(--accent-ink)' : 'var(--accent)',
                            border: '1px solid var(--border)',
                          }}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-ink-muted">
                          Ch. {ch.chapter}
                        </span>
                      </div>

                      <ArrowUpRight className="h-4 w-4 text-ink-subtle transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent" />
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="font-serif text-2xl font-medium text-ink leading-tight">
                        {ch.label}
                      </h3>
                      <p className="text-xs text-ink-muted leading-relaxed">
                        {ch.description}
                      </p>
                    </div>

                    {active && (
                      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-accent">
                        Currently Reading
                      </span>
                    )}
                  </motion.button>
                );
              })}
            </div>

            {/* Bottom Live Theme Swatch Bar */}
            <div
              className="rounded-2xl p-5 space-y-4"
              style={{
                backgroundColor: 'var(--surface)',
                border: '1px solid var(--border)',
              }}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-ink-muted">
                  Themes
                </span>
                <span className="text-xs text-ink-subtle">Switch atmosphere instantly</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                {THEMES.map((t) => {
                  const active = theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onSelectTheme(t.id)}
                      className="flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition-all cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--accent-soft)' : 'var(--surface-inset)',
                        border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                      }}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="flex -space-x-1 shrink-0">
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-black/15"
                            style={{ backgroundColor: t.swatches[0] }}
                          />
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-black/15"
                            style={{ backgroundColor: t.swatches[2] }}
                          />
                        </div>
                        <span className="text-xs font-medium text-ink truncate">{t.name}</span>
                      </div>
                      {active && <Check className="h-3.5 w-3.5 text-accent shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default CodexMenu;
