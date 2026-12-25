import { useState, useEffect, useCallback, useRef, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Mail,
  Lock,
  User,
  KeyRound,
  ArrowLeft,
  ChevronLeft,
  RotateCcw,
  Eye,
  EyeOff,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { useGoogleLogin } from '@react-oauth/google';
import {
  login,
  googleLogin,
  register,
  verifyEmail,
  resendVerificationOtp,
  forgotPassword,
  resetPassword,
} from '../services/authService';
import { getPostLoginRedirect, getRoleFromAccessToken, normalizeRole } from '../lib/auth';
import {
  GoogleBrandSvg,
  SoftCircularCta,
  SoftMedallion,
  SoftPillInput,
  SoftStepIndicator,
  SoftThemeToggle,
  type SoftAuthTheme,
} from './auth/SoftAuthPrimitives';

export type AuthModalMode = 'login' | 'signup' | 'verify-otp' | 'forgot-password' | 'reset-password';

export interface LoginModalProps {
  isOpen?: boolean;
  onClose?: () => void;
  initialMode?: AuthModalMode;
  onLoginSuccess?: () => void;
}

const SOFT_THEME_STORAGE_KEY = 'theboys:soft-auth-theme';

const readInitialTheme = (): SoftAuthTheme => {
  try {
    const saved = localStorage.getItem(SOFT_THEME_STORAGE_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
};

const stepMotionVariants = {
  initial: (dir: number) => ({ opacity: 0, x: dir >= 0 ? 18 : -18 }),
  animate: { opacity: 1, x: 0 },
  exit: (dir: number) => ({ opacity: 0, x: dir >= 0 ? -18 : 18 }),
};

export default function LoginModal({
  isOpen: controlledIsOpen,
  onClose: controlledOnClose,
  initialMode = 'login',
  onLoginSuccess,
}: LoginModalProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const isOpen = controlledIsOpen !== undefined ? controlledIsOpen : internalIsOpen;

  const [softTheme, setSoftTheme] = useState<SoftAuthTheme>(readInitialTheme);
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [loginStep, setLoginStep] = useState<0 | 1>(0);
  const [signupStep, setSignupStep] = useState<0 | 1 | 2>(0);
  const [stepDirection, setStepDirection] = useState(1);
  const [authSucceeded, setAuthSucceeded] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [otpToken, setOtpToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [targetEmail, setTargetEmail] = useState('');

  // Ẩn/Hiện mật khẩu
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const successTimerRef = useRef<number | null>(null);

  const clearSuccessTimer = useCallback(() => {
    if (successTimerRef.current !== null) {
      window.clearTimeout(successTimerRef.current);
      successTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearSuccessTimer(), [clearSuccessTimer]);

  const toggleSoftTheme = () => {
    setSoftTheme((prev) => {
      const next: SoftAuthTheme = prev === 'light' ? 'dark' : 'light';
      try {
        localStorage.setItem(SOFT_THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  };

  const resetProgressSteps = useCallback(() => {
    setLoginStep(0);
    setSignupStep(0);
    setStepDirection(1);
    setAuthSucceeded(false);
  }, []);

  const handleClose = useCallback(() => {
    clearSuccessTimer();
    resetProgressSteps();
    if (controlledOnClose) {
      controlledOnClose();
    } else {
      setInternalIsOpen(false);
    }
  }, [clearSuccessTimer, controlledOnClose, resetProgressSteps]);

  const switchAuthMode = (nextMode: AuthModalMode) => {
    setMode(nextMode);
    resetProgressSteps();
  };

  // Navigation state survives lazy loading, unlike an event sent before mount.
  useEffect(() => {
    if (!location.state?.openLoginModal) return;
    void Promise.resolve().then(() => {
      setMode('login');
      resetProgressSteps();
      setInternalIsOpen(true);
      navigate(`${location.pathname}${location.search}${location.hash}`, {
        replace: true,
        state: { ...location.state, openLoginModal: false },
      });
    });
  }, [location, navigate, resetProgressSteps]);

  // Lắng nghe sự kiện toàn cục mở LoginModal khi phiên hết hạn
  useEffect(() => {
    const handleOpenEvent = (e: Event) => {
      const customEvent = e as CustomEvent<{ mode?: AuthModalMode; email?: string }>;
      if (customEvent.detail?.mode) {
        setMode(customEvent.detail.mode);
      }
      if (customEvent.detail?.email) {
        setEmail(customEvent.detail.email);
        setTargetEmail(customEvent.detail.email);
      }
      resetProgressSteps();
      setInternalIsOpen(true);
    };

    window.addEventListener('idea2model:open-login-modal', handleOpenEvent);
    return () => window.removeEventListener('idea2model:open-login-modal', handleOpenEvent);
  }, [resetProgressSteps]);

  // Đếm ngược gửi lại OTP 60 giây
  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  // Phím ESC đóng Modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleClose]);

  const startResendCountdown = () => setCountdown(60);

  const completeAuthenticatedFlow = useCallback(
    (role?: string | null) => {
      setAuthSucceeded(true);
      clearSuccessTimer();
      successTimerRef.current = window.setTimeout(() => {
        successTimerRef.current = null;
        handleClose();
        onLoginSuccess?.();

        const effectiveRole = role || getRoleFromAccessToken();
        const normalizedRole = normalizeRole(effectiveRole);
        if (normalizedRole === 'admin' || normalizedRole === 'staff' || normalizedRole === 'manager') {
          const targetUrl = getPostLoginRedirect(effectiveRole);
          navigate(targetUrl, { replace: true });
        }
      }, 650);
    },
    [clearSuccessTimer, handleClose, navigate, onLoginSuccess]
  );

  // Xử lý Đăng Nhập từng bước (Email -> Mật khẩu -> Xác thực)
  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (authSucceeded) return;

    const cleanEmail = email.trim().toLowerCase();
    if (loginStep === 0) {
      if (!cleanEmail) {
        toast.warn('Vui lòng nhập địa chỉ Email.');
        return;
      }
      setStepDirection(1);
      setLoginStep(1);
      return;
    }

    if (!cleanEmail || !password.trim()) {
      toast.warn('Vui lòng nhập đầy đủ Email và Mật khẩu.');
      return;
    }

    setIsLoading(true);
    try {
      const response = await login({ email: cleanEmail, password: password.trim() });
      toast.success('Đăng nhập thành công! Chào mừng trở lại.');
      completeAuthenticatedFlow(response?.user?.role);
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string; detail?: string } } };
      const msg = error.response?.data?.detail || error.response?.data?.message || 'Đăng nhập thất bại.';
      if (msg.includes('chưa được xác thực email')) {
        setTargetEmail(cleanEmail);
        switchAuthMode('verify-otp');
        startResendCountdown();
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Xử lý Đăng Nhập qua Google OAuth2
  const triggerGoogleLogin = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      if (!tokenResponse.access_token) {
        toast.error('Không nhận được mã xác thực từ Google.');
        return;
      }

      setIsLoading(true);
      try {
        const response = await googleLogin(undefined, tokenResponse.access_token);
        const user = response?.user;
        toast.success(
          user?.fullName
            ? `Đăng nhập Google thành công! Chào mừng ${user.fullName}.`
            : 'Đăng nhập Google thành công!'
        );
        completeAuthenticatedFlow(user?.role);
      } catch (err: unknown) {
        const error = err as { response?: { data?: { message?: string; detail?: string } } };
        const msg =
          error.response?.data?.detail ||
          error.response?.data?.message ||
          'Đăng nhập qua tài khoản Google thất bại.';
        toast.error(msg);
      } finally {
        setIsLoading(false);
      }
    },
    onError: () => {
      toast.error('Đăng nhập Google bị gián đoạn hoặc thất bại. Vui lòng thử lại.');
    },
  });

  // Xử lý Đăng Ký từng bước (Họ tên -> Email -> Mật khẩu)
  const handleSignUpSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    if (signupStep === 0) {
      if (!cleanName) {
        toast.warn('Vui lòng nhập Họ và tên của bạn.');
        return;
      }
      setStepDirection(1);
      setSignupStep(1);
      return;
    }

    if (signupStep === 1) {
      if (!cleanEmail || !cleanEmail.includes('@')) {
        toast.warn('Vui lòng nhập địa chỉ Email hợp lệ.');
        return;
      }
      setStepDirection(1);
      setSignupStep(2);
      return;
    }

    if (!cleanEmail || !cleanName || !cleanPassword) {
      toast.warn('Vui lòng điền đầy đủ Họ tên, Email và Mật khẩu.');
      return;
    }

    if (cleanPassword.length < 10) {
      toast.warn('Mật khẩu bảo mật phải có tối thiểu 10 ký tự.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await register({
        email: cleanEmail,
        fullName: cleanName,
        password: cleanPassword,
      });
      toast.success(res.message || 'Đăng ký thành công! Vui lòng nhập mã OTP gửi tới email.');
      setTargetEmail(cleanEmail);
      switchAuthMode('verify-otp');
      startResendCountdown();
    } catch {
      // Error is caught and toasted by Axios interceptor
    } finally {
      setIsLoading(false);
    }
  };

  // Xử lý Xác thực Email OTP
  const handleVerifyOtpSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanOtp = otpToken.trim();
    if (cleanOtp.length < 6) {
      toast.warn('Mã OTP xác thực gồm 6 ký tự.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await verifyEmail({ token: cleanOtp, email: targetEmail });
      toast.success(res.message || 'Xác thực email thành công! Bạn có thể đăng nhập ngay.');
      setOtpToken('');
      switchAuthMode('login');
    } catch {
      // Interceptor handles toast
    } finally {
      setIsLoading(false);
    }
  };

  // Xử lý Gửi lại mã OTP xác thực email
  const handleResendOtp = async () => {
    if (countdown > 0) return;
    if (!targetEmail) {
      toast.warn('Không xác định được email để gửi lại mã.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await resendVerificationOtp({ email: targetEmail });
      toast.info(res.message || 'Đã gửi lại mã OTP. Vui lòng kiểm tra hòm thư.');
      startResendCountdown();
    } finally {
      setIsLoading(false);
    }
  };

  // Xử lý Quên mật khẩu - Bước 1
  const handleForgotPasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail) {
      toast.warn('Vui lòng nhập địa chỉ email tài khoản cần khôi phục.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await forgotPassword({ email: cleanEmail });
      toast.success(
        res.message || 'Mã xác nhận OTP đã được gửi đến email của bạn. Vui lòng kiểm tra hộp thư!'
      );
      setTargetEmail(cleanEmail);
      setOtpToken('');
      setNewPassword('');
      setConfirmPassword('');
      switchAuthMode('reset-password');
      startResendCountdown();
    } finally {
      setIsLoading(false);
    }
  };

  // Xử lý Gửi lại mã OTP qua email sau 60s
  const handleResendResetOtp = async () => {
    if (countdown > 0) return;
    const target = targetEmail || email.trim().toLowerCase();
    if (!target) {
      toast.warn('Không tìm thấy email tài khoản để gửi lại mã.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await forgotPassword({ email: target });
      toast.info(res.message || 'Đã gửi lại mã xác nhận OTP về email của bạn.');
      startResendCountdown();
    } finally {
      setIsLoading(false);
    }
  };

  // Xử lý Đặt lại mật khẩu - Bước 2
  const handleResetPasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanOtp = otpToken.trim();
    const cleanNewPass = newPassword.trim();
    const cleanConfirmPass = confirmPassword.trim();

    if (!cleanOtp) {
      toast.warn('Vui lòng nhập mã token OTP 6 ký tự nhận từ email.');
      return;
    }

    if (cleanOtp.length < 6) {
      toast.warn('Mã token OTP xác thực gồm 6 ký tự.');
      return;
    }

    if (!cleanNewPass) {
      toast.warn('Vui lòng nhập mật khẩu mới.');
      return;
    }

    if (cleanNewPass.length < 10) {
      toast.warn('Mật khẩu mới bảo mật phải có tối thiểu 10 ký tự.');
      return;
    }

    if (cleanNewPass !== cleanConfirmPass) {
      toast.warn('Mật khẩu xác nhận không khớp với mật khẩu mới.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await resetPassword({
        token: cleanOtp,
        newPassword: cleanNewPass,
      });
      toast.success(res.message || 'Đặt lại mật khẩu thành công! Hãy đăng nhập với mật khẩu mới.');
      setPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setOtpToken('');
      switchAuthMode('login');
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  const isDark = softTheme === 'dark';
  const showSegmentedTabs = mode === 'login' || mode === 'signup';

  // Compute medallion visual state & progress arc (0..1)
  const medallionVariant = authSucceeded
    ? 'success'
    : mode === 'verify-otp'
      ? 'otp'
      : mode === 'forgot-password' || mode === 'reset-password'
        ? 'shield'
        : 'fingerprint';

  const medallionProgress = (() => {
    if (authSucceeded) return 1;
    if (mode === 'login') {
      if (loginStep === 0) return email.trim() ? 0.36 : 0.14;
      return password.trim() ? 0.78 : 0.54;
    }
    if (mode === 'signup') {
      if (signupStep === 0) return fullName.trim() ? 0.34 : 0.12;
      if (signupStep === 1) return email.trim() ? 0.66 : 0.45;
      return password.trim().length >= 10 ? 0.92 : 0.72;
    }
    if (mode === 'verify-otp') {
      return Math.max(0.18, Math.min(1, otpToken.trim().length / 6));
    }
    if (mode === 'forgot-password') {
      return email.trim() ? 0.48 : 0.22;
    }
    const filledParts =
      (otpToken.trim().length >= 6 ? 1 : 0) +
      (newPassword.trim().length >= 10 ? 1 : 0) +
      (confirmPassword && newPassword === confirmPassword ? 1 : 0);
    return 0.25 + filledParts * 0.25;
  })();

  const heading = authSucceeded
    ? 'Bạn đã đăng nhập'
    : mode === 'login'
      ? 'Chào mừng trở lại'
      : mode === 'signup'
        ? 'Tạo tài khoản'
        : mode === 'verify-otp'
          ? 'Xác thực OTP'
          : mode === 'forgot-password'
            ? 'Khôi phục mật khẩu'
            : 'Đặt lại mật khẩu';

  const subtitle = authSucceeded
    ? 'Xác thực an toàn thành công'
    : mode === 'login'
      ? 'Đăng nhập vào không gian 3D của bạn'
      : mode === 'signup'
        ? 'Chỉ mất 10 giây · Tặng 2 lượt tạo 3D'
        : mode === 'verify-otp'
          ? `Nhập mã 6 ký tự gửi đến ${targetEmail || email}`
          : mode === 'forgot-password'
            ? 'Nhập email để nhận mã xác thực OTP'
            : 'Nhập mã xác nhận và thiết lập mật khẩu mới';

  return (
    <div
      data-theme={softTheme}
      className={`soft-auth-root fixed inset-0 z-[120] flex items-center justify-center p-4 backdrop-blur-md transition-colors duration-300 ${
        isDark ? 'bg-[#090C12]/80' : 'bg-[#D7E1E9]/72'
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-[392px] flex flex-col items-center"
      >
        {/* Top Floating Controls Bar (Theme Toggle Switch + Close Button) */}
        <div className="mb-3 flex w-full items-center justify-end gap-2.5 px-1">
          <SoftThemeToggle theme={softTheme} onToggle={toggleSoftTheme} />
          <button
            type="button"
            onClick={handleClose}
            aria-label="Đóng bảng đăng nhập"
            title="Đóng"
            className="soft-raised group flex h-8 w-8 items-center justify-center rounded-full text-[var(--soft-text-muted)] hover:text-[var(--soft-text)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--soft-accent)]"
          >
            <X className="h-4 w-4 transition-transform duration-200 group-hover:rotate-90" />
          </button>
        </div>

        {/* Main Soft UI Neumorphic Card */}
        <div className="soft-auth-card relative w-full max-h-[86vh] overflow-y-auto rounded-[32px] px-7 py-7 sm:px-8 sm:py-8">
          {/* Segmented Pill Switcher (Sign in | Join) */}
          {showSegmentedTabs && (
            <div className="soft-inset relative mx-auto mb-6 grid w-full max-w-[244px] grid-cols-2 rounded-full p-1">
              {(
                [
                  { id: 'login', label: 'Đăng nhập' },
                  { id: 'signup', label: 'Đăng ký' },
                ] as const
              ).map((tab) => {
                const isActive = mode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    disabled={authSucceeded}
                    onClick={() => switchAuthMode(tab.id)}
                    className={`relative z-10 rounded-full py-2 text-[13px] transition-colors cursor-pointer ${
                      isActive
                        ? 'font-semibold text-[var(--soft-text)]'
                        : 'font-medium text-[var(--soft-text-muted)] hover:text-[var(--soft-text)]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="soft-auth-segmented-pill"
                        transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                        className="soft-raised absolute inset-0 -z-10 rounded-full"
                      />
                    )}
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Center Biometric / Progress Medallion */}
          <div className="mb-5 flex justify-center">
            <SoftMedallion
              variant={medallionVariant}
              progress={medallionProgress}
              isLoading={isLoading}
              isDark={isDark}
            />
          </div>

          {/* Centered Geometric Title & Subtitle */}
          <div className="mb-6 text-center">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`${mode}-${authSucceeded}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
              >
                <h2 className="text-[22px] font-bold tracking-[-0.02em] text-[var(--soft-text)]">
                  {heading}
                </h2>
                <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--soft-text-muted)]">
                  {subtitle}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* 1. MÀN HÌNH ĐĂNG NHẬP (3-STEP SOFT FLOW) */}
          {mode === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-5">
              <div className="min-h-[82px]">
                <AnimatePresence mode="wait" custom={stepDirection} initial={false}>
                  {loginStep === 0 ? (
                    <motion.div
                      key="login-step-email"
                      custom={stepDirection}
                      variants={stepMotionVariants}
                      initial="initial"
                      animate="animate"
                      exit="exit"
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="space-y-2.5"
                    >
                      <SoftPillInput
                        id="soft-login-email"
                        label="Email"
                        type="text"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="email@domain.com"
                        autoComplete="email"
                        autoFocus
                        required
                        icon={<Mail className="h-[18px] w-[18px]" strokeWidth={1.75} />}
                      />
                      <div className="flex justify-end px-2">
                        <button
                          type="button"
                          onClick={() => {
                            setNewPassword('');
                            setConfirmPassword('');
                            setOtpToken('');
                            switchAuthMode('forgot-password');
                          }}
                          className="text-[11.5px] font-medium text-[var(--soft-text-muted)] hover:text-[var(--soft-accent)] transition-colors cursor-pointer"
                        >
                          Quên mật khẩu?
                        </button>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="login-step-password"
                      custom={stepDirection}
                      variants={stepMotionVariants}
                      initial="initial"
                      animate="animate"
                      exit="exit"
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="space-y-2.5"
                    >
                      {/* Entered email chip — click to edit */}
                      <div className="flex justify-center">
                        <button
                          type="button"
                          onClick={() => {
                            setStepDirection(-1);
                            setLoginStep(0);
                          }}
                          className="soft-raised inline-flex max-w-full items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] font-medium text-[var(--soft-text-muted)] hover:text-[var(--soft-text)] cursor-pointer"
                        >
                          <ChevronLeft className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{email.trim()}</span>
                        </button>
                      </div>

                      <SoftPillInput
                        id="soft-login-password"
                        label="Mật khẩu"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••••••"
                        autoComplete="current-password"
                        autoFocus
                        required
                        icon={<Lock className="h-[18px] w-[18px]" strokeWidth={1.75} />}
                        trailing={
                          <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            className="p-1 text-[var(--soft-text-muted)] hover:text-[var(--soft-text)] transition-colors cursor-pointer"
                            title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                            aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                          >
                            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        }
                      />

                      <div className="flex justify-end px-2">
                        <button
                          type="button"
                          onClick={() => {
                            setNewPassword('');
                            setConfirmPassword('');
                            setOtpToken('');
                            switchAuthMode('forgot-password');
                          }}
                          className="text-[11.5px] font-medium text-[var(--soft-text-muted)] hover:text-[var(--soft-accent)] transition-colors cursor-pointer"
                        >
                          Quên mật khẩu?
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* 3-Step Progress Indicator */}
              <SoftStepIndicator
                total={3}
                current={authSucceeded ? 2 : loginStep}
                onSelectStep={(idx) => {
                  if (idx === 0 && loginStep === 1 && !authSucceeded) {
                    setStepDirection(-1);
                    setLoginStep(0);
                  }
                }}
              />

              {/* Extruded Circular Arrow CTA */}
              <SoftCircularCta
                isLoading={isLoading}
                succeeded={authSucceeded}
                label={authSucceeded ? 'Hoàn tất' : loginStep === 0 ? 'Tiếp tục' : 'Đăng nhập'}
              />

              {/* Subtle Divider + Google OAuth Soft Pill */}
              <div className="pt-1 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="h-px flex-1 bg-[var(--soft-divider)]" />
                  <span className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[var(--soft-text-muted)]">
                    Hoặc
                  </span>
                  <div className="h-px flex-1 bg-[var(--soft-divider)]" />
                </div>

                <button
                  type="button"
                  disabled={isLoading || authSucceeded}
                  onClick={() => triggerGoogleLogin()}
                  className="soft-raised flex h-11 w-full items-center justify-center gap-2.5 rounded-full text-[13px] font-semibold text-[var(--soft-text)] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <GoogleBrandSvg />
                  <span>Đăng nhập bằng Google</span>
                </button>
              </div>
            </form>
          )}

          {/* 2. MÀN HÌNH ĐĂNG KÝ (3-STEP SOFT FLOW) */}
          {mode === 'signup' && (
            <form onSubmit={handleSignUpSubmit} className="space-y-5">
              <div className="min-h-[82px]">
                <AnimatePresence mode="wait" custom={stepDirection} initial={false}>
                  {signupStep === 0 && (
                    <motion.div
                      key="signup-step-name"
                      custom={stepDirection}
                      variants={stepMotionVariants}
                      initial="initial"
                      animate="animate"
                      exit="exit"
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <SoftPillInput
                        id="soft-signup-name"
                        label="Họ và tên"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Nguyễn Văn A"
                        autoComplete="name"
                        autoFocus
                        required
                        icon={<User className="h-[18px] w-[18px]" strokeWidth={1.75} />}
                      />
                    </motion.div>
                  )}

                  {signupStep === 1 && (
                    <motion.div
                      key="signup-step-email"
                      custom={stepDirection}
                      variants={stepMotionVariants}
                      initial="initial"
                      animate="animate"
                      exit="exit"
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="space-y-2.5"
                    >
                      <div className="flex justify-center">
                        <button
                          type="button"
                          onClick={() => {
                            setStepDirection(-1);
                            setSignupStep(0);
                          }}
                          className="soft-raised inline-flex max-w-full items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] font-medium text-[var(--soft-text-muted)] hover:text-[var(--soft-text)] cursor-pointer"
                        >
                          <ChevronLeft className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{fullName.trim()}</span>
                        </button>
                      </div>

                      <SoftPillInput
                        id="soft-signup-email"
                        label="Email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="email@domain.com"
                        autoComplete="email"
                        autoFocus
                        required
                        icon={<Mail className="h-[18px] w-[18px]" strokeWidth={1.75} />}
                      />
                    </motion.div>
                  )}

                  {signupStep === 2 && (
                    <motion.div
                      key="signup-step-password"
                      custom={stepDirection}
                      variants={stepMotionVariants}
                      initial="initial"
                      animate="animate"
                      exit="exit"
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="space-y-2.5"
                    >
                      <div className="flex justify-center">
                        <button
                          type="button"
                          onClick={() => {
                            setStepDirection(-1);
                            setSignupStep(1);
                          }}
                          className="soft-raised inline-flex max-w-full items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] font-medium text-[var(--soft-text-muted)] hover:text-[var(--soft-text)] cursor-pointer"
                        >
                          <ChevronLeft className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{email.trim()}</span>
                        </button>
                      </div>

                      <SoftPillInput
                        id="soft-signup-password"
                        label="Mật khẩu (tối thiểu 10 ký tự)"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Tối thiểu 10 ký tự bảo mật"
                        autoComplete="new-password"
                        autoFocus
                        required
                        minLength={10}
                        icon={<Lock className="h-[18px] w-[18px]" strokeWidth={1.75} />}
                        trailing={
                          <div className="flex items-center gap-1.5">
                            <span
                              className="text-[10.5px] font-mono font-semibold"
                              style={{
                                color:
                                  password.trim().length >= 10
                                    ? 'var(--soft-accent)'
                                    : 'var(--soft-text-muted)',
                              }}
                            >
                              {password.trim().length}/10
                            </span>
                            <button
                              type="button"
                              onClick={() => setShowPassword((prev) => !prev)}
                              className="p-1 text-[var(--soft-text-muted)] hover:text-[var(--soft-text)] transition-colors cursor-pointer"
                              title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                              aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                            >
                              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>
                        }
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <SoftStepIndicator
                total={3}
                current={signupStep}
                onSelectStep={(idx) => {
                  if (idx < signupStep) {
                    setStepDirection(-1);
                    setSignupStep(idx as 0 | 1 | 2);
                  }
                }}
              />

              <SoftCircularCta
                isLoading={isLoading}
                label={signupStep < 2 ? 'Tiếp tục' : 'Tạo tài khoản'}
              />

              <div className="pt-1 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="h-px flex-1 bg-[var(--soft-divider)]" />
                  <span className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[var(--soft-text-muted)]">
                    Hoặc
                  </span>
                  <div className="h-px flex-1 bg-[var(--soft-divider)]" />
                </div>

                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => triggerGoogleLogin()}
                  className="soft-raised flex h-11 w-full items-center justify-center gap-2.5 rounded-full text-[13px] font-semibold text-[var(--soft-text)] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <GoogleBrandSvg />
                  <span>Đăng ký bằng Google</span>
                </button>
              </div>
            </form>
          )}

          {/* 3. MÀN HÌNH XÁC THỰC EMAIL OTP */}
          {mode === 'verify-otp' && (
            <form onSubmit={handleVerifyOtpSubmit} className="space-y-5">
              <SoftPillInput
                id="soft-verify-otp"
                label="Mã OTP 6 ký tự"
                type="text"
                maxLength={6}
                value={otpToken}
                onChange={(e) => setOtpToken(e.target.value.toUpperCase())}
                placeholder="VD: 8BF4A2"
                autoFocus
                required
                icon={<KeyRound className="h-[18px] w-[18px]" strokeWidth={1.75} />}
                inputClassName="font-mono font-bold tracking-[0.3em] text-[var(--soft-accent)]"
              />

              <SoftCircularCta
                isLoading={isLoading}
                disabled={otpToken.trim().length < 6}
                showCheckIcon
                label="Kích hoạt tài khoản"
              />

              <div className="flex items-center justify-between border-t border-[var(--soft-divider)] pt-3.5 text-[12px] text-[var(--soft-text-muted)]">
                <button
                  type="button"
                  onClick={() => switchAuthMode('login')}
                  className="flex items-center gap-1 hover:text-[var(--soft-text)] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Quay lại</span>
                </button>

                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={isLoading || countdown > 0}
                  className="flex items-center gap-1.5 font-medium text-[var(--soft-accent)] hover:opacity-80 disabled:opacity-50 transition-opacity cursor-pointer disabled:cursor-not-allowed"
                >
                  <RotateCcw className={`h-3.5 w-3.5 ${countdown > 0 ? 'animate-spin' : ''}`} />
                  <span>{countdown > 0 ? `Gửi lại sau ${countdown}s` : 'Gửi lại mã'}</span>
                </button>
              </div>
            </form>
          )}

          {/* 4. MÀN HÌNH QUÊN MẬT KHẨU */}
          {mode === 'forgot-password' && (
            <form onSubmit={handleForgotPasswordSubmit} className="space-y-5">
              <div className="space-y-2">
                <SoftPillInput
                  id="soft-forgot-email"
                  label="Email tài khoản"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="email@domain.com"
                  autoComplete="email"
                  autoFocus
                  required
                  icon={<Mail className="h-[18px] w-[18px]" strokeWidth={1.75} />}
                />
                <p className="px-2 text-center text-[11px] text-[var(--soft-text-muted)]">
                  Hệ thống sẽ gửi mã OTP 6 ký tự đến địa chỉ email này.
                </p>
              </div>

              <SoftCircularCta
                isLoading={isLoading}
                disabled={!email.trim()}
                label="Gửi mã OTP"
              />

              <div className="flex justify-center border-t border-[var(--soft-divider)] pt-3.5">
                <button
                  type="button"
                  onClick={() => switchAuthMode('login')}
                  className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--soft-text-muted)] hover:text-[var(--soft-text)] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Quay lại đăng nhập</span>
                </button>
              </div>
            </form>
          )}

          {/* 5. MÀN HÌNH ĐẶT LẠI MẬT KHẨU */}
          {mode === 'reset-password' && (
            <form onSubmit={handleResetPasswordSubmit} className="space-y-3.5">
              {/* Target email recessed pill */}
              <div className="soft-inset flex items-center justify-between gap-2 rounded-full px-4 py-2 text-[11.5px]">
                <div className="flex min-w-0 items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-[var(--soft-accent)]" />
                  <span className="truncate font-mono font-medium text-[var(--soft-text)]">
                    {targetEmail || email}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => switchAuthMode('forgot-password')}
                  className="shrink-0 font-semibold text-[var(--soft-accent)] hover:underline cursor-pointer"
                >
                  Đổi email
                </button>
              </div>

              <SoftPillInput
                id="soft-reset-otp"
                label="Mã OTP (6 ký tự)"
                type="text"
                maxLength={6}
                value={otpToken}
                onChange={(e) => setOtpToken(e.target.value.toUpperCase())}
                placeholder="VD: 8BF4A2"
                autoFocus
                required
                icon={<KeyRound className="h-[18px] w-[18px]" strokeWidth={1.75} />}
                inputClassName="font-mono font-bold tracking-[0.3em] text-[var(--soft-accent)]"
              />

              <SoftPillInput
                id="soft-reset-new-password"
                label="Mật khẩu mới (≥ 10 ký tự)"
                type={showNewPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Nhập mật khẩu mới an toàn"
                autoComplete="new-password"
                required
                minLength={10}
                icon={<Lock className="h-[18px] w-[18px]" strokeWidth={1.75} />}
                trailing={
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    className="p-1 text-[var(--soft-text-muted)] hover:text-[var(--soft-text)] transition-colors cursor-pointer"
                    title={showNewPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    aria-label={showNewPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
              />

              <div>
                <SoftPillInput
                  id="soft-reset-confirm-password"
                  label="Xác nhận mật khẩu mới"
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Nhập lại mật khẩu mới"
                  autoComplete="new-password"
                  required
                  minLength={10}
                  icon={<ShieldCheck className="h-[18px] w-[18px]" strokeWidth={1.75} />}
                  trailing={
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      className="p-1 text-[var(--soft-text-muted)] hover:text-[var(--soft-text)] transition-colors cursor-pointer"
                      title={showConfirmPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      aria-label={showConfirmPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    >
                      {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  }
                />
                {confirmPassword && newPassword !== confirmPassword && (
                  <p className="mt-1.5 px-3 text-[11px] font-medium text-[var(--soft-danger)]">
                    Mật khẩu xác nhận chưa khớp.
                  </p>
                )}
              </div>

              <div className="pt-1">
                <SoftCircularCta
                  isLoading={isLoading}
                  disabled={
                    otpToken.trim().length < 6 ||
                    newPassword.trim().length < 10 ||
                    newPassword !== confirmPassword
                  }
                  showCheckIcon
                  label="Cập nhật mật khẩu"
                />
              </div>

              <div className="flex items-center justify-between border-t border-[var(--soft-divider)] pt-3 text-[12px] text-[var(--soft-text-muted)]">
                <button
                  type="button"
                  onClick={() => switchAuthMode('forgot-password')}
                  className="flex items-center gap-1 hover:text-[var(--soft-text)] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Quay lại</span>
                </button>

                <button
                  type="button"
                  onClick={handleResendResetOtp}
                  disabled={isLoading || countdown > 0}
                  className="flex items-center gap-1.5 font-medium text-[var(--soft-accent)] hover:opacity-80 disabled:opacity-50 transition-opacity cursor-pointer disabled:cursor-not-allowed"
                  title={
                    countdown > 0
                      ? `Vui lòng đợi ${countdown} giây để gửi lại`
                      : 'Gửi lại mã xác nhận qua email'
                  }
                >
                  <RotateCcw className={`h-3.5 w-3.5 ${countdown > 0 ? 'animate-spin' : ''}`} />
                  <span>{countdown > 0 ? `Gửi lại sau ${countdown}s` : 'Gửi lại mã'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </motion.div>
    </div>
  );
}
