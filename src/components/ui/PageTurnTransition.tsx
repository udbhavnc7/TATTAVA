import { motion, AnimatePresence } from 'motion/react';
import TattvaLogo from './TattvaLogo';

interface PageTurnTransitionProps {
  transitionKey: number;
  direction: 1 | -1;
  chapterLabel: string;
  chapterNumber: string;
  active: boolean;
}

/**
 * Signature book-page-turn transition overlay triggered whenever the user switches chapters.
 * Two staggered 3D archival leaves sweep cleanly across the viewport on a spine hinge,
 * echoing the opening hardcover splash screen while keeping navigation fast & tactile.
 */
export function PageTurnTransition({
  transitionKey,
  direction,
  chapterLabel,
  chapterNumber,
  active,
}: PageTurnTransitionProps) {
  const fromRight = direction >= 0;

  return (
    <AnimatePresence>
      {active && (
        <div
          key={transitionKey}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-40 overflow-hidden"
          style={{ perspective: 2000 }}
        >
          {/* Subtle spine ambient shadow sweeping across the viewport */}
          <motion.div
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.36, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.54, ease: [0.32, 0.08, 0.22, 1] }}
            style={{ backgroundColor: '#000000' }}
          />

          {/* Primary turning folio leaf */}
          <motion.div
            className="absolute inset-y-0 w-full flex flex-col items-center justify-center"
            style={{
              backgroundColor: 'var(--leaf-surface)',
              transformOrigin: fromRight ? 'left center' : 'right center',
              transformStyle: 'preserve-3d',
              borderLeft: fromRight ? '1px solid var(--leaf-edge)' : 'none',
              borderRight: !fromRight ? '1px solid var(--leaf-edge)' : 'none',
              boxShadow: fromRight
                ? 'inset 24px 0 60px rgba(0,0,0,0.22), 20px 0 70px rgba(0,0,0,0.28)'
                : 'inset -24px 0 60px rgba(0,0,0,0.22), -20px 0 70px rgba(0,0,0,0.28)',
            }}
            initial={{
              rotateY: fromRight ? 88 : -88,
              opacity: 0.96,
              scale: 1.02,
            }}
            animate={{
              rotateY: fromRight ? [88, 0, -96] : [-88, 0, 96],
              opacity: [0.92, 0.98, 0.0],
              scale: [1.02, 1.0, 1.03],
            }}
            transition={{
              duration: 0.56,
              times: [0, 0.42, 1],
              ease: [0.38, 0.04, 0.24, 1],
            }}
          >
            {/* Delicate chapter stamp centered on the turning leaf */}
            <div className="flex flex-col items-center gap-3 text-center px-6">
              <span className="text-accent opacity-80">
                <TattvaLogo size={38} />
              </span>
              <span className="font-mono text-[11px] uppercase tracking-[0.28em] text-accent">
                Chapter {chapterNumber}
              </span>
              <p className="font-serif text-3xl sm:text-4xl font-medium text-ink tracking-tight">
                {chapterLabel}
              </p>
              <div className="mt-1 h-px w-16" style={{ backgroundColor: 'var(--leaf-edge)' }} />
            </div>

            {/* Subtle light sheen gliding across the turning paper */}
            <motion.div
              className="absolute inset-0 pointer-events-none"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 0.45, 0] }}
              transition={{ duration: 0.56, ease: 'easeInOut' }}
              style={{
                background: fromRight
                  ? 'linear-gradient(90deg, rgba(0,0,0,0.2) 0%, rgba(255,255,255,0.14) 50%, rgba(0,0,0,0.18) 100%)'
                  : 'linear-gradient(270deg, rgba(0,0,0,0.2) 0%, rgba(255,255,255,0.14) 50%, rgba(0,0,0,0.18) 100%)',
              }}
            />
          </motion.div>

          {/* Secondary trailing thin tissue sheet for realistic layered book feel */}
          <motion.div
            className="absolute inset-y-0 w-full"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              transformOrigin: fromRight ? 'left center' : 'right center',
              borderLeft: fromRight ? '1px solid var(--border-strong)' : 'none',
              borderRight: !fromRight ? '1px solid var(--border-strong)' : 'none',
            }}
            initial={{ rotateY: fromRight ? 92 : -92, opacity: 0.65 }}
            animate={{
              rotateY: fromRight ? [92, 8, -98] : [-92, -8, 98],
              opacity: [0.55, 0.5, 0],
            }}
            transition={{
              delay: 0.055,
              duration: 0.54,
              times: [0, 0.42, 1],
              ease: [0.38, 0.04, 0.24, 1],
            }}
          />
        </div>
      )}
    </AnimatePresence>
  );
}

export default PageTurnTransition;
