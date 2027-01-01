import NumberTicker from './NumberTicker';

interface CircularGaugeProps {
  value: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
}

/**
 * Adapted from MagicUI `animated-circular-progress-bar.tsx` (MIT).
 * Razor-thin architectural circular progress dial harmonized to Tattva brass tokens.
 */
export function CircularGauge({
  value,
  size = 168,
  strokeWidth = 5,
  label = 'Syllabus Ready',
}: CircularGaugeProps) {
  const clamped = Math.max(0, Math.min(100, value));
  const radius = 50 - strokeWidth;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100" fill="none" aria-hidden="true">
        {/* Subtle outer compass tick ring */}
        <circle
          cx="50"
          cy="50"
          r={radius + 3.2}
          stroke="var(--border)"
          strokeWidth="0.6"
          strokeDasharray="1.2 3.8"
        />
        {/* Track */}
        <circle
          cx="50"
          cy="50"
          r={radius}
          stroke="var(--border)"
          strokeWidth={strokeWidth}
        />
        {/* Active progress arc */}
        <circle
          cx="50"
          cy="50"
          r={radius}
          stroke="var(--accent)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{
            transition: 'stroke-dashoffset 0.9s cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 text-center">
        <span className="font-display text-4xl leading-none tracking-tight text-ink">
          <NumberTicker value={clamped} suffix="%" />
        </span>
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
          {label}
        </span>
      </div>
    </div>
  );
}

export default CircularGauge;
