import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useVTNavigate as useNavigate } from '../../hooks/useVTNavigate';
import { ArrowRight, Globe } from 'lucide-react';
import FOOTER_HERO_VIDEO_URL from '../../assets/videos/Cat In The Swamp Live Wallpaper 4K - Dark Animated Background.mp4';

interface FooterProps {
  showShowcase?: boolean;
}

export default function Footer({ showShowcase = false }: FooterProps) {
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const rafIdRef = useRef<number | null>(null);
  const isFadingOutRef = useRef<boolean>(false);
  const hasInitialFadeInRef = useRef<boolean>(false);
  const restartTimeoutRef = useRef<number | null>(null);

  // Seamless fade-loop for the preserved showcase video on the Home page only
  useEffect(() => {
    if (!showShowcase) return;
    const video = videoRef.current;
    if (!video) return;

    video.style.opacity = '0';

    const cancelCurrentAnimation = () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };

    const animateOpacity = (from: number, to: number, durationMs: number) => {
      cancelCurrentAnimation();
      const startTime = performance.now();

      const tick = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, Math.max(0, elapsed / durationMs));
        video.style.opacity = String(from + (to - from) * progress);

        if (progress < 1) {
          rafIdRef.current = requestAnimationFrame(tick);
        } else {
          rafIdRef.current = null;
        }
      };

      rafIdRef.current = requestAnimationFrame(tick);
    };

    const handleCanPlay = () => {
      if (hasInitialFadeInRef.current) return;
      hasInitialFadeInRef.current = true;
      isFadingOutRef.current = false;
      void video.play().catch(() => {});
      animateOpacity(0, 1, 450);
    };

    const handleTimeUpdate = () => {
      if (!Number.isFinite(video.duration) || video.duration <= 0) return;
      const remaining = video.duration - video.currentTime;
      if (remaining <= 0.5 && !isFadingOutRef.current) {
        isFadingOutRef.current = true;
        const currentOpacity = parseFloat(video.style.opacity || '1');
        animateOpacity(Number.isFinite(currentOpacity) ? currentOpacity : 1, 0, 450);
      }
    };

    const handleEnded = () => {
      cancelCurrentAnimation();
      video.style.opacity = '0';
      if (restartTimeoutRef.current !== null) {
        window.clearTimeout(restartTimeoutRef.current);
      }
      restartTimeoutRef.current = window.setTimeout(() => {
        video.currentTime = 0;
        isFadingOutRef.current = false;
        void video.play().catch(() => {});
        animateOpacity(0, 1, 450);
      }, 100);
    };

    video.addEventListener('canplay', handleCanPlay);
    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('ended', handleEnded);

    if (video.readyState >= 3) {
      handleCanPlay();
    }

    return () => {
      cancelCurrentAnimation();
      if (restartTimeoutRef.current !== null) {
        window.clearTimeout(restartTimeoutRef.current);
      }
      video.removeEventListener('canplay', handleCanPlay);
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('ended', handleEnded);
    };
  }, [showShowcase]);

  return (
    <footer className="w-full bg-[#F6F3EE] text-[#231F1E]">
      {/* Home-only closing video banner framed cleanly in warm workshop paper & charcoal ink */}
      {showShowcase && (
        <section className="max-w-[1440px] mx-auto px-6 sm:px-8 pt-4 pb-16">
          <div className="relative rounded-2xl overflow-hidden border border-[#231F1E]/10 bg-[#1F1B16] min-h-[420px] sm:min-h-[480px] flex items-end">
            <video
              ref={videoRef}
              src={FOOTER_HERO_VIDEO_URL}
              muted
              autoPlay
              playsInline
              preload="auto"
              disablePictureInPicture
              className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none select-none"
              style={{ opacity: 0, filter: 'sepia(0.18) saturate(0.82) contrast(1.04)' }}
            />

            {/* Warm charcoal-ink scrim (replaces green swamp gradients) */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(90deg, rgba(31, 27, 22, 0.86) 0%, rgba(31, 27, 22, 0.62) 52%, rgba(31, 27, 22, 0.25) 100%)',
              }}
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(31, 27, 22, 0.12) 0%, rgba(31, 27, 22, 0.65) 100%)',
              }}
              aria-hidden="true"
            />

            <div className="relative z-10 w-full p-8 sm:p-12 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
              <div className="max-w-xl space-y-4">
                <p className="font-mono text-xs text-[#D9CFC2] tabular-nums">
                  THE BOYS · Xưởng tạo mẫu &amp; in 3D SLA/FDM
                </p>
                <h2 className="text-[32px] sm:text-[44px] font-medium leading-[1.08] tracking-[-0.02em] text-[#FDFBF7]">
                  Biến ý tưởng trên giấy thành mô hình 3D thật
                </h2>
                <p className="text-sm sm:text-base text-[#E2D9CE] leading-relaxed">
                  Tạo khối 3D trực tiếp trong trình duyệt, kiểm định độ kín nước và đặt in thành phẩm với xưởng gia công tại Hà Nội và TP.HCM.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => navigate('/create')}
                  className="h-11 px-5 rounded-lg bg-[#B83B2A] hover:bg-[#9E2F20] text-[#FDFBF7] text-sm font-medium inline-flex items-center gap-2 transition-colors duration-150 active:scale-[0.98] cursor-pointer"
                >
                  <span>Khởi tạo mô hình 3D</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/ticket-prices')}
                  className="h-11 px-5 rounded-lg bg-[#FDFBF7]/12 hover:bg-[#FDFBF7]/20 border border-[#FDFBF7]/20 text-[#FDFBF7] text-sm font-medium transition-colors duration-150 cursor-pointer"
                >
                  Xem bảng giá
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Compact, quiet Warm Cream Footer Bar shared across all customer pages */}
      <div className="border-t border-[#231F1E]/8 bg-[#F6F3EE]">
        <div className="max-w-[1440px] mx-auto px-6 sm:px-8 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 text-xs text-[#5E554A]">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-5">
            <span className="font-semibold text-[#231F1E] text-sm">THE BOYS · Idea2Model</span>
            <span className="text-[#7B7266]">Hotline: 1900 1234</span>
            <span className="text-[#7B7266]">studio@idea2model.com</span>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link to="/create" viewTransition className="hover:text-[#231F1E] transition-colors">
              Studio 3D
            </Link>
            <Link to="/ticket-prices" viewTransition className="hover:text-[#231F1E] transition-colors">
              Bảng giá
            </Link>
            <Link to="/my-bookings" viewTransition className="hover:text-[#231F1E] transition-colors">
              Đơn hàng
            </Link>
            <Link to="/profile" viewTransition className="hover:text-[#231F1E] transition-colors">
              Hồ sơ
            </Link>

            <div className="flex items-center gap-2 pl-2 border-l border-[#231F1E]/10">
              <a
                href="https://www.facebook.com/nam.hoai.711250/"
                target="_blank"
                rel="noreferrer"
                aria-label="Cộng đồng THE BOYS 3D"
                className="w-8 h-8 rounded-lg border border-[#231F1E]/10 bg-[#FDFBF7] hover:bg-[#EFE9DF] flex items-center justify-center text-[#5E554A] hover:text-[#231F1E] transition-colors"
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                </svg>
              </a>
              <Link
                to="/create"
                aria-label="Mở Studio 3D"
                className="w-8 h-8 rounded-lg border border-[#231F1E]/10 bg-[#FDFBF7] hover:bg-[#EFE9DF] flex items-center justify-center text-[#5E554A] hover:text-[#231F1E] transition-colors"
              >
                <Globe className="w-4 h-4" strokeWidth={1.5} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
