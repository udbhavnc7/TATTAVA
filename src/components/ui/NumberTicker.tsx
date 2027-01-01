import { useEffect, useRef } from 'react';
import { useInView, useMotionValue, useSpring } from 'motion/react';

interface NumberTickerProps {
  value: number;
  startValue?: number;
  delay?: number;
  decimalPlaces?: number;
  suffix?: string;
  className?: string;
}

/**
 * Adapted from MagicUI `number-ticker.tsx` (MIT).
 * Smooth tabular-nums animated counter for coverage gauges & metrics.
 */
export function NumberTicker({
  value,
  startValue = 0,
  delay = 0,
  decimalPlaces = 0,
  suffix = '',
  className = '',
}: NumberTickerProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const motionValue = useMotionValue(startValue);
  const springValue = useSpring(motionValue, { damping: 48, stiffness: 120 });
  const isInView = useInView(ref, { once: true, margin: '0px' });

  useEffect(() => {
    if (!isInView) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      motionValue.jump(value);
      if (ref.current) {
        ref.current.textContent =
          Intl.NumberFormat('en-US', {
            minimumFractionDigits: decimalPlaces,
            maximumFractionDigits: decimalPlaces,
          }).format(value) + suffix;
      }
      return;
    }
    const timer = window.setTimeout(() => motionValue.set(value), delay * 1000);
    return () => window.clearTimeout(timer);
  }, [motionValue, isInView, delay, value, decimalPlaces, suffix]);

  useEffect(
    () =>
      springValue.on('change', (latest) => {
        if (ref.current) {
          const formatted = Intl.NumberFormat('en-US', {
            minimumFractionDigits: decimalPlaces,
            maximumFractionDigits: decimalPlaces,
          }).format(Number(latest.toFixed(decimalPlaces)));
          ref.current.textContent = `${formatted}${suffix}`;
        }
      }),
    [springValue, decimalPlaces, suffix]
  );

  return (
    <span ref={ref} className={`inline-block tabular-nums ${className}`}>
      {startValue}
      {suffix}
    </span>
  );
}

export default NumberTicker;
