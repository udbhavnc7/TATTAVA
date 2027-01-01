import { ReactNode, useRef, useCallback, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'motion/react';

interface TiltCardProps {
  children: ReactNode;
  className?: string;
  intensity?: number;
  style?: React.CSSProperties;
}

/**
 * Refined editorial surface with subtle pointer micro-tilt and soft radial sheen.
 * Strictly honors `prefers-reduced-motion`.
 */
export default function TiltCard({ children, className = '', intensity = 3.5, style }: TiltCardProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const springRx = useSpring(rx, { stiffness: 260, damping: 24, mass: 0.6 });
  const springRy = useSpring(ry, { stiffness: 260, damping: 24, mass: 0.6 });
  const [spot, setSpot] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 50,
    active: false,
  });

  const onMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      ry.set((px - 0.5) * intensity);
      rx.set((0.5 - py) * intensity);
      setSpot({ x: px * 100, y: py * 100, active: true });
    },
    [intensity, rx, ry]
  );

  const onMouseLeave = useCallback(() => {
    rx.set(0);
    ry.set(0);
    setSpot((prev) => ({ ...prev, active: false }));
  }, [rx, ry]);

  return (
    <motion.div
      ref={ref}
      className={`relative overflow-hidden ${className}`}
      style={{
        ...style,
        perspective: 1100,
        rotateX: springRx,
        rotateY: springRy,
        transformStyle: 'preserve-3d',
      }}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
        style={{
          opacity: spot.active ? 1 : 0,
          background: `radial-gradient(420px circle at ${spot.x}% ${spot.y}%, var(--glare-color), transparent 55%)`,
        }}
      />
      <div className="relative z-10 h-full w-full flex flex-col flex-1">{children}</div>
    </motion.div>
  );
}
