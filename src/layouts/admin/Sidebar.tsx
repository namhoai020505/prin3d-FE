import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  CreditCard,
  Factory,
  LayoutGrid,
  LogOut,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  ScanEye,
  Settings2,
  ShieldAlert,
  Store,
} from 'lucide-react';
import logoTheBoy from '../../assets/LOGOTheBoy.png';
import { getAuthFullName, getRoleFromAccessToken, isAdminRole } from '../../lib/auth';
import { logout } from '../../services/authService';
import type { PortalMode } from './AdminLayout';

interface SidebarProps {
  portalMode?: PortalMode;
  portalBasePath?: '/admin' | '/manager';
  collapsed: boolean;
  mobileOpen?: boolean;
  onToggleCollapse?: () => void;
  onCloseMobile?: () => void;
}

interface NavItemConfig {
  segment: string;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  adminOnly?: boolean;
}

const navItemsConfig: NavItemConfig[] = [
  {
    segment: 'dashboard',
    label: 'Tổng quan & Chỉ số',
    description: 'Báo cáo thời gian thực & Vận hành hệ thống',
    icon: LayoutGrid,
  },
  {
    segment: 'reviews',
    label: 'Thẩm định mẫu in',
    description: 'Kiểm định hình học & Phê duyệt in 3D',
    icon: ScanEye,
  },
  {
    segment: 'orders',
    label: 'Quản lý đơn hàng',
    description: 'Danh sách đơn hàng, vận chuyển & thanh toán',
    icon: Package,
  },
  {
    segment: 'fulfillment',
    label: 'Điều phối xưởng',
    description: 'Dây chuyền sản xuất & Kiểm định xưởng in',
    icon: Factory,
  },
  {
    segment: 'finance',
    label: 'Giao dịch & Hoàn tiền',
    description: 'Đối soát thanh toán & Xử lý hoàn tiền',
    icon: CreditCard,
  },
  {
    segment: 'warranty',
    label: 'Bảo hành & Khiếu nại',
    description: 'Tiếp nhận khiếu nại & Đền bù sản phẩm',
    icon: ShieldAlert,
  },
  {
    segment: 'system',
    label: 'Quản trị hệ thống',
    description: 'Quản lý tài khoản, phân quyền & cấu hình',
    icon: Settings2,
    adminOnly: true,
  },
];

const ITEM_PITCH_PX = 48; // h-11 (44px) + gap-1 (4px)

