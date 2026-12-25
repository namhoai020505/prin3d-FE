import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import '../../styles/bento-portal.css';

export type ThemeMode = 'dark' | 'light';
export type PortalMode = 'admin' | 'manager';

export type AdminOutletContext = {
  themeMode: ThemeMode;
  isLightMode: boolean;
  portalMode: PortalMode;
  portalBasePath: '/admin' | '/manager';
};

interface AdminLayoutProps {
  portalMode?: PortalMode;
}

const THEME_STORAGE_KEY = 'theboys:portal-theme';

const getInitialTheme = (): ThemeMode => {
  if (typeof window === 'undefined') {
    return 'light';
  }
  return localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
};

const AdminLayout = ({ portalMode = 'admin' }: AdminLayoutProps) => {
  // Default to the signature compact Floating Pill Rail on desktop; expandable from rail button
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [themeMode, setThemeMode] = useState<ThemeMode>(getInitialTheme);
  const location = useLocation();
  const isLightMode = themeMode === 'light';
  const portalBasePath: '/admin' | '/manager' = portalMode === 'manager' ? '/manager' : '/admin';

  useEffect(() => {
    document.documentElement.dataset.theme = themeMode;
    document.documentElement.classList.toggle('light', isLightMode);
    document.documentElement.classList.toggle('dark', !isLightMode);
    // Never leak legacy global g2c-light-mode rules onto Customer / Soft Login UI
    document.body.classList.remove('g2c-light-mode');
    localStorage.setItem(THEME_STORAGE_KEY, themeMode);

    return () => {
      document.documentElement.classList.remove('light', 'dark');
      document.body.classList.remove('g2c-light-mode');
    };
  }, [isLightMode, themeMode]);

  const toggleDesktopCollapse = () => {
    setSidebarCollapsed((current) => !current);
  };

  const toggleMobileDrawer = () => {
    setMobileMenuOpen((prev) => !prev);
  };

  const toggleTheme = () => {
    setThemeMode((current) => (current === 'light' ? 'dark' : 'light'));
  };

  return (
    <div
      data-bento-theme={themeMode}
      data-portal-mode={portalMode}
      className="bento-portal flex h-screen overflow-hidden transition-colors duration-300"
    >
      {/* Mobile backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/35 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      <Sidebar
        portalMode={portalMode}
        portalBasePath={portalBasePath}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        onToggleCollapse={toggleDesktopCollapse}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <Topbar
          portalMode={portalMode}
          portalBasePath={portalBasePath}
          isLightMode={isLightMode}
          onToggleMobile={toggleMobileDrawer}
          onToggleTheme={toggleTheme}
        />

        <main className="bento-module-scope min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden px-4 pb-10 pt-2 sm:px-6 lg:px-8">
          <div key={location.pathname} className="mx-auto w-full max-w-[1520px] animate-[bentoPageIn_0.34s_cubic-bezier(0.22,1,0.36,1)_both]">
            <Outlet
              context={{ themeMode, isLightMode, portalMode, portalBasePath } satisfies AdminOutletContext}
            />
          </div>
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
