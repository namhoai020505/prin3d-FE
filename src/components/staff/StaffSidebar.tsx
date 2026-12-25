import { NavLink, useLocation, useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Factory,
  LogOut,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  ScanEye,
  ShieldAlert,
  Store,
} from 'lucide-react';
import logoTheBoy from '../../assets/LOGOTheBoy.png';
import { clearAuthSession, getCurrentUserProfile } from '../../lib/auth';

const navItems = [
  { to: '/staff/reviews', label: 'Thẩm định mẫu in 3D', icon: ScanEye },
  { to: '/staff/fulfillment', label: 'Điều phối xưởng Kanban', icon: Factory },
  { to: '/staff/orders', label: 'Danh sách đơn hàng', icon: Package },
  { to: '/staff/defects', label: 'Xử lý khiếu nại lỗi', icon: ShieldAlert },
];

const ITEM_PITCH_PX = 48;

export function StaffSidebar({
  collapsed = true,
  isDark,
  onToggleCollapse,
  onToggleTheme,
}: {
  collapsed?: boolean;
  isDark: boolean;
  onToggleCollapse?: () => void;
  onToggleTheme: () => void;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const profile = getCurrentUserProfile();
  const fullName = profile?.fullName || 'Kỹ thuật viên';

  const activeIndex = navItems.findIndex((item) => location.pathname.startsWith(item.to));

  const handleLogout = () => {
    clearAuthSession();
    navigate('/');
    window.dispatchEvent(
      new CustomEvent('idea2model:open-login-modal', { detail: { mode: 'login' } }),
    );
  };

  return (
    <aside
      className={`staff-sidebar ${
        collapsed ? 'md:w-[88px] md:px-3' : 'md:w-[252px] md:px-4'
      }`}
    >
      {/* Top Brand Logo */}
      <Link
        to="/"
        title="PRIN3D THE BOYS"
        className={`flex items-center gap-3 rounded-2xl px-1.5 py-1 no-underline ${
          collapsed ? 'md:justify-center' : 'justify-start'
        }`}
      >
        <div
          data-portal-logo="staff"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--bento-surface)] shadow-[var(--bento-shadow)] border border-[var(--bento-border)]"
        >
          <img src={logoTheBoy} alt="PRIN3D THE BOYS" className="h-7 w-7 object-contain" />
        </div>
        <div className={collapsed ? 'md:hidden min-w-0' : 'min-w-0'}>
          <div className="truncate text-[13.5px] font-bold tracking-[-0.02em] text-[var(--bento-ink)]">
            PRIN3D THE BOYS
          </div>
          <div className="truncate text-[11px] text-[var(--bento-muted)]">Staff Atelier</div>
        </div>
      </Link>

      {/* Center Floating Pill Rail */}
      <nav
        aria-label="Điều hướng Staff"
        className={`bento-pill-rail staff-nav-rail my-4 flex min-h-0 flex-1 flex-col justify-between p-2 ${
          collapsed ? 'md:rounded-full rounded-[24px]' : 'rounded-[28px]'
        }`}
      >
        <div className="relative flex flex-row md:flex-col gap-1 flex-wrap md:flex-nowrap">
          {activeIndex >= 0 && (
            <motion.span
              aria-hidden="true"
              initial={false}
              animate={{ y: activeIndex * ITEM_PITCH_PX }}
              transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.9 }}
              className="pointer-events-none hidden md:block absolute top-0 left-0 right-0 h-11 rounded-full bg-[var(--bento-active-bg)] shadow-[0_6px_16px_rgba(24,22,20,0.18)]"
            />
          )}

          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                title={item.label}
                className={({ isActive }) =>
                  `staff-nav relative z-10 flex h-11 items-center rounded-full no-underline transition-colors duration-200 ${
                    collapsed ? 'px-3 md:px-0 md:justify-center gap-2' : 'px-3.5 justify-start gap-3'
                  } ${isActive ? 'active' : ''}`
                }
              >
                <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.8} />
                <span
                  className={
                    collapsed
                      ? 'text-xs font-semibold md:sr-only'
                      : 'truncate text-[13px] font-semibold'
                  }
                >
                  {item.label}
                </span>
              </NavLink>
            );
          })}
        </div>

        {/* Lower Utility Controls */}
        <div className="hidden md:flex mt-4 flex-col gap-1 border-t border-[var(--bento-border)] pt-3">
          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title={collapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thành thanh biểu tượng'}
              aria-label={collapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}
              className={`flex h-10 items-center rounded-full text-[var(--bento-muted)] hover:bg-[var(--bento-surface-soft)] hover:text-[var(--bento-ink)] transition-colors cursor-pointer ${
                collapsed ? 'justify-center' : 'justify-start gap-3 px-3.5'
              }`}
            >
              {collapsed ? (
                <PanelLeftOpen className="h-[17px] w-[17px] shrink-0" strokeWidth={1.75} />
              ) : (
                <PanelLeftClose className="h-[17px] w-[17px] shrink-0" strokeWidth={1.75} />
              )}
              <span className={collapsed ? 'sr-only' : 'truncate text-[12.5px] font-medium'}>
                {collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
              </span>
            </button>
          )}
          <Link
            to="/"
            title="Về trang chủ"
            className={`flex h-10 items-center rounded-full text-[var(--bento-muted)] hover:bg-[var(--bento-surface-soft)] hover:text-[var(--bento-ink)] no-underline transition-colors ${
              collapsed ? 'justify-center' : 'justify-start gap-3 px-3.5'
            }`}
          >
            <Store className="h-[17px] w-[17px] shrink-0" strokeWidth={1.75} />
            <span className={collapsed ? 'sr-only' : 'truncate text-[12.5px] font-medium'}>
              Về trang chủ
            </span>
          </Link>
        </div>
      </nav>

      {/* Bottom Detached Operator Profile + Logout */}
      <div
        className={`flex items-center gap-2 ${
          collapsed ? 'flex-row md:flex-col justify-between' : 'flex-row justify-between px-1'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            title={fullName}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--bento-pine)] text-xs font-bold text-white shadow-sm"
          >
            {fullName.charAt(0).toUpperCase()}
          </div>
          <div className={collapsed ? 'md:hidden min-w-0' : 'min-w-0'}>
            <p className="truncate text-xs font-semibold text-[var(--bento-ink)]">{fullName}</p>
            <p className="truncate text-[10.5px] text-[var(--bento-muted)]">Kỹ thuật viên</p>
          </div>
        </div>

        <button
          type="button"
          className="sr-only"
          onClick={onToggleTheme}
        >
          {isDark ? 'Chuyển chế độ sáng' : 'Chuyển chế độ tối'}
        </button>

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
}

export default StaffSidebar;
