import { useRef } from 'react';
import { motion, useInView, type MotionProps } from 'motion/react';

interface BlurFadeProps extends MotionProps {
  children: React.ReactNode;
  className?: string;
  duration?: number;
  delay?: number;
  offset?: number;
  direction?: 'up' | 'down' | 'left' | 'right';
  blur?: string;
}

/**
 * Adapted from MagicUI `blur-fade.tsx` (MIT).
 * Subtle editorial fade + lift + deblur entrance respecting reduced motion.
 */
export function BlurFade({
  children,
  className = '',
  duration = 0.36,
  delay = 0,
  offset = 8,
  direction = 'up',
  blur = '5px',
  ...props
}: BlurFadeProps) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-20px' });

  const axis = direction === 'left' || direction === 'right' ? 'x' : 'y';
  const sign = direction === 'right' || direction === 'down' ? -offset : offset;

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, [axis]: sign, filter: `blur(${blur})` }}
      animate={inView ? { opacity: 1, [axis]: 0, filter: 'blur(0px)' } : undefined}
      transition={{ delay, duration, ease: [0.22, 1, 0.36, 1] }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

export default BlurFade;
