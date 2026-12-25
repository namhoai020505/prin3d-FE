import {
  useState,
  useRef,
  useEffect,
  type ChangeEvent,
  type DragEvent,
  type MouseEvent,
} from 'react';
import { useVTNavigate as useNavigate } from '../../../hooks/useVTNavigate';
import {
  ArrowRight,
  Box,
  Check,
  ChevronDown,
  Copy,
  Layers,
  Menu,
  Plus,
  Settings,
  X,
} from 'lucide-react';
import {
  AI_MODELS,
  DETAIL_LEVELS,
  FACE_COUNTS,
  MODEL_PRESETS,
  type FaceCount,
  type ModelPreset,
} from '../../../constants/models';
import { getAccessToken } from '../../../lib/auth';
import { BentoReveal } from '../../../components/bento/BentoPrimitives';
import HeroCharacterCanvas from './HeroCharacterCanvas';
import heroStarryBg from '../../../assets/images/hero-starry-bg.jpg';

const VIDEO_SRC = '/videos/hero_character.mp4';

interface DetailOption {
  label: string;
  faceCount: FaceCount;
  desc: string;
}

const DETAIL_OPTIONS: DetailOption[] = [
  { label: 'Chi tiết cao', faceCount: '1.5M', desc: 'Lưới đa giác dày, tối ưu in 3D SLA/FDM' },
  { label: 'Siêu chi tiết', faceCount: '1M', desc: 'Cân bằng độ mịn bề mặt và tốc độ' },
  { label: 'Chi tiết chuẩn', faceCount: '500k', desc: 'Phù hợp dựng cảnh và kiểm duyệt nhanh' },
  { label: 'Tối ưu game', faceCount: '50k', desc: 'Lưới nhẹ cho hiển thị thời gian thực' },
];

