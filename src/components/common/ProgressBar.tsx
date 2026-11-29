export type ProgressVariant = 'violet' | 'emerald' | 'amber' | 'gradient';

interface ProgressBarProps {
  value: number; // 0 to 100
  max?: number;
  variant?: ProgressVariant;
  height?: number;
  showLabel?: boolean;
  label?: string;
  className?: string;
}

export function ProgressBar({
  value,
  max = 100,
  variant = 'violet',
  height = 8,
  showLabel = false,
  label,
  className = '',
}: ProgressBarProps) {
  const clampedValue = Math.min(Math.max(0, value), max);
  const percentage = Math.round((clampedValue / max) * 100);

  return (
    <div className={`progress-container ${className}`.trim()}>
      {showLabel && (
        <div className="progress-labels">
          <span className="progress-label-text">{label ?? 'Progress'}</span>
          <span className="progress-value-text">{percentage}%</span>
        </div>
      )}
      <div
        className="progress-track"
        style={{ height: `${height}px` }}
        role="progressbar"
        aria-valuenow={clampedValue}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-label={label ?? `Progress: ${percentage}%`}
      >
        <div
          className={`progress-fill progress-fill--${variant}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

