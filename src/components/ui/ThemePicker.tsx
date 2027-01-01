import { motion, AnimatePresence } from 'motion/react';
import { Check } from 'lucide-react';
import { THEMES, type ThemeId } from '../../themes';

interface ThemePickerProps {
  open: boolean;
  onClose: () => void;
  theme: ThemeId;
  onSelectTheme: (id: ThemeId) => void;
}

export function ThemePicker({ open, onClose, theme, onSelectTheme }: ThemePickerProps) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={onClose} />
          <motion.div
            role="menu"
            aria-label="Choose theme"
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.97 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="absolute right-0 top-full mt-3 w-[300px] rounded-2xl p-3 z-50"
            style={{
              backgroundColor: 'var(--surface-elevated)',
              border: '1px solid var(--border-strong)',
              boxShadow: 'var(--shadow-pop)',
            }}
          >
            <div className="flex items-center justify-between px-2 pb-2.5 mb-2" style={{ borderBottom: '1px solid var(--border)' }}>
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted">
                Atelier Themes
              </span>
              <span className="font-mono text-[10px] text-ink-subtle">{THEMES.length} palettes</span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {THEMES.map((t) => {
                const active = theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={active}
                    onClick={() => {
                      onSelectTheme(t.id);
                      onClose();
                    }}
                    className="group relative flex flex-col gap-2 rounded-xl p-2.5 text-left transition-all cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--surface-inset)',
                      border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex -space-x-1">
                        {t.swatches.map((hex, i) => (
                          <span
                            key={i}
                            className="h-4 w-4 rounded-full border border-black/15"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                      {active && <Check className="h-3.5 w-3.5 text-accent" />}
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-ink leading-none">{t.name}</p>
                      <p className="text-[10px] text-ink-muted mt-1 leading-none">{t.tagline}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

export default ThemePicker;
