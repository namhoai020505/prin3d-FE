import { useEffect, useState } from 'react';
import { useVTNavigate as useNavigate } from '../../hooks/useVTNavigate';
import {
  ArrowRight,
  Box,
  CreditCard,
  Loader2,
  LogOut,
  Mail,
  Printer,
  ShieldAlert,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { getMe, logout, revokeAllSessions, type CurrentUserDto } from '../../services/authService';
import CreditTopUpModal from './components/CreditTopUpModal';
import { BentoReveal } from '../../components/bento/BentoPrimitives';

export default function Profile() {
  const navigate = useNavigate();
  const [user, setUser] = useState<CurrentUserDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRevoking, setIsRevoking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isTopUpOpen, setIsTopUpOpen] = useState(false);

  const fetchProfile = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await getMe();
      setUser(data);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Không thể tải thông tin tài khoản.';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const data = await getMe();
        if (active) {
          setUser(data);
          setError(null);
        }
      } catch (err: unknown) {
        if (active) {
          const msg =
            err instanceof Error ? err.message : 'Không thể tải thông tin tài khoản.';
          setError(msg);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/');
    window.dispatchEvent(new CustomEvent('idea2model:open-login-modal', { detail: { mode: 'login' } }));
  };

  const handleRevokeAllSessions = async () => {
    const confirmed = window.confirm(
      'Bạn có chắc chắn muốn đăng xuất khỏi tất cả các thiết bị? Mọi phiên làm việc đang mở trên các trình duyệt khác sẽ bị hủy ngay lập tức.',
    );
    if (!confirmed) return;

    setIsRevoking(true);
    try {
      await revokeAllSessions();
      toast.success('Đã thu hồi toàn bộ phiên đăng nhập.');
      navigate('/');
      window.dispatchEvent(new CustomEvent('idea2model:open-login-modal', { detail: { mode: 'login' } }));
    } catch {
      // Interceptor handles toast
    } finally {
      setIsRevoking(false);
    }
  };

  const getRoleLabel = (role?: string) => {
    switch (role) {
      case 'admin':
        return 'Quản trị viên';
      case 'staff':
        return 'Nhân viên vận hành';
      case 'cus':
      default:
        return 'Thành viên';
    }
  };

  const trialCredits =
    (user as unknown as { trialCredits?: number })?.trialCredits ??
    user?.freeTrialRemaining ??
    0;

  return (
    <div className="bg-[#F6F3EE] text-[#231F1E] pb-12">
      {/* Page Header */}
      <section className="bg-[#FDFBF7] border-b border-[#231F1E]/8">
        <BentoReveal
          index={0}
          className="max-w-5xl mx-auto px-6 sm:px-8 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6"
        >
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-[#EFE9DF] border border-[#231F1E]/10 flex items-center justify-center text-[#231F1E] text-xl font-medium shrink-0">
              {(user?.fullName || 'U').slice(0, 1).toUpperCase()}
            </div>

            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-[28px] font-medium leading-[1.15] tracking-[-0.02em] text-[#231F1E]">
                  {user?.fullName || 'Tài khoản cá nhân'}
                </h1>
                <span className="font-mono text-xs text-[#7B7266] px-2 py-0.5 rounded-md bg-[#F6F3EE] border border-[#231F1E]/8">
                  {getRoleLabel(user?.role)}
                </span>
              </div>
              <p className="text-sm text-[#5E554A] flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#7B7266]" strokeWidth={1.5} />
                <span>{user?.email || 'email@domain.com'}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleRevokeAllSessions}
              disabled={isRevoking}
              className="h-9 px-3.5 rounded-lg border border-[#DC2626]/25 bg-[#FDFBF7] hover:bg-red-50 text-[#DC2626] text-xs font-medium inline-flex items-center gap-2 transition-colors duration-150 cursor-pointer disabled:opacity-50"
            >
              {isRevoking ? (
                <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.5} />
              ) : (
                <ShieldAlert className="w-4 h-4" strokeWidth={1.5} />
              )}
              <span>Đăng xuất mọi thiết bị</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="h-9 px-3.5 rounded-lg border border-[#231F1E]/12 bg-[#FDFBF7] hover:bg-[#EFE9DF] text-[#231F1E] text-xs font-medium inline-flex items-center gap-2 transition-colors duration-150 cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-[#5E554A]" strokeWidth={1.5} />
              <span>Đăng xuất</span>
            </button>
          </div>
        </BentoReveal>
      </section>

      {/* Main Content */}
      <div className="max-w-5xl mx-auto px-6 sm:px-8 py-10 space-y-10">
        {isLoading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-6 h-6 animate-spin text-[#5E554A]" strokeWidth={1.5} />
            <p className="text-xs text-[#7B7266]">Đang tải dữ liệu hồ sơ</p>
          </div>
        ) : error ? (
          <div className="p-6 rounded-2xl bg-[#FDFBF7] border border-[#DC2626]/20 text-center space-y-3">
            <p className="text-sm text-[#DC2626]">{error}</p>
            <button
              type="button"
              onClick={() => void fetchProfile()}
              className="h-9 px-4 rounded-lg bg-[#231F1E] text-[#FDFBF7] text-xs font-medium cursor-pointer"
            >
              Tải lại
            </button>
          </div>
        ) : (
          <>
            {/* Stat Cards — Pure numbers, no decorative icons */}
            <section className="space-y-4">
              <h2 className="text-base font-medium text-[#231F1E]">
                Số dư lượt tạo mô hình
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                <BentoReveal index={1}>
                  <div className="p-6 rounded-2xl bg-[#FDFBF7] border border-[#231F1E]/10 hover:border-[#231F1E]/18 hover:shadow-[0_10px_28px_rgba(35,31,30,0.06)] transition-[border-color,box-shadow] duration-200 flex flex-col justify-between gap-4">
                    <span className="text-xs text-[#5E554A]">Lượt dùng thử miễn phí</span>
                    <div className="flex items-baseline gap-2">
                      <span className="text-[32px] font-medium leading-none font-mono tabular-nums text-[#231F1E]">
                        {trialCredits}
                      </span>
                      <span className="text-xs text-[#7B7266]">lượt</span>
                    </div>
                  </div>
                </BentoReveal>

                <BentoReveal index={2}>
                  <div className="p-6 rounded-2xl bg-[#FDFBF7] border border-[#231F1E]/10 hover:border-[#231F1E]/18 hover:shadow-[0_10px_28px_rgba(35,31,30,0.06)] transition-[border-color,box-shadow] duration-200 flex flex-col justify-between gap-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-[#5E554A]">Lượt đã mua</span>
                      <button
                        type="button"
                        onClick={() => setIsTopUpOpen(true)}
                        className="h-7 px-2.5 rounded-md bg-[#B83B2A] hover:bg-[#9E2F20] text-[#FDFBF7] text-xs font-medium transition-colors duration-150 cursor-pointer"
                      >
                        + Nạp thêm
                      </button>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-[32px] font-medium leading-none font-mono tabular-nums text-[#231F1E]">
                        {user?.purchasedRemaining ?? 0}
                      </span>
                      <span className="text-xs text-[#7B7266]">lượt</span>
                    </div>
                  </div>
                </BentoReveal>

                <BentoReveal index={3}>
                  <div className="p-6 rounded-2xl bg-[#FDFBF7] border border-[#231F1E]/10 hover:border-[#231F1E]/18 hover:shadow-[0_10px_28px_rgba(35,31,30,0.06)] transition-[border-color,box-shadow] duration-200 flex flex-col justify-between gap-4">
                    <span className="text-xs text-[#5E554A]">Mô hình đã tạo</span>
                    <div className="flex items-baseline gap-2">
                      <span className="text-[32px] font-medium leading-none font-mono tabular-nums text-[#231F1E]">
                        {user?.totalUsed ?? 0}
                      </span>
                      <span className="text-xs text-[#7B7266]">mẫu 3D</span>
                    </div>
                  </div>
                </BentoReveal>
              </div>
            </section>

            {/* Quick Access */}
            <section className="space-y-4">
              <h2 className="text-base font-medium text-[#231F1E]">
                Truy cập nhanh
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  { label: 'Studio 3D', desc: 'Tạo và xem mô hình 3D', path: '/create', icon: Box },
                  { label: 'Bảng giá', desc: 'Gói lượt tạo và vật liệu in', path: '/ticket-prices', icon: CreditCard },
                  { label: 'Đơn hàng', desc: 'Theo dõi tiến độ gia công', path: '/my-bookings', icon: Printer },
                ].map((item, idx) => {
                  const Icon = item.icon;
                  return (
                    <BentoReveal key={item.path} index={idx + 4}>
                      <button
                        type="button"
                        onClick={() => navigate(item.path)}
                        className="w-full p-5 rounded-2xl bg-[#FDFBF7] hover:bg-[#EFE9DF]/60 border border-[#231F1E]/10 hover:border-[#231F1E]/18 hover:shadow-[0_10px_26px_rgba(35,31,30,0.06)] flex items-center justify-between gap-4 text-left transition-[background-color,border-color,box-shadow] duration-200 cursor-pointer group"
                      >
                        <div className="flex items-center gap-3.5">
                          <div className="w-9 h-9 rounded-lg bg-[#F6F3EE] border border-[#231F1E]/8 flex items-center justify-center text-[#5E554A] shrink-0">
                            <Icon className="w-4 h-4" strokeWidth={1.5} />
                          </div>
                          <div>
                            <div className="text-sm font-medium text-[#231F1E]">{item.label}</div>
                            <div className="text-xs text-[#7B7266] mt-0.5">{item.desc}</div>
                          </div>
                        </div>
                        <ArrowRight
                          className="w-4 h-4 text-[#7B7266] group-hover:text-[#231F1E] transition-colors shrink-0"
                          strokeWidth={1.5}
                        />
                      </button>
                    </BentoReveal>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </div>

      {isTopUpOpen && (
        <CreditTopUpModal
          isOpen={isTopUpOpen}
          onClose={() => setIsTopUpOpen(false)}
          onSuccess={async () => {
            try {
              const fresh = await getMe();
              setUser(fresh);
            } catch {
              // Ignore silent refresh error
            }
          }}
          initialBalance={user?.purchasedRemaining}
        />
      )}
    </div>
  );
}
