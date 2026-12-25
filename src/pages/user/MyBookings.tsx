import { useEffect, useState, useMemo } from 'react';
import { useVTNavigate as useNavigate } from '../../hooks/useVTNavigate';
import {
  AlertCircle,
  ArrowRight,
  Box,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Layers,
  Loader2,
  MapPin,
  Package,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import {
  cancelOrderV2,
  listOrders,
  getOrderById,
  type OrderItem,
  type OrderV2Dto,
  type CancelOrderResult,
} from '../../services/orderService';
import {
  fulfillmentService,
  type FulfillmentTimelineDto,
} from '../../services/fulfillmentService';
import { DefectReportModal } from '../../components/DefectReportModal';

type FilterTab = 'ALL' | 'UNPAID' | 'PRODUCTION' | 'SHIPPING_DELIVERED' | 'CANCELLED_REFUND';

const formatVnd = (amount: number) => `${amount.toLocaleString('vi-VN')}đ`;

export default function MyBookings() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [v2DetailsMap, setV2DetailsMap] = useState<Record<string, OrderV2Dto>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<FilterTab>('ALL');

  const [actionNotice, setActionNotice] = useState<{
    type: 'success' | 'warning' | 'info';
    message: string;
  } | null>(null);

  const [expandedOrderIds, setExpandedOrderIds] = useState<Set<string>>(new Set());
  const [timelinesMap, setTimelinesMap] = useState<Record<string, FulfillmentTimelineDto>>({});
  const [loadingTimelineIds, setLoadingTimelineIds] = useState<Set<string>>(new Set());

  const [cancellationTarget, setCancellationTarget] = useState<{
    order: OrderItem;
    v2?: OrderV2Dto;
  } | null>(null);
  const [cancellationReason, setCancellationReason] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancellationError, setCancellationError] = useState<string | null>(null);

  const [defectTarget, setDefectTarget] = useState<{
    orderId: string;
    orderCode: string;
    deliveredAtUtc?: string | null;
  } | null>(null);

  const fetchOrders = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await listOrders();
      setOrders(data);

      const v2Results = await Promise.allSettled(data.map((o) => getOrderById(o.id)));

      const map: Record<string, OrderV2Dto> = {};
      v2Results.forEach((res) => {
        if (res.status === 'fulfilled' && res.value?.id) {
          map[res.value.id] = res.value;
        }
      });
      setV2DetailsMap(map);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Không thể tải danh sách đơn hàng in 3D.';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    void Promise.resolve().then(async () => {
      try {
        setIsLoading(true);
        setError(null);
        const data = await listOrders();
        if (!isMounted) return;
        setOrders(data);

        const v2Results = await Promise.allSettled(data.map((o) => getOrderById(o.id)));
        if (!isMounted) return;

        const map: Record<string, OrderV2Dto> = {};
        v2Results.forEach((res) => {
          if (res.status === 'fulfilled' && res.value?.id) {
            map[res.value.id] = res.value;
          }
        });
        setV2DetailsMap(map);
      } catch (err: unknown) {
        if (isMounted) {
          const message =
            err instanceof Error ? err.message : 'Không thể tải danh sách đơn hàng in 3D.';
          setError(message);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleToggleTimeline = async (orderId: string) => {
    setExpandedOrderIds((prev) => {
      const next = new Set(prev);
      if (next.has(orderId)) {
        next.delete(orderId);
      } else {
        next.add(orderId);
      }
      return next;
    });

    if (!timelinesMap[orderId] && !loadingTimelineIds.has(orderId)) {
      setLoadingTimelineIds((prev) => new Set(prev).add(orderId));
      try {
        const tl = await fulfillmentService.getOrderTimeline(orderId);
        setTimelinesMap((prev) => ({ ...prev, [orderId]: tl }));
      } catch {
        // Fallback silently if timeline has no events yet
      } finally {
        setLoadingTimelineIds((prev) => {
          const next = new Set(prev);
          next.delete(orderId);
          return next;
        });
      }
    }
  };

  const handleOpenCancelModal = (order: OrderItem) => {
    const v2 = v2DetailsMap[order.id];
    setCancellationTarget({ order, v2 });
    setCancellationReason('');
    setCancellationError(null);
  };

  const handleConfirmCancel = async () => {
    if (!cancellationTarget) return;
    if (!cancellationReason.trim() || cancellationReason.trim().length < 5) {
      setCancellationError('Vui lòng nhập lý do hủy đơn (tối thiểu 5 ký tự).');
      return;
    }

    setIsCancelling(true);
    setCancellationError(null);

    try {
      const res: CancelOrderResult = await cancelOrderV2(
        cancellationTarget.order.id,
        cancellationReason.trim(),
      );

      setCancellationTarget(null);

      if (res.cancellationStatus === 'CancelledDirectly' || res.fulfillmentStatus === 'Cancelled') {
        setActionNotice({
          type: 'success',
          message: `Đơn hàng #${cancellationTarget.order.orderCode} đã được hủy.`,
        });
      } else {
        setActionNotice({
          type: 'info',
          message: `Yêu cầu hủy đơn #${cancellationTarget.order.orderCode} đã được gửi và đang chờ phê duyệt hoàn tiền.`,
        });
      }

      await fetchOrders();
      setTimeout(() => setActionNotice(null), 6000);
    } catch (err: unknown) {
      const errorMsg =
        err instanceof Error ? err.message : 'Không thể thực hiện hủy đơn lúc này.';
      setCancellationError(errorMsg);
    } finally {
      setIsCancelling(false);
    }
  };

  const formatDateTime = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    try {
      return new Date(dateStr).toLocaleString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  const getPaymentBadge = (paymentStatus?: string) => {
    const norm = (paymentStatus || 'Unpaid').toLowerCase();
    if (norm === 'paid') {
      return {
        label: 'Đã thanh toán',
        color: 'bg-[#16A34A]/8 text-[#15803D] border-[#16A34A]/20',
        icon: CheckCircle2,
      };
    }
    if (norm === 'refundpending') {
      return {
        label: 'Chờ hoàn tiền',
        color: 'bg-[#EFE9DF] text-[#5E554A] border-[#231F1E]/12',
        icon: RotateCcw,
      };
    }
    if (norm === 'refunded' || norm === 'partiallyrefunded') {
      return {
        label: norm === 'refunded' ? 'Đã hoàn tiền' : 'Hoàn tiền một phần',
        color: 'bg-[#EFE9DF] text-[#231F1E] border-[#231F1E]/12',
        icon: CheckCircle2,
      };
    }
    if (norm === 'needsattention') {
      return {
        label: 'Cần đối soát',
        color: 'bg-[#DC2626]/8 text-[#DC2626] border-[#DC2626]/20',
        icon: AlertCircle,
      };
    }
    return {
      label: 'Chờ thanh toán',
      color: 'bg-amber-50 text-amber-800 border-amber-200/80',
      icon: Clock,
    };
  };

  const getFulfillmentBadge = (status?: string) => {
    const s = status || 'PendingPayment';
    switch (s) {
      case 'PendingPayment':
        return { label: 'Chờ thanh toán', color: 'bg-amber-50 text-amber-800 border-amber-200/80', icon: Clock };
      case 'AwaitingAssignment':
        return { label: 'Chờ gán xưởng', color: 'bg-[#EFE9DF] text-[#5E554A] border-[#231F1E]/10', icon: Clock };
      case 'Assigned':
        return { label: 'Xưởng đã nhận', color: 'bg-[#EFE9DF] text-[#231F1E] border-[#231F1E]/12', icon: Box };
      case 'Printing':
      case 'PrintingStarted':
        return { label: 'Đang in 3D', color: 'bg-[#FDF2F0] text-[#B83B2A] border-[#B83B2A]/25', icon: Printer };
      case 'PostProcessing':
        return { label: 'Xử lý bề mặt', color: 'bg-[#FDF2F0] text-[#B83B2A] border-[#B83B2A]/25', icon: Layers };
      case 'QualityCheck':
        return { label: 'Kiểm định QC', color: 'bg-amber-50 text-amber-800 border-amber-200/80', icon: ShieldAlert };
      case 'Packaged':
        return { label: 'Đã đóng gói', color: 'bg-[#EFE9DF] text-[#231F1E] border-[#231F1E]/12', icon: Package };
      case 'InTransit':
      case 'Shipping':
      case 'Shipped':
        return { label: 'Đang vận chuyển', color: 'bg-[#EFE9DF] text-[#231F1E] border-[#231F1E]/12', icon: Truck };
      case 'Delivered':
        return { label: 'Đã giao hàng', color: 'bg-[#16A34A]/8 text-[#15803D] border-[#16A34A]/20', icon: CheckCircle2 };
      case 'Cancelled':
        return { label: 'Đã hủy', color: 'bg-[#EFE9DF] text-[#7B7266] border-[#231F1E]/10', icon: XCircle };
      default:
        return { label: s, color: 'bg-[#EFE9DF] text-[#231F1E] border-[#231F1E]/10', icon: Clock };
    }
  };

  const getStepperCurrentStep = (paymentStatus: string, fulfillmentStatus: string): number => {
    if (fulfillmentStatus === 'Cancelled') return -1;
    if (fulfillmentStatus === 'Delivered') return 6;
    if (['InTransit', 'Shipping', 'Shipped'].includes(fulfillmentStatus)) return 5;
    if (['Printing', 'PrintingStarted', 'PostProcessing', 'QualityCheck', 'Packaged'].includes(fulfillmentStatus)) return 4;
    if (['Assigned', 'AwaitingAssignment'].includes(fulfillmentStatus)) return 3;
    if (paymentStatus.toLowerCase() === 'paid') return 2;
    return 1;
  };

  const STEPPER_STAGES = [
    { step: 1, label: 'Khởi tạo đơn' },
    { step: 2, label: 'Đã thanh toán' },
    { step: 3, label: 'Phân bổ xưởng' },
    { step: 4, label: 'Gia công & QC' },
    { step: 5, label: 'Vận chuyển' },
    { step: 6, label: 'Đã giao hàng' },
  ];

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const v2 = v2DetailsMap[order.id];
      const pStatus = (v2?.orderPaymentStatus || (order.status === 'Created' ? 'Unpaid' : 'Paid')).toLowerCase();
      const fStatus = v2?.fulfillmentStatus || order.status;

      if (activeTab === 'UNPAID') {
        return pStatus === 'unpaid' && fStatus !== 'Cancelled';
      }
      if (activeTab === 'PRODUCTION') {
        return ['AwaitingAssignment', 'Assigned', 'Printing', 'PrintingStarted', 'PostProcessing', 'QualityCheck', 'Packaged'].includes(fStatus);
      }
      if (activeTab === 'SHIPPING_DELIVERED') {
        return ['InTransit', 'Shipping', 'Shipped', 'Delivered'].includes(fStatus);
      }
      if (activeTab === 'CANCELLED_REFUND') {
        return fStatus === 'Cancelled' || ['refundpending', 'refunded', 'partiallyrefunded'].includes(pStatus);
      }
      return true;
    });
  }, [orders, v2DetailsMap, activeTab]);

  const FILTER_TABS = [
    { id: 'ALL', label: 'Tất cả' },
    { id: 'UNPAID', label: 'Chờ thanh toán' },
    { id: 'PRODUCTION', label: 'Đang in' },
    { id: 'SHIPPING_DELIVERED', label: 'Giao hàng' },
    { id: 'CANCELLED_REFUND', label: 'Đã hủy' },
  ] as const;

  return (
    <div className="min-h-screen bg-[#F6F3EE] text-[#231F1E]">
      {/* Page Header */}
      <section className="bg-[#FDFBF7] border-b border-[#231F1E]/8">
        <div className="max-w-6xl mx-auto px-6 sm:px-8 py-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-xs text-[#7B7266] tabular-nums">
              Theo dõi gia công &amp; giao vận
            </p>
            <h1 className="text-[28px] sm:text-[32px] font-medium leading-[1.15] tracking-[-0.02em] text-[#231F1E]">
              Đơn hàng in 3D của tôi
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={fetchOrders}
              disabled={isLoading}
              className="h-10 w-10 rounded-lg bg-[#FDFBF7] hover:bg-[#EFE9DF] border border-[#231F1E]/12 text-[#5E554A] hover:text-[#231F1E] flex items-center justify-center transition-colors duration-150 cursor-pointer"
              title="Làm mới danh sách"
              aria-label="Làm mới danh sách"
            >
              <RefreshCw
                className={`w-4 h-4 ${isLoading ? 'animate-spin text-[#B83B2A]' : ''}`}
                strokeWidth={1.5}
              />
            </button>
            <button
              type="button"
              onClick={() => navigate('/create')}
              className="h-10 px-4 rounded-lg bg-[#B83B2A] hover:bg-[#9E2F20] text-[#FDFBF7] text-sm font-medium inline-flex items-center gap-2 transition-colors duration-150 active:scale-[0.98] cursor-pointer"
            >
              <Plus className="w-4 h-4" strokeWidth={1.5} />
              <span>Tạo mô hình mới</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="max-w-6xl mx-auto px-6 sm:px-8 py-8 space-y-6">
        {actionNotice && (
          <div
            className={`p-4 rounded-xl border text-xs font-medium flex items-center justify-between gap-3 ${
              actionNotice.type === 'success'
                ? 'bg-[#16A34A]/8 border-[#16A34A]/20 text-[#15803D]'
                : actionNotice.type === 'warning'
                  ? 'bg-amber-50 border-amber-200 text-amber-800'
                  : 'bg-[#FDFBF7] border-[#231F1E]/12 text-[#231F1E]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {actionNotice.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.5} />}
              {actionNotice.type === 'warning' && <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />}
              {actionNotice.type === 'info' && <Clock className="w-4 h-4 shrink-0" strokeWidth={1.5} />}
              <span>{actionNotice.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionNotice(null)}
              className="p-1 text-[#7B7266] hover:text-[#231F1E] rounded cursor-pointer"
              aria-label="Đóng thông báo"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
        )}

        {/* Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-3 no-scrollbar border-b border-[#231F1E]/8">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`h-9 px-3.5 rounded-lg text-xs font-medium transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#231F1E] text-[#FDFBF7]'
                  : 'bg-[#FDFBF7] hover:bg-[#EFE9DF] text-[#5E554A] hover:text-[#231F1E] border border-[#231F1E]/10'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Orders List / States */}
        {isLoading && orders.length === 0 ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-6 h-6 animate-spin text-[#5E554A]" strokeWidth={1.5} />
            <p className="text-xs text-[#7B7266]">Đang tải danh sách đơn hàng</p>
          </div>
        ) : error ? (
          <div className="p-8 rounded-2xl bg-[#FDFBF7] border border-[#DC2626]/20 text-center space-y-3">
            <AlertCircle className="w-6 h-6 text-[#DC2626] mx-auto" strokeWidth={1.5} />
            <p className="text-sm text-[#DC2626]">{error}</p>
            <button
              type="button"
              onClick={fetchOrders}
              className="h-9 px-4 text-xs font-medium bg-[#F6F3EE] hover:bg-[#EFE9DF] text-[#231F1E] rounded-lg border border-[#231F1E]/12 transition-colors cursor-pointer"
            >
              Thử lại
            </button>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="py-20 rounded-2xl bg-[#FDFBF7] border border-[#231F1E]/10 text-center space-y-4 p-8">
            <Box className="w-8 h-8 text-[#7B7266] mx-auto" strokeWidth={1.5} />
            <div className="space-y-1">
              <h3 className="font-medium text-base text-[#231F1E]">
                Chưa có đơn hàng nào trong mục này
              </h3>
              <p className="text-xs text-[#5E554A] max-w-sm mx-auto">
                Tạo mô hình 3D từ ảnh chụp trong Studio và đặt in để theo dõi tiến độ tại đây
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/create')}
              className="h-9 px-4 rounded-lg bg-[#B83B2A] hover:bg-[#9E2F20] text-[#FDFBF7] font-medium text-xs transition-colors cursor-pointer"
            >
              Bắt đầu tạo mô hình
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {filteredOrders.map((order) => {
              const v2 = v2DetailsMap[order.id];
              const pStatus = v2?.orderPaymentStatus || (order.status === 'Created' ? 'Unpaid' : 'Paid');
              const fStatus = v2?.fulfillmentStatus || order.status;

              const paymentBadge = getPaymentBadge(pStatus);
              const fulfillmentBadge = getFulfillmentBadge(fStatus);
              const PaymentIcon = paymentBadge.icon;
              const FulfillmentIcon = fulfillmentBadge.icon;

              const currentStep = getStepperCurrentStep(pStatus, fStatus);
              const isExpanded = expandedOrderIds.has(order.id);
              const timeline = timelinesMap[order.id];
              const isLoadingTimeline = loadingTimelineIds.has(order.id);

              const isUnpaid = pStatus.toLowerCase() === 'unpaid' && fStatus !== 'Cancelled';
              const canCancel = fStatus !== 'Delivered' && fStatus !== 'Cancelled';
              const canDefect =
                ['Delivered', 'Shipped', 'InTransit', 'Shipping'].includes(fStatus) &&
                fStatus !== 'Cancelled';

              const hasValidDimensions =
                (order.dimensions?.widthMm ?? 0) > 0 ||
                (order.dimensions?.depthMm ?? 0) > 0 ||
                (order.dimensions?.heightMm ?? 0) > 0;

              return (
                <div
                  key={order.id}
                  className="rounded-2xl bg-[#FDFBF7] border border-[#231F1E]/10 p-6 space-y-5 text-[#231F1E]"
                >
                  {/* Top Bar: Order Code, Timestamp & Statuses */}
                  <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#231F1E]/8">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="text-xs text-[#7B7266]">Mã đơn</span>
                        <span className="text-base font-medium font-mono tabular-nums text-[#231F1E]">
                          #{order.orderCode}
                        </span>
                        {v2?.quoteId && (
                          <span className="text-xs px-2 py-0.5 rounded-md bg-[#F6F3EE] border border-[#231F1E]/8 text-[#7B7266] font-mono tabular-nums">
                            BG-{v2.quoteId.slice(0, 8)}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#7B7266] font-mono tabular-nums">
                        Tạo lúc {formatDateTime(order.createdAtUtc)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium ${paymentBadge.color}`}
                      >
                        <PaymentIcon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                        <span>{paymentBadge.label}</span>
                      </span>

                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium ${fulfillmentBadge.color}`}
                      >
                        <FulfillmentIcon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                        <span>{fulfillmentBadge.label}</span>
                      </span>

                      {(order.trackingNumber || timeline?.trackingNumber) && (
                        <span className="px-2.5 py-1 rounded-md bg-[#F6F3EE] border border-[#231F1E]/10 text-[#231F1E] text-xs font-mono tabular-nums inline-flex items-center gap-1.5">
                          <Truck className="w-3.5 h-3.5 text-[#5E554A]" strokeWidth={1.5} />
                          <span>{order.trackingNumber || timeline?.trackingNumber}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 6-Step Fulfillment Progress */}
                  <div className="bg-[#F6F3EE] rounded-xl p-4 border border-[#231F1E]/8 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#231F1E]">Tiến trình xử lý đơn hàng</span>
                      {currentStep === -1 ? (
                        <span className="font-medium text-[#DC2626]">Đã hủy</span>
                      ) : (
                        <span className="font-mono text-[#7B7266] tabular-nums">
                          Bước {currentStep}/6
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                      {STEPPER_STAGES.map((st) => {
                        const isCancelled = currentStep === -1;
                        const isCompleted =
                          !isCancelled &&
                          (currentStep > st.step || (currentStep === 6 && st.step === 6));
                        const isCurrent = !isCancelled && !isCompleted && currentStep === st.step;

                        let stageClass = 'border-[#231F1E]/8 bg-[#FDFBF7] text-[#7B7266]';
                        if (isCancelled) {
                          stageClass = 'border-[#231F1E]/6 bg-[#EFE9DF]/60 text-[#7B7266]/60';
                        } else if (isCompleted) {
                          stageClass = 'border-[#16A34A]/20 bg-[#16A34A]/6 text-[#15803D]';
                        } else if (isCurrent) {
                          stageClass = 'border-[#B83B2A]/40 bg-[#FDF2F0] text-[#B83B2A] font-medium';
                        }

                        return (
                          <div
                            key={st.step}
                            className={`p-2.5 rounded-lg border flex flex-col items-center justify-center text-center gap-1 ${stageClass}`}
                          >
                            <div className="flex items-center gap-1.5">
                              {isCompleted ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A]" strokeWidth={1.5} />
                              ) : isCurrent ? (
                                <span className="w-2 h-2 rounded-full bg-[#B83B2A]" />
                              ) : (
                                <span className="w-2 h-2 rounded-full bg-[#231F1E]/15" />
                              )}
                              <span className="text-[11px] font-mono tabular-nums">0{st.step}</span>
                            </div>
                            <span className="text-xs leading-tight line-clamp-1">{st.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Order Details Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <h4 className="text-xs font-medium text-[#5E554A] flex items-center gap-1.5">
                        <Box className="w-4 h-4 text-[#7B7266]" strokeWidth={1.5} />
                        <span>Thông số mẫu in</span>
                      </h4>
                      <div className="text-xs text-[#231F1E] space-y-2 bg-[#F6F3EE] p-4 rounded-xl border border-[#231F1E]/8">
                        <div className="flex justify-between gap-2">
                          <span className="text-[#7B7266]">Vật liệu</span>
                          <span className="font-mono font-medium">{order.material}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[#7B7266]">Kích thước</span>
                          <span className="font-mono tabular-nums">
                            {hasValidDimensions
                              ? `${order.dimensions?.widthMm ?? 0} × ${order.dimensions?.depthMm ?? 0} × ${order.dimensions?.heightMm ?? 0} mm`
                              : 'Theo bản duyệt'}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[#7B7266]">Số lượng</span>
                          <span className="font-mono tabular-nums font-medium">{order.quantity} sản phẩm</span>
                        </div>
                        {v2?.items && v2.items.length > 0 && (
                          <div className="pt-2 border-t border-[#231F1E]/8 text-[11px] text-[#7B7266] space-y-1">
                            {v2.items.map((item, idx) => (
                              <div key={idx} className="flex justify-between">
                                <span>Phiên bản #{item.lineNumber}</span>
                                <span className="font-mono text-[#231F1E] tabular-nums">{item.heightMm} mm</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <h4 className="text-xs font-medium text-[#5E554A] flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-[#7B7266]" strokeWidth={1.5} />
                        <span>Địa chỉ nhận hàng</span>
                      </h4>
                      <div className="text-xs text-[#231F1E] space-y-2 bg-[#F6F3EE] p-4 rounded-xl border border-[#231F1E]/8">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-medium">
                          <span>{order.receiverName}</span>
                          <span className="text-[#7B7266]">·</span>
                          <span className="font-mono tabular-nums text-[#5E554A]">{order.receiverPhone}</span>
                        </div>
                        <p className="text-[#5E554A] line-clamp-2 leading-relaxed">
                          {order.streetAddress}, {order.district}, {order.city}
                        </p>
                        {order.customerNote && (
                          <p className="text-[11px] text-[#7B7266] pt-2 border-t border-[#231F1E]/8">
                            Ghi chú: {order.customerNote}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <h4 className="text-xs font-medium text-[#5E554A] flex items-center gap-1.5">
                        <Receipt className="w-4 h-4 text-[#7B7266]" strokeWidth={1.5} />
                        <span>Chi phí thanh toán</span>
                      </h4>
                      <div className="text-xs text-[#231F1E] space-y-2 bg-[#F6F3EE] p-4 rounded-xl border border-[#231F1E]/8">
                        <div className="flex justify-between">
                          <span className="text-[#7B7266]">Đơn giá in</span>
                          <span className="font-mono tabular-nums">{formatVnd(order.unitPriceVnd)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#7B7266]">Phí giao hàng</span>
                          <span className="font-mono tabular-nums text-[#15803D]">
                            {order.shippingFeeVnd === 0 ? 'Miễn phí' : formatVnd(order.shippingFeeVnd)}
                          </span>
                        </div>
                        <div className="flex justify-between items-baseline pt-2 border-t border-[#231F1E]/8">
                          <span className="font-medium text-[#231F1E]">Tổng cộng</span>
                          <span className="font-mono tabular-nums text-base font-medium text-[#231F1E]">
                            {formatVnd(order.totalVnd)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Expandable Timeline Section */}
                  {isExpanded && (
                    <div className="pt-4 border-t border-[#231F1E]/8 space-y-4">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-medium text-[#231F1E] flex items-center gap-2">
                          <Printer className="w-4 h-4 text-[#5E554A]" strokeWidth={1.5} />
                          <span>Nhật ký xưởng và vận chuyển</span>
                        </h4>
                        {isLoadingTimeline && (
                          <div className="flex items-center gap-2 text-xs text-[#7B7266]">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.5} />
                            <span>Đang tải tiến trình</span>
                          </div>
                        )}
                      </div>

                      {timeline ? (
                        <div className="space-y-3 text-xs">
                          <div className="p-4 rounded-xl bg-[#F6F3EE] border border-[#231F1E]/8 space-y-2">
                            <div className="flex items-center justify-between font-medium text-[#231F1E]">
                              <span>Xưởng tiếp nhận</span>
                              <span className="font-mono">
                                {timeline.assignments?.[0]?.labName ||
                                  timeline.assignments?.[0]?.partnerLabName ||
                                  'The Boys Smart 3D Hub'}
                              </span>
                            </div>
                            {timeline.assignments?.[0] && (
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-[#5E554A] pt-1">
                                <div>
                                  <span className="text-[#7B7266]">Trạng thái: </span>
                                  <span className="font-medium text-[#231F1E]">
                                    {timeline.assignments[0].status}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-[#7B7266]">Ngày giao việc: </span>
                                  <span className="font-mono tabular-nums text-[#231F1E]">
                                    {formatDateTime(
                                      timeline.assignments[0].assignedAtUtc ||
                                        timeline.assignments[0].createdAtUtc,
                                    )}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-[#7B7266]">Hạn giao: </span>
                                  <span className="font-mono tabular-nums text-[#231F1E]">
                                    {formatDateTime(timeline.assignments[0].dueAtUtc)}
                                  </span>
                                </div>
                              </div>
                            )}
                          </div>

                          {timeline.assignments?.[0]?.productionRuns &&
                            timeline.assignments[0].productionRuns.length > 0 && (
                              <div className="p-4 rounded-xl bg-[#F6F3EE] border border-[#231F1E]/8 space-y-2">
                                <span className="font-medium text-[#231F1E]">Nhật ký các đợt in</span>
                                <div className="space-y-2 pt-1">
                                  {timeline.assignments[0].productionRuns.map((run) => (
                                    <div
                                      key={run.id}
                                      className="p-3 rounded-lg bg-[#FDFBF7] border border-[#231F1E]/8 space-y-1"
                                    >
                                      <div className="flex justify-between items-center">
                                        <span className="font-medium text-[#231F1E]">
                                          Đợt in #{run.runNo ?? 1} · {run.status}
                                        </span>
                                        <span className="font-mono tabular-nums text-[#7B7266]">
                                          {formatDateTime(run.startedAtUtc)}
                                        </span>
                                      </div>
                                      {run.qcNote && (
                                        <p className="text-[#5E554A]">Ghi chú QC: {run.qcNote}</p>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                          {timeline.shipments && timeline.shipments.length > 0 && (
                            <div className="p-4 rounded-xl bg-[#F6F3EE] border border-[#231F1E]/8 space-y-2">
                              <span className="font-medium text-[#231F1E]">Hành trình vận chuyển</span>
                              {timeline.shipments.map((ship) => (
                                <div key={ship.id} className="space-y-2 pt-1">
                                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-[#FDFBF7] border border-[#231F1E]/8">
                                    <span>
                                      Đơn vị: <strong className="font-medium text-[#231F1E]">{ship.carrier}</strong>
                                    </span>
                                    <span className="font-mono tabular-nums font-medium text-[#231F1E]">
                                      {ship.trackingNumber}
                                    </span>
                                    <span className="font-mono tabular-nums text-[#7B7266]">
                                      {formatDateTime(ship.shippedAtUtc || ship.createdAtUtc)}
                                    </span>
                                  </div>
                                  {ship.events && ship.events.length > 0 && (
                                    <div className="pl-3 border-l border-[#231F1E]/15 space-y-2">
                                      {ship.events.map((ev, idx) => (
                                        <div key={idx} className="space-y-0.5">
                                          <div className="flex justify-between text-[#7B7266]">
                                            <span className="font-medium text-[#231F1E]">{ev.status}</span>
                                            <span className="font-mono tabular-nums">
                                              {formatDateTime(ev.occurredAtUtc)}
                                            </span>
                                          </div>
                                          {ev.note && <p className="text-[#5E554A]">{ev.note}</p>}
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}

                          {timeline.defectReports && timeline.defectReports.length > 0 && (
                            <div className="p-4 rounded-xl bg-[#FDF2F0] border border-[#B83B2A]/20 space-y-2">
                              <span className="font-medium text-[#B83B2A]">Hồ sơ khiếu nại bảo hành</span>
                              {timeline.defectReports.map((def) => (
                                <div
                                  key={def.id}
                                  className="p-3 rounded-lg bg-[#FDFBF7] border border-[#231F1E]/8 space-y-1"
                                >
                                  <div className="flex justify-between">
                                    <span className="font-medium text-[#B83B2A]">{def.status}</span>
                                    <span className="font-mono tabular-nums text-[#7B7266]">
                                      {formatDateTime(def.createdAtUtc)}
                                    </span>
                                  </div>
                                  <p className="text-[#231F1E]">Lý do: {def.reason}</p>
                                  {def.resolutionNote && (
                                    <p className="text-[#15803D]">Phản hồi: {def.resolutionNote}</p>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : !isLoadingTimeline ? (
                        <p className="text-xs text-[#7B7266]">
                          Chưa có thông tin cập nhật bổ sung từ xưởng
                        </p>
                      ) : null}
                    </div>
                  )}

                  {/* Action Bar */}
                  <div className="pt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#231F1E]/8">
                    <button
                      type="button"
                      onClick={() => handleToggleTimeline(order.id)}
                      className="h-9 px-3.5 rounded-lg bg-[#F6F3EE] hover:bg-[#EFE9DF] text-[#5E554A] hover:text-[#231F1E] border border-[#231F1E]/10 text-xs font-medium inline-flex items-center gap-1.5 transition-colors duration-150 cursor-pointer"
                    >
                      <span>{isExpanded ? 'Thu gọn tiến độ' : 'Xem tiến độ chi tiết'}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" strokeWidth={1.5} />
                      ) : (
                        <ChevronDown className="w-4 h-4" strokeWidth={1.5} />
                      )}
                    </button>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {canDefect && (
                        <button
                          type="button"
                          onClick={() =>
                            setDefectTarget({
                              orderId: order.id,
                              orderCode: order.orderCode,
                              deliveredAtUtc:
                                order.deliveredAtUtc || timeline?.shipments?.[0]?.deliveredAtUtc,
                            })
                          }
                          className="h-9 px-3.5 rounded-lg border border-[#B83B2A]/30 text-[#B83B2A] hover:bg-[#FDF2F0] text-xs font-medium inline-flex items-center gap-1.5 transition-colors duration-150 cursor-pointer"
                        >
                          <ShieldAlert className="w-4 h-4" strokeWidth={1.5} />
                          <span>Khiếu nại sản phẩm lỗi</span>
                        </button>
                      )}

                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => handleOpenCancelModal(order)}
                          className="h-9 px-3.5 rounded-lg border border-[#231F1E]/12 text-[#5E554A] hover:text-[#DC2626] hover:border-[#DC2626]/30 hover:bg-red-50 text-xs font-medium transition-colors duration-150 cursor-pointer"
                        >
                          Hủy đơn hàng
                        </button>
                      )}

                      {isUnpaid && (
                        <button
                          type="button"
                          onClick={() => navigate(`/orders/${order.id}/checkout-return`)}
                          className="h-9 px-4 rounded-lg bg-[#B83B2A] hover:bg-[#9E2F20] font-medium text-xs text-[#FDFBF7] inline-flex items-center gap-1.5 cursor-pointer transition-colors duration-150"
                        >
                          <span>Thanh toán ngay</span>
                          <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 2-Phase Cancellation Modal */}
      {cancellationTarget && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-[#1F1B16]/55 backdrop-blur-sm">
          <div className="relative w-full max-w-lg rounded-2xl bg-[#FDFBF7] border border-[#231F1E]/10 text-[#231F1E] shadow-[0_16px_48px_rgba(31,27,22,0.18)] p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#231F1E]/8">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-[#DC2626]" strokeWidth={1.5} />
                <h3 className="text-base font-medium text-[#231F1E]">
                  Xác nhận hủy đơn #{cancellationTarget.order.orderCode}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCancellationTarget(null)}
                className="w-8 h-8 rounded-lg text-[#7B7266] hover:text-[#231F1E] hover:bg-[#EFE9DF] flex items-center justify-center cursor-pointer transition-colors"
                aria-label="Đóng hộp thoại"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            {(() => {
              const pStatus = (
                cancellationTarget.v2?.orderPaymentStatus ||
                (cancellationTarget.order.status === 'Created' ? 'Unpaid' : 'Paid')
              ).toLowerCase();

              const isPaid = pStatus === 'paid' || pStatus === 'refundpending';

              return isPaid ? (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1">
                  <p className="font-medium flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-amber-700" strokeWidth={1.5} />
                    <span>Đơn hàng đã thanh toán qua PayOS</span>
                  </p>
                  <p className="text-amber-800 leading-relaxed">
                    Yêu cầu hủy sẽ được chuyển sang bộ phận quản trị để xét duyệt và thực hiện hoàn tiền.
                  </p>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-[#F6F3EE] border border-[#231F1E]/10 text-[#231F1E] text-xs space-y-1">
                  <p className="font-medium flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#16A34A]" strokeWidth={1.5} />
                    <span>Đơn hàng chưa thanh toán</span>
                  </p>
                  <p className="text-[#5E554A] leading-relaxed">
                    Đơn hàng sẽ được hủy trực tiếp ngay lập tức mà không phát sinh chi phí.
                  </p>
                </div>
              );
            })()}

            {cancellationError && (
              <div className="p-3 rounded-xl bg-red-50 border border-[#DC2626]/20 text-[#DC2626] text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                <span>{cancellationError}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#231F1E]">
                Lý do hủy đơn <span className="text-[#DC2626]">*</span>
              </label>
              <textarea
                rows={3}
                value={cancellationReason}
                onChange={(e) => setCancellationReason(e.target.value)}
                placeholder="Nhập lý do hủy đơn (tối thiểu 5 ký tự)"
                className="w-full rounded-xl bg-[#F6F3EE] border border-[#231F1E]/12 focus:border-[#B83B2A] p-3 text-xs text-[#231F1E] placeholder:text-[#7B7266] outline-none resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setCancellationTarget(null)}
                disabled={isCancelling}
                className="h-9 px-4 rounded-lg text-xs font-medium text-[#5E554A] hover:text-[#231F1E] hover:bg-[#EFE9DF] transition-colors cursor-pointer"
              >
                Quay lại
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                disabled={isCancelling || cancellationReason.trim().length < 5}
                className="h-9 px-4 rounded-lg bg-[#DC2626] hover:bg-red-700 text-white font-medium text-xs inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer transition-colors"
              >
                {isCancelling ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.5} />
                    <span>Đang xử lý</span>
                  </>
                ) : (
                  <span>Xác nhận hủy</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7-Day Defect Report Modal */}
      {defectTarget && (
        <DefectReportModal
          isOpen={true}
          orderId={defectTarget.orderId}
          orderCode={defectTarget.orderCode}
          deliveredAtUtc={defectTarget.deliveredAtUtc}
          onClose={() => setDefectTarget(null)}
          onSuccess={() => {
            fetchOrders();
            setActionNotice({
              type: 'success',
              message: `Đã gửi hồ sơ khiếu nại sản phẩm lỗi cho đơn #${defectTarget.orderCode}. Ban quản trị sẽ phản hồi trong 24 giờ.`,
            });
            setTimeout(() => setActionNotice(null), 6000);
          }}
        />
      )}
    </div>
  );
}
