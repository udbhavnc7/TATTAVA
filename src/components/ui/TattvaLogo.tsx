import { motion } from 'motion/react';

interface TattvaLogoProps {
  className?: string;
  size?: number;
  draw?: boolean;
  showFrame?: boolean;
}

/**
 * Custom monoline geometric emblem for TATTVA:
 * Open codex leaves meeting a compass diamond spine and central bindu.
 */
export function TattvaLogo({
  className = '',
  size = 40,
  draw = false,
  showFrame = false,
}: TattvaLogoProps) {
  const ease = [0.22, 1, 0.36, 1] as const;

  const strokeDraw = (delay: number, duration = 0.75) =>
    draw
      ? {
          initial: { pathLength: 0, opacity: 0 },
          animate: { pathLength: 1, opacity: 1 },
          transition: {
            pathLength: { duration, delay, ease },
            opacity: { duration: 0.25, delay },
          },
        }
      : {};

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {showFrame && (
        <motion.circle
          cx="48"
          cy="48"
          r="43"
          stroke="currentColor"
          strokeWidth="0.9"
          strokeOpacity="0.32"
          {...strokeDraw(0, 0.9)}
        />
      )}

      {showFrame && (
        <motion.circle
          cx="48"
          cy="48"
          r="37"
          stroke="currentColor"
          strokeWidth="0.6"
          strokeOpacity="0.18"
          strokeDasharray="2 4"
          initial={draw ? { opacity: 0, rotate: -18 } : undefined}
          animate={draw ? { opacity: 1, rotate: 0 } : undefined}
          transition={{ duration: 0.9, delay: 0.15, ease }}
          style={{ transformOrigin: '48px 48px' }}
        />
      )}

      {/* Subtle architectural compass ticks */}
      {showFrame && (
        <motion.g
          stroke="currentColor"
          strokeWidth="0.9"
          strokeOpacity="0.45"
          initial={draw ? { opacity: 0 } : undefined}
          animate={draw ? { opacity: 1 } : undefined}
          transition={{ duration: 0.5, delay: 0.5 }}
        >
          <line x1="48" y1="2.5" x2="48" y2="8.5" />
          <line x1="48" y1="87.5" x2="48" y2="93.5" />
          <line x1="2.5" y1="48" x2="8.5" y2="48" />
          <line x1="87.5" y1="48" x2="93.5" y2="48" />
        </motion.g>
      )}

      {/* Outer open book folio */}
      <motion.path
        d="M20 63.5C29.5 58.5 39.5 59.5 48 65.5C56.5 59.5 66.5 58.5 76 63.5V34.5C66.5 29.5 56.5 30.5 48 36.5C39.5 30.5 29.5 29.5 20 34.5V63.5Z"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinejoin="round"
        strokeLinecap="round"
        {...strokeDraw(0.08, 0.85)}
      />

      {/* Inner curved pages */}
      <motion.path
        d="M26 57.5C33.5 54 41 55 48 59.5C55 55 62.5 54 70 57.5"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeOpacity="0.5"
        strokeLinecap="round"
        {...strokeDraw(0.32, 0.65)}
      />

      {/* Spine & rising diamond axis */}
      <motion.path
        d="M48 36.5V65.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        {...strokeDraw(0.28, 0.5)}
      />

      {/* Knowledge diamond above the spine */}
      <motion.path
        d="M48 16.5L56.5 25L48 33.5L39.5 25L48 16.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
        {...strokeDraw(0.42, 0.65)}
      />

      {/* Center bindu */}
      <motion.circle
        cx="48"
        cy="25"
        r="2.2"
        fill="currentColor"
        initial={draw ? { scale: 0, opacity: 0 } : undefined}
        animate={draw ? { scale: 1, opacity: 1 } : undefined}
        transition={{ duration: 0.4, delay: 0.72, ease }}
        style={{ transformOrigin: '48px 25px' }}
      />

      {/* Subtle page plinth lines */}
      <motion.path
        d="M28 70.5C35.5 67.8 42.5 68.5 48 71.8C53.5 68.5 60.5 67.8 68 70.5"
        stroke="currentColor"
        strokeWidth="1.15"
        strokeOpacity="0.4"
        strokeLinecap="round"
        {...strokeDraw(0.52, 0.55)}
      />
    </svg>
  );
}

export default TattvaLogo;
