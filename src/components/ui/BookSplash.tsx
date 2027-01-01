import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import TattvaLogo from './TattvaLogo';

interface BookSplashProps {
  onComplete: () => void;
  theme?: 'dark' | 'light';
}

type Phase = 'closed' | 'opening' | 'flipping' | 'logo' | 'wordmark' | 'done';

interface LeafSpec {
  id: number;
  chapter: string;
  title: string;
  equation: string;
  pageFront: string;
  pageBack: string;
  delay: number;
  duration: number;
  finalAngle: number;
  motif: 'graph' | 'wave' | 'matrix' | 'orbit' | 'tree' | 'compass' | 'grid';
}

const LEAVES: LeafSpec[] = [
  {
    id: 0,
    chapter: 'Chapter I',
    title: 'Foundations',
    equation: 'T(n) = aT(n/b) + f(n)',
    pageFront: '01',
    pageBack: '02',
    delay: 0.0,
    duration: 1.05,
    finalAngle: -176.5,
    motif: 'grid',
  },
  {
    id: 1,
    chapter: 'Chapter II',
    title: 'Graph Theory',
    equation: 'd(v) = min(d(v), d(u) + w)',
    pageFront: '18',
    pageBack: '19',
    delay: 0.19,
    duration: 1.02,
    finalAngle: -175.4,
    motif: 'graph',
  },
  {
    id: 2,
    chapter: 'Chapter III',
    title: 'Signal Analysis',
    equation: 'F(ω) = ∫ f(t)e⁻ⁱωᵗ dt',
    pageFront: '42',
    pageBack: '43',
    delay: 0.38,
    duration: 1.0,
    finalAngle: -174.3,
    motif: 'wave',
  },
  {
    id: 3,
    chapter: 'Chapter IV',
    title: 'Relational Schema',
    equation: 'X → Y ∈ F⁺  ∧  X superkey',
    pageFront: '67',
    pageBack: '68',
    delay: 0.56,
    duration: 0.98,
    finalAngle: -173.2,
    motif: 'matrix',
  },
  {
    id: 4,
    chapter: 'Chapter V',
    title: 'State & Concurrency',
    equation: 'U = N(1−p) / (N(1−p) + 2a)',
    pageFront: '94',
    pageBack: '95',
    delay: 0.74,
    duration: 0.96,
    finalAngle: -172.1,
    motif: 'tree',
  },
  {
    id: 5,
    chapter: 'Chapter VI',
    title: 'Entropy & Recall',
    equation: 'H(X) = −∑ p(x) log₂ p(x)',
    pageFront: '121',
    pageBack: '122',
    delay: 0.91,
    duration: 0.95,
    finalAngle: -171.0,
    motif: 'orbit',
  },
  {
    id: 6,
    chapter: 'Chapter VII',
    title: 'Synthesis',
    equation: '∀ claim ∈ Note, ∃ citation',
    pageFront: '148',
    pageBack: '149',
    delay: 1.08,
    duration: 0.94,
    finalAngle: -169.9,
    motif: 'compass',
  },
];

const MOTES = Array.from({ length: 14 }, (_, i) => ({
  id: i,
  left: `${8 + ((i * 19) % 84)}%`,
  top: `${12 + ((i * 29) % 74)}%`,
  size: i % 3 === 0 ? 3 : 2,
  delay: (i * 0.27) % 2.4,
  duration: 4.5 + (i % 4) * 1.1,
}));