export default function HeroCreateSection() {
  const navigate = useNavigate();
  const isLoggedIn = Boolean(getAccessToken());
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedPresetTitle, setSelectedPresetTitle] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [presetCycleIdx, setPresetCycleIdx] = useState(0);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const [detailLevel, setDetailLevel] = useState<string>(DETAIL_LEVELS[0]);
  const [selectedFaceCount, setSelectedFaceCount] = useState<FaceCount>(FACE_COUNTS[0]);
  const [modelName, setModelName] = useState<string>(AI_MODELS[0].name);
  const [showDetailDropdown, setShowDetailDropdown] = useState(false);
  const [showModelDropdown, setShowModelDropdown] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: globalThis.MouseEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(event.target as Node)) {
        setShowDetailDropdown(false);
        setShowModelDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
      setSelectedPresetTitle(null);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      setSelectedFile(file);
      setSelectedPresetTitle(null);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleRemoveFile = (e: MouseEvent) => {
    e.stopPropagation();
    setSelectedFile(null);
    setSelectedPresetTitle(null);
    if (previewUrl) {
      if (previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
      setPreviewUrl(null);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleApplyPreset = (preset: ModelPreset) => {
    setPreviewUrl(preset.imageUrl);
    setSelectedFile(null);
    setSelectedPresetTitle(preset.title);
    setModelName(preset.model);
  };

  const handleQuickDemoPrefill = () => {
    const preset = MODEL_PRESETS[presetCycleIdx % MODEL_PRESETS.length];
    setPresetCycleIdx((prev) => prev + 1);
    handleApplyPreset(preset);
  };

  const handleGoToLogin = () => {
    window.dispatchEvent(
      new CustomEvent('idea2model:open-login-modal', { detail: { mode: 'login' } }),
    );
  };

  const handleStartGeneration = () => {
    navigate('/create', {
      state: {
        presetUrl: previewUrl,
        selectedFile,
        modelName,
        detailLevel,
        faceCount: selectedFaceCount,
      },
    });
  };

  const handleCopyEmail = () => {
    void navigator.clipboard?.writeText('studio@idea2model.com');
    setCopiedEmail(true);
    window.setTimeout(() => setCopiedEmail(false), 1800);
  };

  const scrollToCommunity = () => {
    const el = document.getElementById('community-showcase');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <section className="relative w-full bg-[#F6F3EE] border-b border-[#231F1E]/8">
      <div className="w-full max-w-[1440px] mx-auto px-6 sm:px-8 flex flex-col min-h-[calc(100vh-16px)]">
        {/* Quiet Top Navigation — High contrast espresso ink on warm cream */}
        <BentoReveal index={0}>
          <header className="h-16 flex items-center justify-between gap-6 border-b border-[#231F1E]/8">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-3 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B83B2A] rounded-lg"
          >
            <span className="text-[17px] font-semibold tracking-[-0.015em] text-[#231F1E]">
              THE BOYS
            </span>
            <span className="hidden sm:inline-block font-mono text-xs text-[#7B7266] tabular-nums">
              Idea2Model 3D
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#5E554A]">
            <button
              type="button"
              onClick={handleStartGeneration}
              className="hover:text-[#231F1E] transition-colors duration-150 cursor-pointer"
            >
              Studio 3D
            </button>
            <button
              type="button"
              onClick={scrollToCommunity}
              className="hover:text-[#231F1E] transition-colors duration-150 cursor-pointer"
            >
              Thư viện mẫu
            </button>
            <button
              type="button"
              onClick={() => navigate('/ticket-prices')}
              className="hover:text-[#231F1E] transition-colors duration-150 cursor-pointer"
            >
              Bảng giá in
            </button>
          </nav>

          <div className="hidden md:flex items-center gap-4">
            {!isLoggedIn && (
              <button
                type="button"
                onClick={handleGoToLogin}
                className="text-sm font-medium text-[#5E554A] hover:text-[#231F1E] transition-colors duration-150 cursor-pointer"
              >
                Đăng nhập
              </button>
            )}
            <button
              type="button"
              onClick={handleStartGeneration}
              className="h-9 px-4 rounded-lg bg-[#231F1E] hover:bg-[#3A3330] text-[#FDFBF7] text-sm font-medium inline-flex items-center gap-2 transition-colors duration-150 active:scale-[0.98] cursor-pointer"
            >
              <span>Mở Studio 3D</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Mở menu điều hướng"
            className="md:hidden h-9 w-9 rounded-lg border border-[#231F1E]/10 bg-[#FDFBF7] flex items-center justify-center text-[#231F1E] cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X className="w-4 h-4" strokeWidth={1.5} />
            ) : (
              <Menu className="w-4 h-4" strokeWidth={1.5} />
            )}
          </button>
          </header>
        </BentoReveal>

        {/* Mobile navigation drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden py-4 border-b border-[#231F1E]/8 flex flex-col gap-2 bg-[#F6F3EE]">
            {[
              { label: 'Studio 3D', action: handleStartGeneration },
              { label: 'Thư viện mẫu', action: scrollToCommunity },
              { label: 'Bảng giá in', action: () => navigate('/ticket-prices') },
              { label: 'Đơn hàng', action: () => navigate('/my-bookings') },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  item.action();
                }}
                className="h-10 px-3 rounded-lg text-left text-sm font-medium text-[#231F1E] hover:bg-[#EFE9DF] transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            {!isLoggedIn && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleGoToLogin();
                }}
                className="h-10 px-3 rounded-lg text-left text-sm font-medium text-[#B83B2A] hover:bg-[#EFE9DF] transition-colors cursor-pointer"
              >
                Đăng nhập
              </button>
            )}
          </div>
        )}

        {/* Asymmetric Split Hero Body */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center py-8 lg:py-12">
          {/* Left Column: Headline + Upload Console (6 cols) */}
          <div className="lg:col-span-6 flex flex-col items-start gap-6">
            <BentoReveal index={1} className="space-y-4 max-w-xl">
              <h1 className="text-[36px] sm:text-[48px] lg:text-[56px] font-medium leading-[1.06] tracking-[-0.025em] text-[#231F1E]">
                Biến ảnh 2D thành{' '}
                <span className="text-[#B83B2A]">mô hình 3D</span> sẵn sàng in
              </h1>
              <p className="text-base sm:text-lg leading-relaxed text-[#5E554A] max-w-[34rem]">
                Tải ảnh chụp hoặc bản phác thảo để dựng khối 3D kín nước, xuất file STL/GLB và đặt in Resin SLA hoặc nhựa FDM giao tận tay
              </p>
            </BentoReveal>

            {/* Interactive 2D-to-3D Upload Console */}
            <BentoReveal index={2} className="w-full max-w-[580px]">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept="image/png,image/jpeg,image/webp,image/*"
                className="hidden"
              />

              <div
                className={`w-full rounded-2xl p-4 bg-[#FDFBF7] border transition-colors duration-150 shadow-[0_8px_24px_rgba(35,31,30,0.06)] ${
                  isDragging ? 'border-[#B83B2A] bg-[#FDF6F4]' : 'border-[#231F1E]/10'
                }`}
              >
                {/* Dropzone (nested radius: 16 - 4 = 12px -> rounded-xl) */}
                <div
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  className={`w-full rounded-xl border border-dashed px-6 py-8 flex flex-col items-center justify-center cursor-pointer min-h-[160px] transition-colors duration-150 ${
                    isDragging
                      ? 'border-[#B83B2A] bg-[#FBF1EE]'
                      : 'border-[#231F1E]/15 bg-[#F6F3EE]/70 hover:bg-[#EFE9DF]/70'
                  }`}
                >
                  {previewUrl ? (
                    <div className="relative flex flex-col items-center">
                      <div className="relative rounded-lg overflow-hidden border border-[#231F1E]/10 bg-[#FDFBF7] p-1.5">
                        <img
                          src={previewUrl}
                          alt="Ảnh mẫu đã chọn"
                          className="max-h-24 rounded object-contain"
                        />
                        <button
                          type="button"
                          onClick={handleRemoveFile}
                          className="absolute -top-2 -right-2 w-6 h-6 bg-[#FDFBF7] hover:bg-[#B83B2A] text-[#5E554A] hover:text-white border border-[#231F1E]/15 rounded-full flex items-center justify-center transition-colors duration-150 cursor-pointer"
                          title="Xóa ảnh"
                          aria-label="Xóa ảnh"
                        >
                          <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                      <div className="mt-3 flex items-center gap-2 text-xs text-[#231F1E]">
                        <span className="font-mono text-[#7B7266] tabular-nums">
                          {selectedFaceCount}
                        </span>
                        <span className="font-medium truncate max-w-[220px]">
                          {selectedFile?.name || selectedPresetTitle || 'Mẫu ảnh đã chọn'}
                        </span>
                        <span className="text-[#7B7266]">· Nhấp để đổi</span>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="relative flex items-center justify-center">
                        <div className="w-11 h-11 rounded-lg bg-[#EFE9DF] border border-[#231F1E]/8 flex items-center justify-center text-[#5E554A]">
                          <Box className="w-5 h-5" strokeWidth={1.5} />
                        </div>
                        <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#B83B2A] flex items-center justify-center text-white">
                          <Plus className="w-2.5 h-2.5" strokeWidth={2.2} />
                        </span>
                      </div>
                      <p className="mt-3 text-sm font-medium text-[#231F1E] text-center">
                        Kéo thả ảnh hoặc{' '}
                        <span className="text-[#B83B2A] underline underline-offset-4">
                          chọn từ thiết bị
                        </span>
                      </p>
                      <p className="mt-1 font-mono text-xs text-[#7B7266] tabular-nums">
                        PNG, JPG, WEBP · Tối đa 15 MB
                      </p>
                    </>
                  )}
                </div>

                {/* Console Toolbar */}
                <div
                  ref={toolbarRef}
                  className="mt-3 pt-3 border-t border-[#231F1E]/8 flex items-center justify-between gap-2 flex-wrap sm:flex-nowrap"
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Resolution Dropdown */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => {
                          setShowDetailDropdown((prev) => !prev);
                          setShowModelDropdown(false);
                        }}
                        className="h-9 px-3 rounded-lg bg-[#F6F3EE] hover:bg-[#EFE9DF] border border-[#231F1E]/10 text-xs font-medium text-[#231F1E] inline-flex items-center gap-2 transition-colors duration-150 cursor-pointer whitespace-nowrap"
                      >
                        <Layers className="w-4 h-4 text-[#5E554A]" strokeWidth={1.5} />
                        <span>{detailLevel}</span>
                        <span className="font-mono text-[#7B7266] tabular-nums">
                          {selectedFaceCount}
                        </span>
                        <ChevronDown className="w-3.5 h-3.5 text-[#7B7266]" strokeWidth={1.5} />
                      </button>

                      {showDetailDropdown && (
                        <div className="absolute left-0 bottom-full mb-2 w-64 bg-[#FDFBF7] border border-[#231F1E]/10 rounded-xl shadow-[0_8px_24px_rgba(35,31,30,0.08)] p-1.5 z-50">
                          <div className="px-2.5 py-1.5 text-xs text-[#7B7266] border-b border-[#231F1E]/8">
                            Độ phân giải lưới
                          </div>
                          {DETAIL_OPTIONS.map((opt) => {
                            const isActive =
                              detailLevel === opt.label && selectedFaceCount === opt.faceCount;
                            return (
                              <button
                                key={opt.faceCount}
                                type="button"
                                onClick={() => {
                                  setDetailLevel(opt.label);
                                  setSelectedFaceCount(opt.faceCount);
                                  setShowDetailDropdown(false);
                                }}
                                className={`w-full text-left px-2.5 py-2 rounded-lg text-xs transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                                  isActive
                                    ? 'bg-[#EFE9DF] text-[#231F1E] font-medium'
                                    : 'text-[#5E554A] hover:bg-[#F6F3EE] hover:text-[#231F1E]'
                                }`}
                              >
                                <div className="flex flex-col">
                                  <span className="font-medium text-[#231F1E]">{opt.label}</span>
                                  <span className="text-[11px] text-[#7B7266]">{opt.desc}</span>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <span className="font-mono text-[11px] text-[#5E554A] tabular-nums">
                                    {opt.faceCount}
                                  </span>
                                  {isActive && (
                                    <Check className="w-3.5 h-3.5 text-[#B83B2A]" strokeWidth={2} />
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* AI Engine Dropdown */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => {
                          setShowModelDropdown((prev) => !prev);
                          setShowDetailDropdown(false);
                        }}
                        className="h-9 px-3 max-w-[164px] rounded-lg bg-[#F6F3EE] hover:bg-[#EFE9DF] border border-[#231F1E]/10 text-xs font-medium text-[#231F1E] inline-flex items-center justify-between gap-2 transition-colors duration-150 cursor-pointer whitespace-nowrap"
                      >
                        <span className="truncate">{modelName}</span>
                        <ChevronDown className="w-3.5 h-3.5 text-[#7B7266] shrink-0" strokeWidth={1.5} />
                      </button>

                      {showModelDropdown && (
                        <div className="absolute left-0 bottom-full mb-2 w-64 bg-[#FDFBF7] border border-[#231F1E]/10 rounded-xl shadow-[0_8px_24px_rgba(35,31,30,0.08)] p-1.5 z-50">
                          <div className="px-2.5 py-1.5 text-xs text-[#7B7266] border-b border-[#231F1E]/8">
                            Mô hình tạo khối 3D
                          </div>
                          {AI_MODELS.map((model) => {
                            const isActive = modelName === model.name;
                            return (
                              <button
                                key={model.id}
                                type="button"
                                onClick={() => {
                                  setModelName(model.name);
                                  setShowModelDropdown(false);
                                }}
                                className={`w-full text-left px-2.5 py-2 rounded-lg text-xs transition-colors flex flex-col gap-0.5 cursor-pointer ${
                                  isActive
                                    ? 'bg-[#EFE9DF] text-[#231F1E]'
                                    : 'text-[#5E554A] hover:bg-[#F6F3EE] hover:text-[#231F1E]'
                                }`}
                              >
                                <div className="flex items-center justify-between w-full">
                                  <span className="font-medium text-[#231F1E]">{model.name}</span>
                                  {isActive && (
                                    <Check className="w-3.5 h-3.5 text-[#B83B2A]" strokeWidth={2} />
                                  )}
                                </div>
                                <span className="text-[11px] text-[#7B7266] line-clamp-1">
                                  {model.description}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleStartGeneration}
                      className="h-9 w-9 rounded-lg bg-[#F6F3EE] hover:bg-[#EFE9DF] border border-[#231F1E]/10 flex items-center justify-center text-[#5E554A] hover:text-[#231F1E] transition-colors duration-150 cursor-pointer shrink-0"
                      title="Cài đặt nâng cao trong Studio 3D"
                      aria-label="Cài đặt nâng cao trong Studio 3D"
                    >
                      <Settings className="w-4 h-4" strokeWidth={1.5} />
                    </button>
                  </div>

                  {/* Single Primary CTA */}
                  <button
                    type="button"
                    onClick={handleStartGeneration}
                    className="h-9 px-4 rounded-lg bg-[#B83B2A] hover:bg-[#9E2F20] text-[#FDFBF7] text-xs font-medium inline-flex items-center gap-2 transition-colors duration-150 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Tạo mô hình</span>
                    <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                  </button>
                </div>
              </div>

              {/* Single quiet secondary utility row (replaces 5 stacked pills) */}
              <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#5E554A]">
                <button
                  type="button"
                  onClick={handleQuickDemoPrefill}
                  className="font-medium text-[#231F1E] underline decoration-[#231F1E]/25 underline-offset-4 hover:decoration-[#B83B2A] hover:text-[#B83B2A] transition-colors duration-150 cursor-pointer"
                >
                  Thử ảnh mẫu có sẵn
                </button>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="inline-flex items-center gap-1.5 text-[#7B7266] hover:text-[#231F1E] transition-colors duration-150 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>
                    {copiedEmail
                      ? 'Đã sao chép studio@idea2model.com'
                      : 'Tư vấn in xưởng: studio@idea2model.com'}
                  </span>
                </button>
              </div>
            </BentoReveal>
          </div>

          {/* Right Column: Interactive 3D Character on Warm Clay/Sand Studio Sweep (6 cols) */}
          <BentoReveal index={3} className="lg:col-span-6 flex flex-col">
            <div className="relative w-full aspect-[4/4.3] lg:aspect-[5/5.2] max-h-[640px] rounded-2xl overflow-hidden border border-[#231F1E]/8 bg-[#ECE4D8]">
              <HeroCharacterCanvas
                videoSrc={VIDEO_SRC}
                backgroundSrc={heroStarryBg}
                className="w-full h-full"
              />

              {/* Signature workshop technical spec strip (quiet monospace, zero glow) */}
              <div className="pointer-events-none absolute inset-x-4 bottom-4 flex items-center justify-between gap-3 rounded-lg bg-[#FDFBF7]/90 backdrop-blur-sm border border-[#231F1E]/10 px-3.5 py-2 text-xs text-[#5E554A]">
                <span className="font-mono tabular-nums text-[#231F1E]">
                  120 × 74 × 118 mm · 0.05 mm SLA
                </span>
                <span className="text-[#7B7266] hidden sm:inline">
                  Di chuột ngang để xoay mô hình
                </span>
              </div>
            </div>
          </BentoReveal>
        </div>
      </div>
    </section>
  );
}
