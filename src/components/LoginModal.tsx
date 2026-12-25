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
  AlertCircle,
} from 'lucide-react';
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
import LoginVortexCanvas from './auth/LoginVortexCanvas';

export type AuthModalMode = 'login' | 'signup' | 'verify-otp' | 'forgot-password' | 'reset-password';
type LoginTransitionStage = 'idle' | 'confirmed' | 'collapsing' | 'logo' | 'docking';

interface MorphGeometry {
  startDx: number;
  startDy: number;
  dockDx: number;
  dockDy: number;
  dockScale: number;
  portalLabel: string;
}

const MEDALLION_SIZE = 104;

const getPortalTagline = (normalizedRole: string | null) => {
  if (normalizedRole === 'admin') return 'Admin Atelier';
  if (normalizedRole === 'manager') return 'Manager Hub';
  if (normalizedRole === 'staff') return 'Staff Atelier';
  return 'Studio 3D';
};

const measureDockTarget = (normalizedRole: string | null) => {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;

  if (typeof document !== 'undefined') {
    const logoEl = document.querySelector('[data-portal-logo]');
    if (logoEl) {
      const rect = logoEl.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        return {
          dockDx: rect.left + rect.width / 2 - vw / 2,
          dockDy: rect.top + rect.height / 2 - vh / 2,
          dockScale: rect.width / MEDALLION_SIZE,
        };
      }
    }
  }

  // Pixel-accurate fallbacks matching Admin/Manager/Staff Sidebar (44, 46, 44px) & UserSidebar (36, 36, 40px)
  const isPortalRole =
    normalizedRole === 'admin' || normalizedRole === 'manager' || normalizedRole === 'staff';
  const targetX = isPortalRole ? 44 : 36;
  const targetY = isPortalRole ? 46 : 36;
  const targetSize = isPortalRole ? 44 : 40;
  return {
    dockDx: targetX - vw / 2,
    dockDy: targetY - vh / 2,
    dockScale: targetSize / MEDALLION_SIZE,
  };
};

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

type ApiErrorShape = {
  response?: {
    status?: number;
    data?: {
      detail?: string;
      message?: string;
      title?: string;
      errors?: Record<string, string[] | string>;
    };
  };
  message?: string;
};

