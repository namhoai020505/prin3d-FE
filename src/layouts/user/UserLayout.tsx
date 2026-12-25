import { Suspense, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import '../../styles/bento-portal.css';
import UserSidebar from './UserSidebar';
import Footer from './Footer';

const StudioRouteFallback = () => (
  <div className="h-screen w-full bg-[#141413] flex items-center justify-center">
    <div className="h-8 w-8 rounded-full border-2 border-white/15 border-t-[#B83B2A] animate-spin" />
  </div>
);

const StandardRouteFallback = () => (
  <div className="min-h-screen w-full bg-[#F6F3EE] flex items-center justify-center">
    <div className="h-8 w-8 rounded-full border-2 border-[#231F1E]/12 border-t-[#B83B2A] animate-spin" />
  </div>
);

export default function UserLayout() {
  const location = useLocation();
  const isStudioPage = location.pathname === '/create';
  const isHomePage = location.pathname === '/';
  const [railCollapsed, setRailCollapsed] = useState(true);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Reset scroll cleanly to top when switching non-Studio customer tabs
  useEffect(() => {
    if (!isStudioPage) {
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'instant' });
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [location.pathname, isStudioPage]);

  // Pre-warm Create3DStudio + Three.js chunk during idle time so switching to Studio 3D never stalls on JS fetch
  useEffect(() => {
    if (isStudioPage) return;
    const warmStudio = () => {
      void import('../../pages/user/Create3DStudio');
    };
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(warmStudio, { timeout: 1800 });
      return () => {
        win.cancelIdleCallback?.(id);
      };
    }
    const timer = window.setTimeout(warmStudio, 1200);
    return () => window.clearTimeout(timer);
  }, [isStudioPage]);

  const layoutVars = {
    '--studio-rail-offset': railCollapsed ? '96px' : '256px',
  } as CSSProperties;

  return (
    <div
      data-bento-theme="light"
      style={layoutVars}
      className={`bento-portal h-screen w-full flex overflow-hidden selection:bg-[#B83B2A]/15 selection:text-[#B83B2A] ${
        isStudioPage ? '!bg-[#141413] !text-[#231F1E]' : '!bg-[#F6F3EE] !text-[#231F1E]'
      }`}
    >
      {/* Unified Floating Pill Rail Sidebar (never unmounts across route loads, expandable everywhere) */}
      <UserSidebar
        collapsed={railCollapsed}
        isStudioOverlay={isStudioPage}
        onToggleCollapse={() => setRailCollapsed((prev) => !prev)}
      />

      {/* Separate Studio full-bleed stage vs scrollable standard pages so switching to /create
          NEVER triggers a 300ms padding-left transition or window scrollbar width jump */}
      {isStudioPage ? (
        <main className="flex-1 min-w-0 h-screen overflow-hidden relative bg-[#141413]">
          <Suspense fallback={<StudioRouteFallback />}>
            <Outlet />
          </Suspense>
        </main>
      ) : (
        <div
          ref={scrollContainerRef}
          className={`flex-1 flex flex-col min-w-0 h-screen overflow-y-auto overflow-x-hidden relative pl-[64px] transition-[padding-left] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            railCollapsed ? 'md:pl-[88px]' : 'md:pl-[248px]'
          }`}
        >
          <main className="flex-1 w-full">
            <Suspense fallback={<StandardRouteFallback />}>
              <div key={location.pathname} className="w-full">
                <Outlet />
              </div>
            </Suspense>
          </main>

          {/* Home renders closing video portal + quiet bar; app screens (/ticket-prices, /my-bookings, /profile) render quiet bar only */}
          <Footer showShowcase={isHomePage} />
        </div>
      )}
    </div>
  );
}
