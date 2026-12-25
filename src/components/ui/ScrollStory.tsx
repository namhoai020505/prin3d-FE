import React from 'react';
import { Upload, Sliders, Truck, ArrowRight } from 'lucide-react';
import { useVTNavigate as useNavigate } from '../../hooks/useVTNavigate';
import { BentoScrollReveal } from '../bento/BentoPrimitives';

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Tải ảnh hoặc bản vẽ 2D',
    desc: 'Chọn ảnh chụp nhân vật, sản phẩm hoặc bản phác thảo tay để hệ thống dựng lưới đa giác 3D kín nước.',
    meta: 'PNG, JPG, WEBP',
    icon: Upload,
  },
  {
    num: '02',
    title: 'Kiểm tra và chốt cấu hình 3D',
    desc: 'Xoay 360° trong Studio, chỉnh chiều cao in từ 100–120 mm, kiểm tra thể tích và độ kín khối trước khi đặt xưởng.',
    meta: 'STL · GLB · Watertight',
    icon: Sliders,
  },
  {
    num: '03',
    title: 'Gia công in và giao tận tay',
    desc: 'Chọn nhựa PLA, ABS/PETG hoặc Resin SLA 8K, thanh toán qua PayOS VietQR và theo dõi tiến độ từng công đoạn.',
    meta: 'SLA 0.05 mm · 2–3 ngày',
    icon: Truck,
  },
] as const;

export const ScrollStory: React.FC = () => {
  const navigate = useNavigate();

  return (
    <section className="w-full bg-[#F6F3EE] border-b border-[#231F1E]/8">
      <div className="max-w-[1440px] mx-auto px-6 sm:px-8 py-16 lg:py-24">
        {/* Section Header — Left aligned, calm hierarchy, no sparkle pill */}
        <BentoScrollReveal
          index={0}
          className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10"
        >
          <div className="max-w-xl space-y-2">
            <p className="font-mono text-xs text-[#7B7266] tabular-nums">
              Quy trình xưởng in 3D
            </p>
            <h2 className="text-[28px] sm:text-[34px] font-medium leading-[1.15] tracking-[-0.02em] text-[#231F1E]">
              Từ bản phác thảo đến thành phẩm cầm tay
            </h2>
          </div>

          <button
            type="button"
            onClick={() => navigate('/create')}
            className="self-start md:self-auto h-10 px-4 rounded-lg bg-[#FDFBF7] hover:bg-[#EFE9DF] border border-[#231F1E]/12 text-sm font-medium text-[#231F1E] inline-flex items-center gap-2 transition-colors duration-150 active:scale-[0.98] cursor-pointer"
          >
            <span>Mở Studio 3D</span>
            <ArrowRight className="w-4 h-4 text-[#5E554A]" strokeWidth={1.5} />
          </button>
        </BentoScrollReveal>

        {/* 3-Step Horizontal Cards — Equal padding, aligned columns, quiet chrome */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {WORKFLOW_STEPS.map((step, idx) => {
            const Icon = step.icon;
            return (
              <BentoScrollReveal key={step.num} index={idx + 1} className="h-full">
                <div className="h-full rounded-2xl bg-[#FDFBF7] border border-[#231F1E]/8 p-6 flex flex-col justify-between gap-6 hover:border-[#231F1E]/16 hover:shadow-[0_12px_30px_rgba(35,31,30,0.06)] transition-[border-color,box-shadow] duration-200">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-lg bg-[#F6F3EE] border border-[#231F1E]/8 flex items-center justify-center text-[#5E554A]">
                        <Icon className="w-4 h-4" strokeWidth={1.5} />
                      </div>
                      <span className="font-mono text-xs text-[#7B7266] tabular-nums">
                        Bước {step.num}
                      </span>
                    </div>

                    <div className="space-y-2">
                      <h3 className="text-base font-medium text-[#231F1E]">
                        {step.title}
                      </h3>
                      <p className="text-sm text-[#5E554A] leading-relaxed">
                        {step.desc}
                      </p>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[#231F1E]/8">
                    <span className="font-mono text-xs text-[#7B7266] tabular-nums">
                      {step.meta}
                    </span>
                  </div>
                </div>
              </BentoScrollReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default ScrollStory;
