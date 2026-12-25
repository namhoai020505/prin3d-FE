import React, { useState, useEffect, useRef } from 'react';
import {
  Bell,
  BellRing,
  CheckCheck,
  Clock,
  Loader2,
  RefreshCw,
  X,
  Zap,
} from 'lucide-react';
import {
  notificationService,
  type NotificationDto,
} from '../services/notificationService';
import {
  AUTH_SESSION_EVENT,
  getAccessToken,
  getRoleFromAccessToken,
  isAdminRole,
  isStaffRole,
} from '../lib/auth';

export interface NotificationBellV2Props {
  placement?: 'sidebar' | 'topbar' | 'bento';
  expanded?: boolean;
}

export const NotificationBellV2: React.FC<NotificationBellV2Props> = ({
  placement = 'sidebar',
  expanded = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isDispatching, setIsDispatching] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(() => Boolean(getAccessToken()));

  const popoverRef = useRef<HTMLDivElement>(null);

  // Sync login status
  useEffect(() => {
    const handleAuthChange = () => {
      setIsLoggedIn(Boolean(getAccessToken()));
    };
    window.addEventListener(AUTH_SESSION_EVENT, handleAuthChange);
    return () => window.removeEventListener(AUTH_SESSION_EVENT, handleAuthChange);
  }, []);

  // Fetch notifications
  const loadNotifications = async (silent = false) => {
    if (!getAccessToken()) return;
    if (!silent) setIsLoading(true);
    try {
      const data = await notificationService.getNotifications(false);
      setNotifications(Array.isArray(data) ? data : []);
    } catch (err) {
      console.warn('Lỗi tải thông báo in-app:', err);
    } finally {
      if (!silent) setIsLoading(false);
    }
  };

  // Mount & 30s Polling
  useEffect(() => {
    if (!isLoggedIn) return;
    let active = true;

    void (async () => {
      try {
        const data = await notificationService.getNotifications(false);
        if (active) setNotifications(Array.isArray(data) ? data : []);
      } catch (err) {
        console.warn('Lỗi tải thông báo in-app:', err);
      }
    })();

    const interval = setInterval(() => {
      if (active) {
        void loadNotifications(true);
      }
    }, 30000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [isLoggedIn]);

  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  if (!isLoggedIn) return null;

  const unreadCount = notifications.filter((n) => !n.readAtUtc).length;
  const userRole = getRoleFromAccessToken();
  const isManagement = isAdminRole(userRole) || isStaffRole(userRole);

  const handleMarkAsRead = async (id: string) => {
    try {
      await notificationService.markAsRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, readAtUtc: new Date().toISOString() } : n))
      );
    } catch (err) {
      console.warn('Lỗi đánh dấu đã đọc:', err);
    }
  };

  const handleMarkAllAsRead = async () => {
    const unreadList = notifications.filter((n) => !n.readAtUtc);
    if (unreadList.length === 0) return;

    try {
      await Promise.all(unreadList.map((n) => notificationService.markAsRead(n.id)));
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, readAtUtc: n.readAtUtc || new Date().toISOString() }))
      );
    } catch (err) {
      console.warn('Lỗi đánh dấu tất cả đã đọc:', err);
    }
  };

  const handleDispatchOutbox = async () => {
    setIsDispatching(true);
    try {
      await notificationService.dispatchOutbox(50);
      await loadNotifications(true);
    } catch (err) {
      console.warn('Lỗi đồng bộ outbox:', err);
    } finally {
      setIsDispatching(false);
    }
  };

  const formatTime = (iso?: string | null) => {
    if (!iso) return 'Vừa xong';
    try {
      const date = new Date(iso);
      return date.toLocaleString('vi-VN', {
        dateStyle: 'short',
        timeStyle: 'short',
      });
    } catch {
      return iso;
    }
  };

  const isLightSidebar = placement === 'sidebar';
  const isBentoTopbar = placement === 'bento';

  const popoverPositionClass = isLightSidebar
    ? expanded
      ? 'fixed left-[74px] md:left-[258px] bottom-5'
      : 'fixed left-[74px] md:left-[98px] bottom-5'
    : 'absolute right-0 top-full mt-2.5';

  return (
    <div
      className={isLightSidebar ? 'relative w-full flex justify-center' : 'relative inline-block'}
      ref={popoverRef}
    >
      {/* Bell Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`relative flex items-center transition-colors duration-150 cursor-pointer group ${
          isBentoTopbar
            ? 'bento-pill-rail h-11 w-11 justify-center rounded-full text-[var(--bento-ink-secondary)] hover:text-[var(--bento-ink)]'
            : isLightSidebar
              ? expanded
                ? 'h-10 w-full justify-start gap-3 px-3.5 rounded-full text-[var(--bento-muted)] hover:bg-[var(--bento-surface-soft)] hover:text-[var(--bento-ink)]'
                : 'h-10 w-10 justify-center rounded-full text-[var(--bento-muted)] hover:bg-[var(--bento-surface-soft)] hover:text-[var(--bento-ink)]'
              : 'h-10 w-10 justify-center rounded-lg border border-white/10 bg-white/5 text-white/80 hover:border-cyan-400/50 hover:bg-cyan-500/10 hover:text-cyan-300'
        }`}
        title={`Thông báo (${unreadCount} chưa đọc)`}
        aria-label={`Thông báo (${unreadCount} chưa đọc)`}
      >
        <span className="relative inline-flex items-center justify-center shrink-0">
          {unreadCount > 0 ? (
            <BellRing
              className={`w-[17px] h-[17px] ${
                isBentoTopbar
                  ? 'text-[var(--bento-accent)]'
                  : isLightSidebar
                    ? 'text-[#B83B2A]'
                    : 'text-cyan-400'
              }`}
              strokeWidth={1.75}
            />
          ) : (
            <Bell className="w-[17px] h-[17px]" strokeWidth={1.75} />
          )}

          {/* Unread Badge */}
          {unreadCount > 0 && !expanded && (
            <span
              className={`absolute -top-2 -right-2 min-w-[17px] h-[17px] px-1 rounded-full text-[10px] font-semibold font-mono tabular-nums flex items-center justify-center ${
                isBentoTopbar
                  ? 'bg-[var(--bento-accent)] text-white shadow-sm'
                  : isLightSidebar
                    ? 'bg-[#B83B2A] text-[#FDFBF7] shadow-sm'
                    : 'bg-cyan-400 text-black'
              }`}
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </span>

        {isLightSidebar && expanded && (
          <>
            <span className="truncate text-[12.5px] font-medium">Thông báo</span>
            {unreadCount > 0 && (
              <span className="ml-auto min-w-[20px] h-[20px] px-1.5 rounded-full bg-[#B83B2A] text-[#FDFBF7] text-[10px] font-semibold font-mono tabular-nums flex items-center justify-center">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </>
        )}
      </button>

      {/* Popover Dropdown */}
      {isOpen && (
        <div
          className={`${popoverPositionClass} w-80 sm:w-96 max-h-[82vh] rounded-[24px] z-[70] flex flex-col overflow-hidden ${
            isBentoTopbar
              ? 'bg-[var(--bento-surface)] border border-[var(--bento-border-strong)] shadow-[var(--bento-shadow-hover)] text-[var(--bento-ink)]'
              : isLightSidebar
                ? 'bg-[#FDFBF7] border border-[#231F1E]/12 shadow-[0_12px_36px_rgba(35,31,30,0.12)] text-[#231F1E]'
                : 'bg-[#0c1017]/95 border border-cyan-500/30 shadow-[0_0_35px_rgba(0,240,255,0.18)] backdrop-blur-2xl text-white'
          }`}
        >
          {/* Popover Header */}
          <div
            className={`p-3.5 sm:p-4 border-b flex items-center justify-between ${
              isBentoTopbar
                ? 'border-[var(--bento-border)] bg-[var(--bento-surface-soft)]'
                : isLightSidebar
                  ? 'border-[#231F1E]/8 bg-[#F6F3EE]/60'
                  : 'border-white/10 bg-white/[0.02]'
            }`}
          >
            <div className="flex items-center gap-2">
              <Bell
                className={`w-4 h-4 ${
                  isBentoTopbar
                    ? 'text-[var(--bento-accent)]'
                    : isLightSidebar
                      ? 'text-[#B83B2A]'
                      : 'text-cyan-400'
                }`}
                strokeWidth={1.6}
              />
              <h4
                className={`text-xs font-semibold ${
                  isBentoTopbar
                    ? 'text-[var(--bento-ink)]'
                    : isLightSidebar
                      ? 'text-[#231F1E]'
                      : 'uppercase tracking-wider text-white font-bold'
                }`}
              >
                Thông báo
              </h4>
              {unreadCount > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono tabular-nums font-medium ${
                    isBentoTopbar
                      ? 'bg-[var(--bento-accent-soft)] text-[var(--bento-accent)]'
                      : isLightSidebar
                        ? 'bg-[#FDF2F0] text-[#B83B2A] border border-[#B83B2A]/20'
                        : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                  }`}
                >
                  {unreadCount} mới
                </span>
              )}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => loadNotifications()}
                disabled={isLoading}
                className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                  isBentoTopbar
                    ? 'text-[var(--bento-muted)] hover:text-[var(--bento-ink)] hover:bg-[var(--bento-inset)]'
                    : isLightSidebar
                      ? 'text-[#5E554A] hover:text-[#231F1E] hover:bg-[#EFE9DF]'
                      : 'text-white/60 hover:text-white hover:bg-white/10'
                }`}
                title="Làm mới thông báo"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
                  strokeWidth={1.6}
                />
              </button>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                  isBentoTopbar
                    ? 'text-[var(--bento-muted)] hover:text-[var(--bento-ink)] hover:bg-[var(--bento-inset)]'
                    : isLightSidebar
                      ? 'text-[#5E554A] hover:text-[#231F1E] hover:bg-[#EFE9DF]'
                      : 'text-white/60 hover:text-white hover:bg-white/10'
                }`}
                aria-label="Đóng thông báo"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.6} />
              </button>
            </div>
          </div>

          {/* Action Sub-Bar */}
          <div
            className={`px-3.5 py-2 border-b flex items-center justify-between text-[11px] ${
              isBentoTopbar
                ? 'border-[var(--bento-border)] bg-[var(--bento-surface)]'
                : isLightSidebar
                  ? 'border-[#231F1E]/8 bg-[#FDFBF7]'
                  : 'border-white/10 bg-black/40'
            }`}
          >
            <button
              type="button"
              onClick={handleMarkAllAsRead}
              disabled={unreadCount === 0}
              className={`flex items-center gap-1.5 disabled:opacity-40 transition-colors cursor-pointer ${
                isBentoTopbar
                  ? 'text-[var(--bento-accent)] hover:opacity-80'
                  : isLightSidebar
                    ? 'text-[#B83B2A] hover:text-[#9E2F20]'
                    : 'text-cyan-300 hover:text-cyan-200'
              }`}
            >
              <CheckCheck className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>Đánh dấu tất cả đã đọc</span>
            </button>

            {isManagement && (
              <button
                type="button"
                onClick={handleDispatchOutbox}
                disabled={isDispatching}
                className={`flex items-center gap-1 disabled:opacity-40 transition-colors font-medium cursor-pointer ${
                  isBentoTopbar
                    ? 'text-[var(--bento-pine)] hover:opacity-80'
                    : isLightSidebar
                      ? 'text-[#16A34A] hover:text-[#15803D]'
                      : 'text-emerald-400 hover:text-emerald-300'
                }`}
                title="Chạy giải phóng hàng đợi Outbox thành thông báo in-app ngay"
              >
                {isDispatching ? (
                  <Loader2 className="w-3 h-3 animate-spin" strokeWidth={1.6} />
                ) : (
                  <Zap className="w-3 h-3" strokeWidth={1.6} />
                )}
                <span>Đồng bộ Outbox</span>
              </button>
            )}
          </div>

          {/* Notification Items List */}
          <div
            className={`flex-1 overflow-y-auto max-h-[60vh] divide-y ${
              isBentoTopbar
                ? 'divide-[var(--bento-border)]'
                : isLightSidebar
                  ? 'divide-[#231F1E]/8'
                  : 'divide-white/5'
            }`}
          >
            {isLoading && notifications.length === 0 ? (
              <div
                className={`p-8 text-center text-xs flex flex-col items-center gap-2 ${
                  isBentoTopbar
                    ? 'text-[var(--bento-muted)]'
                    : isLightSidebar
                      ? 'text-[#7B7266]'
                      : 'text-white/50'
                }`}
              >
                <Loader2 className="w-5 h-5 animate-spin" strokeWidth={1.6} />
                <span>Đang tải thông báo</span>
              </div>
            ) : notifications.length === 0 ? (
              <div
                className={`p-8 text-center text-xs space-y-1 ${
                  isBentoTopbar
                    ? 'text-[var(--bento-muted)]'
                    : isLightSidebar
                      ? 'text-[#7B7266]'
                      : 'text-white/40'
                }`}
              >
                <Bell
                  className={`w-7 h-7 mx-auto mb-2 ${
                    isBentoTopbar
                      ? 'text-[var(--bento-muted)]/50'
                      : isLightSidebar
                        ? 'text-[#7B7266]/45'
                        : 'text-white/20'
                  }`}
                  strokeWidth={1.5}
                />
                <p
                  className={`font-medium ${
                    isBentoTopbar
                      ? 'text-[var(--bento-ink)]'
                      : isLightSidebar
                        ? 'text-[#231F1E]'
                        : 'text-white/60'
                  }`}
                >
                  Chưa có thông báo mới
                </p>
                <p className="text-[11px]">
                  Các cập nhật tiến độ in 3D sẽ xuất hiện tại đây.
                </p>
              </div>
            ) : (
              notifications.slice(0, 20).map((n) => {
                const isUnread = !n.readAtUtc;
                return (
                  <div
                    key={n.id}
                    onClick={() => {
                      if (isUnread) handleMarkAsRead(n.id);
                    }}
                    className={`p-3.5 text-xs transition-colors cursor-pointer ${
                      isBentoTopbar
                        ? isUnread
                          ? 'border-l-2 border-l-[var(--bento-accent)] bg-[var(--bento-accent-soft)] hover:bg-[var(--bento-surface-soft)]'
                          : 'hover:bg-[var(--bento-surface-soft)] text-[var(--bento-ink-secondary)]'
                        : isLightSidebar
                          ? isUnread
                            ? 'border-l-2 border-l-[#B83B2A] bg-[#FDF2F0]/45 hover:bg-[#FDF2F0]/75'
                            : 'hover:bg-[#F6F3EE] text-[#5E554A]'
                          : isUnread
                            ? 'border-l-2 border-l-cyan-400 bg-cyan-950/20 hover:bg-cyan-950/30'
                            : 'hover:bg-white/[0.03] text-white/70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <h5
                        className={`font-medium line-clamp-1 ${
                          isBentoTopbar
                            ? 'text-[var(--bento-ink)]'
                            : isLightSidebar
                              ? 'text-[#231F1E]'
                              : isUnread
                                ? 'text-white font-bold'
                                : 'text-white/80'
                        }`}
                      >
                        {n.title}
                      </h5>
                      <span
                        className={`text-[10px] font-mono tabular-nums shrink-0 flex items-center gap-1 ${
                          isBentoTopbar
                            ? 'text-[var(--bento-muted)]'
                            : isLightSidebar
                              ? 'text-[#7B7266]'
                              : 'text-cyan-400/80'
                        }`}
                      >
                        <Clock className="w-2.5 h-2.5" strokeWidth={1.5} />
                        <span>{formatTime(n.createdAtUtc || n.deliveredAtUtc)}</span>
                      </span>
                    </div>
                    <p
                      className={`text-[11px] leading-relaxed line-clamp-2 ${
                        isBentoTopbar
                          ? 'text-[var(--bento-ink-secondary)]'
                          : isLightSidebar
                            ? 'text-[#5E554A]'
                            : 'text-white/70'
                      }`}
                    >
                      {n.body}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBellV2;

