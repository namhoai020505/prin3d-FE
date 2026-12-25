import React from 'react';

export type StatusBadgeTone =
  | 'cyan'
  | 'green'
  | 'emerald'
  | 'amber'
  | 'red'
  | 'rose'
  | 'blue'
  | 'purple'
  | 'slate'
  | 'gray'
  | 'success'
  | 'danger'
  | 'warning'
  | 'neutral';

export interface StatusBadgeProps {
  label: string;
  tone?: StatusBadgeTone;
  variant?: StatusBadgeTone;
  icon?: React.ReactNode;
  size?: 'sm' | 'md';
  className?: string;
}

const toneStyles: Record<StatusBadgeTone, { bg: string; color: string; dot: string }> = {
  green: { bg: 'var(--bento-sage-soft)', color: 'var(--bento-pine)', dot: '#2F5D46' },
  emerald: { bg: 'var(--bento-sage-soft)', color: 'var(--bento-pine)', dot: '#2F5D46' },
  success: { bg: 'var(--bento-sage-soft)', color: 'var(--bento-pine)', dot: '#2F5D46' },
  amber: { bg: 'var(--bento-sand-soft)', color: '#8A5A19', dot: '#C48A2D' },
  warning: { bg: 'var(--bento-sand-soft)', color: '#8A5A19', dot: '#C48A2D' },
  red: { bg: 'var(--bento-rose-soft)', color: 'var(--bento-accent)', dot: '#B83B2A' },
  rose: { bg: 'var(--bento-rose-soft)', color: 'var(--bento-accent)', dot: '#B83B2A' },
  danger: { bg: 'var(--bento-rose-soft)', color: 'var(--bento-accent)', dot: '#B83B2A' },
  cyan: { bg: 'var(--bento-slate-soft)', color: '#335D78', dot: '#4E82A4' },
  blue: { bg: 'var(--bento-slate-soft)', color: '#335D78', dot: '#4E82A4' },
  purple: { bg: 'var(--bento-lavender-soft)', color: '#58549B', dot: '#7E7AC2' },
  slate: { bg: 'var(--bento-inset)', color: 'var(--bento-ink-secondary)', dot: '#8C8984' },
  gray: { bg: 'var(--bento-inset)', color: 'var(--bento-ink-secondary)', dot: '#8C8984' },
  neutral: { bg: 'var(--bento-inset)', color: 'var(--bento-ink-secondary)', dot: '#8C8984' },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  label,
  tone,
  variant,
  icon,
  size = 'sm',
  className = '',
}) => {
  const resolvedTone = variant || tone || 'slate';
  const styleToken = toneStyles[resolvedTone] || toneStyles.slate;
  const sizeClasses = size === 'md' ? 'px-3 py-1 text-xs' : 'px-2.5 py-0.5 text-[11px]';

  return (
    <span
      style={{
        backgroundColor: styleToken.bg,
        color: styleToken.color,
      }}
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold transition-colors select-none ${sizeClasses} ${className}`}
    >
      {icon ? (
        <span className="shrink-0">{icon}</span>
      ) : (
        <span
          className="h-1.5 w-1.5 shrink-0 rounded-full"
          style={{ backgroundColor: styleToken.dot }}
        />
      )}
      <span className="truncate">{label}</span>
    </span>
  );
};

export default StatusBadge;
