import { motion } from 'motion/react';

interface BorderBeamProps {
  size?: number;
  duration?: number;
  delay?: number;
  borderWidth?: number;
  className?: string;
}

/**
 * Adapted from MagicUI `border-beam.tsx` (MIT).
 * Subtle moving brass hairline along active pipeline/processing cards.
 */
export function BorderBeam({
  size = 120,
  duration = 5.5,
  delay = 0,
  borderWidth = 1.25,
  className = '',
}: BorderBeamProps) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 rounded-[inherit] border border-transparent [mask-clip:padding-box,border-box] [mask-composite:intersect] [mask-image:linear-gradient(transparent,transparent),linear-gradient(#000,#000)] ${className}`}
      style={{ borderWidth }}
    >
      <motion.div
        className="absolute aspect-square"
        style={{
          width: size,
          background: 'linear-gradient(to left, var(--accent), transparent 72%)',
          offsetPath: `rect(0 auto auto 0 round ${size}px)`,
        }}
        initial={{ offsetDistance: '0%' }}
        animate={{ offsetDistance: ['0%', '100%'] }}
        transition={{
          repeat: Infinity,
          ease: 'linear',
          duration,
          delay: -delay,
        }}
      />
    </div>
  );
}

export default BorderBeam;