const extractAuthError = (err: unknown, fallback: string): string => {
  const error = err as ApiErrorShape;
  const status = error?.response?.status;
  const data = error?.response?.data;
  const firstValidationError = data?.errors
    ? Object.values(data.errors).flat().find((v) => typeof v === 'string' && v.trim().length > 0)
    : undefined;
  const rawMsg =
    data?.detail ||
    data?.message ||
    firstValidationError ||
    data?.title ||
    '';
  const lower = rawMsg.toLowerCase();

  if (!error?.response) {
    return 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra mạng và thử lại.';
  }
  if (status === 401) {
    if (
      !rawMsg ||
      lower.includes('invalid') ||
      lower.includes('unauthorized') ||
      lower.includes('incorrect') ||
      lower.includes('wrong')
    ) {
      return 'Email hoặc mật khẩu không chính xác. Vui lòng kiểm tra lại.';
    }
    return rawMsg;
  }
  if (status === 423) {
    if (!rawMsg) {
      return 'Tài khoản tạm thời bị khóa do nhập sai nhiều lần. Vui lòng thử lại sau.';
    }
    return lower.includes('khóa') ? rawMsg : `Tài khoản tạm bị khóa: ${rawMsg}`;
  }
  if (status === 429) {
    return 'Thao tác quá nhanh, vui lòng chờ trong giây lát rồi thử lại.';
  }
  if (status && status >= 500) {
    return rawMsg || 'Máy chủ đang gặp sự cố. Vui lòng thử lại sau.';
  }

  return rawMsg || fallback;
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
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(0);
  const [transitionStage, setTransitionStage] = useState<LoginTransitionStage>('idle');
  const [morphGeo, setMorphGeo] = useState<MorphGeometry>({
    startDx: 0,
    startDy: -110,
    dockDx: -676,
    dockDy: -404,
    dockScale: 44 / MEDALLION_SIZE,
    portalLabel: 'Studio 3D',
  });
  const medallionWrapRef = useRef<HTMLDivElement | null>(null);
  const successTimersRef = useRef<number[]>([]);

  const clearSuccessTimers = useCallback(() => {
    successTimersRef.current.forEach((id) => window.clearTimeout(id));
    successTimersRef.current = [];
  }, []);

  useEffect(() => () => clearSuccessTimers(), [clearSuccessTimers]);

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
    setTransitionStage('idle');
    setAuthError(null);
    setAuthNotice(null);
  }, []);

  const handleClose = useCallback(() => {
    clearSuccessTimers();
    resetProgressSteps();
    setPassword('');
    setOtpToken('');
    if (controlledOnClose) {
      controlledOnClose();
    } else {
      setInternalIsOpen(false);
    }
  }, [clearSuccessTimers, controlledOnClose, resetProgressSteps]);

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
      if (e.key === 'Escape' && isOpen && transitionStage === 'idle') {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, transitionStage, handleClose]);

  const startResendCountdown = () => setCountdown(60);

  const completeAuthenticatedFlow = useCallback(
    (role?: string | null) => {
      clearSuccessTimers();

      const effectiveRole = role || getRoleFromAccessToken();
      const normalizedRole = normalizeRole(effectiveRole);
      const isPortalRole =
        normalizedRole === 'admin' || normalizedRole === 'staff' || normalizedRole === 'manager';
      const targetUrl = isPortalRole ? getPostLoginRedirect(effectiveRole) : null;

      // Capture exact fingerprint medallion screen rect before collapse begins
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
      const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
      const medRect = medallionWrapRef.current?.getBoundingClientRect();
      const startDx = medRect ? medRect.left + medRect.width / 2 - vw / 2 : 0;
      const startDy = medRect ? medRect.top + medRect.height / 2 - vh / 2 : -110;
      const initialDock = measureDockTarget(normalizedRole);

      setMorphGeo({
        startDx,
        startDy,
        dockDx: initialDock.dockDx,
        dockDy: initialDock.dockDy,
        dockScale: initialDock.dockScale,
        portalLabel: getPortalTagline(normalizedRole),
      });

      // Stage 1 (0..300ms): Progress ring hits 100% + "Bạn đã đăng nhập" confirmation
      setAuthSucceeded(true);
      setTransitionStage('confirmed');

      // Stage 2 (300..800ms): Whole cream circle & login card swirl & collapse into the center fingerprint circle
      const tCollapse = window.setTimeout(() => {
        setTransitionStage('collapsing');
      }, 300);

      // Stage 3 (800..1340ms): Inside the centered vortex eye, fingerprint spins into THE BOYS logo
      const tLogo = window.setTimeout(() => {
        setTransitionStage('logo');
      }, 800);

      // Navigate silently underneath the live vortex curtain before docking begins
      const tNavigate = window.setTimeout(() => {
        if (targetUrl) {
          navigate(targetUrl, { replace: true });
        }
      }, 1060);

      // Stage 4 (1340..1880ms): Re-measure live [data-portal-logo], fly logo to top-left corner & dissolve vortex
      const tDock = window.setTimeout(() => {
        const liveDock = measureDockTarget(normalizedRole);
        setMorphGeo((prev) => ({
          ...prev,
          dockDx: liveDock.dockDx,
          dockDy: liveDock.dockDy,
          dockScale: liveDock.dockScale,
        }));
        setTransitionStage('docking');
      }, 1340);

      // Finish (1920ms): Unmount overlay cleanly leaving live sidebar logo seated
      const tDone = window.setTimeout(() => {
        handleClose();
        onLoginSuccess?.();
      }, 1920);

      successTimersRef.current = [tCollapse, tLogo, tNavigate, tDock, tDone];
    },
    [clearSuccessTimers, handleClose, navigate, onLoginSuccess]
  );

  // Xử lý Đăng Nhập từng bước (Email -> Mật khẩu -> Xác thực)
  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (authSucceeded || isLoading) return;
    setAuthError(null);
    setAuthNotice(null);

    const cleanEmail = email.trim().toLowerCase();
    if (loginStep === 0) {
      if (!cleanEmail) {
        setAuthError('Vui lòng nhập địa chỉ Email.');
        return;
      }
      setStepDirection(1);
      setLoginStep(1);
      return;
    }

    if (!cleanEmail || !password.trim()) {
      setAuthError('Vui lòng nhập đầy đủ Email và Mật khẩu.');
      return;
    }

    setIsLoading(true);
    try {
      const response = await login({ email: cleanEmail, password: password.trim() });
      setAuthError(null);
      setAuthNotice(null);
      completeAuthenticatedFlow(response?.user?.role);
    } catch (err: unknown) {
      const message = extractAuthError(err, 'Email hoặc mật khẩu không chính xác.');
      const lower = message.toLowerCase();
      if (lower.includes('chưa được xác thực email') || lower.includes('email not verified')) {
        setTargetEmail(cleanEmail);
        switchAuthMode('verify-otp');
        setAuthNotice(message);
        startResendCountdown();
        return;
      }
      setAuthError(message);
    } finally {
      setIsLoading(false);
    }
  };

  // Xử lý Đăng Nhập qua Google OAuth2
  const triggerGoogleLogin = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      if (!tokenResponse.access_token) {
        setAuthError('Không nhận được mã xác thực từ Google.');
        return;
      }

      setAuthError(null);
      setAuthNotice(null);
      setIsLoading(true);
      try {
        const response = await googleLogin(undefined, tokenResponse.access_token);
        completeAuthenticatedFlow(response?.user?.role);
      } catch (err: unknown) {
        setAuthError(extractAuthError(err, 'Đăng nhập qua tài khoản Google thất bại.'));
      } finally {
        setIsLoading(false);
      }
    },
    onError: () => {
      setAuthError('Đăng nhập Google bị gián đoạn hoặc thất bại. Vui lòng thử lại.');
    },
  });

  // Xử lý Đăng Ký từng bước (Họ tên -> Email -> Mật khẩu)
  const handleSignUpSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setAuthError(null);
    setAuthNotice(null);

    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    if (signupStep === 0) {
      if (!cleanName) {
        setAuthError('Vui lòng nhập Họ và tên của bạn.');
        return;
      }
      setStepDirection(1);
      setSignupStep(1);
      return;
    }

    if (signupStep === 1) {
      if (!cleanEmail || !cleanEmail.includes('@')) {
        setAuthError('Vui lòng nhập địa chỉ Email hợp lệ.');
        return;
      }
      setStepDirection(1);
      setSignupStep(2);
      return;
    }

    if (!cleanEmail || !cleanName || !cleanPassword) {
      setAuthError('Vui lòng điền đầy đủ Họ tên, Email và Mật khẩu.');
      return;
    }

    if (cleanPassword.length < 10) {
      setAuthError('Mật khẩu bảo mật phải có tối thiểu 10 ký tự.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await register({
        email: cleanEmail,
        fullName: cleanName,
        password: cleanPassword,
      });
      setTargetEmail(cleanEmail);
      switchAuthMode('verify-otp');
      setAuthNotice(res.message || 'Đăng ký thành công. Nhập mã OTP gửi tới email.');
      startResendCountdown();
    } catch (err: unknown) {
      setAuthError(extractAuthError(err, 'Không thể tạo tài khoản. Vui lòng thử lại.'));
    } finally {
      setIsLoading(false);
    }
  };

  // Xử lý Xác thực Email OTP
  const handleVerifyOtpSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setAuthError(null);
    setAuthNotice(null);
    const cleanOtp = otpToken.trim();
    if (cleanOtp.length < 6) {
      setAuthError('Mã OTP xác thực gồm 6 ký tự.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await verifyEmail({ token: cleanOtp, email: targetEmail });
      setOtpToken('');
      switchAuthMode('login');
      setAuthNotice(res.message || 'Xác thực email thành công. Bạn có thể đăng nhập ngay.');
    } catch (err: unknown) {
      setAuthError(extractAuthError(err, 'Mã OTP không hợp lệ hoặc đã hết hạn.'));
    } finally {
      setIsLoading(false);
    }
  };

  // Xử lý Gửi lại mã OTP xác thực email
  const handleResendOtp = async () => {
    if (countdown > 0 || isLoading) return;
    setAuthError(null);
    if (!targetEmail) {
      setAuthError('Không xác định được email để gửi lại mã.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await resendVerificationOtp({ email: targetEmail });
      setAuthNotice(res.message || 'Đã gửi lại mã OTP. Vui lòng kiểm tra hòm thư.');
      startResendCountdown();
    } catch (err: unknown) {
      setAuthError(extractAuthError(err, 'Không thể gửi lại mã OTP. Vui lòng thử lại.'));
    } finally {
      setIsLoading(false);
    }
  };

  // Xử lý Quên mật khẩu - Bước 1
  const handleForgotPasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setAuthError(null);
    setAuthNotice(null);
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail) {
      setAuthError('Vui lòng nhập địa chỉ email tài khoản cần khôi phục.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await forgotPassword({ email: cleanEmail });
      setTargetEmail(cleanEmail);
      setOtpToken('');
      setNewPassword('');
      setConfirmPassword('');
      switchAuthMode('reset-password');
      setAuthNotice(res.message || 'Mã xác nhận OTP đã được gửi đến email của bạn.');
      startResendCountdown();
    } catch (err: unknown) {
      setAuthError(extractAuthError(err, 'Không thể gửi mã khôi phục. Vui lòng kiểm tra lại email.'));
    } finally {
      setIsLoading(false);
    }
  };

  // Xử lý Gửi lại mã OTP qua email sau 60s
  const handleResendResetOtp = async () => {
    if (countdown > 0 || isLoading) return;
    setAuthError(null);
    const target = targetEmail || email.trim().toLowerCase();
    if (!target) {
      setAuthError('Không tìm thấy email tài khoản để gửi lại mã.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await forgotPassword({ email: target });
      setAuthNotice(res.message || 'Đã gửi lại mã xác nhận OTP về email của bạn.');
      startResendCountdown();
    } catch (err: unknown) {
      setAuthError(extractAuthError(err, 'Không thể gửi lại mã xác nhận. Vui lòng thử lại.'));
    } finally {
      setIsLoading(false);
    }
  };

  // Xử lý Đặt lại mật khẩu - Bước 2
  const handleResetPasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setAuthError(null);
    setAuthNotice(null);
    const cleanOtp = otpToken.trim();
    const cleanNewPass = newPassword.trim();
    const cleanConfirmPass = confirmPassword.trim();

    if (!cleanOtp) {
      setAuthError('Vui lòng nhập mã token OTP 6 ký tự nhận từ email.');
      return;
    }

    if (cleanOtp.length < 6) {
      setAuthError('Mã token OTP xác thực gồm 6 ký tự.');
      return;
    }

    if (!cleanNewPass) {
      setAuthError('Vui lòng nhập mật khẩu mới.');
      return;
    }

    if (cleanNewPass.length < 10) {
      setAuthError('Mật khẩu mới bảo mật phải có tối thiểu 10 ký tự.');
      return;
    }

    if (cleanNewPass !== cleanConfirmPass) {
      setAuthError('Mật khẩu xác nhận không khớp với mật khẩu mới.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await resetPassword({
        token: cleanOtp,
        newPassword: cleanNewPass,
      });
      setPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setOtpToken('');
      switchAuthMode('login');
      setAuthNotice(res.message || 'Đặt lại mật khẩu thành công. Hãy đăng nhập với mật khẩu mới.');
    } catch (err: unknown) {
      setAuthError(extractAuthError(err, 'Không thể đặt lại mật khẩu. Vui lòng kiểm tra lại mã OTP.'));
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  const isDark = softTheme === 'dark';
  const showSegmentedTabs = mode === 'login' || mode === 'signup';

  // Compute medallion visual state & progress arc (0..1)
  // Keep fingerprint visible while ring hits 100% & collapses, then morph directly into THE BOYS logo
  const medallionVariant =
    transitionStage === 'logo' || transitionStage === 'docking'
      ? 'logo'
      : mode === 'verify-otp'
        ? 'otp'
        : mode === 'forgot-password' || mode === 'reset-password'
          ? 'shield'
          : 'fingerprint';

  const medallionProgress = (() => {
    if (authSucceeded) return 1;

    const ratio = (len: number, target: number) =>
      Math.min(1, Math.max(0, len) / target);

    const emailSlice = (val: string, sliceMax: number) => {
      const trimmed = val.trim();
      if (!trimmed) return 0;
      const atIdx = trimmed.indexOf('@');
      const hasAt = atIdx > 0;
      const hasDomainDot = hasAt && trimmed.indexOf('.', atIdx + 2) > -1;
      const base = ratio(trimmed.length, 14) * (sliceMax * 0.76);
      const bonus = (hasAt ? sliceMax * 0.12 : 0) + (hasDomainDot ? sliceMax * 0.12 : 0);
      return Math.min(sliceMax, base + bonus);
    };

    if (mode === 'login') {
      // 2-step Login: Step 0 (Email) fills 0 -> 0.50 as you type; Step 1 (Password) fills 0.50 -> 0.95 (1.00 on success)
      if (loginStep === 0) {
        return emailSlice(email, 0.5);
      }
      return 0.5 + ratio(password.trim().length, 10) * 0.45;
    }

    if (mode === 'signup') {
      // 3-step Signup: each step owns 1/3 of the ring, starting at 0 and advancing per character typed
      const stepSlice = 1 / 3;
      if (signupStep === 0) {
        return ratio(fullName.trim().length, 10) * stepSlice;
      }
      if (signupStep === 1) {
        return stepSlice + emailSlice(email, stepSlice);
      }
      return stepSlice * 2 + ratio(password.trim().length, 10) * stepSlice;
    }

    if (mode === 'verify-otp') {
      return ratio(otpToken.trim().length, 6);
    }

    if (mode === 'forgot-password') {
      return emailSlice(email, 0.5);
    }

    // reset-password: OTP (0.34) + New password (0.33) + Confirm password match (0.33)
    const otpPart = ratio(otpToken.trim().length, 6) * 0.34;
    const newPassPart = ratio(newPassword.trim().length, 10) * 0.33;
    const confirmPart = confirmPassword.trim()
      ? (newPassword === confirmPassword
          ? 0.33
          : ratio(confirmPassword.trim().length, Math.max(10, newPassword.trim().length)) * 0.22)
      : 0;
    return Math.min(1, otpPart + newPassPart + confirmPart);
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

  const isMorphing =
    transitionStage === 'collapsing' ||
    transitionStage === 'logo' ||
    transitionStage === 'docking';

  return (
    <div
      data-theme={softTheme}
      data-transition-stage={transitionStage}
      className="soft-auth-root fixed inset-0 z-[120] flex items-center justify-center overflow-hidden p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && transitionStage === 'idle') handleClose();
      }}
    >
      {/* Layer 0: Solid Vermilion Fallback + Static-Until-Success Cream & Vermilion WebGL Vortex */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: transitionStage === 'docking' ? 0 : 1 }}
        transition={{
          duration: transitionStage === 'docking' ? 0.5 : 0.3,
          ease: [0.22, 1, 0.36, 1],
        }}
        className="pointer-events-none fixed inset-0"
        style={{ backgroundColor: 'var(--soft-stage-outer)' }}
      >
        <LoginVortexCanvas
          stage={transitionStage}
          isDark={isDark}
          dockOffsetX={morphGeo.dockDx}
          dockOffsetY={morphGeo.dockDy}
        />
      </motion.div>

      {/* Layer 2: Hero Morph Orb (Swirling Vortex Core -> Fingerprint morphs into THE BOYS Logo -> Docks to Top-Left Corner) */}
      {isMorphing && (
        <motion.div
          aria-hidden="true"
          data-login-morph-orb={transitionStage}
          initial={{
            x: morphGeo.startDx,
            y: morphGeo.startDy,
            scale: 1,
            opacity: 1,
          }}
          animate={
            transitionStage === 'collapsing'
              ? { x: 0, y: 0, scale: 1.05, opacity: 1 }
              : transitionStage === 'logo'
                ? { x: 0, y: 0, scale: 1.08, opacity: 1 }
                : {
                    x: morphGeo.dockDx,
                    y: morphGeo.dockDy,
                    scale: morphGeo.dockScale,
                    opacity: 1,
                  }
          }
          transition={
            transitionStage === 'docking'
              ? { duration: 0.54, ease: [0.22, 1, 0.36, 1] }
              : { duration: 0.46, ease: [0.22, 1, 0.36, 1] }
          }
          className="pointer-events-none fixed left-1/2 top-1/2 z-30 flex flex-col items-center"
          style={{
            width: MEDALLION_SIZE,
            height: MEDALLION_SIZE,
            marginLeft: -MEDALLION_SIZE / 2,
            marginTop: -MEDALLION_SIZE / 2,
          }}
        >
          {/* Spinning Cream & Vermilion Vortex Ring hugging the orb as streams swirl into the logo */}
          <motion.svg
            viewBox="0 0 140 140"
            className="pointer-events-none absolute -inset-[18px] h-[140px] w-[140px]"
            initial={{ rotate: 0, opacity: 0, scale: 1.35 }}
            animate={
              transitionStage === 'collapsing'
                ? { rotate: 240, opacity: 0.95, scale: 1.04 }
                : transitionStage === 'logo'
                  ? { rotate: 520, opacity: 0.85, scale: 1 }
                  : { rotate: 760, opacity: 0, scale: 0.72 }
            }
            transition={{
              duration: transitionStage === 'docking' ? 0.42 : 0.65,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            <circle
              cx="70"
              cy="70"
              r="62"
              fill="none"
              stroke="#F6F3EE"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeDasharray="92 48 34 62"
              opacity="0.88"
            />
            <circle
              cx="70"
              cy="70"
              r="55"
              fill="none"
              stroke="#EC553C"
              strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray="66 44 26 52"
              opacity="0.92"
            />
          </motion.svg>

          <SoftMedallion
            variant={transitionStage === 'collapsing' ? 'fingerprint' : 'logo'}
            progress={transitionStage === 'docking' ? 0 : 1}
            isLoading={false}
            isDark={isDark}
            className="soft-medallion-morph"
          />

          {/* Centered brand wordmark underneath logo (absolutely positioned so orb stays a perfect 104x104 circle) */}
          <AnimatePresence>
            {transitionStage === 'logo' && (
              <motion.div
                key="brand-splash-caption"
                initial={{ opacity: 0, y: 10, filter: 'blur(6px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: -6, filter: 'blur(4px)' }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute top-full left-1/2 mt-5 flex -translate-x-1/2 flex-col items-center whitespace-nowrap rounded-full bg-[#3A0B07]/68 px-4 py-1.5 text-center backdrop-blur-xs"
              >
                <span className="text-[14px] font-bold tracking-[0.22em] text-[#F6F3EE]">
                  THE BOYS
                </span>
                <span className="mt-0.5 text-[10.5px] font-medium tracking-[0.06em] text-[#F6F3EE]/85">
                  {morphGeo.portalLabel}
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}

      {/* Layer 3: Interactive Soft UI Login Card (swirls & implodes into the vortex center on success) */}
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12, rotate: 0 }}
        animate={
          isMorphing
            ? { opacity: 0, scale: 0.18, y: 0, rotate: -26, filter: 'blur(9px)' }
            : { opacity: 1, scale: 1, y: 0, rotate: 0, filter: 'blur(0px)' }
        }
        transition={
          isMorphing
            ? { duration: 0.38, ease: [0.65, 0, 0.25, 1] }
            : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
        }
        className={`relative z-20 w-full max-w-[392px] flex flex-col items-center ${
          isMorphing ? 'pointer-events-none' : ''
        }`}
      >
        {/* Top Floating Controls Bar (Theme Toggle Switch + Close Button) */}
        <div className="mb-3 flex w-full items-center justify-end gap-2.5 px-1">
          <div className="rounded-full shadow-[0_8px_22px_rgba(45,8,4,0.30)]">
            <SoftThemeToggle theme={softTheme} onToggle={toggleSoftTheme} />
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Đóng bảng đăng nhập"
            title="Đóng"
            className="soft-raised group flex h-8 w-8 items-center justify-center rounded-full text-[var(--soft-text-muted)] shadow-[0_8px_22px_rgba(45,8,4,0.30)] hover:text-[var(--soft-text)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--soft-accent)]"
          >
            <X className="h-4 w-4 transition-transform duration-200 group-hover:rotate-90" />
          </button>
        </div>

        {/* Main Soft UI Neumorphic Card */}
        <div className="soft-auth-card no-scrollbar relative w-full max-h-[92vh] overflow-y-auto rounded-[32px] px-7 py-6 sm:px-8 sm:py-6">
          {/* Segmented Pill Switcher (Sign in | Join) — persistent sliding thumb */}
          {showSegmentedTabs && (
            <div className="soft-inset relative mx-auto mb-5 grid w-full max-w-[244px] grid-cols-2 rounded-full p-1">
              <motion.span
                aria-hidden="true"
                initial={false}
                animate={{ x: mode === 'signup' ? '100%' : '0%' }}
                transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.9 }}
                className="soft-thumb pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full"
              />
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
                    className={`relative z-10 rounded-full py-2 text-[13px] transition-colors duration-200 cursor-pointer ${
                      isActive
                        ? 'font-semibold text-[var(--soft-text)]'
                        : 'font-medium text-[var(--soft-text-muted)] hover:text-[var(--soft-text)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Center Biometric / Progress Medallion */}
          <div
            ref={medallionWrapRef}
            className={`mb-4 flex justify-center transition-opacity duration-75 ${
              isMorphing ? 'opacity-0' : 'opacity-100'
            }`}
          >
            <SoftMedallion
              variant={medallionVariant}
              progress={medallionProgress}
              isLoading={isLoading}
              isDark={isDark}
            />
          </div>

          {/* Centered Geometric Title + Fixed-Slot Subtitle / Inline Error (zero height jump, zero scrollbar) */}
          <div className="mb-4 text-center">
            <h2 className="text-[22px] font-bold tracking-[-0.02em] text-[var(--soft-text)]">
              {heading}
            </h2>

            <div className="mt-1.5 flex min-h-[38px] items-center justify-center">
              <AnimatePresence mode="wait" initial={false}>
                {authError && !authSucceeded ? (
                  <motion.div
                    key={`err-${authError}`}
                    role="alert"
                    aria-live="assertive"
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.18 }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--soft-accent-soft)] px-3 py-1.5 text-center text-[11.5px] font-medium leading-snug text-[var(--soft-accent)]"
                  >
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                    <span>{authError}</span>
                  </motion.div>
                ) : authNotice && !authSucceeded ? (
                  <motion.p
                    key={`notice-${authNotice}`}
                    role="status"
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.18 }}
                    className="text-[12px] font-medium leading-snug text-[var(--soft-accent)]"
                  >
                    {authNotice}
                  </motion.p>
                ) : (
                  <motion.p
                    key={`sub-${mode}-${authSucceeded}`}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.18 }}
                    className="text-[12.5px] leading-relaxed text-[var(--soft-text-muted)]"
                  >
                    {subtitle}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* 1. MÀN HÌNH ĐĂNG NHẬP (3-STEP SOFT FLOW) */}
          {mode === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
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
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (authError) setAuthError(null);
                        }}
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
                            setAuthError(null);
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
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (authError) setAuthError(null);
                        }}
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
            <form onSubmit={handleSignUpSubmit} className="space-y-4">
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
