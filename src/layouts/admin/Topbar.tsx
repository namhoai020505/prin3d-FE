import { useState, type FormEvent } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, Moon, Search, Sun } from 'lucide-react';
import { getAuthFullName } from '../../lib/auth';
import NotificationBellV2 from '../../components/NotificationBellV2';
import type { PortalMode } from './AdminLayout';

interface TopbarProps {
  portalMode?: PortalMode;
  portalBasePath?: '/admin' | '/manager';
  isLightMode: boolean;
  onToggleMobile: () => void;
  onToggleTheme: () => void;
}

const getRouteHeader = (
  pathname: string,
  firstName: string,
  portalMode: PortalMode,
  portalBasePath: '/admin' | '/manager',
) => {
  if (pathname.startsWith(`${portalBasePath}/dashboard`)) {
    return {
      title: `Xin chào, ${firstName}`,
      subtitle:
        portalMode === 'manager'
          ? 'Điều hành tiến độ xưởng in 3D, dòng tiền và hiệu suất đơn hàng'
          : 'Theo dõi vận hành xưởng in 3D, dòng tiền và tiến độ thời gian thực',
    };
  }
  if (pathname.startsWith(`${portalBasePath}/orders`)) {
    return {
      title: 'Quản lý Đơn hàng',
      subtitle: 'Danh sách đơn hàng, trạng thái vận hành, thanh toán và xử lý hủy đơn',
    };
  }
  if (pathname.startsWith(`${portalBasePath}/reviews`)) {
    return {
      title: 'Thẩm định Mẫu in 3D',
      subtitle: 'Kiểm định hình học, độ kín nước và phê duyệt cấu hình sản xuất',
    };
  }
  if (pathname.startsWith(`${portalBasePath}/fulfillment`)) {
    return {
      title: 'Điều phối Xưởng in',
      subtitle: 'Dây chuyền sản xuất 5 bước, phân bổ xưởng, kiểm định QC và vận chuyển',
    };
  }
  if (pathname.startsWith(`${portalBasePath}/finance`)) {
    return {
      title: 'Giao dịch & Hoàn tiền',
      subtitle: 'Đối soát cổng thanh toán PayOS và giải quyết yêu cầu hoàn tiền',
    };
  }
  if (pathname.startsWith(`${portalBasePath}/warranty`)) {
    return {
      title: 'Bảo hành & Khiếu nại',
      subtitle: 'Tiếp nhận báo cáo lỗi in, thẩm định bằng chứng và xử lý đền bù',
    };
  }
  if (pathname.startsWith(`${portalBasePath}/system`)) {
    return {
      title: 'Quản trị Hệ thống',
      subtitle: 'Quản lý tài khoản người dùng, phân quyền và cấu hình bảng giá in 3D',
    };
  }
  return {
    title: portalMode === 'manager' ? 'Manager Hub' : 'Trung tâm Quản trị',
    subtitle: 'Nền tảng Quản trị & Điều phối Sản xuất In 3D THE BOYS',
  };
};

const Topbar = ({
  portalMode = 'admin',
  portalBasePath = '/admin',
  isLightMode,
  onToggleMobile,
  onToggleTheme,
}: TopbarProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [quickQuery, setQuickQuery] = useState('');

  const fullName =
    getAuthFullName() ||
    localStorage.getItem('fullName') ||
    (portalMode === 'manager' ? 'Quản lý' : 'Quản trị viên');
  const firstName = fullName.trim().split(/\s+/).slice(-1)[0] || fullName;
  const { title, subtitle } = getRouteHeader(location.pathname, firstName, portalMode, portalBasePath);

  const handleQuickSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = quickQuery.trim();
    if (!q) return;
    if (q.toLowerCase().startsWith('tb-')) {
      navigate(`${portalBasePath}/orders`);
    } else if (q.toLowerCase().includes('qc') || q.toLowerCase().includes('xưởng')) {
      navigate(`${portalBasePath}/fulfillment`);
    } else {
      navigate(`${portalBasePath}/orders`);
    }
    setQuickQuery('');
  };

  return (
    <header className="sticky top-0 z-20 flex shrink-0 flex-wrap items-center justify-between gap-4 bg-[var(--bento-canvas)]/90 px-4 py-4 backdrop-blur-md sm:px-6 lg:px-8">
      {/* Left: Mobile drawer button + Blur-to-sharp dynamic route title */}
      <div className="flex min-w-0 items-center gap-3.5">
        <button
          onClick={onToggleMobile}
          className="bento-pill-rail flex lg:hidden h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--bento-ink-secondary)] hover:text-[var(--bento-ink)] transition-colors cursor-pointer"
          title="Mở menu điều hướng"
          aria-label="Mở menu điều hướng"
          type="button"
        >
          <Menu className="h-[18px] w-[18px]" strokeWidth={1.8} />
        </button>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={location.pathname.split('/').slice(0, 3).join('/')}
            initial={{ opacity: 0, y: 6, filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -4, filter: 'blur(4px)' }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="min-w-0"
          >
            <h1 className="truncate text-[22px] sm:text-[26px] font-bold leading-tight tracking-[-0.025em] text-[var(--bento-ink)]">
              {title}
            </h1>
            <p className="mt-0.5 hidden truncate text-xs text-[var(--bento-muted)] sm:block">
              {subtitle}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Right: Haven Estates Pill Search + Circular Floating Utility Buttons */}
      <div className="flex items-center gap-2.5 ml-auto">
        <form
          onSubmit={handleQuickSearch}
          className="bento-pill-rail hidden md:flex h-11 w-[260px] xl:w-[300px] items-center rounded-full pl-4 pr-1.5"
        >
          <input
            type="text"
            value={quickQuery}
            onChange={(e) => setQuickQuery(e.target.value)}
            placeholder="Tìm mã đơn, xưởng, mẫu..."
            className="w-full bg-transparent text-xs text-[var(--bento-ink)] placeholder:text-[var(--bento-muted)] outline-none"
          />
          <button
            type="submit"
            aria-label="Tìm kiếm nhanh"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--bento-active-bg)] text-[var(--bento-active-fg)] hover:opacity-90 transition-opacity cursor-pointer"
          >
            <Search className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
        </form>

        {/* Circular Floating Theme Switch */}
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isLightMode ? 'Chuyển sang chế độ tối' : 'Chuyển sang chế độ sáng'}
          title={isLightMode ? 'Chế độ tối (Dark)' : 'Chế độ sáng (Warm Stone)'}
          className="bento-pill-rail flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--bento-ink-secondary)] hover:text-[var(--bento-accent)] transition-colors cursor-pointer"
        >
          {isLightMode ? (
            <Moon className="h-[17px] w-[17px]" strokeWidth={1.8} />
          ) : (
            <Sun className="h-[17px] w-[17px]" strokeWidth={1.8} />
          )}
        </button>

        {/* Circular Floating Notification Bell */}
        <NotificationBellV2 placement="bento" />
      </div>
    </header>
  );
};

export default Topbar;