const Sidebar = ({
  portalMode = 'admin',
  portalBasePath = '/admin',
  collapsed,
  mobileOpen = false,
  onToggleCollapse,
  onCloseMobile,
}: SidebarProps) => {
  const location = useLocation();
  const navigate = useNavigate();
  const currentRole = getRoleFromAccessToken();
  const isAdmin = portalMode === 'admin' && isAdminRole(currentRole);
  const isManager = portalMode === 'manager';
  const fullName = getAuthFullName() || (isManager ? 'Quản lý vận hành' : 'Quản trị viên');

  const filteredNavItems = navItemsConfig
    .filter((item) => !item.adminOnly || isAdmin)
    .map((item) => ({
      ...item,
      to: `${portalBasePath}/${item.segment}`,
    }));

  const activeIndex = filteredNavItems.findIndex((item) =>
    location.pathname.startsWith(item.to),
  );

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  // On mobile drawer, always show expanded labels
  const showLabels = mobileOpen || !collapsed;

  return (
    <aside
      className={[
        'fixed inset-y-0 left-0 z-40 flex h-dvh shrink-0 flex-col items-center justify-between py-5 transition-[width,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:relative lg:inset-auto lg:h-screen',
        mobileOpen
          ? 'w-[264px] translate-x-0 bg-[var(--bento-canvas)] px-4 shadow-2xl lg:shadow-none'
          : '-translate-x-full lg:translate-x-0',
        !mobileOpen && (collapsed ? 'lg:w-[88px] lg:px-3' : 'lg:w-[252px] lg:px-4'),
      ].join(' ')}
    >
      {/* Top Brand Emblem */}
      <Link
        to={`${portalBasePath}/dashboard`}
        onClick={onCloseMobile}
        title={isManager ? 'THE BOYS — Manager Hub' : 'THE BOYS — Admin Atelier'}
        className={`group flex w-full items-center gap-3 rounded-2xl px-1.5 py-1 no-underline transition-opacity hover:opacity-90 ${
          showLabels ? 'justify-start' : 'justify-center'
        }`}
      >
        <div
          data-portal-logo={portalMode}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--bento-surface)] shadow-[var(--bento-shadow)] border border-[var(--bento-border)]"
        >
          <img
            src={logoTheBoy}
            alt="THE BOYS"
            className="h-7 w-7 object-contain"
          />
        </div>
        {showLabels && (
          <div className="min-w-0">
            <div className="truncate text-[14px] font-bold tracking-[-0.02em] text-[var(--bento-ink)]">
              THE BOYS
            </div>
            <div className="truncate text-[11px] font-medium text-[var(--bento-muted)]">
              {isManager ? 'Manager Hub' : 'Admin Atelier'}
            </div>
          </div>
        )}
      </Link>

      {/* Center Floating Pill Navigation Rail */}
      <nav
        aria-label={isManager ? 'Manager navigation' : 'Admin navigation'}
        className={`bento-pill-rail my-4 flex min-h-0 w-full flex-1 flex-col justify-between overflow-y-auto overflow-x-hidden p-2 ${
          showLabels ? 'rounded-[28px]' : 'rounded-full'
        }`}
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

          {filteredNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname.startsWith(item.to);

            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={onCloseMobile}
                title={item.label}
                aria-current={isActive ? 'page' : undefined}
                className={`group relative z-10 flex h-11 items-center rounded-full no-underline transition-colors duration-200 ${
                  showLabels ? 'justify-start gap-3 px-3.5' : 'justify-center px-0'
                } ${
                  isActive
                    ? 'text-[var(--bento-active-fg)]'
                    : 'text-[var(--bento-muted)] hover:text-[var(--bento-ink)]'
                }`}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.8} />
                <span
                  className={
                    showLabels
                      ? 'truncate text-[13px] font-semibold'
                      : 'sr-only'
                  }
                >
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>

        {/* Lower Utility Controls inside the Floating Pill */}
        <div className="mt-4 flex flex-col gap-1 border-t border-[var(--bento-border)] pt-3">
          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title={collapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thành thanh biểu tượng'}
              aria-label={collapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}
              className={`hidden lg:flex h-10 items-center rounded-full text-[var(--bento-muted)] hover:bg-[var(--bento-surface-soft)] hover:text-[var(--bento-ink)] transition-colors cursor-pointer ${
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

          <Link
            to="/"
            onClick={onCloseMobile}
            title="Về trang khách hàng"
            className={`flex h-10 items-center rounded-full text-[var(--bento-muted)] hover:bg-[var(--bento-surface-soft)] hover:text-[var(--bento-ink)] no-underline transition-colors ${
              showLabels ? 'justify-start gap-3 px-3.5' : 'justify-center'
            }`}
          >
            <Store className="h-[17px] w-[17px] shrink-0" strokeWidth={1.75} />
            <span className={showLabels ? 'truncate text-[12.5px] font-medium' : 'sr-only'}>
              Về trang khách hàng
            </span>
          </Link>
        </div>
      </nav>

      {/* Bottom Detached Operator & Logout Controls */}
      <div
        className={`flex w-full items-center gap-2 ${
          showLabels ? 'flex-row justify-between px-1' : 'flex-col'
        }`}
      >
        <Link
          to="/profile"
          onClick={onCloseMobile}
          title={`Hồ sơ: ${fullName}`}
          className="flex items-center gap-2.5 min-w-0 no-underline group"
        >
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white shadow-sm"
            style={{
              backgroundColor: isManager ? '#8A5A19' : 'var(--bento-accent)',
            }}
          >
            {fullName.charAt(0).toUpperCase()}
          </div>
          {showLabels && (
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-[var(--bento-ink)] group-hover:text-[var(--bento-accent)] transition-colors">
                {fullName}
              </div>
              <div className="truncate text-[10.5px] text-[var(--bento-muted)]">
                {isManager ? 'Operations Manager' : 'System Admin'}
              </div>
            </div>
          )}
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          title="Đăng xuất"
          aria-label="Đăng xuất"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--bento-muted)] hover:bg-[var(--bento-rose-soft)] hover:text-[var(--bento-accent)] transition-colors cursor-pointer"
        >
          <LogOut className="h-[17px] w-[17px]" strokeWidth={1.8} />
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
