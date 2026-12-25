import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCheck,
  CheckCircle2,
  Clock,
  Cpu,
  CreditCard,
  Loader2,
  Package,
  RefreshCw,
  RotateCcw,
  Send,
  Server,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { toast } from 'react-toastify';
import {
  observabilityService,
  type ObservabilityReportDto,
  type AiProviderMetricDto,
} from '../../../services/observabilityService';
import {
  BentoKpiCard,
  BentoReveal,
  BentoSegmentedBar,
  BentoSegmentedDonut,
} from '../../../components/bento/BentoPrimitives';
import { StatusBadge } from '../components/StatusBadge';
import {
  FULFILLMENT_STATUS_MAP,
  PAYMENT_STATUS_MAP,
  formatDateTime,
} from '../orders/orderStatus';

const BENTO_EASE = [0.22, 1, 0.36, 1] as const;

const PAYMENT_PASTEL_COLORS: Record<string, string> = {
  Paid: '#7FB289',
  Unpaid: '#DCC8A4',
  Pending: '#DCC8A4',
  Refunding: '#9F9DCA',
  Refunded: '#AEC1CE',
  Failed: '#D95D4C',
  Cancelled: '#B9B5AE',
};

const KNOWN_PROVIDERS = ['Hunyuan3D', 'Meshy', 'Tripo'];

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const portalBasePath = location.pathname.startsWith('/manager') ? '/manager' : '/admin';
  const [data, setData] = useState<ObservabilityReportDto | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isDispatching, setIsDispatching] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedBarKey, setSelectedBarKey] = useState<string | null>(null);
  const [selectedAiBucket, setSelectedAiBucket] = useState<string | null>(null);

  const fetchObservability = useCallback(async (showToastFeedback = false) => {
    try {
      setIsRefreshing(true);
      setError(null);
      const report = await observabilityService.getObservabilityReport();
      setData(report);
      if (showToastFeedback) {
        toast.success('Đã cập nhật số liệu giám sát thời gian thực.');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Không thể tải báo cáo Observability.';
      setError(msg);
      toast.error(`Lỗi tải dữ liệu Observability: ${msg}`);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    observabilityService
      .getObservabilityReport()
      .then((report) => {
        if (!active) return;
        setData(report);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const msg = err instanceof Error ? err.message : 'Không thể tải báo cáo Observability.';
        setError(msg);
        toast.error(`Lỗi tải dữ liệu Observability: ${msg}`);
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const handleDispatchOutbox = async () => {
    try {
      setIsDispatching(true);
      const res = await observabilityService.dispatchOutbox(50);
      const count = res.dispatchedCount ?? 0;
      toast.success(`Đã giải phóng Outbox thủ công (${count} tin nhắn được xử lý).`);
      await fetchObservability();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Lỗi kích hoạt giải phóng hàng đợi Outbox.';
      toast.error(msg);
    } finally {
      setIsDispatching(false);
    }
  };

  // Core metrics
  const totalOrders = data?.commerce?.totalOrders ?? 0;
  const paymentAttention = data?.commerce?.paymentAttemptsNeedsAttention ?? 0;
  const refundsAttention = data?.commerce?.refundsNeedsAttention ?? 0;
  const outboxPending = data?.messaging?.outboxPending ?? 0;

  // Fulfillment bars (Haven Estates Report Sales style)
  const fulfillmentBars = useMemo(() => {
    const dist = data?.commerce?.ordersByFulfillmentStatus ?? {};
    const entries = Object.entries(dist);
    const items =
      entries.length > 0
        ? entries.map(([key, count]) => ({
            key,
            label: FULFILLMENT_STATUS_MAP[key]?.label || key,
            shortLabel: (FULFILLMENT_STATUS_MAP[key]?.label || key).split(' ').slice(0, 2).join(' '),
            count,
          }))
        : [
            { key: 'AwaitingAssignment', label: 'Chờ gán xưởng', shortLabel: 'Chờ xưởng', count: 0 },
            { key: 'Assigned', label: 'Xưởng nhận', shortLabel: 'Đã nhận', count: 0 },
            { key: 'Printing', label: 'Đang in 3D', shortLabel: 'Đang in', count: 0 },
            { key: 'QualityCheck', label: 'Kiểm định QC', shortLabel: 'QC', count: 0 },
            { key: 'Shipped', label: 'Đang giao', shortLabel: 'Giao vận', count: 0 },
            { key: 'Delivered', label: 'Đã giao hàng', shortLabel: 'Hoàn tất', count: 0 },
          ];
    return items;
  }, [data]);

  const fulfillmentTotal = useMemo(
    () => fulfillmentBars.reduce((s, b) => s + b.count, 0) || totalOrders || 0,
    [fulfillmentBars, totalOrders],
  );

  const maxBarCount = useMemo(
    () => Math.max(1, ...fulfillmentBars.map((b) => b.count)),
    [fulfillmentBars],
  );

  const defaultHighlightKey = useMemo(() => {
    if (fulfillmentBars.length === 0) return null;
    return fulfillmentBars.reduce((best, item) => (item.count > best.count ? item : best), fulfillmentBars[0]).key;
  }, [fulfillmentBars]);

  const activeBarKey = selectedBarKey ?? defaultHighlightKey;
  const activeBar = fulfillmentBars.find((b) => b.key === activeBarKey) || fulfillmentBars[0];

  // Payment Donut segments
  const paymentDonutSegments = useMemo(() => {
    const dist = data?.commerce?.ordersByPaymentStatus ?? {};
    const fallbackPalette = ['#7FB289', '#DCC8A4', '#9F9DCA', '#AEC1CE', '#D95D4C'];
    return Object.entries(dist).map(([key, value], idx) => ({
      key,
      label: PAYMENT_STATUS_MAP[key]?.label || key,
      value,
      color: PAYMENT_PASTEL_COLORS[key] || fallbackPalette[idx % fallbackPalette.length],
    }));
  }, [data]);

  // 3D AI Providers
  const providerMetrics: AiProviderMetricDto[] = useMemo(() => {
    const fromApi = data?.aiGenerations ?? [];
    const map = new Map<string, AiProviderMetricDto>();
    fromApi.forEach((item) => map.set(item.provider.toLowerCase(), item));

    return KNOWN_PROVIDERS.map((name) => {
      const found = map.get(name.toLowerCase());
      if (found) return found;
      return {
        provider: name,
        totalJobs: 0,
        succeededJobs: 0,
        failedJobs: 0,
        runningJobs: 0,
      };
    });
  }, [data]);

  const aiTotals = useMemo(() => {
    return providerMetrics.reduce(
      (acc, p) => {
        acc.total += p.totalJobs || 0;
        acc.succeeded += p.succeededJobs || 0;
        acc.running += p.runningJobs || 0;
        acc.failed += p.failedJobs || 0;
        return acc;
      },
      { total: 0, succeeded: 0, running: 0, failed: 0 },
    );
  }, [providerMetrics]);

  return (
    <div className="min-h-full space-y-5 pb-8">
      {/* Compact Utility Action Row */}
      <BentoReveal index={0} className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 rounded-full bg-[var(--bento-surface)] px-3.5 py-1.5 text-xs border border-[var(--bento-border)] shadow-xs">
          <span className="h-2 w-2 rounded-full bg-[var(--bento-pine)]" />
          <span className="font-medium text-[var(--bento-ink-secondary)]">Telemetry v2</span>
          <span className="text-[var(--bento-muted)]">·</span>
          <span className="font-mono text-[11px] text-[var(--bento-muted)] tabular-nums">
            {data?.timestampUtc ? formatDateTime(data.timestampUtc) : 'Đang đồng bộ'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleDispatchOutbox}
            disabled={isDispatching}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-[var(--bento-border-strong)] bg-[var(--bento-surface)] px-4 text-xs font-semibold text-[var(--bento-ink)] hover:bg-[var(--bento-surface-soft)] transition-colors disabled:opacity-50 cursor-pointer shadow-xs"
            title="Kích hoạt giải phóng hàng đợi Outbox"
          >
            {isDispatching ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--bento-pine)]" />
            ) : (
              <Send className="h-3.5 w-3.5 text-[var(--bento-pine)]" strokeWidth={1.8} />
            )}
            <span>Kích hoạt gửi Outbox thủ công</span>
          </button>

          <button
            type="button"
            onClick={() => void fetchObservability(true)}
            disabled={isRefreshing}
            className="bento-solid-btn inline-flex h-10 items-center gap-2 rounded-full bg-[var(--bento-active-bg)] px-4 text-xs font-semibold text-[var(--bento-active-fg)] hover:opacity-90 transition-opacity disabled:opacity-50 cursor-pointer shadow-sm"
            title="Làm mới toàn bộ chỉ số từ server"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} strokeWidth={1.9} />
            <span>Làm mới số liệu</span>
          </button>
        </div>
      </BentoReveal>

      {/* Error Banner */}
      {error && (
        <div className="bento-card flex items-center gap-3 border-[var(--bento-accent)]/30 bg-[var(--bento-rose-soft)] p-4 text-xs text-[var(--bento-accent)]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <div className="flex-1">
            <strong className="font-semibold">Cảnh báo: </strong>
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void fetchObservability(false)}
            className="rounded-full bg-[var(--bento-surface)] px-3 py-1 text-[11px] font-semibold text-[var(--bento-ink)] cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      )}

      {/* Loading Skeleton (Haven Estates White Skeleton Cards) */}
      {loading && !data ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="bento-card h-[156px] animate-pulse p-5" />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="bento-card h-[310px] animate-pulse lg:col-span-7" />
            <div className="bento-card h-[310px] animate-pulse lg:col-span-5" />
          </div>
        </div>
      ) : (
        <>
          {/* ROW 1: 4 BENTO KPI CARDS */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <BentoKpiCard
              index={1}
              title="Tổng đơn hàng"
              value={totalOrders.toLocaleString('vi-VN')}
              subtitle="Đơn đặt gia công 3D trên toàn sàn"
              icon={<Package className="h-[18px] w-[18px]" strokeWidth={1.8} />}
              iconBg="var(--bento-sage-soft)"
              iconColor="var(--bento-pine)"
              badge={
                <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--bento-sage-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--bento-pine)]">
                  <ArrowUpRight className="h-3 w-3" />
                  {Object.keys(data?.commerce?.ordersByFulfillmentStatus ?? {}).length} bước
                </span>
              }
              footerLeft="Theo dõi vận hành"
              footerRight="Xem đơn hàng →"
              onClick={() => navigate(`${portalBasePath}/orders`)}
            />

            <BentoKpiCard
              index={2}
              title="Đối soát PayOS"
              value={paymentAttention.toLocaleString('vi-VN')}
              subtitle="Ca PayOS Pending / cần đối soát"
              icon={<CreditCard className="h-[18px] w-[18px]" strokeWidth={1.8} />}
              iconBg="var(--bento-sand-soft)"
              iconColor="#8A5A19"
              badge={
                <StatusBadge
                  label={paymentAttention > 0 ? 'Cần xử lý' : 'Ổn định'}
                  tone={paymentAttention > 0 ? 'amber' : 'green'}
                />
              }
              footerLeft="Cổng PayOS VietQR"
              footerRight="Đối soát →"
              onClick={() => navigate(`${portalBasePath}/finance`)}
            />

            <BentoKpiCard
              index={3}
              title="Hoàn tiền cần chú ý"
              value={refundsAttention.toLocaleString('vi-VN')}
              subtitle="Yêu cầu hoàn tiền & khiếu nại chờ duyệt"
              icon={<RotateCcw className="h-[18px] w-[18px]" strokeWidth={1.8} />}
              iconBg="var(--bento-rose-soft)"
              iconColor="var(--bento-accent)"
              badge={
                <StatusBadge
                  label={refundsAttention > 0 ? 'Ưu tiên' : 'An toàn'}
                  tone={refundsAttention > 0 ? 'rose' : 'green'}
                />
              }
              footerLeft="Bảo hành & Hoàn tiền"
              footerRight="Kiểm tra →"
              onClick={() => navigate(`${portalBasePath}/warranty`)}
            />

            <BentoKpiCard
              index={4}
              title="Hàng đợi Outbox"
              value={outboxPending.toLocaleString('vi-VN')}
              subtitle="Tin nhắn sự kiện đang chờ chuyển đi"
              icon={<Send className="h-[18px] w-[18px]" strokeWidth={1.8} />}
              iconBg="var(--bento-lavender-soft)"
              iconColor="#58549B"
              badge={
                <span className="font-mono text-[11px] font-semibold text-[var(--bento-muted)] tabular-nums">
                  {data?.messaging?.outboxProcessed ?? 0} đã gửi
                </span>
              }
              footerLeft="Message Broker"
              footerRight={
                <span className="text-[var(--bento-pine)]">Active</span>
              }
            />
          </div>

          {/* ROW 2: HAVEN ESTATES SIGNATURE CHARTS (HATCHED BAR + SEGMENTED DONUT) */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Chart 1: Animated Bar Chart with Diagonal-Hatched Focus Bar & Floating Tooltip */}
            <BentoReveal index={5} className="lg:col-span-7">
              <div className="bento-card h-full p-6 flex flex-col justify-between gap-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-[16px] font-bold tracking-[-0.015em] text-[var(--bento-ink)]">
                      Phân bổ tiến độ sản xuất
                    </h2>
                    <p className="mt-0.5 text-xs text-[var(--bento-muted)]">
                      {fulfillmentTotal.toLocaleString('vi-VN')} đơn hàng qua các công đoạn xưởng in (bấm cột để xem)
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate(`${portalBasePath}/fulfillment`)}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--bento-border-strong)] bg-[var(--bento-surface-soft)] px-3 py-1.5 text-xs font-medium text-[var(--bento-ink-secondary)] hover:text-[var(--bento-ink)] transition-colors cursor-pointer"
                  >
                    <span>Bảng Kanban</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Floating Active Metric Pill + Bar Canvas */}
                <div className="relative pt-10">
                  {activeBar && (
                    <motion.div
                      key={activeBar.key}
                      initial={{ opacity: 0, y: 6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ duration: 0.24, ease: BENTO_EASE }}
                      className="mb-4 inline-flex items-center gap-3 rounded-2xl border border-[var(--bento-border)] bg-[var(--bento-surface-soft)] px-3.5 py-2 shadow-xs"
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{
                          backgroundColor:
                            activeBar.key === 'Cancelled'
                              ? 'var(--bento-accent)'
                              : 'var(--bento-pine)',
                        }}
                      />
                      <span className="font-mono text-sm font-bold text-[var(--bento-ink)] tabular-nums">
                        {activeBar.count.toLocaleString('vi-VN')} đơn
                      </span>
                      <span className="text-xs text-[var(--bento-muted)]">
                        {activeBar.label} ·{' '}
                        {fulfillmentTotal > 0
                          ? Math.round((activeBar.count / fulfillmentTotal) * 100)
                          : 0}
                        %
                      </span>
                    </motion.div>
                  )}

                  {/* Subtle horizontal guide lines + animated bars */}
                  <div className="relative flex h-[176px] items-end gap-2.5 sm:gap-4 border-b border-[var(--bento-border)] pb-2">
                    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between pb-2">
                      {[0, 1, 2, 3].map((line) => (
                        <div
                          key={line}
                          className="w-full border-t border-dashed border-[var(--bento-border)]"
                        />
                      ))}
                    </div>

                    {fulfillmentBars.map((bar, idx) => {
                      const heightPct =
                        bar.count > 0 ? Math.max(14, Math.round((bar.count / maxBarCount) * 100)) : 6;
                      const isFocused = bar.key === activeBarKey;
                      const isCancel = bar.key === 'Cancelled';

                      return (
                        <button
                          key={bar.key}
                          type="button"
                          onMouseEnter={() => setSelectedBarKey(bar.key)}
                          onClick={() => setSelectedBarKey(bar.key)}
                          className="group relative z-10 flex h-full flex-1 flex-col items-center justify-end gap-2 cursor-pointer focus:outline-none"
                        >
                          <span
                            className={`font-mono text-[11px] tabular-nums transition-opacity ${
                              isFocused
                                ? 'font-bold text-[var(--bento-ink)] opacity-100'
                                : 'text-[var(--bento-muted)] opacity-70 group-hover:opacity-100'
                            }`}
                          >
                            {bar.count}
                          </span>
                          <motion.div
                            initial={{ scaleY: 0 }}
                            animate={{ scaleY: 1 }}
                            transition={{
                              duration: 0.55,
                              delay: 0.1 + idx * 0.055,
                              ease: BENTO_EASE,
                            }}
                            style={{
                              height: `${heightPct}%`,
                              transformOrigin: 'bottom center',
                            }}
                            className={`w-full max-w-[54px] rounded-t-xl transition-all duration-200 ${
                              isFocused
                                ? isCancel
                                  ? 'bento-hatch-vermilion shadow-md'
                                  : 'bento-hatch-bar shadow-md'
                                : 'bg-[var(--bento-inset)] group-hover:bg-[var(--bento-border-strong)]'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>

                  {/* X-axis Labels */}
                  <div className="mt-2.5 flex items-center gap-2.5 sm:gap-4">
                    {fulfillmentBars.map((bar) => {
                      const isFocused = bar.key === activeBarKey;
                      return (
                        <div
                          key={bar.key}
                          className={`flex-1 truncate text-center text-[11px] ${
                            isFocused
                              ? 'font-bold text-[var(--bento-ink)]'
                              : 'font-medium text-[var(--bento-muted)]'
                          }`}
                          title={bar.label}
                        >
                          {bar.shortLabel}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </BentoReveal>

            {/* Chart 2: Segmented Donut Breakdown (Haven Estates Cost Breakdown style) */}
            <BentoReveal index={6} className="lg:col-span-5">
              <div className="bento-card h-full p-6 flex flex-col justify-between gap-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-[16px] font-bold tracking-[-0.015em] text-[var(--bento-ink)]">
                      Phân bổ thanh toán
                    </h2>
                    <p className="mt-0.5 text-xs text-[var(--bento-muted)]">
                      Tỷ trọng trạng thái dòng tiền đơn hàng
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(`${portalBasePath}/finance`)}
                    className="text-xs font-medium text-[var(--bento-muted)] hover:text-[var(--bento-ink)] transition-colors cursor-pointer"
                  >
                    Xem chi tiết
                  </button>
                </div>

                <BentoSegmentedDonut
                  segments={paymentDonutSegments}
                  centerValue={totalOrders.toLocaleString('vi-VN')}
                  centerLabel="Tổng đơn"
                />

                <div className="flex items-center justify-between border-t border-[var(--bento-border)] pt-3 text-xs text-[var(--bento-muted)]">
                  <span>Đối soát PayOS</span>
                  <span className="font-mono font-semibold text-[var(--bento-ink)] tabular-nums">
                    {paymentAttention} cần chú ý
                  </span>
                </div>
              </div>
            </BentoReveal>
          </div>

          {/* ROW 3: HAVEN ESTATES "PORTFOLIO" SECTION — AI 3D PROVIDERS */}
          <BentoReveal index={7}>
            <div className="bento-card p-6 space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-[16px] font-bold tracking-[-0.015em] text-[var(--bento-ink)] flex items-center gap-2">
                    <Cpu className="h-4 w-4 text-[var(--bento-pine)]" strokeWidth={1.8} />
                    <span>Hiệu suất nhà cung cấp AI 3D</span>
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--bento-muted)]">
                    Nhấn vào trạng thái để lọc nổi bật trên thanh tổng hợp
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xl font-bold tracking-[-0.02em] text-[var(--bento-ink)] font-mono tabular-nums">
                    {aiTotals.total.toLocaleString('vi-VN')}
                  </span>
                  <span className="ml-1.5 text-xs text-[var(--bento-muted)]">tác vụ 3D</span>
                </div>
              </div>

              <BentoSegmentedBar
                activeKey={selectedAiBucket}
                onSelectKey={setSelectedAiBucket}
                segments={[
                  { key: 'succeeded', label: 'Thành công', value: aiTotals.succeeded, color: '#2F5D46' },
                  { key: 'running', label: 'Đang dựng lưới', value: aiTotals.running, color: '#9F9DCA' },
                  { key: 'failed', label: 'Lỗi xử lý', value: aiTotals.failed, color: '#D95D4C' },
                ]}
              />

              {/* 3 Provider Mini-Cards (Haven Estates Neighbourhood Grid style) */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3 pt-1">
                {providerMetrics.map((p, idx) => {
                  const total = p.totalJobs || 0;
                  const succPct = total > 0 ? Math.round((p.succeededJobs / total) * 100) : 0;
                  const failPct = total > 0 ? Math.round((p.failedJobs / total) * 100) : 0;
                  const runPct = total > 0 ? Math.round((p.runningJobs / total) * 100) : 0;

                  return (
                    <motion.div
                      key={p.provider}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, delay: 0.12 + idx * 0.06, ease: BENTO_EASE }}
                      className="rounded-2xl border border-[var(--bento-border)] bg-[var(--bento-surface-soft)] p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-sm font-bold text-[var(--bento-ink)]">
                          {p.provider}
                        </span>
                        <StatusBadge
                          label={
                            failPct > 30
                              ? 'Cảnh báo lỗi cao'
                              : succPct >= 70
                                ? 'Ổn định'
                                : 'Hoạt động'
                          }
                          tone={failPct > 30 ? 'rose' : succPct >= 70 ? 'green' : 'slate'}
                        />
                      </div>

                      <div className="flex items-baseline justify-between">
                        <div>
                          <span className="text-2xl font-bold tracking-[-0.02em] text-[var(--bento-ink)] font-mono tabular-nums">
                            {total.toLocaleString('vi-VN')}
                          </span>
                          <span className="ml-1.5 text-xs text-[var(--bento-muted)]">jobs</span>
                        </div>
                        <span className="text-xs font-mono font-semibold text-[var(--bento-pine)] tabular-nums">
                          {succPct}% đạt
                        </span>
                      </div>

                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bento-inset)]">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${succPct}%` }}
                          transition={{ duration: 0.6, delay: 0.18 + idx * 0.06, ease: BENTO_EASE }}
                          className="h-full rounded-full bg-[var(--bento-pine)]"
                        />
                      </div>

                      <div className="flex items-center justify-between text-[11px] font-mono text-[var(--bento-muted)] tabular-nums">
                        <span>Đạt: {p.succeededJobs}</span>
                        <span>Chạy: {p.runningJobs} ({runPct}%)</span>
                        <span>Lỗi: {p.failedJobs}</span>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </BentoReveal>

          {/* ROW 4: OUTBOX TELEMETRY & SECURITY SHIELD */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <BentoReveal index={8}>
              <div className="bento-card h-full p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[15px] font-bold text-[var(--bento-ink)] flex items-center gap-2">
                    <Server className="h-4 w-4 text-[var(--bento-pine)]" strokeWidth={1.8} />
                    <span>Chi tiết Outbox &amp; Thông báo</span>
                  </h3>
                  <StatusBadge label="Active Broker" tone="green" />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-[var(--bento-surface-soft)] border border-[var(--bento-border)] p-3.5 space-y-1">
                    <span className="text-[11.5px] text-[var(--bento-muted)]">Đã xử lý</span>
                    <div className="flex items-center gap-2 font-mono text-xl font-bold text-[var(--bento-ink)] tabular-nums">
                      <CheckCircle2 className="h-4 w-4 text-[var(--bento-pine)]" strokeWidth={1.8} />
                      <span>{data?.messaging?.outboxProcessed ?? 0}</span>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[var(--bento-surface-soft)] border border-[var(--bento-border)] p-3.5 space-y-1">
                    <span className="text-[11.5px] text-[var(--bento-muted)]">Dead-Letter</span>
                    <div className="flex items-center gap-2 font-mono text-xl font-bold text-[var(--bento-accent)] tabular-nums">
                      <XCircle className="h-4 w-4 text-[var(--bento-accent)]" strokeWidth={1.8} />
                      <span>{data?.messaging?.outboxDeadLettered ?? 0}</span>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[var(--bento-surface-soft)] border border-[var(--bento-border)] p-3.5 space-y-1">
                    <span className="text-[11.5px] text-[var(--bento-muted)]">Thông báo đã gửi</span>
                    <div className="flex items-center gap-2 font-mono text-xl font-bold text-[var(--bento-ink)] tabular-nums">
                      <Send className="h-4 w-4 text-[#58549B]" strokeWidth={1.8} />
                      <span>{data?.messaging?.notificationsDelivered ?? 0}</span>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[var(--bento-surface-soft)] border border-[var(--bento-border)] p-3.5 space-y-1">
                    <span className="text-[11.5px] text-[var(--bento-muted)]">Đã đọc</span>
                    <div className="flex items-center gap-2 font-mono text-xl font-bold text-[var(--bento-ink)] tabular-nums">
                      <CheckCheck className="h-4 w-4 text-[var(--bento-pine)]" strokeWidth={1.8} />
                      <span>{data?.messaging?.notificationsRead ?? 0}</span>
                    </div>
                  </div>
                </div>
              </div>
            </BentoReveal>

            <BentoReveal index={9}>
              <div className="bento-card h-full p-6 flex flex-col justify-between gap-4">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[15px] font-bold text-[var(--bento-ink)] flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-[var(--bento-pine)]" strokeWidth={1.8} />
                      <span>Bộ lọc &amp; Khiên bảo mật</span>
                    </h3>
                    <StatusBadge label="Protected" tone="green" />
                  </div>

                  <div className="rounded-2xl bg-[var(--bento-sage-soft)] border border-[var(--bento-pine)]/15 p-4 space-y-2">
                    <div className="flex items-center gap-2 font-mono text-xs font-semibold text-[var(--bento-pine)]">
                      <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={2} />
                      <span>
                        {data?.securityFilterStatus ||
                          'PiiAndSecretRedactor Active. Secrets/Tokens are shielded.'}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-[var(--bento-ink-secondary)]">
                      Toàn bộ thông tin nhạy cảm (JWT Secret, API Key, Token, PayOS Credentials) và dữ liệu định danh cá nhân (PII) được ẩn tự động trước khi xuất ra hệ thống giám sát.
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-[var(--bento-border)] pt-3 text-xs text-[var(--bento-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" strokeWidth={1.8} />
                    <span>Đồng bộ lần cuối</span>
                  </span>
                  <span className="font-mono font-medium text-[var(--bento-ink)] tabular-nums">
                    {data?.timestampUtc ? formatDateTime(data.timestampUtc) : '—'}
                  </span>
                </div>
              </div>
            </BentoReveal>
          </div>
        </>
      )}
    </div>
  );
};

export default DashboardPage;