function PageMotif({ motif }: { motif: LeafSpec['motif'] }) {
  const stroke = 'rgba(42, 34, 24, 0.36)';
  const accent = 'rgba(149, 111, 46, 0.52)';
  switch (motif) {
    case 'graph':
      return (
        <svg viewBox="0 0 120 48" className="w-full h-10 opacity-85" fill="none">
          <line x1="18" y1="34" x2="46" y2="14" stroke={stroke} strokeWidth="0.9" />
          <line x1="46" y1="14" x2="78" y2="30" stroke={accent} strokeWidth="1.1" />
          <line x1="46" y1="14" x2="100" y2="12" stroke={stroke} strokeWidth="0.9" />
          <line x1="18" y1="34" x2="78" y2="30" stroke={stroke} strokeWidth="0.7" strokeDasharray="2 2" />
          <line x1="78" y1="30" x2="100" y2="12" stroke={stroke} strokeWidth="0.9" />
          {[[18, 34], [46, 14], [78, 30], [100, 12]].map(([cx, cy], idx) => (
            <circle key={idx} cx={cx} cy={cy} r={idx === 1 ? 3.5 : 2.8} fill="#f4efe4" stroke={idx === 1 ? accent : stroke} strokeWidth="1.1" />
          ))}
        </svg>
      );
    case 'wave':
      return (
        <svg viewBox="0 0 120 48" className="w-full h-10 opacity-85" fill="none">
          <line x1="8" y1="24" x2="112" y2="24" stroke={stroke} strokeWidth="0.6" strokeDasharray="2 2" />
          <path d="M8 24 C 18 6, 28 6, 38 24 S 58 42, 68 24 S 88 6, 98 24 S 108 38, 112 24" stroke={accent} strokeWidth="1.2" />
          <path d="M8 24 C 22 14, 34 34, 48 24 S 74 14, 88 24 S 104 30, 112 24" stroke={stroke} strokeWidth="0.8" />
        </svg>
      );
    case 'matrix':
      return (
        <svg viewBox="0 0 120 48" className="w-full h-10 opacity-85" fill="none">
          <rect x="14" y="8" width="92" height="32" rx="2" stroke={stroke} strokeWidth="0.8" />
          <line x1="14" y1="18" x2="106" y2="18" stroke={accent} strokeWidth="0.9" />
          <line x1="44" y1="8" x2="44" y2="40" stroke={stroke} strokeWidth="0.7" />
          <line x1="76" y1="8" x2="76" y2="40" stroke={stroke} strokeWidth="0.7" />
          <line x1="14" y1="29" x2="106" y2="29" stroke={stroke} strokeWidth="0.5" strokeDasharray="2 2" />
        </svg>
      );
    case 'tree':
      return (
        <svg viewBox="0 0 120 48" className="w-full h-10 opacity-85" fill="none">
          <line x1="60" y1="10" x2="34" y2="26" stroke={stroke} strokeWidth="0.9" />
          <line x1="60" y1="10" x2="86" y2="26" stroke={accent} strokeWidth="1" />
          <line x1="34" y1="26" x2="20" y2="40" stroke={stroke} strokeWidth="0.8" />
          <line x1="34" y1="26" x2="48" y2="40" stroke={stroke} strokeWidth="0.8" />
          <line x1="86" y1="26" x2="72" y2="40" stroke={stroke} strokeWidth="0.8" />
          <line x1="86" y1="26" x2="100" y2="40" stroke={stroke} strokeWidth="0.8" />
          {[[60, 10], [34, 26], [86, 26], [20, 40], [48, 40], [72, 40], [100, 40]].map(([cx, cy], idx) => (
            <circle key={idx} cx={cx} cy={cy} r="2.6" fill="#f4efe4" stroke={idx === 0 ? accent : stroke} strokeWidth="1" />
          ))}
        </svg>
      );
    case 'orbit':
      return (
        <svg viewBox="0 0 120 48" className="w-full h-10 opacity-85" fill="none">
          <ellipse cx="60" cy="24" rx="36" ry="12" stroke={stroke} strokeWidth="0.8" transform="rotate(-14 60 24)" />
          <ellipse cx="60" cy="24" rx="36" ry="12" stroke={accent} strokeWidth="0.85" transform="rotate(14 60 24)" />
          <circle cx="60" cy="24" r="3" fill={accent} />
        </svg>
      );
    case 'compass':
      return (
        <svg viewBox="0 0 120 48" className="w-full h-10 opacity-85" fill="none">
          <circle cx="60" cy="24" r="16" stroke={stroke} strokeWidth="0.8" />
          <circle cx="60" cy="24" r="11" stroke={accent} strokeWidth="0.7" strokeDasharray="2 3" />
          <path d="M60 4 L63 21 L80 24 L63 27 L60 44 L57 27 L40 24 L57 21 Z" stroke={stroke} strokeWidth="0.75" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 120 48" className="w-full h-10 opacity-85" fill="none">
          {[16, 32, 48, 64, 80, 96].map((x) => (
            <line key={x} x1={x} y1="6" x2={x} y2="42" stroke={stroke} strokeWidth="0.5" strokeOpacity="0.45" />
          ))}
          {[14, 24, 34].map((y) => (
            <line key={y} x1="12" y1={y} x2="108" y2={y} stroke={stroke} strokeWidth="0.5" strokeOpacity="0.45" />
          ))}
          <path d="M18 36 L44 26 L72 20 L100 10" stroke={accent} strokeWidth="1.25" />
        </svg>
      );
  }
}

