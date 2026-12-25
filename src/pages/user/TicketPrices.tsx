import { useState } from 'react';
import { useVTNavigate as useNavigate } from '../../hooks/useVTNavigate';
import {
  ArrowRight,
  Box,
  Check,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import CreditTopUpModal from './components/CreditTopUpModal';
import { BentoReveal, BentoScrollReveal } from '../../components/bento/BentoPrimitives';

interface AiCreditPackage {
  id: 'starter' | 'creator' | 'studio';
  name: string;
  priceVnd: number;
  credits: number;
  unitPriceVnd: number;
  note?: string;
  isPopular?: boolean;
  desc: string;
}

const AI_PACKAGES: AiCreditPackage[] = [
  {
    id: 'starter',
    name: 'Gói khởi đầu',
    priceVnd: 50000,
    credits: 3,
    unitPriceVnd: 16700,
    desc: 'Thử nghiệm ý tưởng và tạo các mẫu trưng bày nhỏ',
  },
  {
    id: 'creator',
    name: 'Gói sáng tạo',
    priceVnd: 120000,
    credits: 10,
    unitPriceVnd: 12000,
    note: 'Phổ biến · Tiết kiệm 28%',
    isPopular: true,
    desc: 'Phù hợp cho nhà thiết kế cá nhân làm mẫu thường xuyên',
  },
  {
    id: 'studio',
    name: 'Gói xưởng',
    priceVnd: 290000,
    credits: 30,
    unitPriceVnd: 9700,
    note: 'Tiết kiệm 42%',
    desc: 'Tối ưu đơn giá cho nhóm thiết kế và sản xuất nhiều mẫu',
  },
];

interface PrintMaterialItem {
  id: string;
  name: string;
  unitPriceVnd: number;
  tag: string;
  setupFee: number;
  highlight: string;
  features: string[];
}

const MATERIAL_PRICES: PrintMaterialItem[] = [
  {
    id: 'pla',
    name: 'Nhựa PLA',
    unitPriceVnd: 2500,
    tag: 'Tiêu chuẩn',
    setupFee: 35000,
    highlight: 'Chi phí hợp lý cho mô hình trưng bày tĩnh',
    features: [
      'Công nghệ in FDM tiêu chuẩn',
      'Dung sai độ chính xác ±0.15 mm',
      'Phù hợp tượng decor và nguyên mẫu nhanh',
      'Đã bao gồm tháo support cơ bản',
    ],
  },
  {
    id: 'abs',
    name: 'Nhựa ABS / PETG',
    unitPriceVnd: 3500,
    tag: 'Chịu lực',
    setupFee: 40000,
    highlight: 'Độ bền cơ học cao và chịu nhiệt tốt',
    features: [
      'Vật liệu kỹ thuật chịu va đập',
      'Chịu nhiệt độ lên đến 80°C',
      'Phù hợp vỏ hộp và chi tiết lắp ghép',
      'Kiểm định độ dày thành trước khi in',
    ],
  },
  {
    id: 'resin',
    name: 'Resin SLA 8K',
    unitPriceVnd: 6500,
    tag: 'Độ mịn 0.05 mm',
    setupFee: 50000,
    highlight: 'Bề mặt láng mịn cho figure và chi tiết sắc nét',
    features: [
      'Quang hóa nhựa Resin độ phân giải 8K',
      'Độ dày lớp in 0.05 mm siêu mịn',
      'Phù hợp tượng nhân vật, trang sức, mẫu nhỏ',
      'Rửa cồn, sấy cứng UV và xử lý hoàn thiện',
    ],
  },
];

const formatVnd = (val: number) => `${val.toLocaleString('vi-VN')}đ`;

export default function TicketPrices() {
  const navigate = useNavigate();
  const [isTopUpOpen, setIsTopUpOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#F6F3EE] text-[#231F1E]">
      {/* Page Header — Calm, left-aligned on warm paper */}
      <section className="bg-[#FDFBF7] border-b border-[#231F1E]/8">
        <BentoReveal
          index={0}
          className="max-w-6xl mx-auto px-6 sm:px-8 py-12 flex flex-col md:flex-row md:items-end justify-between gap-6"
        >
          <div className="max-w-2xl space-y-2">
            <p className="font-mono text-xs text-[#7B7266]">
              Biểu phí tạo mẫu AI &amp; xưởng in 3D
            </p>
            <h1 className="text-[32px] sm:text-[36px] font-medium leading-[1.15] tracking-[-0.02em] text-[#231F1E]">
              Bảng giá dịch vụ
            </h1>
            <p className="text-sm text-[#5E554A] leading-relaxed">
              Giá niêm yết rõ ràng cho từng lượt dựng khối 3D và đơn giá gia công theo thể tích vật liệu thực tế
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsTopUpOpen(true)}
            className="self-start md:self-auto h-10 px-4 rounded-lg bg-[#B83B2A] hover:bg-[#9E2F20] text-[#FDFBF7] text-sm font-medium inline-flex items-center gap-2 transition-colors duration-150 active:scale-[0.98] cursor-pointer shrink-0"
          >
            <span>Nạp lượt qua VietQR</span>
            <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </BentoReveal>
      </section>

      <div className="max-w-6xl mx-auto px-6 sm:px-8 py-12 space-y-16">
        {/* Section 1: AI Credit Packages */}
        <section className="space-y-6">
          <BentoReveal
            index={1}
            className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#231F1E]/8"
          >
            <div className="space-y-1">
              <h2 className="text-xl font-medium text-[#231F1E]">
                Gói lượt tạo mô hình 3D
              </h2>
              <p className="text-sm text-[#5E554A]">
                Mỗi lượt tạo thành công tương ứng một mô hình 3D hoàn chỉnh có thể xuất file STL, OBJ, GLB
              </p>
            </div>
            <span className="font-mono text-xs text-[#7B7266] tabular-nums">
              Không giới hạn thời hạn sử dụng
            </span>
          </BentoReveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {AI_PACKAGES.map((pkg, idx) => (
              <BentoReveal key={pkg.id} index={idx + 2} className="h-full">
                <div
                  className={`h-full rounded-2xl p-6 bg-[#FDFBF7] flex flex-col justify-between gap-6 border transition-[border-color,box-shadow] duration-200 hover:shadow-[0_12px_30px_rgba(35,31,30,0.07)] ${
                    pkg.isPopular
                      ? 'border-[#B83B2A]/45 shadow-[0_8px_24px_rgba(35,31,30,0.06)]'
                      : 'border-[#231F1E]/10 hover:border-[#231F1E]/20'
                  }`}
                >
                  <div className="space-y-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-medium text-[#231F1E]">{pkg.name}</h3>
                        <p className="text-xs text-[#5E554A] mt-1 leading-relaxed">{pkg.desc}</p>
                      </div>
                      {pkg.note && (
                        <span
                          className={`text-xs font-medium px-2.5 py-1 rounded-md shrink-0 ${
                            pkg.isPopular
                              ? 'bg-[#FDF2F0] text-[#B83B2A]'
                              : 'bg-[#EFE9DF] text-[#5E554A]'
                          }`}
                        >
                          {pkg.note}
                        </span>
                      )}
                    </div>

                    <div className="py-4 border-y border-[#231F1E]/8 space-y-1">
                      <div className="text-[30px] font-medium leading-none tracking-[-0.02em] font-mono tabular-nums text-[#231F1E]">
                        {formatVnd(pkg.priceVnd)}
                      </div>
                      <div className="flex items-center justify-between text-xs pt-2 text-[#5E554A]">
                        <span className="font-medium text-[#231F1E] tabular-nums">
                          {pkg.credits} lượt tạo 3D
                        </span>
                        <span className="font-mono text-[#7B7266] tabular-nums">
                          {formatVnd(pkg.unitPriceVnd)} / lượt
                        </span>
                      </div>
                    </div>

                    <ul className="space-y-2.5 text-xs text-[#5E554A]">
                      <li className="flex items-center gap-2.5">
                        <Check className="w-4 h-4 text-[#16A34A] shrink-0" strokeWidth={1.5} />
                        <span>Tạo trực tiếp từ ảnh 2D hoặc bản phác thảo</span>
                      </li>
                      <li className="flex items-center gap-2.5">
                        <Check className="w-4 h-4 text-[#16A34A] shrink-0" strokeWidth={1.5} />
                        <span>Xuất định dạng STL, OBJ và GLB</span>
                      </li>
                      <li className="flex items-center gap-2.5">
                        <Check className="w-4 h-4 text-[#16A34A] shrink-0" strokeWidth={1.5} />
                        <span>Hỗ trợ kiểm định độ kín nước trước khi in</span>
                      </li>
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsTopUpOpen(true)}
                    className={`h-10 w-full rounded-lg text-sm font-medium transition-colors duration-150 active:scale-[0.98] cursor-pointer ${
                      pkg.isPopular
                        ? 'bg-[#B83B2A] hover:bg-[#9E2F20] text-[#FDFBF7]'
                        : 'bg-[#F6F3EE] hover:bg-[#EFE9DF] text-[#231F1E] border border-[#231F1E]/12'
                    }`}
                  >
                    Nạp gói này
                  </button>
                </div>
              </BentoReveal>
            ))}
          </div>
        </section>

        {/* Section 2: 3D Printing Materials */}
        <section className="space-y-6">
          <BentoScrollReveal
            index={0}
            className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#231F1E]/8"
          >
            <div className="space-y-1">
              <h2 className="text-xl font-medium text-[#231F1E]">
                Đơn giá vật liệu in 3D tại xưởng
              </h2>
              <p className="text-sm text-[#5E554A]">
                Chi phí thực tế tính theo thể tích khối in (cm³) và công nghệ gia công
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/create')}
              className="self-start sm:self-auto text-sm font-medium text-[#B83B2A] hover:text-[#9E2F20] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>Tính giá tự động trong Studio</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </BentoScrollReveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {MATERIAL_PRICES.map((mat, idx) => (
              <BentoScrollReveal key={mat.id} index={idx + 1} className="h-full">
                <div className="h-full rounded-2xl p-6 bg-[#FDFBF7] border border-[#231F1E]/10 hover:border-[#231F1E]/20 hover:shadow-[0_12px_30px_rgba(35,31,30,0.06)] transition-[border-color,box-shadow] duration-200 flex flex-col justify-between gap-6">
                  <div className="space-y-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-medium text-[#231F1E]">{mat.name}</h3>
                        <p className="text-xs text-[#5E554A] mt-1">{mat.highlight}</p>
                      </div>
                      <span className="font-mono text-xs text-[#7B7266] shrink-0">
                        {mat.tag}
                      </span>
                    </div>

                    <div className="py-4 border-y border-[#231F1E]/8 space-y-1">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-[28px] font-medium leading-none tracking-[-0.02em] font-mono tabular-nums text-[#231F1E]">
                          {formatVnd(mat.unitPriceVnd)}
                        </span>
                        <span className="text-xs text-[#7B7266] font-mono">/ cm³</span>
                      </div>
                      <p className="text-xs text-[#7B7266] pt-1 font-mono tabular-nums">
                        Phí chuẩn bị máy: {formatVnd(mat.setupFee)}
                      </p>
                    </div>

                    <ul className="space-y-2.5 text-xs text-[#5E554A]">
                      {mat.features.map((feat) => (
                        <li key={feat} className="flex items-center gap-2.5">
                          <Check className="w-4 h-4 text-[#16A34A] shrink-0" strokeWidth={1.5} />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate('/create')}
                    className="h-10 w-full rounded-lg bg-[#F6F3EE] hover:bg-[#EFE9DF] text-[#231F1E] border border-[#231F1E]/12 text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors duration-150 cursor-pointer"
                  >
                    <Box className="w-4 h-4 text-[#5E554A]" strokeWidth={1.5} />
                    <span>Chọn vật liệu này</span>
                  </button>
                </div>
              </BentoScrollReveal>
            ))}
          </div>
        </section>

        {/* Quiet Workshop Guarantees Row */}
        <BentoScrollReveal
          index={0}
          className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-8 border-t border-[#231F1E]/8"
        >
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-4 h-4 text-[#5E554A] mt-0.5 shrink-0" strokeWidth={1.5} />
            <div className="space-y-1">
              <h3 className="text-sm font-medium text-[#231F1E]">Kiểm định kỹ thuật trước in</h3>
              <p className="text-xs text-[#5E554A] leading-relaxed">
                Kỹ thuật viên rà độ dày thành và độ kín nước trước khi đưa vào máy in
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Truck className="w-4 h-4 text-[#5E554A] mt-0.5 shrink-0" strokeWidth={1.5} />
            <div className="space-y-1">
              <h3 className="text-sm font-medium text-[#231F1E]">Đóng gói chống sốc toàn quốc</h3>
              <p className="text-xs text-[#5E554A] leading-relaxed">
                Gia cố xốp định hình riêng cho từng chi tiết và giao hàng trong 2–3 ngày
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Box className="w-4 h-4 text-[#5E554A] mt-0.5 shrink-0" strokeWidth={1.5} />
            <div className="space-y-1">
              <h3 className="text-sm font-medium text-[#231F1E]">Bảo hành sản phẩm 7 ngày</h3>
              <p className="text-xs text-[#5E554A] leading-relaxed">
                Hỗ trợ in lại miễn phí hoặc hoàn tiền khi thành phẩm phát sinh lỗi xưởng
              </p>
            </div>
          </div>
        </BentoScrollReveal>
      </div>

      {isTopUpOpen && (
        <CreditTopUpModal
          isOpen={isTopUpOpen}
          onClose={() => setIsTopUpOpen(false)}
        />
      )}
    </div>
  );
}
