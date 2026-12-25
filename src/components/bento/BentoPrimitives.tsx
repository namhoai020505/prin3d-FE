import React from 'react';
import { motion } from 'framer-motion';

const BENTO_EASE = [0.22, 1, 0.36, 1] as const;

export interface BentoRevealProps {
  children: React.ReactNode;
  index?: number;
  delay?: number;
  className?: string;
}

/**
 * Signature Haven Estates Blur-to-Sharp Staggered Cascade:
 * Cards and modules glide in from blur(8px) -> blur(0px) with soft elevation.
 */
export const BentoReveal: React.FC<BentoRevealProps> = ({
  children,
  index = 0,
  delay,
  className = '',
}) => {
  const resolvedDelay = delay ?? Math.min(index * 0.055, 0.38);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, filter: 'blur(7px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{
        duration: 0.42,
        delay: resolvedDelay,
        ease: BENTO_EASE,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

/**
 * Scroll-triggered blur-to-sharp entrance for below-the-fold sections & cards.
 * Matches BentoReveal's signature Haven Estates glide without prematurely running off-screen.
 */
export const BentoScrollReveal: React.FC<BentoRevealProps> = ({
  children,
  index = 0,
  delay,
  className = '',
}) => {
  const resolvedDelay = delay ?? Math.min(index * 0.06, 0.32);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16, filter: 'blur(7px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={{ once: true, amount: 0.06 }}
      transition={{
        duration: 0.46,
        delay: resolvedDelay,
        ease: BENTO_EASE,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

export interface BentoCardProps {
  children: React.ReactNode;
  className?: string;
  interactive?: boolean;
  index?: number;
  onClick?: () => void;
}

export const BentoCard: React.FC<BentoCardProps> = ({
  children,
  className = '',
  interactive = false,
  index,
  onClick,
}) => {
  const cardBody = (
    <div
      onClick={onClick}
      className={`bento-card ${interactive ? 'bento-card-interactive cursor-pointer' : ''} ${className}`}
    >
      {children}
    </div>
  );

  if (typeof index === 'number') {
    return <BentoReveal index={index}>{cardBody}</BentoReveal>;
  }

  return cardBody;
};

export interface BentoKpiCardProps {
  title: string;
  value: string | number;
  subtitle: string;
  icon: React.ReactNode;
  iconBg: string;
  iconColor: string;
  badge?: React.ReactNode;
  footerLeft?: string;
  footerRight?: React.ReactNode;
  index?: number;
  onClick?: () => void;
}

/**
 * Haven Estates Bento KPI Card:
 * Pastel circular icon badge, clean geometric title, bold tabular figure,
 * growth/status pill, and quiet comparison footer.
 */
export const BentoKpiCard: React.FC<BentoKpiCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  iconBg,
  iconColor,
  badge,
  footerLeft,
  footerRight,
  index = 0,
  onClick,
}) => {
  return (
    <BentoReveal index={index} className="h-full">
      <div
        onClick={onClick}
        className={`bento-card h-full p-5 flex flex-col justify-between gap-4 ${
          onClick ? 'bento-card-interactive cursor-pointer' : ''
        }`}
      >
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
              style={{ backgroundColor: iconBg, color: iconColor }}
            >
              {icon}
            </div>
            <span className="text-[13px] font-semibold leading-snug text-[var(--bento-ink)]">
              {title}
            </span>
          </div>
          {badge ? <div className="shrink-0">{badge}</div> : null}
        </div>

        <div className="space-y-1">
          <div className="text-[30px] font-bold leading-none tracking-[-0.03em] text-[var(--bento-ink)] tabular-nums">
            {value}
          </div>
          <p className="text-xs text-[var(--bento-muted)]">{subtitle}</p>
        </div>

        {(footerLeft || footerRight) && (
          <div className="flex items-center justify-between gap-2 border-t border-[var(--bento-border)] pt-3 text-[11.5px]">
            <span className="text-[var(--bento-muted)] truncate">{footerLeft}</span>
            <div className="shrink-0 font-medium text-[var(--bento-ink-secondary)]">
              {footerRight}
            </div>
          </div>
        )}
      </div>
    </BentoReveal>
  );
};

export interface SegmentedBarSegment {
  key: string;
  label: string;
  value: number;
  color: string;
}

export interface BentoSegmentedBarProps {
  segments: SegmentedBarSegment[];
  activeKey?: string | null;
  onSelectKey?: (key: string | null) => void;
}

/**
 * Haven Estates "Where the portfolio stands" Horizontal Segmented Stacked Bar:
 * Rounded pastel segments with clean white gaps + interactive filter legend pills.
 */
export const BentoSegmentedBar: React.FC<BentoSegmentedBarProps> = ({
  segments,
  activeKey = null,
  onSelectKey,
}) => {
  const total = segments.reduce((sum, s) => sum + Math.max(0, s.value), 0);

  return (
    <div className="space-y-3.5">
      <div className="flex h-3 w-full items-center gap-1 overflow-hidden rounded-full bg-[var(--bento-inset)] p-0.5">
        {total === 0 ? (
          <div className="h-full w-full rounded-full bg-[var(--bento-border-strong)]" />
        ) : (
          segments
            .filter((s) => s.value > 0)
            .map((seg, i) => {
              const pct = (seg.value / total) * 100;
              const dimmed = Boolean(activeKey && activeKey !== seg.key);
              return (
                <motion.button
                  key={seg.key}
                  type="button"
                  onClick={() => onSelectKey?.(activeKey === seg.key ? null : seg.key)}
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1, opacity: dimmed ? 0.35 : 1 }}
                  transition={{
                    duration: 0.55,
                    delay: 0.08 + i * 0.06,
                    ease: BENTO_EASE,
                  }}
                  style={{
                    width: `${Math.max(pct, 3)}%`,
                    backgroundColor: seg.color,
                    transformOrigin: 'left center',
                  }}
                  title={`${seg.label}: ${seg.value}`}
                  className="h-full rounded-full cursor-pointer transition-opacity"
                />
              );
            })
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {segments.map((seg) => {
          const isSelected = activeKey === seg.key;
          return (
            <button
              key={seg.key}
              type="button"
              onClick={() => onSelectKey?.(isSelected ? null : seg.key)}
              className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs transition-colors cursor-pointer border ${
                isSelected
                  ? 'border-[var(--bento-ink)] bg-[var(--bento-active-bg)] text-[var(--bento-active-fg)]'
                  : 'border-[var(--bento-border)] bg-[var(--bento-surface-soft)] text-[var(--bento-ink-secondary)] hover:border-[var(--bento-border-strong)]'
              }`}
            >
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: seg.color }}
              />
              <span>{seg.label}</span>
              <span className="font-mono font-semibold tabular-nums">
                {seg.value.toLocaleString('vi-VN')}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export interface DonutSegment {
  key: string;
  label: string;
  value: number;
  color: string;
}

export interface BentoSegmentedDonutProps {
  segments: DonutSegment[];
  centerValue: string | number;
  centerLabel: string;
}

/**
 * Haven Estates "Cost Breakdown" Segmented Donut Chart:
 * Crisp gap between slices, clockwise draw-in stroke animation, center KPI figure,
 * and right-hand vertical pastel legend.
 */
export const BentoSegmentedDonut: React.FC<BentoSegmentedDonutProps> = ({
  segments,
  centerValue,
  centerLabel,
}) => {
  const radius = 64;
  const strokeWidth = 20;
  const circumference = 2 * Math.PI * radius;
  const gapPx = 5;

  const nonZero = segments.filter((s) => s.value > 0);
  const total = nonZero.reduce((sum, s) => sum + s.value, 0);

  const computedArcs = nonZero.reduce<
    Array<DonutSegment & { dashLen: number; offset: number }>
  >((acc, seg) => {
    const prevUsed = acc.reduce((s, item) => s + item.dashLen + (nonZero.length > 1 ? gapPx : 0), 0);
    const rawLen = total > 0 ? (seg.value / total) * circumference : 0;
    const dashLen = Math.max(4, rawLen - (nonZero.length > 1 ? gapPx : 0));
    acc.push({ ...seg, dashLen, offset: -prevUsed });
    return acc;
  }, []);

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
      <div className="relative h-[168px] w-[168px] shrink-0">
        <svg viewBox="0 0 168 168" className="h-full w-full -rotate-90">
          <circle
            cx="84"
            cy="84"
            r={radius}
            fill="none"
            stroke="var(--bento-inset)"
            strokeWidth={strokeWidth}
          />
          {computedArcs.map((arc, idx) => (
            <motion.circle
              key={arc.key}
              cx="84"
              cy="84"
              r={radius}
              fill="none"
              stroke={arc.color}
              strokeWidth={strokeWidth}
              strokeLinecap="butt"
              initial={{ strokeDasharray: `0 ${circumference}` }}
              animate={{ strokeDasharray: `${arc.dashLen} ${circumference}` }}
              transition={{
                duration: 0.65,
                delay: 0.12 + idx * 0.09,
                ease: BENTO_EASE,
              }}
              strokeDashoffset={arc.offset}
            />
          ))}
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4">
          <span className="text-[22px] font-bold leading-tight tracking-[-0.02em] text-[var(--bento-ink)] tabular-nums">
            {centerValue}
          </span>
          <span className="mt-0.5 text-[11px] text-[var(--bento-muted)]">
            {centerLabel}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2.5">
        {segments.length === 0 ? (
          <p className="text-xs text-[var(--bento-muted)]">Chưa có dữ liệu phân bổ.</p>
        ) : (
          segments.map((seg) => {
            const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;
            return (
              <div
                key={seg.key}
                className="flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="truncate text-[var(--bento-ink-secondary)]">
                    {seg.label}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 font-mono tabular-nums shrink-0">
                  <span className="font-semibold text-[var(--bento-ink)]">
                    {seg.value.toLocaleString('vi-VN')}
                  </span>
                  <span className="text-[11px] text-[var(--bento-muted)]">
                    ({pct}%)
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
