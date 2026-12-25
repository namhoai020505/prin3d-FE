import type { InputHTMLAttributes, ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  Check,
  Fingerprint,
  KeyRound,
  Loader2,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';

import logoTheBoy from '../../assets/LOGOTheBoy.png';

export type SoftAuthTheme = 'light' | 'dark';

export interface SoftThemeToggleProps {
  theme: SoftAuthTheme;
  onToggle: () => void;
}

export function SoftThemeToggle({ theme, onToggle }: SoftThemeToggleProps) {
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={onToggle}
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối'}
      title={isDark ? 'Chế độ sáng (Light Mode)' : 'Chế độ tối (Dark Mode)'}
      className="soft-inset relative flex h-8 w-[62px] items-center rounded-full p-1 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--soft-accent)]"
    >
      <motion.span
        transition={{ type: 'spring', stiffness: 460, damping: 32 }}
        className="soft-thumb flex h-6 w-6 items-center justify-center rounded-full"
        initial={false}
        animate={{ x: isDark ? 30 : 0 }}
      >
        <AnimatePresence mode="wait" initial={false}>
          {isDark ? (
            <motion.span
              key="moon"
              initial={{ rotate: -45, opacity: 0, scale: 0.7 }}
              animate={{ rotate: 0, opacity: 1, scale: 1 }}
              exit={{ rotate: 45, opacity: 0, scale: 0.7 }}
              transition={{ duration: 0.18 }}
              className="flex items-center justify-center text-[var(--soft-accent)] drop-shadow-[0_0_6px_rgba(224,90,71,0.55)]"
            >
              <Moon className="h-3.5 w-3.5" strokeWidth={2.2} />
            </motion.span>
          ) : (
            <motion.span
              key="sun"
              initial={{ rotate: 45, opacity: 0, scale: 0.7 }}
              animate={{ rotate: 0, opacity: 1, scale: 1 }}
              exit={{ rotate: -45, opacity: 0, scale: 0.7 }}
              transition={{ duration: 0.18 }}
              className="flex items-center justify-center text-[var(--soft-accent)]"
            >
              <Sun className="h-3.5 w-3.5" strokeWidth={2.2} />
            </motion.span>
          )}
        </AnimatePresence>
      </motion.span>
    </button>
  );
}

export interface SoftMedallionProps {
  variant: 'fingerprint' | 'otp' | 'shield' | 'success' | 'logo';
  progress: number; // 0..1
  isLoading?: boolean;
  isDark?: boolean;
  className?: string;
}

const MEDALLION_RADIUS = 45;
const MEDALLION_CIRCUMFERENCE = 2 * Math.PI * MEDALLION_RADIUS;

