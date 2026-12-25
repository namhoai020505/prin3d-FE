import { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useVTNavigate as useNavigate } from '../../hooks/useVTNavigate';
import {
  User as UserIcon,
  LogOut,
  ChevronRight,
  ShieldCheck,
  Zap,
  Home,
  Box,
  Package,
  Tag,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import logoTheBoy from '../../assets/images/LOGOTheBoy.png';
import {
  AUTH_SESSION_EVENT,
  getAccessToken,
  getAuthFullName,
  getPostLoginRedirect,
  getRoleFromAccessToken,
  isAdminRole,
  isManagerRole,
  isStaffRole,
} from '../../lib/auth';
import { getMe, logout, revokeAllSessions, type CurrentUserDto } from '../../services/authService';
import NotificationBellV2 from '../../components/NotificationBellV2';

export interface UserSidebarProps {
  collapsed?: boolean;
  isStudioOverlay?: boolean;
  onToggleCollapse?: () => void;
}

const ITEM_PITCH_PX = 48; // h-11 (44px) + gap-1 (4px)

export default function UserSidebar({
  collapsed = true,
  isStudioOverlay = false,
  onToggleCollapse,
}: UserSidebarProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const [token, setToken] = useState<string | null>(() => getAccessToken());
  const [fullName, setFullName] = useState<string | null>(() => getAuthFullName());
  const [currentUser, setCurrentUser] = useState<CurrentUserDto | null>(null);

  const accountMenuRef = useRef<HTMLDivElement>(null);

  // Sync auth state & fetch live credits
  useEffect(() => {
    const handleAuthChange = () => {
      setToken(getAccessToken());
      setFullName(getAuthFullName());
    };
    window.addEventListener(AUTH_SESSION_EVENT, handleAuthChange);
    return () => window.removeEventListener(AUTH_SESSION_EVENT, handleAuthChange);
  }, []);

  useEffect(() => {
    let isMounted = true;
    if (token) {
      void getMe()
        .then((profile) => {
          if (isMounted) setCurrentUser(profile);
        })
        .catch(() => {});
    } else {
      void Promise.resolve().then(() => {
        if (isMounted) setCurrentUser(null);
      });
    }
    return () => {
      isMounted = false;
    };
  }, [token]);

  // Close account menu on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setIsAccountMenuOpen(false);
      }
    };
    if (isAccountMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isAccountMenuOpen]);

  const isLoggedIn = Boolean(token);
  const roleFromToken = getRoleFromAccessToken(token);
  const isManagementUser = Boolean(
    (currentUser &&
      (isAdminRole(currentUser.role) ||
        isStaffRole(currentUser.role) ||
        isManagerRole(currentUser.role))) ||
      (roleFromToken &&
        (isAdminRole(roleFromToken) ||
          isStaffRole(roleFromToken) ||
          isManagerRole(roleFromToken))),
  );

  const handleProfileClick = () => {
    if (isLoggedIn) {
      setIsAccountMenuOpen((prev) => !prev);
    } else {
      window.dispatchEvent(
        new CustomEvent('idea2model:open-login-modal', { detail: { mode: 'login' } }),
      );
    }
  };

  const handleNavClick = (path: string) => {
    setIsAccountMenuOpen(false);
    navigate(path);
  };

  const handleLogout = async () => {
    setIsAccountMenuOpen(false);
    await logout();
    navigate('/');
  };

  const handleRevokeAllSessions = async () => {
    setIsAccountMenuOpen(false);
    if (!window.confirm('Bạn có chắc muốn đăng xuất khỏi mọi thiết bị?')) return;
    await revokeAllSessions();
    navigate('/');
    window.dispatchEvent(
      new CustomEvent('idea2model:open-login-modal', { detail: { mode: 'login' } }),
    );
  };

  const managementPath = getPostLoginRedirect(currentUser?.role || roleFromToken);

  const navItems = [
    {
      label: 'Trang chủ',
      path: '/',
      icon: Home,
      isActive: location.pathname === '/',
    },
    {
      label: 'Studio 3D',
      path: '/create',
      icon: Box,
      isActive: location.pathname.startsWith('/create'),
    },
    {
      label: 'Đơn in 3D',
      path: '/my-bookings',
      icon: Package,
      isActive: location.pathname.startsWith('/my-bookings'),
    },
    {
      label: 'Bảng giá in',
      path: '/ticket-prices',
      icon: Tag,
      isActive: location.pathname.startsWith('/ticket-prices'),
    },
    ...(isManagementUser
      ? [
          {
            label: 'Trung tâm quản trị',
            path: managementPath,
            icon: LayoutDashboard,
            isActive:
              location.pathname.startsWith('/admin') ||
              location.pathname.startsWith('/manager') ||
              location.pathname.startsWith('/staff'),
          },
        ]
      : []),
  ];

  const activeIndex = navItems.findIndex((item) => item.isActive);
  const showLabels = !collapsed;
  const totalCredits =
    (currentUser?.freeTrialRemaining ?? 0) + (currentUser?.purchasedRemaining ?? 0);

  return (
    <aside
      data-choreo="sidebar"
      className={[
        'fixed left-0 top-0 bottom-0 z-[60] flex h-dvh shrink-0 flex-col items-center justify-between py-4 md:py-5 select-none overflow-visible transition-[width,padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
        'w-[64px] px-1',
        collapsed ? 'md:w-[88px] md:px-3' : 'md:w-[248px] md:px-4',
      ].join(' ')}
    >
      {/* Top Brand Emblem (identical circular medallion to Admin / Manager / Staff) */}
      <button
        type="button"
        onClick={() => handleNavClick('/')}
        title="THE BOYS — Về trang chủ"
        className={`group flex w-full items-center gap-3 rounded-full text-left transition-colors duration-200 hover:opacity-95 cursor-pointer ${
          showLabels
            ? isStudioOverlay
              ? 'justify-center md:justify-start md:bg-white/95 md:backdrop-blur-md md:border md:border-black/10 md:shadow-[0_10px_28px_rgba(0,0,0,0.28)] md:p-1.5 md:pr-4'
              : 'justify-center md:justify-start px-1 py-1'
            : 'justify-center px-1 py-1'
        }`}
      >
        <div
          data-portal-logo="user"
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--bento-surface)] border border-[var(--bento-border)] ${
            isStudioOverlay ? 'shadow-[0_10px_28px_rgba(0,0,0,0.34)]' : 'shadow-[var(--bento-shadow)]'
          }`}
        >
          <img
            src={logoTheBoy}
            alt="THE BOYS"
            className="h-7 w-7 object-contain"
          />
        </div>
        {showLabels && (
          <div className="hidden md:block min-w-0">
            <div className="truncate text-[14px] font-bold tracking-[-0.02em] text-[var(--bento-ink)]">
              THE BOYS
            </div>
            <div className="truncate text-[11px] font-medium text-[var(--bento-muted)]">
              Studio In 3D
            </div>
          </div>
        )}
      </button>

      {/* Center Floating Pill Navigation Rail */}
      <nav
        aria-label="Customer navigation"
        className={`bento-pill-rail my-4 flex min-h-0 w-full flex-1 flex-col justify-between overflow-visible p-1.5 md:p-2 transition-[border-radius,box-shadow] duration-300 ${
          showLabels ? 'rounded-full md:rounded-[28px]' : 'rounded-full'
        } ${isStudioOverlay ? '!shadow-[0_16px_40px_rgba(0,0,0,0.34)] !bg-white/95 backdrop-blur-md' : ''}`}
      >
        {/* Main Navigation Items with Persistent Spring-Gliding Active Circle/Pill */}
        <div className="relative flex flex-col gap-1">
          {activeIndex >= 0 && (
            <motion.span
              aria-hidden="true"
              initial={false}
              animate={{ y: activeIndex * ITEM_PITCH_PX }}
              transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.9 }}
              className="pointer-events-none absolute top-0 left-0 right-0 h-11 rounded-full bg-[var(--bento-active-bg)] shadow-[0_6px_16px_rgba(24,22,20,0.18)]"
            />
          )}

          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.path} className="relative group w-full">
                <button
                  type="button"
                  onClick={() => handleNavClick(item.path)}
                  onMouseEnter={() => {
                    if (item.path === '/create') {
                      void import('../../pages/user/Create3DStudio');
                    }
                  }}
                  title={item.label}
                  aria-label={item.label}
                  aria-current={item.isActive ? 'page' : undefined}
                  className={`relative z-10 flex h-11 w-full items-center rounded-full transition-colors duration-200 cursor-pointer ${
                    showLabels
                      ? 'justify-center px-0 md:justify-start md:gap-3 md:px-3.5'
                      : 'justify-center px-0'
                  } ${
                    item.isActive
                      ? 'text-[var(--bento-active-fg)]'
                      : 'text-[var(--bento-muted)] hover:text-[var(--bento-ink)]'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.8} />
                  <span
                    className={
                      showLabels
                        ? 'hidden md:inline truncate text-[13px] font-semibold'
                        : 'sr-only'
                    }
                  >
                    {item.label}
                  </span>
                </button>

                {/* Crisp floating tooltip when compact */}
                {!showLabels && (
                  <div className="pointer-events-none hidden md:block absolute left-full top-1/2 -translate-y-1/2 ml-3.5 px-3 py-1.5 bg-[#181615] text-[#FCFBF8] text-[11.5px] font-semibold rounded-full whitespace-nowrap shadow-[0_8px_22px_rgba(24,22,20,0.18)] z-[80] transition-[opacity,transform] duration-150 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0">
                    {item.label}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Lower Utility Controls inside the Floating Pill */}
        <div className="mt-4 flex flex-col items-center gap-1 border-t border-[var(--bento-border)] pt-3">
          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title={collapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thành thanh biểu tượng'}
              aria-label={collapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}
              className={`hidden md:flex h-10 w-full items-center rounded-full text-[var(--bento-muted)] hover:bg-[var(--bento-surface-soft)] hover:text-[var(--bento-ink)] transition-colors cursor-pointer ${
                showLabels ? 'justify-start gap-3 px-3.5' : 'justify-center'
              }`}
            >
              {collapsed ? (
                <PanelLeftOpen className="h-[17px] w-[17px] shrink-0" strokeWidth={1.75} />
              ) : (
                <PanelLeftClose className="h-[17px] w-[17px] shrink-0" strokeWidth={1.75} />
              )}
              <span className={showLabels ? 'truncate text-[12.5px] font-medium' : 'sr-only'}>
                {collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
              </span>
            </button>
          )}

          {isLoggedIn && <NotificationBellV2 placement="sidebar" expanded={showLabels} />}
        </div>
      </nav>

      {/* Bottom Detached Account & Logout Controls (matching Admin / Manager / Staff) */}
      <div
        ref={accountMenuRef}
        className={`relative flex w-full items-center gap-2 transition-colors duration-200 ${
          showLabels
            ? isStudioOverlay
              ? 'flex-col md:flex-row md:justify-between md:rounded-full md:bg-white/95 md:backdrop-blur-md md:border md:border-black/10 md:shadow-[0_12px_30px_rgba(0,0,0,0.3)] md:p-1.5'
              : 'flex-col md:flex-row md:justify-between md:px-1'
            : 'flex-col'
        }`}
      >
        <button
          type="button"
          onClick={handleProfileClick}
          title={isLoggedIn ? `Tài khoản: ${fullName || 'Người dùng'}` : 'Đăng nhập / Đăng ký'}
          className={`flex items-center gap-2.5 min-w-0 group cursor-pointer ${
            showLabels ? 'justify-center md:justify-start' : 'justify-center'
          }`}
        >
          {isLoggedIn ? (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--bento-accent)] text-xs font-bold text-white shadow-md transition-transform duration-150 group-hover:scale-[1.04]">
              {(fullName || 'U').slice(0, 1).toUpperCase()}
            </div>
          ) : (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--bento-surface)] border border-[var(--bento-border)] shadow-[var(--bento-shadow)] text-[var(--bento-muted)] group-hover:text-[var(--bento-ink)] transition-colors">
              <UserIcon className="h-[17px] w-[17px]" strokeWidth={1.75} />
            </div>
          )}

          {showLabels && (
            <div className="hidden md:block min-w-0 text-left">
              <div className="truncate text-xs font-semibold text-[var(--bento-ink)] group-hover:text-[var(--bento-accent)] transition-colors">
                {isLoggedIn ? fullName || 'Người dùng' : 'Đăng nhập'}
              </div>
              <div className="truncate text-[10.5px] text-[var(--bento-muted)]">
                {isLoggedIn ? `${totalCredits} lượt tạo 3D` : 'Mở tài khoản Studio'}
              </div>
            </div>
          )}
        </button>

        {isLoggedIn && (
          <button
            type="button"
            onClick={handleLogout}
            title="Đăng xuất"
            aria-label="Đăng xuất"
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer ${
              isStudioOverlay && !showLabels
                ? 'bg-white/95 text-[#4C4945] shadow-[0_8px_22px_rgba(0,0,0,0.3)] hover:bg-[var(--bento-rose-soft)] hover:text-[var(--bento-accent)]'
                : 'text-[var(--bento-muted)] hover:bg-[var(--bento-rose-soft)] hover:text-[var(--bento-accent)]'
            }`}
          >
            <LogOut className="h-[17px] w-[17px]" strokeWidth={1.8} />
          </button>
        )}

        {/* Account dropdown popover */}
        {isAccountMenuOpen && isLoggedIn && (
          <div className="absolute left-full ml-3 bottom-0 w-64 bg-[var(--bento-surface)] border border-[var(--bento-border-strong)] rounded-[22px] shadow-[var(--bento-shadow-hover)] p-2 z-[80] text-xs text-[var(--bento-ink)] flex flex-col gap-1 animate-[bentoPageIn_0.22s_cubic-bezier(0.22,1,0.36,1)_both]">
            <div className="px-3 py-2.5 border-b border-[var(--bento-border)] space-y-1 bg-[var(--bento-surface-soft)] rounded-[14px]">
              <p className="font-bold text-[var(--bento-ink)] truncate text-sm">
                {fullName || 'Người dùng'}
              </p>
              <div className="flex items-center justify-between text-[11px] text-[var(--bento-accent)] font-semibold">
                <span>Lượt Free: {currentUser?.freeTrialRemaining ?? 0}</span>
                <span>Mua: {currentUser?.purchasedRemaining ?? 0}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleNavClick('/profile')}
              className="w-full px-3 py-2 rounded-xl hover:bg-[var(--bento-surface-soft)] text-left text-[var(--bento-ink-secondary)] hover:text-[var(--bento-ink)] flex items-center justify-between cursor-pointer transition-colors"
            >
              <span>Hồ sơ cá nhân</span>
              <ChevronRight className="w-3.5 h-3.5 text-[var(--bento-muted)]" />
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('/my-bookings')}
              className="w-full px-3 py-2 rounded-xl hover:bg-[var(--bento-surface-soft)] text-left text-[var(--bento-ink-secondary)] hover:text-[var(--bento-ink)] flex items-center justify-between cursor-pointer transition-colors"
            >
              <span>Đơn in 3D của tôi</span>
              <ChevronRight className="w-3.5 h-3.5 text-[var(--bento-muted)]" />
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('/ticket-prices')}
              className="w-full px-3 py-2 rounded-xl hover:bg-[var(--bento-surface-soft)] text-left text-[var(--bento-ink-secondary)] hover:text-[var(--bento-ink)] flex items-center justify-between cursor-pointer transition-colors"
            >
              <span>Bảng giá &amp; Gói in 3D</span>
              <ChevronRight className="w-3.5 h-3.5 text-[var(--bento-muted)]" />
            </button>
            <button
              type="button"
              onClick={() => {
                setIsAccountMenuOpen(false);
                window.dispatchEvent(new CustomEvent('idea2model:open-ai-consent-modal'));
              }}
              className="w-full px-3 py-2 rounded-xl hover:bg-[var(--bento-rose-soft)] text-left text-[var(--bento-ink-secondary)] hover:text-[var(--bento-accent)] flex items-center justify-between cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--bento-accent)]" />
                <span>Điều khoản AI &amp; Bản quyền</span>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-[var(--bento-accent)]/60" />
            </button>
            {isManagementUser && (
              <button
                type="button"
                onClick={() => handleNavClick(managementPath)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bento-rose-soft)] hover:bg-[#f7dbd6] text-left text-[var(--bento-accent)] border border-[var(--bento-accent)]/25 flex items-center justify-between cursor-pointer font-bold transition-colors"
              >
                <div className="flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-[var(--bento-accent)]" />
                  <span>Trung tâm quản trị</span>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-[var(--bento-accent)]" />
              </button>
            )}
            <div className="h-[1px] bg-[var(--bento-border)] my-0.5" />
            <button
              type="button"
              onClick={handleRevokeAllSessions}
              className="w-full px-3 py-2 rounded-xl hover:bg-[var(--bento-rose-soft)] text-left text-[var(--bento-accent)] flex items-center gap-2 cursor-pointer font-medium transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Đăng xuất mọi thiết bị</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full px-3 py-2 rounded-xl hover:bg-[var(--bento-surface-soft)] text-left text-[var(--bento-ink-secondary)] hover:text-[var(--bento-ink)] flex items-center gap-2 cursor-pointer font-medium transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Đăng xuất</span>
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
