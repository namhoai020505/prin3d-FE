import React, { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';
import { StaffSidebar } from './StaffSidebar';
import NotificationBellV2 from '../NotificationBellV2';
import '../../styles/bento-portal.css';
import './staff.css';

export type ThemeMode = 'dark' | 'light';

export interface StaffOutletContext {
  themeMode: ThemeMode;
  isDark: boolean;
  isLightMode: boolean;
}

const THEME_STORAGE_KEY = 'theboys:portal-theme';

const getInitialTheme = (): ThemeMode => {
  if (typeof window === 'undefined') {
    return 'light';
  }
  return localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
};

const getStaffHeader = (pathname: string) => {
  if (pathname.startsWith('/staff/reviews')) {
    return {
      title: 'Trạm Thẩm Định 3D',
      subtitle: 'Kiểm tra lưới kín nước, hướng in và phê duyệt cấu hình sản xuất',
    };
  }
  if (pathname.startsWith('/staff/fulfillment')) {
    return {
      title: 'Dây Chuyền Xưởng In',
      subtitle: 'Điều phối đơn qua 5 công đoạn từ gán xưởng, in 3D, QC đến giao vận',
    };
  }
  if (pathname.startsWith('/staff/orders')) {
    return {
      title: 'Tra Cứu Đơn Sản Xuất',
      subtitle: 'Theo dõi đơn đã thanh toán và lộ trình gia công tại xưởng',
    };
  }
  if (pathname.startsWith('/staff/defects')) {
    return {
      title: 'Xử Lý Khiếu Nại Lỗi',
      subtitle: 'Đối chiếu bằng chứng QC và duyệt phương án in bù hoặc hoàn tiền',
    };
  }
  return {
    title: 'Cổng Kỹ Thuật Staff',
    subtitle: 'Xưởng tạo mẫu & vận hành in 3D THE BOYS',
  };
};

export const StaffLayout: React.FC = () => {
  const [themeMode, setThemeMode] = useState<ThemeMode>(getInitialTheme);
  const [railCollapsed, setRailCollapsed] = useState(true);
  const location = useLocation();
  const isDark = themeMode === 'dark';
  const isLightMode = !isDark;
  const header = getStaffHeader(location.pathname);

  useEffect(() => {
    document.documentElement.dataset.theme = themeMode;
    document.documentElement.classList.toggle('light', isLightMode);
    document.documentElement.classList.toggle('dark', isDark);
    // Never leak legacy global g2c-light-mode rules onto Customer / Soft Login UI
    document.body.classList.remove('g2c-light-mode');
    localStorage.setItem(THEME_STORAGE_KEY, themeMode);

    return () => {
      document.documentElement.classList.remove('light', 'dark');
      document.body.classList.remove('g2c-light-mode');
    };
  }, [isDark, isLightMode, themeMode]);

  const toggleTheme = () => {
    setThemeMode((current) => (current === 'light' ? 'dark' : 'light'));
  };

  return (
    <div
      className="bento-portal staff-portal"
      data-bento-theme={themeMode}
      data-staff-theme={themeMode}
    >
      <StaffSidebar
        collapsed={railCollapsed}
        isDark={isDark}
        onToggleCollapse={() => setRailCollapsed((prev) => !prev)}
        onToggleTheme={toggleTheme}
      />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {/* Airy Haven Estates Staff Topbar */}
        <header className="flex shrink-0 items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="min-w-0">
              <div className="truncate text-[21px] sm:text-[24px] font-bold leading-tight tracking-[-0.025em] text-[var(--bento-ink)]">
                {header.title}
              </div>
              <p className="mt-0.5 hidden truncate text-xs text-[var(--bento-muted)] sm:block">
                {header.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối'}
              title={isDark ? 'Chuyển chế độ sáng' : 'Chuyển chế độ tối'}
              className="bento-pill-rail flex h-10 w-10 items-center justify-center rounded-full text-[var(--bento-ink-secondary)] hover:text-[var(--bento-accent)] transition-colors cursor-pointer"
            >
              {isDark ? (
                <Sun className="h-[17px] w-[17px]" strokeWidth={1.8} />
              ) : (
                <Moon className="h-[17px] w-[17px]" strokeWidth={1.8} />
              )}
            </button>
            <NotificationBellV2 placement="bento" />
          </div>
        </header>

        <main
          key={location.pathname}
          className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden animate-[bentoPageIn_0.34s_cubic-bezier(0.22,1,0.36,1)_both]"
        >
          <Outlet context={{ themeMode, isDark, isLightMode } satisfies StaffOutletContext} />
        </main>
      </div>
    </div>
  );
};

export default StaffLayout;