export function SoftMedallion({
  variant,
  progress,
  isLoading = false,
  isDark = false,
  className = 'soft-medallion',
}: SoftMedallionProps) {
  const clamped = Math.max(0, Math.min(1, progress));
  const targetOffset = MEDALLION_CIRCUMFERENCE * (1 - clamped);
  const hasProgress = clamped > 0.001;

  return (
    <div
      className={`${className} relative flex h-[104px] w-[104px] shrink-0 items-center justify-center rounded-full`}
      data-progress={clamped.toFixed(3)}
    >
      {/* Animated Circular Vermilion Progress Ring */}
      <svg
        viewBox="0 0 104 104"
        className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="52"
          cy="52"
          r={MEDALLION_RADIUS}
          fill="none"
          stroke="var(--soft-ring-track)"
          strokeWidth="2.8"
        />
        <motion.circle
          cx="52"
          cy="52"
          r={MEDALLION_RADIUS}
          fill="none"
          stroke="var(--soft-accent)"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeDasharray={MEDALLION_CIRCUMFERENCE}
          initial={false}
          animate={{
            strokeDashoffset: targetOffset,
            strokeOpacity: hasProgress ? 1 : 0,
          }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          style={{
            filter: isDark ? 'drop-shadow(0 0 6px rgba(224, 90, 71, 0.50))' : undefined,
          }}
        />
      </svg>

      {/* Recessed Tactile Inner Core */}
      <motion.div
        animate={isLoading ? { scale: [1, 0.96, 1] } : { scale: 1 }}
        transition={isLoading ? { repeat: Infinity, duration: 1.15, ease: 'easeInOut' } : { duration: 0.25 }}
        className="soft-medallion-core relative flex h-[70px] w-[70px] items-center justify-center overflow-hidden rounded-full"
      >
        <AnimatePresence initial={false}>
          {variant === 'logo' ? (
            <motion.div
              key="logo"
              initial={{ scale: 0.32, opacity: 0, rotate: -135 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              exit={{ scale: 0.55, opacity: 0, rotate: 90 }}
              transition={{ type: 'spring', stiffness: 320, damping: 22 }}
              className="absolute inset-0 flex items-center justify-center p-2.5"
            >
              <img
                src={logoTheBoy}
                alt="THE BOYS"
                className="h-11 w-11 object-contain drop-shadow-xs"
              />
            </motion.div>
          ) : variant === 'success' ? (
            <motion.div
              key="success"
              initial={{ scale: 0.55, opacity: 0, rotate: -12 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              exit={{ scale: 0.6, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 24 }}
              className="absolute inset-0 flex items-center justify-center text-[var(--soft-accent)]"
            >
              <Check className="h-8 w-8" strokeWidth={2.6} />
            </motion.div>
          ) : variant === 'otp' ? (
            <motion.div
              key="otp"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="absolute inset-0 flex items-center justify-center text-[var(--soft-text)]"
            >
              <KeyRound className="h-7 w-7" strokeWidth={1.85} />
            </motion.div>
          ) : variant === 'shield' ? (
            <motion.div
              key="shield"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="absolute inset-0 flex items-center justify-center text-[var(--soft-text)]"
            >
              <ShieldCheck className="h-7 w-7" strokeWidth={1.85} />
            </motion.div>
          ) : (
            <motion.div
              key="fingerprint"
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              exit={{ scale: 0.35, opacity: 0, rotate: 145 }}
              transition={{ duration: 0.22, ease: [0.65, 0, 0.25, 1] }}
              className="absolute inset-0 flex items-center justify-center text-[var(--soft-text)]"
            >
              <Fingerprint className="h-8 w-8" strokeWidth={1.65} />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

export interface SoftPillInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className'> {
  label: string;
  icon: ReactNode;
  trailing?: ReactNode;
  inputClassName?: string;
}

export function SoftPillInput({
  label,
  icon,
  trailing,
  inputClassName = '',
  id,
  ...inputProps
}: SoftPillInputProps) {
  return (
    <label
      htmlFor={id}
      className="soft-inset-field group flex w-full items-center gap-3 rounded-[28px] px-4 py-2.5 cursor-text"
    >
      <span className="flex h-5 w-5 shrink-0 items-center justify-center text-[var(--soft-text-muted)] transition-colors group-focus-within:text-[var(--soft-accent)]">
        {icon}
      </span>

      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[10.5px] font-medium leading-tight tracking-[0.02em] text-[var(--soft-text-muted)]">
          {label}
        </span>
        <input
          id={id}
          {...inputProps}
          className={`mt-0.5 w-full bg-transparent text-[14px] font-medium leading-snug text-[var(--soft-text)] outline-none ${inputClassName}`}
        />
      </span>

      {trailing ? <span className="flex shrink-0 items-center">{trailing}</span> : null}
    </label>
  );
}

export interface SoftStepIndicatorProps {
  total: number;
  current: number;
  onSelectStep?: (stepIndex: number) => void;
}

export function SoftStepIndicator({ total, current, onSelectStep }: SoftStepIndicatorProps) {
  return (
    <div className="flex items-center justify-center gap-2" aria-label={`Bước ${current + 1} trên ${total}`}>
      {Array.from({ length: total }).map((_, idx) => {
        const isActive = idx === current;
        const canGoBack = Boolean(onSelectStep && idx < current);
        return (
          <motion.button
            key={idx}
            type="button"
            disabled={!canGoBack}
            onClick={() => canGoBack && onSelectStep?.(idx)}
            aria-label={`Bước ${idx + 1}`}
            layout
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            className={`h-1.5 rounded-full transition-colors ${
              canGoBack ? 'cursor-pointer hover:opacity-80' : 'cursor-default'
            }`}
            style={{
              width: isActive ? 24 : 6,
              backgroundColor: isActive
                ? 'var(--soft-accent)'
                : idx < current
                  ? 'var(--soft-accent-glow)'
                  : 'var(--soft-ring-track)',
            }}
          />
        );
      })}
    </div>
  );
}

export interface SoftCircularCtaProps {
  isLoading?: boolean;
  succeeded?: boolean;
  disabled?: boolean;
  label: string;
  showCheckIcon?: boolean;
}

export function SoftCircularCta({
  isLoading = false,
  succeeded = false,
  disabled = false,
  label,
  showCheckIcon = false,
}: SoftCircularCtaProps) {
  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="submit"
        disabled={disabled || isLoading}
        aria-label={label}
        title={label}
        className="soft-raised group flex h-[56px] w-[56px] items-center justify-center rounded-full text-[var(--soft-text)] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--soft-accent)]"
      >
        {isLoading ? (
          <Loader2 className="h-5 w-5 animate-spin text-[var(--soft-accent)]" />
        ) : succeeded || showCheckIcon ? (
          <Check className="h-5 w-5 text-[var(--soft-accent)]" strokeWidth={2.5} />
        ) : (
          <ArrowRight
            className="h-5 w-5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-[var(--soft-accent)]"
            strokeWidth={2}
          />
        )}
      </button>
      <span className="text-[11px] font-medium tracking-wide text-[var(--soft-text-muted)]">
        {label}
      </span>
    </div>
  );
}

export function GoogleBrandSvg() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.36 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.16 0 9.97 0 12c0 2.03.45 3.84 1.25 5.42l4.03-3.15Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.36 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98Z"
      />
    </svg>
  );
}
