import { useState, useMemo, useEffect, useCallback } from 'react';
import { useVTNavigate as useNavigate } from '../../../hooks/useVTNavigate';
import {
  ArrowRight,
  Box,
  Check,
  Download,
  Layers,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { COMMUNITY_FILTERS, type FaceCount } from '../../../constants/models';
import { BentoScrollReveal } from '../../../components/bento/BentoPrimitives';

import chibiMechImg from '../../../assets/community/chibi-mech.jpg';
import scifiHelmetImg from '../../../assets/community/scifi-helmet.jpg';
import dragonBustImg from '../../../assets/community/dragon-bust.jpg';
import hovercraftImg from '../../../assets/community/hovercraft.jpg';
import valkyrieFigureImg from '../../../assets/community/valkyrie-figure.jpg';
import mechaArmorImg from '../../../assets/community/mecha-armor.jpg';
import kitsuneGuardianImg from '../../../assets/community/kitsune-guardian.jpg';
import voronoiMonolithImg from '../../../assets/community/voronoi-monolith.jpg';

export interface CommunityCardItem {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  tag: string;
  categories: string[];
  author: string;
  faceCount: string;
  vertexCount: string;
  topology: string;
  uvStatus: string;
  printSpec: string;
  fileFormats: string;
  prompt: string;
}

const COMMUNITY_ITEMS: CommunityCardItem[] = [
  {
    id: '1',
    title: 'Chibi Mech Warrior',
    subtitle: 'Tượng robot mini tỷ lệ chibi chuẩn in Resin SLA',
    imageUrl: chibiMechImg,
    tag: 'Tượng Chibi',
    categories: ['Đề xuất', 'Nhân vật hoạt hình', 'In 3D Printing: In Đa Chiều'],
    author: 'StudioZenkai',
    faceCount: '1.2M',
    vertexCount: '604,280',
    topology: 'Quad-Dominant Manifold',
    uvStatus: '4K UDIM Unwrapped',
    printSpec: 'Watertight · Hollowed 2.0 mm',
    fileFormats: 'STL · OBJ · GLB',
    prompt: 'Chibi mech warrior robot figurine, matte off-white resin with bronze and vermilion accents, 3D printing ready',
  },
  {
    id: '2',
    title: 'Mũ giáp Sci-Fi đa mảnh',
    subtitle: 'Mẫu mũ giáp tương lai tách 6 mảnh ghép chuẩn cosplay',
    imageUrl: scifiHelmetImg,
    tag: 'In 3D Cosplay',
    categories: ['Đề xuất', 'In 3D Printing: In Đa Chiều', 'Phát triển trò chơi'],
    author: 'NeoCraft3D',
    faceCount: '1.5M',
    vertexCount: '752,910',
    topology: 'High-Density Tri/Quad',
    uvStatus: 'PBR Metallic-Roughness',
    printSpec: 'Watertight · Tách 6 mảnh',
    fileFormats: 'STL · OBJ · 3MF',
    prompt: 'Multi-part sci-fi helmet prototype in matte ivory and charcoal resin with terracotta visor trim',
  },
  {
    id: '3',
    title: 'Tượng bán thân Rồng cổ',
    subtitle: 'Điêu khắc vảy nổi độ phân giải cao cho máy in SLA 8K',
    imageUrl: dragonBustImg,
    tag: 'Điêu khắc 8K',
    categories: ['Đề xuất', 'Nghệ thuật số', 'In 3D Printing: In Đa Chiều'],
    author: 'MythosLab',
    faceCount: '2.0M',
    vertexCount: '1,012,400',
    topology: 'ZRemesh Sculpt SDF',
    uvStatus: '8K Displacement Map',
    printSpec: 'Watertight · Resin SLA 8K',
    fileFormats: 'STL · OBJ · GLB',
    prompt: 'Ancient dragon bust sculpture in matte stone-grey resin, carved scales and horns on circular plinth',
  },
  {
    id: '4',
    title: 'Tàu đệm khí Low-Poly',
    subtitle: 'Mô hình xe đua tối ưu lưới nhẹ cho game và in FDM',
    imageUrl: hovercraftImg,
    tag: 'Game Asset',
    categories: ['Đề xuất', 'Phát triển trò chơi'],
    author: 'PixelForge',
    faceCount: '50k',
    vertexCount: '25,840',
    topology: 'Clean Game-Ready Quads',
    uvStatus: '2K Atlas Baked Normal',
    printSpec: 'Manifold · FDM không support',
    fileFormats: 'FBX · OBJ · STL',
    prompt: 'Faceted low-poly racing hovercraft model in matte PLA with terracotta stripes and slate thrusters',
  },
  {
    id: '5',
    title: 'Tượng Valkyrie tỷ lệ 1/7',
    subtitle: 'Mẫu garage kit resin có cánh tách khớp kèm đế tròn',
    imageUrl: valkyrieFigureImg,
    tag: 'Garage Kit',
    categories: ['Đề xuất', 'Nhân vật hoạt hình', 'Nghệ thuật số'],
    author: 'ValkyrieArt',
    faceCount: '1.8M',
    vertexCount: '908,650',
    topology: 'Sub-D Garage Kit Mesh',
    uvStatus: '4K Stylized PBR',
    printSpec: 'Watertight · Khớp chốt lắp ráp',
    fileFormats: 'STL · OBJ · GLB',
    prompt: '1/7 scale unpainted matte ivory SLA resin winged valkyrie figurine with circular display plinth',
  },
  {
    id: '6',
    title: 'Khung giáp Mecha khớp động',
    subtitle: 'Bộ giáp cơ khí tối ưu rigging và in khớp cầu lắp ráp',
    imageUrl: mechaArmorImg,
    tag: 'Cơ khí khớp động',
    categories: ['Đề xuất', 'Phát triển trò chơi', 'In 3D Printing: In Đa Chiều'],
    author: 'KuroMecha',
    faceCount: '500k',
    vertexCount: '254,120',
    topology: 'Articulated Quad Mesh',
    uvStatus: '4K PBR Hard-Surface',
    printSpec: 'Khớp cầu · FDM / SLA',
    fileFormats: 'FBX · STL · GLB',
    prompt: 'Articulated hard-surface mecha exoskeleton 3D model in matte alabaster and charcoal resin joints',
  },
  {
    id: '7',
    title: 'Linh hồ chín đuôi Kitsune',
    subtitle: 'Tượng trưng bày bề mặt gốm lì với dải lụa uốn lượn',
    imageUrl: kitsuneGuardianImg,
    tag: 'Nhân vật hoạt hình',
    categories: ['Đề xuất', 'Nhân vật hoạt hình', 'Nghệ thuật số'],
    author: 'AkiraSculpt',
    faceCount: '1.5M',
    vertexCount: '760,400',
    topology: 'High-Res Sculpt Mesh',
    uvStatus: '4K Hand-Painted Albedo',
    printSpec: 'Watertight · Resin SLA 8K',
    fileFormats: 'STL · OBJ · GLB',
    prompt: 'Sculpted nine-tailed fox spirit guardian figurine in ceramic-matte ivory resin with vermilion ribbons',
  },
  {
    id: '8',
    title: 'Khối điêu khắc Voronoi',
    subtitle: 'Cấu trúc lưới tham số kiến trúc in trực tiếp không cần đỡ',
    imageUrl: voronoiMonolithImg,
    tag: 'Kiến trúc số',
    categories: ['Đề xuất', 'Nghệ thuật số', 'In 3D Printing: In Đa Chiều'],
    author: 'AetherForm',
    faceCount: '1.0M',
    vertexCount: '502,110',
    topology: 'Procedural Voronoi SDF',
    uvStatus: 'Procedural Triplanar',
    printSpec: 'Không support · SLA / SLS',
    fileFormats: 'STL · OBJ · 3MF',
    prompt: 'Architectural parametric Voronoi lattice monolith sculpture 3D-printed in matte terracotta sandstone resin',
  },
];

export default function CommunitySection() {
  const navigate = useNavigate();
  const [activeFilter, setActiveFilter] = useState<string>(COMMUNITY_FILTERS[0]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItem, setSelectedItem] = useState<CommunityCardItem | null>(null);
  const [showWireframeOverlay, setShowWireframeOverlay] = useState(false);
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return COMMUNITY_ITEMS.filter((item) => {
      const matchesFilter = item.categories.includes(activeFilter);
      const matchesSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.tag.toLowerCase().includes(q) ||
        item.author.toLowerCase().includes(q) ||
        item.faceCount.toLowerCase().includes(q);
      return matchesFilter && matchesSearch;
    });
  }, [activeFilter, searchQuery]);

  const handleCloseModal = useCallback(() => {
    setSelectedItem(null);
    setDownloadNotice(null);
  }, []);

  useEffect(() => {
    if (!selectedItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedItem, handleCloseModal]);

  const handleOpenInStudio = (item: CommunityCardItem) => {
    const mappedFaceCount: FaceCount = item.faceCount === '50k' ? '50k' : '1.5M';
    setSelectedItem(null);
    navigate('/create', {
      state: {
        presetUrl: item.imageUrl,
        modelName: 'TheBoys 7.1 - Flagship',
        faceCount: mappedFaceCount,
      },
    });
  };

  const handleDownloadMesh = (item: CommunityCardItem) => {
    const slug = item.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const objContent = [
      `# THE BOYS 7.1 Spatial Mesh Sample`,
      `# Model: ${item.title}`,
      `# Author: @${item.author}`,
      `# Face Count: ${item.faceCount} (${item.topology})`,
      `o ${slug}`,
      `v -0.500000 -0.500000 0.500000`,
      `v 0.500000 -0.500000 0.500000`,
      `v -0.500000 0.500000 0.500000`,
      `v 0.500000 0.500000 0.500000`,
      `v -0.500000 -0.500000 -0.500000`,
      `v 0.500000 -0.500000 -0.500000`,
      `v -0.500000 0.500000 -0.500000`,
      `v 0.500000 0.500000 -0.500000`,
      `f 1 2 4 3`,
      `f 3 4 6 5`,
      `f 5 6 8 7`,
      `f 7 8 2 1`,
      `f 2 8 6 4`,
      `f 7 1 3 5`,
    ].join('\n');

    const blob = new Blob([objContent], { type: 'model/obj;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${slug}-${item.faceCount}.obj`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setDownloadNotice(`Đã tải tệp mẫu ${slug}-${item.faceCount}.obj`);
  };

  return (
    <section id="community-showcase" className="w-full bg-[#F6F3EE]">
      <div className="max-w-[1440px] mx-auto px-6 sm:px-8 py-16 lg:py-24">
        {/* Header & Controls */}
        <BentoScrollReveal
          index={0}
          className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-[#231F1E]/8"
        >
          <div className="space-y-2">
            <p className="font-mono text-xs text-[#7B7266] tabular-nums">
              Thư viện mẫu đã in thử
            </p>
            <h2 className="text-[28px] sm:text-[34px] font-medium leading-[1.15] tracking-[-0.02em] text-[#231F1E]">
              Cộng đồng sáng tạo 3D
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex items-center">
              <Search
                className="w-4 h-4 text-[#7B7266] absolute left-3 pointer-events-none"
                strokeWidth={1.5}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm mẫu hoặc tác giả"
                className="h-9 w-56 pl-9 pr-8 rounded-lg bg-[#FDFBF7] border border-[#231F1E]/12 focus:border-[#B83B2A] text-sm text-[#231F1E] placeholder:text-[#7B7266] outline-none transition-colors duration-150"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 text-[#7B7266] hover:text-[#231F1E] cursor-pointer"
                  aria-label="Xóa tìm kiếm"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => navigate('/create')}
              className="h-9 px-4 rounded-lg bg-[#B83B2A] hover:bg-[#9E2F20] text-[#FDFBF7] text-xs font-medium inline-flex items-center gap-1.5 transition-colors duration-150 active:scale-[0.98] whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" strokeWidth={1.5} />
              <span>Đăng mô hình</span>
            </button>
          </div>
        </BentoScrollReveal>

        {/* Category Tabs — Quiet flat underline, no double pill + underline */}
        <BentoScrollReveal index={1} className="flex items-center gap-2 py-4 overflow-x-auto no-scrollbar">
          {COMMUNITY_FILTERS.map((filter) => {
            const isActive = activeFilter === filter;
            return (
              <button
                key={filter}
                type="button"
                onClick={() => setActiveFilter(filter)}
                className={`h-8 px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                  isActive
                    ? 'bg-[#231F1E] text-[#FDFBF7]'
                    : 'text-[#5E554A] hover:bg-[#EFE9DF] hover:text-[#231F1E]'
                }`}
              >
                {filter}
              </button>
            );
          })}
        </BentoScrollReveal>

        {/* 4-Column Real Studio 3D Gallery */}
        {filteredItems.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-4">
            {filteredItems.map((item, idx) => (
              <BentoScrollReveal key={item.id} index={idx % 4} className="h-full">
                <article
                  onClick={() => {
                    setDownloadNotice(null);
                    setShowWireframeOverlay(false);
                    setSelectedItem(item);
                  }}
                  className="group h-full rounded-2xl bg-[#FDFBF7] border border-[#231F1E]/8 hover:border-[#231F1E]/20 hover:shadow-[0_12px_30px_rgba(35,31,30,0.07)] overflow-hidden flex flex-col cursor-pointer transition-[border-color,box-shadow] duration-200"
                >
                  <div className="relative aspect-[3/4] w-full bg-[#ECE5DB] overflow-hidden">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                    />
                  </div>

                  <div className="p-4 flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-medium text-[#231F1E] group-hover:text-[#B83B2A] transition-colors duration-150 truncate">
                        {item.title}
                      </h3>
                      <span className="font-mono text-xs text-[#7B7266] tabular-nums shrink-0">
                        {item.faceCount}
                      </span>
                    </div>

                    <p className="text-xs text-[#5E554A] line-clamp-1">
                      {item.subtitle}
                    </p>

                    <div className="pt-2 mt-1 border-t border-[#231F1E]/8 flex items-center justify-between text-xs text-[#7B7266]">
                      <span className="truncate">@{item.author}</span>
                      <span className="font-mono text-[11px] tabular-nums">{item.tag}</span>
                    </div>
                  </div>
                </article>
              </BentoScrollReveal>
            ))}
          </div>
        ) : (
          <div className="py-16 text-center rounded-2xl bg-[#FDFBF7] border border-[#231F1E]/8 mt-4 space-y-3">
            <p className="text-sm text-[#5E554A]">
              Không tìm thấy mô hình phù hợp với từ khóa &ldquo;{searchQuery}&rdquo;
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveFilter('Đề xuất');
              }}
              className="h-9 px-4 rounded-lg bg-[#231F1E] text-[#FDFBF7] text-xs font-medium hover:bg-[#3A3330] transition-colors duration-150 cursor-pointer"
            >
              Xem tất cả mô hình
            </button>
          </div>
        )}
      </div>

      {/* Model Inspection Modal */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center p-4 sm:p-6 bg-[#1F1B16]/55 backdrop-blur-sm"
          onClick={handleCloseModal}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-3xl rounded-2xl bg-[#FDFBF7] border border-[#231F1E]/10 shadow-[0_16px_48px_rgba(31,27,22,0.18)] text-[#231F1E] overflow-hidden grid grid-cols-1 md:grid-cols-12"
          >
            {/* Left: Real 3D Model Photograph + Optional Wireframe Grid */}
            <div className="relative md:col-span-6 min-h-[300px] md:min-h-[440px] bg-[#ECE5DB] overflow-hidden border-b md:border-b-0 md:border-r border-[#231F1E]/8">
              <img
                src={selectedItem.imageUrl}
                alt={selectedItem.title}
                className="w-full h-full object-cover"
              />

              {showWireframeOverlay && (
                <svg
                  viewBox="0 0 400 460"
                  className="pointer-events-none absolute inset-0 w-full h-full opacity-35"
                  fill="none"
                  aria-hidden="true"
                >
                  {Array.from({ length: 12 }).map((_, i) => (
                    <line
                      key={`v-${i}`}
                      x1={i * 36}
                      y1={0}
                      x2={i * 36}
                      y2={460}
                      stroke="#231F1E"
                      strokeWidth="0.6"
                    />
                  ))}
                  {Array.from({ length: 14 }).map((_, i) => (
                    <line
                      key={`h-${i}`}
                      x1={0}
                      y1={i * 36}
                      x2={400}
                      y2={i * 36}
                      stroke="#231F1E"
                      strokeWidth="0.6"
                    />
                  ))}
                </svg>
              )}

              <button
                type="button"
                onClick={() => setShowWireframeOverlay((prev) => !prev)}
                className="absolute bottom-3 left-3 h-8 px-3 rounded-lg bg-[#FDFBF7]/90 border border-[#231F1E]/12 text-xs font-medium text-[#231F1E] inline-flex items-center gap-1.5 hover:bg-[#FDFBF7] transition-colors cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 text-[#5E554A]" strokeWidth={1.5} />
                <span>{showWireframeOverlay ? 'Ẩn lưới kiểm tra' : 'Hiện lưới kiểm tra'}</span>
              </button>
            </div>

            {/* Right: Spec Sheet & Actions */}
            <div className="md:col-span-6 p-6 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs text-[#7B7266]">{selectedItem.tag}</p>
                    <h3 className="text-xl font-medium text-[#231F1E] mt-1">
                      {selectedItem.title}
                    </h3>
                    <p className="text-xs text-[#5E554A] mt-0.5">
                      Tác giả @{selectedItem.author}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleCloseModal}
                    aria-label="Đóng xem chi tiết"
                    className="w-8 h-8 rounded-lg border border-[#231F1E]/10 bg-[#F6F3EE] hover:bg-[#EFE9DF] flex items-center justify-center text-[#5E554A] hover:text-[#231F1E] transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" strokeWidth={1.5} />
                  </button>
                </div>

                <p className="text-sm text-[#5E554A] leading-relaxed">
                  {selectedItem.subtitle}
                </p>

                {/* Monospace Workshop Spec Table */}
                <dl className="rounded-xl bg-[#F6F3EE] border border-[#231F1E]/8 p-4 space-y-2 text-xs">
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#7B7266]">Số đa giác</dt>
                    <dd className="font-mono text-[#231F1E] tabular-nums">{selectedItem.faceCount}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#7B7266]">Số đỉnh</dt>
                    <dd className="font-mono text-[#231F1E] tabular-nums">{selectedItem.vertexCount}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#7B7266]">Cấu trúc lưới</dt>
                    <dd className="font-mono text-[#231F1E] text-right">{selectedItem.topology}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#7B7266]">Thông số xưởng</dt>
                    <dd className="font-mono text-[#231F1E] text-right">{selectedItem.printSpec}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#7B7266]">Định dạng xuất</dt>
                    <dd className="font-mono text-[#231F1E]">{selectedItem.fileFormats}</dd>
                  </div>
                </dl>

                {downloadNotice && (
                  <p className="text-xs text-[#16A34A] flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>{downloadNotice}</span>
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-2 pt-3 border-t border-[#231F1E]/8">
                <button
                  type="button"
                  onClick={() => handleOpenInStudio(selectedItem)}
                  className="h-10 px-4 rounded-lg bg-[#B83B2A] hover:bg-[#9E2F20] text-[#FDFBF7] text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors duration-150 cursor-pointer"
                >
                  <Box className="w-4 h-4" strokeWidth={1.5} />
                  <span>Mở trong Studio 3D</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadMesh(selectedItem)}
                  className="h-10 px-4 rounded-lg bg-[#F6F3EE] hover:bg-[#EFE9DF] border border-[#231F1E]/12 text-[#231F1E] text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors duration-150 cursor-pointer"
                >
                  <Download className="w-4 h-4 text-[#5E554A]" strokeWidth={1.5} />
                  <span>Tải lưới tham khảo (.obj)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