const BRAND_LETTERS = ['T', 'A', 'T', 'T', 'V', 'A'];

export function BookSplash({ onComplete, theme = 'dark' }: BookSplashProps) {
  const [phase, setPhase] = useState<Phase>('closed');
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setReducedMotion(prefersReduced);

    const timers: number[] = [];
    if (prefersReduced) {
      setPhase('logo');
      timers.push(window.setTimeout(() => setPhase('wordmark'), 550));
      timers.push(window.setTimeout(() => setPhase('done'), 1350));
      timers.push(window.setTimeout(onComplete, 1650));
    } else {
      timers.push(window.setTimeout(() => setPhase('opening'), 620));
      timers.push(window.setTimeout(() => setPhase('flipping'), 1220));
      timers.push(window.setTimeout(() => setPhase('logo'), 2850));
      timers.push(window.setTimeout(() => setPhase('wordmark'), 4050));
      timers.push(window.setTimeout(() => setPhase('done'), 5350));
      timers.push(window.setTimeout(onComplete, 5950));
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        timers.forEach(clearTimeout);
        setPhase('done');
        window.setTimeout(onComplete, 260);
      }
    };
    window.addEventListener('keydown', onKey);

    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener('keydown', onKey);
    };
  }, [onComplete]);

  const handleSkip = () => {
    setPhase('done');
    window.setTimeout(onComplete, 240);
  };

  const isLight = theme === 'light';
  const isOpen = phase === 'opening' || phase === 'flipping' || phase === 'logo' || phase === 'wordmark' || phase === 'done';
  const showPagesFlipping = phase === 'flipping' || phase === 'logo' || phase === 'wordmark' || phase === 'done';
  const bookFadedOut = phase === 'wordmark' || phase === 'done';

  // Keep the open spread visually centered by shifting the spine half a page-width right once opened
  const spreadShiftX = isOpen ? '50%' : '0%';
  const coverColor = isLight
    ? 'linear-gradient(155deg, #2b251e 0%, #1d1914 55%, #16130f 100%)'
    : 'linear-gradient(155deg, #201c17 0%, #15120f 55%, #0e0c0a 100%)';

  const paperFrontBg =
    'linear-gradient(90deg, #e5dccb 0%, #f4eee2 8%, #f8f3e8 48%, #f3ecdf 92%, #e6dece 100%)';
  const paperBackBg =
    'linear-gradient(270deg, #e3dac8 0%, #f3ede0 8%, #f7f2e7 50%, #f1eadc 92%, #e2d8c5 100%)';

  return (
    <motion.div
      role="dialog"
      aria-label="Opening TATTVA"
      initial={{ opacity: 1 }}
      animate={{ opacity: phase === 'done' ? 0 : 1, filter: phase === 'done' ? 'blur(8px)' : 'blur(0px)' }}
      transition={{ duration: 0.58, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden select-none"
      style={{
        backgroundColor: isLight ? '#f4efe6' : '#08080a',
        pointerEvents: phase === 'done' ? 'none' : 'auto',
      }}
    >
      {/* Overhead warm studio vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: isLight
            ? 'radial-gradient(ellipse 68% 58% at 50% 48%, rgba(255, 252, 246, 0.95) 0%, rgba(235, 227, 212, 0.65) 55%, rgba(212, 200, 180, 0.5) 100%)'
            : 'radial-gradient(ellipse 62% 52% at 50% 48%, rgba(201, 169, 110, 0.14) 0%, rgba(22, 19, 15, 0.42) 48%, rgba(6, 6, 8, 0.98) 100%)',
        }}
      />

      {/* Subtle architectural hairlines behind the book */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage: `radial-gradient(${isLight ? 'rgba(22,20,17,0.08)' : 'rgba(242,239,233,0.06)'} 1px, transparent 1px)`,
          backgroundSize: '32px 32px',
          maskImage: 'radial-gradient(circle at 50% 50%, #000 0%, transparent 72%)',
          WebkitMaskImage: 'radial-gradient(circle at 50% 50%, #000 0%, transparent 72%)',
        }}
      />

      {/* Floating ambient brass dust motes */}
      {!reducedMotion &&
        MOTES.map((m) => (
          <motion.span
            key={m.id}
            aria-hidden="true"
            className="pointer-events-none absolute rounded-full"
            style={{
              left: m.left,
              top: m.top,
              width: m.size,
              height: m.size,
              backgroundColor: isLight ? 'rgba(149,111,46,0.38)' : 'rgba(201,169,110,0.45)',
            }}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: [0, 0.65, 0.15, 0.55, 0], y: -32 }}
            transition={{
              duration: m.duration,
              delay: m.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          />
        ))}

      {/* Subtle top timeline hairline */}
      <div className="pointer-events-none fixed top-0 left-0 right-0 h-[2px] bg-transparent">
        <motion.div
          className="h-full origin-left"
          style={{ backgroundColor: isLight ? '#956f2e' : '#c9a96e' }}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: reducedMotion ? 1.35 : 5.35, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>

      {/* ─── 3D BOOK STAGE ─────────────────────────────────────────────── */}
      {!reducedMotion && (
        <motion.div
          className="relative flex items-center justify-center"
          style={{ perspective: 2100 }}
          initial={{ opacity: 0, scale: 0.9, y: 26 }}
          animate={{
            opacity: bookFadedOut ? 0 : phase === 'logo' ? 0.34 : 1,
            scale: bookFadedOut ? 1.12 : phase === 'logo' ? 1.05 : isOpen ? 1.0 : 0.96,
            y: phase === 'logo' ? 6 : 0,
            filter: bookFadedOut ? 'blur(12px)' : phase === 'logo' ? 'blur(2px)' : 'blur(0px)',
          }}
          transition={{
            opacity: { duration: bookFadedOut ? 0.68 : 0.6, ease: [0.22, 1, 0.36, 1] },
            scale: { duration: 0.95, ease: [0.22, 1, 0.36, 1] },
            y: { duration: 0.85, ease: [0.22, 1, 0.36, 1] },
            filter: { duration: 0.65, ease: 'easeOut' },
          }}
        >
          {/* Ambient ground contact shadow under the book */}
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-10 h-12 rounded-full blur-2xl"
            style={{
              backgroundColor: isLight ? 'rgba(28, 22, 14, 0.22)' : 'rgba(0, 0, 0, 0.82)',
            }}
            animate={{
              width: isOpen ? 'min(84vw, 620px)' : 'min(48vw, 310px)',
              opacity: bookFadedOut ? 0 : 1,
            }}
            transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
          />

          {/* Book Wrapper (Responsive dimensions via CSS vars) */}
          <motion.div
            className="relative"
            style={{
              width: 'clamp(158px, 28vw, 252px)',
              height: 'clamp(220px, 38vw, 344px)',
              transformStyle: 'preserve-3d',
            }}
            animate={{
              x: spreadShiftX,
              rotateX: isOpen ? 8 : 13,
              rotateZ: isOpen ? 0 : -1.5,
            }}
            transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* ── Back Cover (Right Base) ── */}
            <div
              className="absolute inset-0 rounded-r-[10px] rounded-l-[2px]"
              style={{
                background: coverColor,
                transform: 'translateZ(-12px)',
                boxShadow:
                  'inset 0 0 0 1px rgba(201,169,110,0.18), 0 28px 60px -16px rgba(0,0,0,0.65)',
              }}
            />

            {/* ── Stacked Paper Edges (physical page-block thickness on right & bottom) ── */}
            <div
              aria-hidden="true"
              className="absolute top-[5px] bottom-[5px] -right-[7px] w-[10px] rounded-r-[3px]"
              style={{
                background:
                  'repeating-linear-gradient(90deg, #e7decb 0px, #e7decb 1px, #d1c6b0 1px, #d1c6b0 2px)',
                transform: 'translateZ(-5px) rotateY(30deg)',
                transformOrigin: 'left center',
                boxShadow: 'inset 0 0 4px rgba(0,0,0,0.18)',
              }}
            />
            <div
              aria-hidden="true"
              className="absolute -bottom-[6px] left-[4px] right-[4px] h-[9px] rounded-b-[2px]"
              style={{
                background:
                  'repeating-linear-gradient(0deg, #ddd3be 0px, #ddd3be 1px, #c9bda4 1px, #c9bda4 2px)',
                transform: 'translateZ(-5px) rotateX(-38deg)',
                transformOrigin: 'top center',
              }}
            />

            {/* ── Base Final Right Folio (under all turning leaves) ── */}
            <div
              className="absolute inset-y-[5px] right-[4px] left-0 rounded-r-[6px] overflow-hidden"
              style={{
                background: paperFrontBg,
                transform: 'translateZ(-1px)',
                boxShadow:
                  'inset 14px 0 24px -10px rgba(34, 24, 12, 0.28), inset -1px 0 0 rgba(149,111,46,0.2)',
              }}
            >
              {/* Delicate center compass watermark on final right folio */}
              <div className="flex h-full w-full flex-col items-center justify-between p-5 text-[#2c251c]">
                <div className="flex w-full items-center justify-between font-mono text-[8px] uppercase tracking-[0.22em] text-[#7a6d5a]">
                  <span>Folio</span>
                  <span>∞</span>
                </div>
                <div className="flex flex-col items-center gap-2 text-center">
                  <div className="h-px w-10 bg-[#956f2e]/40" />
                  <span className="font-serif text-[13px] italic tracking-[0.06em] text-[#4b4032]">
                    Truth, distilled.
                  </span>
                  <div className="h-px w-10 bg-[#956f2e]/40" />
                </div>
                <div className="font-mono text-[8px] tracking-[0.24em] text-[#8a7d6a]">EX LIBRIS</div>
              </div>
            </div>

            {/* ── Spine Hinge Strip ── */}
            <div
              aria-hidden="true"
              className="absolute -left-[8px] top-0 bottom-0 w-[10px] rounded-l-[4px]"
              style={{
                background:
                  'linear-gradient(90deg, #0d0b09 0%, #241f19 45%, #16130f 100%)',
                transform: 'translateZ(-4px) rotateY(-40deg)',
                transformOrigin: 'right center',
                boxShadow: 'inset 0 0 0 1px rgba(201,169,110,0.12)',
              }}
            />

            {/* ── 7 Cascading 3D Turning Leaves ── */}
            {LEAVES.map((leaf, i) => {
              const zOffset = (LEAVES.length - i) * 1.1;
              return (
                <motion.div
                  key={leaf.id}
                  className="absolute inset-y-[5px] right-[4px] left-0"
                  style={{
                    transformOrigin: 'left center',
                    transformStyle: 'preserve-3d',
                  }}
                  initial={{ rotateY: 0, z: zOffset }}
                  animate={{
                    rotateY: showPagesFlipping ? leaf.finalAngle : 0,
                    z: showPagesFlipping ? (i + 1) * 0.9 : zOffset,
                  }}
                  transition={{
                    rotateY: {
                      delay: showPagesFlipping ? leaf.delay : 0,
                      duration: leaf.duration,
                      ease: [0.36, 0.08, 0.22, 1],
                    },
                    z: {
                      delay: showPagesFlipping ? leaf.delay + leaf.duration * 0.45 : 0,
                      duration: 0.4,
                    },
                  }}
                >
                  {/* FRONT FACE OF PAGE */}
                  <div
                    className="absolute inset-0 overflow-hidden rounded-r-[5px] flex flex-col justify-between p-4 sm:p-5"
                    style={{
                      background: paperFrontBg,
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                      boxShadow:
                        'inset 12px 0 18px -10px rgba(34,24,12,0.24), inset -1px 0 0 rgba(120,104,80,0.2)',
                    }}
                  >
                    <div className="flex items-center justify-between border-b border-[#8c7b62]/20 pb-2">
                      <span className="font-mono text-[7px] sm:text-[8px] uppercase tracking-[0.2em] text-[#83745f]">
                        {leaf.chapter}
                      </span>
                      <span className="font-mono text-[7px] sm:text-[8px] text-[#956f2e]">
                        {leaf.pageFront}
                      </span>
                    </div>

                    <div className="space-y-2.5 my-auto">
                      <p className="font-serif text-[14px] sm:text-[17px] leading-tight text-[#251f18]">
                        {leaf.title}
                      </p>
                      <PageMotif motif={leaf.motif} />
                      <p className="font-mono text-[7px] sm:text-[8px] text-[#5e5243] border-y border-[#8c7b62]/15 py-1.5 text-center truncate">
                        {leaf.equation}
                      </p>
                      <div className="space-y-1.5 pt-1 opacity-55">
                        <div className="h-[1.5px] w-full bg-[#3a3024]/30 rounded" />
                        <div className="h-[1.5px] w-11/12 bg-[#3a3024]/25 rounded" />
                        <div className="h-[1.5px] w-4/5 bg-[#3a3024]/25 rounded" />
                        <div className="h-[1.5px] w-9/12 bg-[#3a3024]/20 rounded" />
                      </div>
                    </div>

                    <div className="flex justify-center">
                      <span className="h-1 w-1 rounded-full bg-[#956f2e]/45" />
                    </div>

                    {/* Dynamic moving sweep shadow during page turn */}
                    <motion.div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: showPagesFlipping ? [0, 0.55, 0] : 0 }}
                      transition={{
                        delay: showPagesFlipping ? leaf.delay : 0,
                        duration: leaf.duration,
                        ease: 'easeInOut',
                      }}
                      style={{
                        background:
                          'linear-gradient(90deg, rgba(20,16,10,0.45) 0%, rgba(255,250,240,0.22) 48%, rgba(20,16,10,0.18) 100%)',
                      }}
                    />
                  </div>

                  {/* BACK FACE OF PAGE */}
                  <div
                    className="absolute inset-0 overflow-hidden rounded-l-[5px] flex flex-col justify-between p-4 sm:p-5"
                    style={{
                      background: paperBackBg,
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                      transform: 'rotateY(180deg)',
                      boxShadow:
                        'inset -14px 0 20px -10px rgba(34,24,12,0.24), inset 1px 0 0 rgba(120,104,80,0.2)',
                    }}
                  >
                    <div className="flex items-center justify-between border-b border-[#8c7b62]/20 pb-2">
                      <span className="font-mono text-[7px] sm:text-[8px] text-[#956f2e]">
                        {leaf.pageBack}
                      </span>
                      <span className="font-mono text-[7px] sm:text-[8px] uppercase tracking-[0.2em] text-[#83745f]">
                        Tattva Codex
                      </span>
                    </div>

                    <div className="space-y-2 opacity-50 my-auto">
                      <div className="h-[1.5px] w-3/4 bg-[#3a3024]/30 rounded" />
                      <div className="h-[1.5px] w-full bg-[#3a3024]/25 rounded" />
                      <div className="h-[1.5px] w-11/12 bg-[#3a3024]/25 rounded" />
                      <div className="h-[1.5px] w-5/6 bg-[#3a3024]/20 rounded" />
                      <div className="my-3 h-px w-full border-b border-dashed border-[#8c7b62]/30" />
                      <div className="h-[1.5px] w-full bg-[#3a3024]/25 rounded" />
                      <div className="h-[1.5px] w-9/12 bg-[#3a3024]/20 rounded" />
                      <div className="h-[1.5px] w-10/12 bg-[#3a3024]/20 rounded" />
                    </div>

                    <div className="font-serif italic text-[9px] text-center text-[#7c6d58]">
                      {leaf.title}
                    </div>
                  </div>
                </motion.div>
              );
            })}

            {/* ── HARDCOVER FRONT BOARD ── */}
            <motion.div
              className="absolute inset-0"
              style={{
                transformOrigin: 'left center',
                transformStyle: 'preserve-3d',
              }}
              initial={{ rotateY: 0, z: 10 }}
              animate={{
                rotateY: isOpen ? -177 : 0,
                z: isOpen ? -6 : 10,
              }}
              transition={{
                rotateY: { duration: 1.02, ease: [0.32, 0.08, 0.2, 1] },
                z: { delay: isOpen ? 0.45 : 0, duration: 0.4 },
              }}
            >
              {/* OUTER COVER (Closed Tome Face) */}
              <div
                className="absolute inset-0 rounded-r-[10px] rounded-l-[2px] flex flex-col items-center justify-between p-6 overflow-hidden"
                style={{
                  background: coverColor,
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                  boxShadow:
                    'inset 2px 0 0 rgba(201,169,110,0.22), inset 0 0 0 1px rgba(201,169,110,0.16), 8px 18px 40px -12px rgba(0,0,0,0.75)',
                }}
              >
                {/* Cloth weave micro-texture */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 opacity-20"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(45deg, rgba(255,255,255,0.03) 0 1px, transparent 1px 4px), repeating-linear-gradient(-45deg, rgba(255,255,255,0.02) 0 1px, transparent 1px 4px)',
                  }}
                />
                {/* Debossed hinge crease */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-0 bottom-0 w-px bg-[#c9a96e]/25"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-4 top-0 bottom-0 w-[6px] bg-gradient-to-r from-black/50 to-transparent"
                />
                {/* Brass hairline perimeter frame */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-3.5 left-5 rounded-r-[5px] border border-[#c9a96e]/28"
                />

                <div className="relative z-10 font-mono text-[8px] uppercase tracking-[0.28em] text-[#c9a96e]/70 pt-2">
                  Edition III
                </div>

                {/* Foil-stamped crest */}
                <div className="relative z-10 flex flex-col items-center gap-3 text-[#c9a96e]">
                  <TattvaLogo size={68} showFrame />
                  <div className="h-px w-8 bg-[#c9a96e]/40" />
                  <span className="font-mono text-[7px] uppercase tracking-[0.34em] text-[#d6be8f]/70">
                    Study Codex
                  </span>
                </div>

                <div className="relative z-10 font-mono text-[7px] uppercase tracking-[0.26em] text-[#c9a96e]/50 pb-1">
                  Grounded Knowledge
                </div>
              </div>

              {/* INSIDE FRONT COVER (Marbled Endpaper) */}
              <div
                className="absolute inset-0 rounded-l-[10px] rounded-r-[2px] flex items-center justify-center p-5 overflow-hidden"
                style={{
                  background: isLight
                    ? 'linear-gradient(135deg, #2b241d 0%, #201a15 100%)'
                    : 'linear-gradient(135deg, #1b1713 0%, #110f0c 100%)',
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                  transform: 'rotateY(180deg)',
                  boxShadow:
                    'inset -16px 0 28px -12px rgba(0,0,0,0.65), inset 0 0 0 1px rgba(201,169,110,0.14)',
                }}
              >
                <div
                  aria-hidden="true"
                  className="h-full w-full rounded-l-[6px] border border-[#c9a96e]/18 flex items-center justify-center"
                >
                  <TattvaLogo size={42} className="text-[#c9a96e]/35" />
                </div>
              </div>
            </motion.div>
          </motion.div>
        </motion.div>
      )}

      {/* ─── CENTER REVEAL: TATTVA LOGO → TATTVA WORDMARK ─────────────── */}
      <AnimatePresence>
        {(phase === 'logo' || phase === 'wordmark' || phase === 'done') && (
          <motion.div
            key="brand-reveal"
            className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* Soft radial halo rising from the center spine */}
            <motion.div
              aria-hidden="true"
              className="absolute h-64 w-64 rounded-full blur-3xl"
              style={{
                backgroundColor: isLight
                  ? 'rgba(149, 111, 46, 0.16)'
                  : 'rgba(201, 169, 110, 0.16)',
              }}
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{
                scale: phase === 'wordmark' ? 1.45 : 1.0,
                opacity: phase === 'done' ? 0 : 1,
              }}
              transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
            />

            {/* Logo Emblem (draws in over open book, then gracefully lifts into crest above wordmark) */}
            <motion.div
              className="relative z-10 flex items-center justify-center"
              style={{ color: isLight ? '#956f2e' : '#c9a96e' }}
              initial={{ scale: 0.8, opacity: 0, y: 8 }}
              animate={{
                scale: phase === 'wordmark' || phase === 'done' ? 0.58 : 1,
                opacity: 1,
                y: phase === 'wordmark' || phase === 'done' ? -18 : 0,
              }}
              transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
            >
              <TattvaLogo size={136} draw showFrame />
            </motion.div>

            {/* Hairline divider + Letter-by-letter TATTVA wordmark transition */}
            <AnimatePresence>
              {(phase === 'wordmark' || phase === 'done') && (
                <motion.div
                  key="wordmark-block"
                  className="relative z-10 -mt-3 flex flex-col items-center gap-4 text-center"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.3 }}
                >
                  <motion.div
                    className="h-px origin-center"
                    style={{ backgroundColor: isLight ? 'rgba(149,111,46,0.45)' : 'rgba(201,169,110,0.45)' }}
                    initial={{ width: 0, opacity: 0 }}
                    animate={{ width: 120, opacity: 1 }}
                    transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                  />

                  <motion.h1
                    className="font-serif font-medium flex items-center justify-center"
                    style={{
                      fontSize: 'clamp(2.8rem, 7.5vw, 5.2rem)',
                      lineHeight: 1,
                      color: isLight ? '#161411' : '#f2efe9',
                    }}
                    initial={{ letterSpacing: '0.58em', paddingLeft: '0.58em' }}
                    animate={{ letterSpacing: '0.32em', paddingLeft: '0.32em' }}
                    transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
                  >
                    {BRAND_LETTERS.map((ch, idx) => (
                      <motion.span
                        key={idx}
                        initial={{ opacity: 0, y: 18, filter: 'blur(6px)' }}
                        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                        transition={{
                          delay: 0.08 + idx * 0.065,
                          duration: 0.58,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                      >
                        {ch}
                      </motion.span>
                    ))}
                  </motion.h1>

                  <motion.p
                    className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.34em]"
                    style={{ color: isLight ? '#6c6458' : '#9c9588' }}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.55, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                  >
                    Syllabus-Grounded Study Engine
                  </motion.p>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Minimal Skip Button */}
      <button
        type="button"
        onClick={handleSkip}
        className="fixed bottom-6 right-6 z-20 rounded-full px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.2em] transition-colors cursor-pointer"
        style={{
          color: isLight ? '#6c6458' : '#9a9387',
          border: `1px solid ${isLight ? 'rgba(22,20,17,0.12)' : 'rgba(242,239,233,0.12)'}`,
          backgroundColor: isLight ? 'rgba(253,251,247,0.72)' : 'rgba(18,18,21,0.65)',
          backdropFilter: 'blur(8px)',
        }}
      >
        Skip
      </button>
    </motion.div>
  );
}

export default BookSplash;
