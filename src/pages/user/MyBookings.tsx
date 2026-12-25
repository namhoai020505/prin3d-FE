import { useEffect, useState, useMemo, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useVTNavigate as useNavigate } from '../../hooks/useVTNavigate';
import {
  AlertCircle,
  ArrowRight,
  Box,
  CheckCircle2,
  Clock,
  Eye,
  Image as ImageIcon,
  Layers,
  Loader2,
  MapPin,
  Package,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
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
  getGeneration,
  getGenerationModelBlobUrl,
  listGenerations,
  type GenerationTask,
} from '../../services/generationService';
import {
  fulfillmentService,
  type FulfillmentTimelineDto,
} from '../../services/fulfillmentService';
import { DefectReportModal } from '../../components/DefectReportModal';
import { BentoReveal, BentoScrollReveal } from '../../components/bento/BentoPrimitives';
import { OrderModelPreview3D } from './components/OrderModelPreview3D';

type FilterTab = 'ALL' | 'UNPAID' | 'PRODUCTION' | 'SHIPPING_DELIVERED' | 'CANCELLED_REFUND';

const formatVnd = (amount: number) => `${amount.toLocaleString('vi-VN')}đ`;

const STEPPER_STAGES = [
  { step: 1, label: 'Khởi tạo đơn' },
  { step: 2, label: 'Đã thanh toán' },
  { step: 3, label: 'Phân bổ xưởng' },
  { step: 4, label: 'Gia công & QC' },
  { step: 5, label: 'Vận chuyển' },
  { step: 6, label: 'Đã giao hàng' },
];

const FILTER_TABS = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'UNPAID', label: 'Chờ thanh toán' },
  { id: 'PRODUCTION', label: 'Đang in' },
  { id: 'SHIPPING_DELIVERED', label: 'Giao hàng' },
  { id: 'CANCELLED_REFUND', label: 'Đã hủy' },
] as const;

export default function MyBookings() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [v2DetailsMap, setV2DetailsMap] = useState<Record<string, OrderV2Dto>>({});
  const [generationsByTaskId, setGenerationsByTaskId] = useState<Record<string, GenerationTask>>({});
  const [generationsByVersionId, setGenerationsByVersionId] = useState<Record<string, GenerationTask>>({});
  const [thumbnailMap, setThumbnailMap] = useState<Record<string, string>>({});

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<FilterTab>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [actionNotice, setActionNotice] = useState<{
    type: 'success' | 'warning' | 'info';
    message: string;
  } | null>(null);

  // Selected order for Detail Modal
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<'3d' | 'image'>('3d');
  const [modalGlbUrl, setModalGlbUrl] = useState<string | null>(null);
  const [isLoadingModalGlb, setIsLoadingModalGlb] = useState(false);

  const [timelinesMap, setTimelinesMap] = useState<Record<string, FulfillmentTimelineDto>>({});
  const [loadingTimelineIds, setLoadingTimelineIds] = useState<Set<string>>(new Set());
  const inFlightTimelineIdsRef = useRef<Set<string>>(new Set());
  const loadedTimelineIdsRef = useRef<Set<string>>(new Set());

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

  const createdThumbBlobUrlsRef = useRef<string[]>([]);

  // Cleanup all created thumbnail blob URLs on unmount
  useEffect(() => {
    return () => {
      createdThumbBlobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      createdThumbBlobUrlsRef.current = [];
    };
  }, []);

  const hydrateGenerationAssets = async (
    orderList: OrderItem[],
    v2Map: Record<string, OrderV2Dto>,
    isActive: () => boolean,
  ) => {
    try {
      const myGenerations = await listGenerations(1, true).catch(() => [] as GenerationTask[]);
      if (!isActive()) return;

      const byTask: Record<string, GenerationTask> = {};
      const byVersion: Record<string, GenerationTask> = {};

      myGenerations.forEach((task) => {
        if (task?.id) byTask[task.id] = task;
        if (task?.versionId) byVersion[task.versionId] = task;
      });

      // Fetch any generationTaskId referenced by an order that wasn't on page 1
      const missingTaskIds = Array.from(
        new Set(
          orderList
            .map((o) => o.generationTaskId)
            .filter((id): id is string => Boolean(id && !byTask[id])),
        ),
      );

      if (missingTaskIds.length > 0) {
        const fetched = await Promise.allSettled(missingTaskIds.map((id) => getGeneration(id)));
        if (!isActive()) return;
        fetched.forEach((res) => {
          if (res.status === 'fulfilled' && res.value?.id) {
            byTask[res.value.id] = res.value;
            if (res.value.versionId) byVersion[res.value.versionId] = res.value;
          }
        });
      }

      setGenerationsByTaskId(byTask);
      setGenerationsByVersionId(byVersion);

      // Load authenticated preview thumbnails for each matched generation task
      const uniqueMatchedTasks = new Map<string, GenerationTask>();
      orderList.forEach((order) => {
        const v2 = v2Map[order.id];
        const versionId = v2?.items?.[0]?.versionId;
        const matched =
          (order.generationTaskId && byTask[order.generationTaskId]) ||
          (versionId && byVersion[versionId]) ||
          null;
        if (matched?.id) {
          uniqueMatchedTasks.set(matched.id, matched);
        }
      });

      const thumbEntries = await Promise.allSettled(
        Array.from(uniqueMatchedTasks.values()).map(async (task) => {
          // If task.imageUrl is already an external public URL (not /api/), use it directly
          if (task.imageUrl && /^https?:\/\//i.test(task.imageUrl)) {
            return { taskId: task.id, url: task.imageUrl, isBlob: false };
          }
          const blobUrl = await getGenerationModelBlobUrl(task.id, 'image');
          return { taskId: task.id, url: blobUrl, isBlob: true };
        }),
      );

      if (!isActive()) {
        thumbEntries.forEach((res) => {
          if (res.status === 'fulfilled' && res.value.isBlob) {
            URL.revokeObjectURL(res.value.url);
          }
        });
        return;
      }

      const nextThumbs: Record<string, string> = {};
      thumbEntries.forEach((res) => {
        if (res.status === 'fulfilled') {
          nextThumbs[res.value.taskId] = res.value.url;
          if (res.value.isBlob) {
            createdThumbBlobUrlsRef.current.push(res.value.url);
          }
        }
      });

      setThumbnailMap((prev) => ({ ...prev, ...nextThumbs }));
    } catch {
      // Soft fail — cards gracefully fall back to clean blueprint placeholder
    }
  };

  const fetchOrders = async () => {
    try {
      setIsLoading(true);
      setError(null);
      loadedTimelineIdsRef.current.clear();
      setTimelinesMap({});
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
      void hydrateGenerationAssets(data, map, () => true);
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
        void hydrateGenerationAssets(data, map, () => isMounted);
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

  const getOrderGenerationTask = (order: OrderItem): GenerationTask | null => {
    const v2 = v2DetailsMap[order.id];
    const versionId = v2?.items?.[0]?.versionId;
    return (
      (order.generationTaskId && generationsByTaskId[order.generationTaskId]) ||
      (versionId && generationsByVersionId[versionId]) ||
      null
    );
  };

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) || null,
    [orders, selectedOrderId],
  );

  const selectedTask = useMemo(() => {
    if (!selectedOrder) return null;
    const v2 = v2DetailsMap[selectedOrder.id];
    const versionId = v2?.items?.[0]?.versionId;
    return (
      (selectedOrder.generationTaskId && generationsByTaskId[selectedOrder.generationTaskId]) ||
      (versionId && generationsByVersionId[versionId]) ||
      null
    );
  }, [selectedOrder, v2DetailsMap, generationsByTaskId, generationsByVersionId]);

  // Close Detail Modal on ESC (when no sub-modal is open)
  useEffect(() => {
    if (!selectedOrderId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !cancellationTarget && !defectTarget) {
        setSelectedOrderId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedOrderId, cancellationTarget, defectTarget]);

  // Automatically fetch timeline when opening an order card (ref-guarded so state updates never abort the request)
  useEffect(() => {
    if (!selectedOrderId) return;
    if (
      loadedTimelineIdsRef.current.has(selectedOrderId) ||
      inFlightTimelineIdsRef.current.has(selectedOrderId)
    ) {
      return;
    }

    const orderId = selectedOrderId;
    inFlightTimelineIdsRef.current.add(orderId);
    void Promise.resolve().then(() => {
      setLoadingTimelineIds((prev) => new Set(prev).add(orderId));
    });

    fulfillmentService
      .getOrderTimeline(orderId)
      .then((tl) => {
        loadedTimelineIdsRef.current.add(orderId);
        setTimelinesMap((prev) => ({ ...prev, [orderId]: tl }));
      })
      .catch(() => {
        // Soft fail if timeline has no events yet
      })
      .finally(() => {
        inFlightTimelineIdsRef.current.delete(orderId);
        setLoadingTimelineIds((prev) => {
          const next = new Set(prev);
          next.delete(orderId);
          return next;
        });
      });
  }, [selectedOrderId]);

  // Load interactive 3D GLB blob for the opened Order Detail Modal
  useEffect(() => {
    const taskId = selectedTask?.id || selectedOrder?.generationTaskId;
    if (!selectedOrderId || !taskId) {
      return;
    }

    let active = true;
    let createdBlobUrl: string | null = null;
    const controller = new AbortController();

    const directPublicGlb =
      selectedTask?.glbUrl && /^https?:\/\//i.test(selectedTask.glbUrl)
        ? selectedTask.glbUrl
        : null;

    void Promise.resolve().then(async () => {
      if (!active) return;
      if (directPublicGlb) {
        setModalGlbUrl(directPublicGlb);
        setIsLoadingModalGlb(false);
        return;
      }

      setIsLoadingModalGlb(true);
      setModalGlbUrl(null);

      try {
        const blobUrl = await getGenerationModelBlobUrl(taskId, 'glb', controller.signal);
        if (!active) {
          URL.revokeObjectURL(blobUrl);
          return;
        }
        createdBlobUrl = blobUrl;
        setModalGlbUrl(blobUrl);
      } catch {
        if (active) {
          setModalGlbUrl(null);
        }
      } finally {
        if (active) {
          setIsLoadingModalGlb(false);
        }
      }
    });

    return () => {
      active = false;
      controller.abort();
      if (createdBlobUrl) {
        URL.revokeObjectURL(createdBlobUrl);
      }
    };
  }, [selectedOrderId, selectedTask?.id, selectedTask?.glbUrl, selectedOrder?.generationTaskId]);

  const handleOpenOrderDetail = (order: OrderItem) => {
    setModalGlbUrl(null);
    setIsLoadingModalGlb(false);
    setSelectedOrderId(order.id);
    setPreviewMode('3d');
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
        color: 'bg-[#E6F2E8] text-[#2F5D46] border-[#2F5D46]/20',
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
        color: 'bg-[#FBEAE7] text-[#B83B2A] border-[#B83B2A]/25',
        icon: AlertCircle,
      };
    }
    return {
      label: 'Chờ thanh toán',
      color: 'bg-[#F6F0E2] text-[#9A6318] border-[#9A6318]/20',
      icon: Clock,
    };
  };

  const getFulfillmentBadge = (status?: string) => {
    const s = status || 'PendingPayment';
    switch (s) {
      case 'PendingPayment':
        return { label: 'Chờ thanh toán', color: 'bg-[#F6F0E2] text-[#9A6318] border-[#9A6318]/20', icon: Clock };
      case 'AwaitingAssignment':
        return { label: 'Chờ gán xưởng', color: 'bg-[#EFE9DF] text-[#5E554A] border-[#231F1E]/12', icon: Clock };
      case 'Assigned':
        return { label: 'Xưởng đã nhận', color: 'bg-[#EAF0F4] text-[#3A5A70] border-[#3A5A70]/20', icon: Box };
      case 'Printing':
      case 'PrintingStarted':
        return { label: 'Đang in 3D', color: 'bg-[#FBEAE7] text-[#B83B2A] border-[#B83B2A]/25', icon: Printer };
      case 'PostProcessing':
        return { label: 'Xử lý bề mặt', color: 'bg-[#FBEAE7] text-[#B83B2A] border-[#B83B2A]/25', icon: Layers };
      case 'QualityCheck':
        return { label: 'Kiểm định QC', color: 'bg-[#F6F0E2] text-[#9A6318] border-[#9A6318]/20', icon: ShieldAlert };
      case 'Packaged':
        return { label: 'Đã đóng gói', color: 'bg-[#EAF0F4] text-[#3A5A70] border-[#3A5A70]/20', icon: Package };
      case 'InTransit':
      case 'Shipping':
      case 'Shipped':
        return { label: 'Đang vận chuyển', color: 'bg-[#EAF0F4] text-[#3A5A70] border-[#3A5A70]/20', icon: Truck };
      case 'Delivered':
        return { label: 'Đã giao hàng', color: 'bg-[#E6F2E8] text-[#2F5D46] border-[#2F5D46]/20', icon: CheckCircle2 };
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

  const tabCounts = useMemo(() => {
    const counts: Record<FilterTab, number> = {
      ALL: orders.length,
      UNPAID: 0,
      PRODUCTION: 0,
      SHIPPING_DELIVERED: 0,
      CANCELLED_REFUND: 0,
    };

    orders.forEach((order) => {
      const v2 = v2DetailsMap[order.id];
      const pStatus = (v2?.orderPaymentStatus || (order.status === 'Created' ? 'Unpaid' : 'Paid')).toLowerCase();
      const fStatus = v2?.fulfillmentStatus || order.status;

      if (pStatus === 'unpaid' && fStatus !== 'Cancelled') counts.UNPAID += 1;
      if (['AwaitingAssignment', 'Assigned', 'Printing', 'PrintingStarted', 'PostProcessing', 'QualityCheck', 'Packaged'].includes(fStatus)) {
        counts.PRODUCTION += 1;
      }
      if (['InTransit', 'Shipping', 'Shipped', 'Delivered'].includes(fStatus)) {
        counts.SHIPPING_DELIVERED += 1;
      }
      if (fStatus === 'Cancelled' || ['refundpending', 'refunded', 'partiallyrefunded'].includes(pStatus)) {
        counts.CANCELLED_REFUND += 1;
      }
    });

    return counts;
  }, [orders, v2DetailsMap]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      const v2 = v2DetailsMap[order.id];
      const pStatus = (v2?.orderPaymentStatus || (order.status === 'Created' ? 'Unpaid' : 'Paid')).toLowerCase();
      const fStatus = v2?.fulfillmentStatus || order.status;
      const versionId = v2?.items?.[0]?.versionId;
      const task =
        (order.generationTaskId && generationsByTaskId[order.generationTaskId]) ||
        (versionId && generationsByVersionId[versionId]) ||
        null;

      if (activeTab === 'UNPAID' && !(pStatus === 'unpaid' && fStatus !== 'Cancelled')) return false;
      if (
        activeTab === 'PRODUCTION' &&
        !['AwaitingAssignment', 'Assigned', 'Printing', 'PrintingStarted', 'PostProcessing', 'QualityCheck', 'Packaged'].includes(fStatus)
      ) {
        return false;
      }
      if (
        activeTab === 'SHIPPING_DELIVERED' &&
        !['InTransit', 'Shipping', 'Shipped', 'Delivered'].includes(fStatus)
      ) {
        return false;
      }
      if (
        activeTab === 'CANCELLED_REFUND' &&
        !(fStatus === 'Cancelled' || ['refundpending', 'refunded', 'partiallyrefunded'].includes(pStatus))
      ) {
        return false;
      }

      if (!q) return true;
      return (
        order.orderCode.toLowerCase().includes(q) ||
        (task?.modelName || '').toLowerCase().includes(q) ||
        order.material.toLowerCase().includes(q) ||
        order.receiverName.toLowerCase().includes(q)
      );
    });
  }, [orders, v2DetailsMap, activeTab, searchQuery, generationsByTaskId, generationsByVersionId]);

  const selectedModalData = useMemo(() => {
    if (!selectedOrder) return null;
    const v2 = v2DetailsMap[selectedOrder.id];
    const pStatus = v2?.orderPaymentStatus || (selectedOrder.status === 'Created' ? 'Unpaid' : 'Paid');
    const fStatus = v2?.fulfillmentStatus || selectedOrder.status;
    const paymentBadge = getPaymentBadge(pStatus);
    const fulfillmentBadge = getFulfillmentBadge(fStatus);
    const currentStep = getStepperCurrentStep(pStatus, fStatus);
    const timeline = timelinesMap[selectedOrder.id];
    const isLoadingTimeline = loadingTimelineIds.has(selectedOrder.id);
    const isUnpaid = pStatus.toLowerCase() === 'unpaid' && fStatus !== 'Cancelled';
    const canCancel = fStatus !== 'Delivered' && fStatus !== 'Cancelled';
    const canDefect =
      ['Delivered', 'Shipped', 'InTransit', 'Shipping'].includes(fStatus) &&
      fStatus !== 'Cancelled';
    const hasValidDimensions =
      (selectedOrder.dimensions?.widthMm ?? 0) > 0 ||
      (selectedOrder.dimensions?.depthMm ?? 0) > 0 ||
      (selectedOrder.dimensions?.heightMm ?? 0) > 0;
    const thumbUrl = selectedTask?.id ? thumbnailMap[selectedTask.id] : null;
    const displayModelName =
      selectedTask?.modelName || `Mẫu in 3D · ${selectedOrder.material}`;

    return {
      order: selectedOrder,
      v2,
      pStatus,
      fStatus,
      paymentBadge,
      fulfillmentBadge,
      currentStep,
      timeline,
      isLoadingTimeline,
      isUnpaid,
      canCancel,
      canDefect,
      hasValidDimensions,
      thumbUrl,
      displayModelName,
    };
  }, [selectedOrder, selectedTask, v2DetailsMap, timelinesMap, loadingTimelineIds, thumbnailMap]);

  return (
    <div className="min-h-screen bg-[#F6F3EE] text-[#231F1E]">
      {/* Page Header */}
      <section className="bg-[#FDFBF7] border-b border-[#231F1E]/8">
        <BentoReveal
          index={0}
          className="max-w-6xl mx-auto px-6 sm:px-8 py-10 flex flex-col md:flex-row md:items-end justify-between gap-5"
        >
          <div className="space-y-1.5">
            <p className="font-mono text-xs text-[#7B7266] tabular-nums">
              Theo dõi gia công &amp; xem lại mẫu in 3D
            </p>
            <h1 className="text-[28px] sm:text-[32px] font-medium leading-[1.15] tracking-[-0.02em] text-[#231F1E]">
              Đơn hàng in 3D của tôi
            </h1>
            <p className="text-xs sm:text-sm text-[#5E554A]">
              Chọn trực tiếp từng thẻ đơn hàng để xoay kiểm tra mẫu 3D, xem tiến độ xưởng và chi tiết vận đơn
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={fetchOrders}
              disabled={isLoading}
              className="h-10 w-10 rounded-full bg-[#FDFBF7] hover:bg-[#EFE9DF] border border-[#231F1E]/12 text-[#5E554A] hover:text-[#231F1E] flex items-center justify-center transition-colors duration-150 cursor-pointer"
              title="Làm mới danh sách"
              aria-label="Làm mới danh sách"
            >
              <RefreshCw
                className={`w-4 h-4 ${isLoading ? 'animate-spin text-[#B83B2A]' : ''}`}
                strokeWidth={1.6}
              />
            </button>
            <button
              type="button"
              onClick={() => navigate('/create')}
              className="h-10 px-4 rounded-full bg-[#B83B2A] hover:bg-[#9E2F20] text-[#FDFBF7] text-sm font-medium inline-flex items-center gap-2 transition-colors duration-150 active:scale-[0.98] cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" strokeWidth={1.8} />
              <span>Tạo mô hình mới</span>
            </button>
          </div>
        </BentoReveal>
      </section>

      {/* Main Content */}
      <div className="max-w-6xl mx-auto px-6 sm:px-8 py-8 space-y-6">
        {actionNotice && (
          <div
            className={`p-4 rounded-2xl border text-xs font-medium flex items-center justify-between gap-3 ${
              actionNotice.type === 'success'
                ? 'bg-[#E6F2E8] border-[#2F5D46]/20 text-[#2F5D46]'
                : actionNotice.type === 'warning'
                  ? 'bg-[#F6F0E2] border-[#9A6318]/20 text-[#9A6318]'
                  : 'bg-[#FCFBF8] border-[#231F1E]/12 text-[#231F1E]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {actionNotice.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.6} />}
              {actionNotice.type === 'warning' && <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.6} />}
              {actionNotice.type === 'info' && <Clock className="w-4 h-4 shrink-0" strokeWidth={1.6} />}
              <span>{actionNotice.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionNotice(null)}
              className="p-1 text-[#7B7266] hover:text-[#231F1E] rounded-full cursor-pointer"
              aria-label="Đóng thông báo"
            >
              <X className="w-4 h-4" strokeWidth={1.6} />
            </button>
          </div>
        )}

        {/* Filter Pills + Search */}
        <BentoReveal
          index={1}
          className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-[#231F1E]/8"
        >
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {FILTER_TABS.map((tab) => {
              const count = tabCounts[tab.id];
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`h-9 px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-2 transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-[#181615] text-[#FCFBF8] shadow-xs'
                      : 'bg-[#FCFBF8] hover:bg-[#EFE9DF] text-[#5E554A] hover:text-[#181615] border border-[#231F1E]/10'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`font-mono text-[10.5px] tabular-nums px-1.5 py-0.5 rounded-full ${
                      isActive ? 'bg-white/15 text-[#FCFBF8]' : 'bg-[#F6F3EE] text-[#7B7266]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative flex items-center w-full md:w-64 shrink-0">
            <Search
              className="w-4 h-4 text-[#7B7266] absolute left-3.5 pointer-events-none"
              strokeWidth={1.6}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm mã đơn, tên mẫu..."
              className="h-9 w-full pl-9 pr-8 rounded-full bg-[#FCFBF8] border border-[#231F1E]/12 focus:border-[#B83B2A] text-xs text-[#231F1E] placeholder:text-[#7B7266] outline-none transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 text-[#7B7266] hover:text-[#231F1E] cursor-pointer"
                aria-label="Xóa tìm kiếm"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.6} />
              </button>
            )}
          </div>
        </BentoReveal>

        {/* Orders Grid / States */}
        {isLoading && orders.length === 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="rounded-[24px] bg-[#FCFBF8] border border-[#231F1E]/8 overflow-hidden animate-pulse"
              >
                <div className="aspect-[16/10] bg-[#ECE5DB]" />
                <div className="p-5 space-y-3">
                  <div className="h-4 w-2/3 rounded bg-[#EFE9DF]" />
                  <div className="h-3 w-1/2 rounded bg-[#EFE9DF]" />
                  <div className="h-8 w-full rounded-xl bg-[#F6F3EE]" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <BentoReveal
            index={2}
            className="p-8 rounded-[24px] bg-[#FCFBF8] border border-[#B83B2A]/25 text-center space-y-3"
          >
            <AlertCircle className="w-6 h-6 text-[#B83B2A] mx-auto" strokeWidth={1.6} />
            <p className="text-sm text-[#B83B2A]">{error}</p>
            <button
              type="button"
              onClick={fetchOrders}
              className="h-9 px-4 text-xs font-medium bg-[#F6F3EE] hover:bg-[#EFE9DF] text-[#231F1E] rounded-full border border-[#231F1E]/12 transition-colors cursor-pointer"
            >
              Thử lại
            </button>
          </BentoReveal>
        ) : filteredOrders.length === 0 ? (
          <BentoReveal
            index={2}
            className="py-20 rounded-[24px] bg-[#FCFBF8] border border-[#231F1E]/10 text-center space-y-4 p-8"
          >
            <Box className="w-9 h-9 text-[#7B7266] mx-auto" strokeWidth={1.5} />
            <div className="space-y-1">
              <h3 className="font-medium text-base text-[#231F1E]">
                Chưa có đơn hàng nào trong mục này
              </h3>
              <p className="text-xs text-[#5E554A] max-w-sm mx-auto">
                Tạo mô hình 3D từ ảnh chụp trong Studio và đặt in để theo dõi trực quan tại đây
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/create')}
              className="h-9 px-4 rounded-full bg-[#B83B2A] hover:bg-[#9E2F20] text-[#FDFBF7] font-medium text-xs transition-colors cursor-pointer"
            >
              Bắt đầu tạo mô hình
            </button>
          </BentoReveal>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredOrders.map((order, idx) => {
              const v2 = v2DetailsMap[order.id];
              const pStatus = v2?.orderPaymentStatus || (order.status === 'Created' ? 'Unpaid' : 'Paid');
              const fStatus = v2?.fulfillmentStatus || order.status;

              const paymentBadge = getPaymentBadge(pStatus);
              const fulfillmentBadge = getFulfillmentBadge(fStatus);
              const PaymentIcon = paymentBadge.icon;
              const FulfillmentIcon = fulfillmentBadge.icon;

              const currentStep = getStepperCurrentStep(pStatus, fStatus);
              const progressPct = currentStep === -1 ? 0 : Math.round((currentStep / 6) * 100);
              const isUnpaid = pStatus.toLowerCase() === 'unpaid' && fStatus !== 'Cancelled';

              const task = getOrderGenerationTask(order);
              const thumbUrl = task?.id ? thumbnailMap[task.id] : null;
              const has3DModel = Boolean(task?.id || order.generationTaskId);
              const modelTitle = task?.modelName || `Mẫu in 3D · ${order.material}`;

              const heightLabel =
                order.dimensions?.heightMm > 0
                  ? `${Math.round(order.dimensions.heightMm)} mm`
                  : v2?.heightMmSnapshot
                    ? `${Math.round(v2.heightMmSnapshot)} mm`
                    : 'Chuẩn bản duyệt';

              return (
                <BentoScrollReveal key={order.id} index={idx % 6} className="h-full">
                  <article
                    role="button"
                    tabIndex={0}
                    onClick={() => handleOpenOrderDetail(order)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleOpenOrderDetail(order);
                      }
                    }}
                    className="group h-full rounded-[24px] bg-[#FCFBF8] border border-[#231F1E]/8 hover:border-[#B83B2A]/40 hover:shadow-[0_16px_38px_rgba(24,22,20,0.08)] overflow-hidden flex flex-col cursor-pointer transition-[border-color,box-shadow,transform] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B83B2A]"
                  >
                    {/* Top Model Visual Thumbnail Stage */}
                    <div className="relative aspect-[16/10] w-full bg-[#ECE5DB] overflow-hidden border-b border-[#231F1E]/8">
                      {thumbUrl ? (
                        <img
                          src={thumbUrl}
                          alt={modelTitle}
                          loading="lazy"
                          className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-[#23201E] via-[#1C1A18] to-[#2B2623] flex flex-col items-center justify-center gap-2 p-4 relative overflow-hidden">
                          <div
                            className="pointer-events-none absolute inset-0 opacity-20"
                            style={{
                              backgroundImage:
                                'linear-gradient(to right, rgba(255,255,255,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.12) 1px, transparent 1px)',
                              backgroundSize: '22px 22px',
                            }}
                          />
                          <div className="relative z-10 w-11 h-11 rounded-2xl bg-white/8 border border-white/15 flex items-center justify-center text-[#E8DFD4]">
                            <Box className="w-5 h-5" strokeWidth={1.6} />
                          </div>
                          <span className="relative z-10 font-mono text-[11px] text-[#C8BEB2] tracking-tight">
                            {has3DModel ? 'Nhấn để xem mô hình 3D' : `${order.material} · ${heightLabel}`}
                          </span>
                        </div>
                      )}

                      {/* Subtle top scrim for floating pills */}
                      <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/35 to-transparent" />

                      {/* Fulfillment Status Pill */}
                      <span
                        className={`absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold backdrop-blur-md shadow-xs ${fulfillmentBadge.color}`}
                      >
                        <FulfillmentIcon className="w-3 h-3 shrink-0" strokeWidth={1.8} />
                        <span>{fulfillmentBadge.label}</span>
                      </span>

                      {/* 3D Preview Cue Pill */}
                      {has3DModel && (
                        <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#181615]/80 text-[#FCFBF8] border border-white/15 text-[10.5px] font-medium backdrop-blur-md">
                          <Box className="w-3 h-3 text-[#E05A47]" strokeWidth={1.8} />
                          <span>3D</span>
                        </span>
                      )}

                      {/* Progress Bar along bottom edge of preview */}
                      <div className="absolute inset-x-0 bottom-0 h-1 bg-black/20">
                        <div
                          className={`h-full transition-all duration-500 ${
                            currentStep === -1
                              ? 'bg-[#7B7266]/60'
                              : currentStep === 6
                                ? 'bg-[#2F5D46]'
                                : 'bg-[#B83B2A]'
                          }`}
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>

                    {/* Card Content */}
                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-3">
                        {/* Title + Order Code */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-[#7B7266]">
                            <span className="font-semibold text-[#5E554A]">#{order.orderCode}</span>
                            <span>{formatDateTime(order.createdAtUtc)}</span>
                          </div>
                          <h3 className="text-[15px] font-semibold text-[#181615] group-hover:text-[#B83B2A] transition-colors line-clamp-1">
                            {modelTitle}
                          </h3>
                        </div>

                        {/* Compact Spec Pills */}
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono tabular-nums">
                          <span className="px-2.5 py-1 rounded-lg bg-[#F6F3EE] border border-[#231F1E]/8 text-[#231F1E] font-medium">
                            {order.material}
                          </span>
                          <span className="px-2.5 py-1 rounded-lg bg-[#F6F3EE] border border-[#231F1E]/8 text-[#5E554A]">
                            {heightLabel}
                          </span>
                          <span className="px-2.5 py-1 rounded-lg bg-[#F6F3EE] border border-[#231F1E]/8 text-[#5E554A]">
                            SL ×{order.quantity}
                          </span>
                          {currentStep > 0 && (
                            <span className="ml-auto text-[#7B7266]">
                              Bước {currentStep}/6
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Footer: Payment Status, Total Price & Quick Action */}
                      <div className="pt-3.5 border-t border-[#231F1E]/8 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-medium ${paymentBadge.color}`}
                          >
                            <PaymentIcon className="w-3 h-3 shrink-0" strokeWidth={1.8} />
                            <span>{paymentBadge.label}</span>
                          </span>

                          <span className="font-mono tabular-nums text-[15px] font-bold text-[#181615]">
                            {formatVnd(order.totalVnd)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5E554A] group-hover:text-[#B83B2A] transition-colors">
                            <Eye className="w-3.5 h-3.5" strokeWidth={1.7} />
                            <span>Xem chi tiết &amp; mẫu 3D</span>
                          </span>

                          {isUnpaid ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(`/orders/${order.id}/checkout-return`);
                              }}
                              className="h-8 px-3 rounded-full bg-[#B83B2A] hover:bg-[#9E2F20] text-[#FCFBF8] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <span>Thanh toán</span>
                              <ArrowRight className="w-3 h-3" strokeWidth={2} />
                            </button>
                          ) : (
                            <ArrowRight
                              className="w-4 h-4 text-[#7B7266] group-hover:text-[#B83B2A] group-hover:translate-x-0.5 transition-all"
                              strokeWidth={1.7}
                            />
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                </BentoScrollReveal>
              );
            })}
          </div>
        )}
      </div>

      {/* Order Detail Modal with Interactive 3D Model Preview & Live Timeline */}
      <AnimatePresence>
        {selectedModalData && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setSelectedOrderId(null)}
            className="fixed inset-0 z-[105] flex items-center justify-center p-3 sm:p-6 bg-[#181615]/60 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label={`Chi tiết đơn hàng #${selectedModalData.order.orderCode}`}
              className="relative w-full max-w-5xl max-h-[90vh] rounded-[28px] bg-[#FCFBF8] border border-[#231F1E]/12 shadow-[0_24px_70px_rgba(24,22,20,0.28)] overflow-hidden flex flex-col"
            >
              {/* Modal Top Bar */}
              <div className="px-6 py-4 bg-[#FDFBF7] border-b border-[#231F1E]/8 flex items-center justify-between gap-4 shrink-0">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#B83B2A] px-2.5 py-0.5 rounded-full bg-[#FBEAE7]">
                      #{selectedModalData.order.orderCode}
                    </span>
                    {selectedModalData.v2?.quoteId && (
                      <span className="font-mono text-[11px] text-[#7B7266] px-2 py-0.5 rounded-full bg-[#F6F3EE] border border-[#231F1E]/8">
                        BG-{selectedModalData.v2.quoteId.slice(0, 8)}
                      </span>
                    )}
                    <span className="text-xs font-mono tabular-nums text-[#7B7266]">
                      {formatDateTime(selectedModalData.order.createdAtUtc)}
                    </span>
                  </div>
                  <h2 className="text-lg font-semibold text-[#181615] truncate mt-1">
                    {selectedModalData.displayModelName}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedOrderId(null)}
                  className="w-9 h-9 rounded-full bg-[#F6F3EE] hover:bg-[#EFE9DF] border border-[#231F1E]/10 flex items-center justify-center text-[#5E554A] hover:text-[#181615] transition-colors cursor-pointer shrink-0"
                  aria-label="Đóng chi tiết đơn hàng"
                >
                  <X className="w-4 h-4" strokeWidth={1.8} />
                </button>
              </div>

              {/* Modal Body: 2-Column Split */}
              <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
                {/* Left Column: 3D Model Viewer / 2D Original Image + Model Specs */}
                <div className="lg:col-span-5 p-5 sm:p-6 bg-[#F6F3EE]/70 border-b lg:border-b-0 lg:border-r border-[#231F1E]/8 flex flex-col gap-4">
                  {/* View Mode Switcher */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#181615]">Mẫu yêu cầu in</span>
                    <div className="inline-flex p-0.5 rounded-full bg-[#EFE9DF] border border-[#231F1E]/8">
                      <button
                        type="button"
                        onClick={() => setPreviewMode('3d')}
                        className={`h-7 px-3 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                          previewMode === '3d'
                            ? 'bg-[#181615] text-[#FCFBF8] shadow-xs'
                            : 'text-[#5E554A] hover:text-[#181615]'
                        }`}
                      >
                        <Box className="w-3 h-3" strokeWidth={1.8} />
                        <span>Mô hình 3D</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewMode('image')}
                        className={`h-7 px-3 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                          previewMode === 'image'
                            ? 'bg-[#181615] text-[#FCFBF8] shadow-xs'
                            : 'text-[#5E554A] hover:text-[#181615]'
                        }`}
                      >
                        <ImageIcon className="w-3 h-3" strokeWidth={1.8} />
                        <span>Ảnh gốc</span>
                      </button>
                    </div>
                  </div>

                  {/* Interactive 3D Stage or 2D Source Image */}
                  <div className="w-full aspect-square max-h-[360px]">
                    {previewMode === '3d' ? (
                      <OrderModelPreview3D
                        modelUrl={modalGlbUrl}
                        loading={isLoadingModalGlb}
                        modelName={selectedModalData.displayModelName}
                      />
                    ) : (
                      <div className="w-full h-full rounded-2xl overflow-hidden bg-[#ECE5DB] border border-[#231F1E]/10 flex items-center justify-center">
                        {selectedModalData.thumbUrl ? (
                          <img
                            src={selectedModalData.thumbUrl}
                            alt={selectedModalData.displayModelName}
                            className="w-full h-full object-contain bg-[#181716]"
                          />
                        ) : (
                          <div className="text-center p-6 space-y-2 text-[#7B7266]">
                            <ImageIcon className="w-8 h-8 mx-auto opacity-50" strokeWidth={1.5} />
                            <p className="text-xs">Đơn hàng này không có ảnh nguồn 2D đính kèm</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Print Specs Card */}
                  <div className="rounded-2xl bg-[#FCFBF8] border border-[#231F1E]/8 p-4 space-y-2 text-xs">
                    <h4 className="text-xs font-semibold text-[#181615] flex items-center gap-1.5 pb-1.5 border-b border-[#231F1E]/8">
                      <Box className="w-3.5 h-3.5 text-[#B83B2A]" strokeWidth={1.8} />
                      <span>Thông số mẫu in</span>
                    </h4>
                    <div className="flex justify-between gap-2">
                      <span className="text-[#7B7266]">Vật liệu</span>
                      <span className="font-mono font-semibold text-[#181615]">
                        {selectedModalData.order.material}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[#7B7266]">Kích thước</span>
                      <span className="font-mono tabular-nums text-[#181615]">
                        {selectedModalData.hasValidDimensions
                          ? `${selectedModalData.order.dimensions?.widthMm ?? 0} × ${selectedModalData.order.dimensions?.depthMm ?? 0} × ${selectedModalData.order.dimensions?.heightMm ?? 0} mm`
                          : 'Theo bản duyệt'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[#7B7266]">Số lượng</span>
                      <span className="font-mono tabular-nums font-semibold text-[#181615]">
                        {selectedModalData.order.quantity} sản phẩm
                      </span>
                    </div>
                    {selectedModalData.v2?.items && selectedModalData.v2.items.length > 0 && (
                      <div className="pt-2 border-t border-[#231F1E]/8 text-[11px] text-[#7B7266] space-y-1">
                        {selectedModalData.v2.items.map((item, idx) => (
                          <div key={idx} className="flex justify-between">
                            <span>Phiên bản #{item.lineNumber}</span>
                            <span className="font-mono text-[#181615] tabular-nums">
                              {item.heightMm} mm · {item.materialSnapshot}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Column: Statuses, Stepper, Shipping, Cost & Timeline */}
                <div className="lg:col-span-7 p-5 sm:p-6 space-y-5">
                  {/* Status Pills */}
                  <div className="flex flex-wrap items-center gap-2">
                    {(() => {
                      const PayIcon = selectedModalData.paymentBadge.icon;
                      const FulIcon = selectedModalData.fulfillmentBadge.icon;
                      return (
                        <>
                          <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-semibold ${selectedModalData.paymentBadge.color}`}
                          >
                            <PayIcon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.7} />
                            <span>{selectedModalData.paymentBadge.label}</span>
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-semibold ${selectedModalData.fulfillmentBadge.color}`}
                          >
                            <FulIcon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.7} />
                            <span>{selectedModalData.fulfillmentBadge.label}</span>
                          </span>
                        </>
                      );
                    })()}
                    {(selectedModalData.order.trackingNumber || selectedModalData.timeline?.trackingNumber) && (
                      <span className="px-3 py-1 rounded-full bg-[#F6F3EE] border border-[#231F1E]/10 text-[#181615] text-xs font-mono tabular-nums inline-flex items-center gap-1.5">
                        <Truck className="w-3.5 h-3.5 text-[#5E554A]" strokeWidth={1.7} />
                        <span>
                          {selectedModalData.order.trackingNumber || selectedModalData.timeline?.trackingNumber}
                        </span>
                      </span>
                    )}
                  </div>

                  {/* 6-Step Progress */}
                  <div className="rounded-2xl bg-[#F6F3EE] p-4 border border-[#231F1E]/8 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#181615]">Tiến trình xử lý đơn hàng</span>
                      {selectedModalData.currentStep === -1 ? (
                        <span className="font-semibold text-[#B83B2A]">Đã hủy</span>
                      ) : (
                        <span className="font-mono text-[#7B7266] tabular-nums">
                          Bước {selectedModalData.currentStep}/6
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {STEPPER_STAGES.map((st) => {
                        const isCancelled = selectedModalData.currentStep === -1;
                        const isCompleted =
                          !isCancelled &&
                          (selectedModalData.currentStep > st.step ||
                            (selectedModalData.currentStep === 6 && st.step === 6));
                        const isCurrent =
                          !isCancelled && !isCompleted && selectedModalData.currentStep === st.step;

                        let stageClass = 'border-[#231F1E]/8 bg-[#FCFBF8] text-[#7B7266]';
                        if (isCancelled) {
                          stageClass = 'border-[#231F1E]/6 bg-[#EFE9DF]/60 text-[#7B7266]/60';
                        } else if (isCompleted) {
                          stageClass = 'border-[#2F5D46]/20 bg-[#E6F2E8]/70 text-[#2F5D46]';
                        } else if (isCurrent) {
                          stageClass = 'border-[#B83B2A]/40 bg-[#FBEAE7] text-[#B83B2A] font-semibold';
                        }

                        return (
                          <div
                            key={st.step}
                            className={`p-2.5 rounded-xl border flex items-center gap-2 text-xs ${stageClass}`}
                          >
                            {isCompleted ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#2F5D46] shrink-0" strokeWidth={1.8} />
                            ) : isCurrent ? (
                              <span className="w-2 h-2 rounded-full bg-[#B83B2A] shrink-0" />
                            ) : (
                              <span className="w-2 h-2 rounded-full bg-[#231F1E]/18 shrink-0" />
                            )}
                            <span className="truncate">{st.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Address + Payment Summary Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="rounded-2xl bg-[#F6F3EE] p-4 border border-[#231F1E]/8 space-y-2 text-xs">
                      <h4 className="font-semibold text-[#181615] flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#7B7266]" strokeWidth={1.7} />
                        <span>Địa chỉ nhận hàng</span>
                      </h4>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-medium text-[#181615]">
                        <span>{selectedModalData.order.receiverName}</span>
                        <span className="text-[#7B7266]">·</span>
                        <span className="font-mono tabular-nums text-[#5E554A]">
                          {selectedModalData.order.receiverPhone}
                        </span>
                      </div>
                      <p className="text-[#5E554A] leading-relaxed">
                        {selectedModalData.order.streetAddress}, {selectedModalData.order.district},{' '}
                        {selectedModalData.order.city}
                      </p>
                      {selectedModalData.order.customerNote && (
                        <p className="text-[11px] text-[#7B7266] pt-2 border-t border-[#231F1E]/8">
                          Ghi chú: {selectedModalData.order.customerNote}
                        </p>
                      )}
                    </div>

                    <div className="rounded-2xl bg-[#F6F3EE] p-4 border border-[#231F1E]/8 space-y-2 text-xs">
                      <h4 className="font-semibold text-[#181615] flex items-center gap-1.5">
                        <Receipt className="w-3.5 h-3.5 text-[#7B7266]" strokeWidth={1.7} />
                        <span>Chi phí thanh toán</span>
                      </h4>
                      <div className="flex justify-between">
                        <span className="text-[#7B7266]">Đơn giá in</span>
                        <span className="font-mono tabular-nums text-[#181615]">
                          {formatVnd(selectedModalData.order.unitPriceVnd)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#7B7266]">Phí giao hàng</span>
                        <span className="font-mono tabular-nums text-[#2F5D46]">
                          {selectedModalData.order.shippingFeeVnd === 0
                            ? 'Miễn phí'
                            : formatVnd(selectedModalData.order.shippingFeeVnd)}
                        </span>
                      </div>
                      <div className="flex justify-between items-baseline pt-2 border-t border-[#231F1E]/8">
                        <span className="font-semibold text-[#181615]">Tổng cộng</span>
                        <span className="font-mono tabular-nums text-base font-bold text-[#181615]">
                          {formatVnd(selectedModalData.order.totalVnd)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Auto-loaded Workshop & Shipping Timeline */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold text-[#181615] flex items-center gap-1.5">
                        <Printer className="w-3.5 h-3.5 text-[#5E554A]" strokeWidth={1.7} />
                        <span>Nhật ký xưởng &amp; vận chuyển</span>
                      </h4>
                      {selectedModalData.isLoadingTimeline && (
                        <span className="inline-flex items-center gap-1.5 text-[11px] text-[#7B7266]">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.7} />
                          <span>Đang tải...</span>
                        </span>
                      )}
                    </div>

                    {selectedModalData.timeline ? (
                      <div className="space-y-3 text-xs">
                        {selectedModalData.timeline.assignments?.[0] && (
                          <div className="p-4 rounded-2xl bg-[#F6F3EE] border border-[#231F1E]/8 space-y-2">
                            <div className="flex items-center justify-between font-medium text-[#181615]">
                              <span>Xưởng tiếp nhận</span>
                              <span className="font-mono">
                                {selectedModalData.timeline.assignments[0].labName ||
                                  selectedModalData.timeline.assignments[0].partnerLabName ||
                                  'The Boys Smart 3D Hub'}
                              </span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-[#5E554A] pt-1">
                              <div>
                                <span className="text-[#7B7266]">Trạng thái: </span>
                                <span className="font-medium text-[#181615]">
                                  {selectedModalData.timeline.assignments[0].status}
                                </span>
                              </div>
                              <div>
                                <span className="text-[#7B7266]">Ngày giao việc: </span>
                                <span className="font-mono tabular-nums text-[#181615]">
                                  {formatDateTime(
                                    selectedModalData.timeline.assignments[0].assignedAtUtc ||
                                      selectedModalData.timeline.assignments[0].createdAtUtc,
                                  )}
                                </span>
                              </div>
                              <div>
                                <span className="text-[#7B7266]">Hạn giao: </span>
                                <span className="font-mono tabular-nums text-[#181615]">
                                  {formatDateTime(selectedModalData.timeline.assignments[0].dueAtUtc)}
                                </span>
                              </div>
                            </div>
                          </div>
                        )}

                        {selectedModalData.timeline.assignments?.[0]?.productionRuns &&
                          selectedModalData.timeline.assignments[0].productionRuns.length > 0 && (
                            <div className="p-4 rounded-2xl bg-[#F6F3EE] border border-[#231F1E]/8 space-y-2">
                              <span className="font-semibold text-[#181615]">Nhật ký các đợt in</span>
                              <div className="space-y-2 pt-1">
                                {selectedModalData.timeline.assignments[0].productionRuns.map((run) => (
                                  <div
                                    key={run.id}
                                    className="p-3 rounded-xl bg-[#FCFBF8] border border-[#231F1E]/8 space-y-1"
                                  >
                                    <div className="flex justify-between items-center">
                                      <span className="font-medium text-[#181615]">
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

                        {selectedModalData.timeline.shipments &&
                          selectedModalData.timeline.shipments.length > 0 && (
                            <div className="p-4 rounded-2xl bg-[#F6F3EE] border border-[#231F1E]/8 space-y-2">
                              <span className="font-semibold text-[#181615]">Hành trình vận chuyển</span>
                              {selectedModalData.timeline.shipments.map((ship) => (
                                <div key={ship.id} className="space-y-2 pt-1">
                                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#FCFBF8] border border-[#231F1E]/8">
                                    <span>
                                      Đơn vị:{' '}
                                      <strong className="font-medium text-[#181615]">{ship.carrier}</strong>
                                    </span>
                                    <span className="font-mono tabular-nums font-medium text-[#181615]">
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
                                            <span className="font-medium text-[#181615]">{ev.status}</span>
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

                        {selectedModalData.timeline.defectReports &&
                          selectedModalData.timeline.defectReports.length > 0 && (
                            <div className="p-4 rounded-2xl bg-[#FBEAE7] border border-[#B83B2A]/20 space-y-2">
                              <span className="font-semibold text-[#B83B2A]">Hồ sơ khiếu nại bảo hành</span>
                              {selectedModalData.timeline.defectReports.map((def) => (
                                <div
                                  key={def.id}
                                  className="p-3 rounded-xl bg-[#FCFBF8] border border-[#231F1E]/8 space-y-1"
                                >
                                  <div className="flex justify-between">
                                    <span className="font-medium text-[#B83B2A]">{def.status}</span>
                                    <span className="font-mono tabular-nums text-[#7B7266]">
                                      {formatDateTime(def.createdAtUtc)}
                                    </span>
                                  </div>
                                  <p className="text-[#181615]">Lý do: {def.reason}</p>
                                  {def.resolutionNote && (
                                    <p className="text-[#2F5D46]">Phản hồi: {def.resolutionNote}</p>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                      </div>
                    ) : !selectedModalData.isLoadingTimeline ? (
                      <div className="p-4 rounded-2xl bg-[#F6F3EE] border border-[#231F1E]/8 text-xs text-[#7B7266]">
                        Chưa có cập nhật bổ sung từ xưởng sản xuất cho đơn này.
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>

              {/* Modal Sticky Footer Actions */}
              <div className="px-6 py-4 bg-[#FDFBF7] border-t border-[#231F1E]/8 flex flex-wrap items-center justify-between gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedOrderId(null)}
                  className="h-9 px-4 rounded-full bg-[#F6F3EE] hover:bg-[#EFE9DF] border border-[#231F1E]/12 text-xs font-medium text-[#231F1E] transition-colors cursor-pointer"
                >
                  Đóng
                </button>

                <div className="flex flex-wrap items-center gap-2.5">
                  {selectedModalData.canDefect && (
                    <button
                      type="button"
                      onClick={() =>
                        setDefectTarget({
                          orderId: selectedModalData.order.id,
                          orderCode: selectedModalData.order.orderCode,
                          deliveredAtUtc:
                            selectedModalData.order.deliveredAtUtc ||
                            selectedModalData.timeline?.shipments?.[0]?.deliveredAtUtc,
                        })
                      }
                      className="h-9 px-3.5 rounded-full border border-[#B83B2A]/30 text-[#B83B2A] hover:bg-[#FBEAE7] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <ShieldAlert className="w-4 h-4" strokeWidth={1.6} />
                      <span>Khiếu nại sản phẩm lỗi</span>
                    </button>
                  )}

                  {selectedModalData.canCancel && (
                    <button
                      type="button"
                      onClick={() => handleOpenCancelModal(selectedModalData.order)}
                      className="h-9 px-3.5 rounded-full border border-[#231F1E]/12 text-[#5E554A] hover:text-[#B83B2A] hover:border-[#B83B2A]/35 hover:bg-[#FBEAE7] text-xs font-medium transition-colors cursor-pointer"
                    >
                      Hủy đơn hàng
                    </button>
                  )}

                  {selectedModalData.isUnpaid && (
                    <button
                      type="button"
                      onClick={() => navigate(`/orders/${selectedModalData.order.id}/checkout-return`)}
                      className="h-9 px-4 rounded-full bg-[#B83B2A] hover:bg-[#9E2F20] font-semibold text-xs text-[#FDFBF7] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <span>Thanh toán ngay</span>
                      <ArrowRight className="w-4 h-4" strokeWidth={1.8} />
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2-Phase Cancellation Modal */}
      {cancellationTarget && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-[#181615]/60 backdrop-blur-sm">
          <div className="relative w-full max-w-lg rounded-[24px] bg-[#FCFBF8] border border-[#231F1E]/10 text-[#231F1E] shadow-[0_20px_54px_rgba(24,22,20,0.22)] p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#231F1E]/8">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-[#B83B2A]" strokeWidth={1.7} />
                <h3 className="text-base font-semibold text-[#181615]">
                  Xác nhận hủy đơn #{cancellationTarget.order.orderCode}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCancellationTarget(null)}
                className="w-8 h-8 rounded-full text-[#7B7266] hover:text-[#181615] hover:bg-[#EFE9DF] flex items-center justify-center cursor-pointer transition-colors"
                aria-label="Đóng hộp thoại"
              >
                <X className="w-4 h-4" strokeWidth={1.7} />
              </button>
            </div>

            {(() => {
              const pStat = (cancellationTarget.v2?.orderPaymentStatus || 'Unpaid').toLowerCase();
              const fStat = cancellationTarget.v2?.fulfillmentStatus || cancellationTarget.order.status;
              const isDirect = pStat === 'unpaid' && fStat === 'PendingPayment';

              return (
                <div
                  className={`p-3.5 rounded-xl border text-xs leading-relaxed ${
                    isDirect
                      ? 'bg-[#F6F3EE] border-[#231F1E]/10 text-[#5E554A]'
                      : 'bg-[#F6F0E2] border-[#9A6318]/20 text-[#9A6318]'
                  }`}
                >
                  {isDirect ? (
                    <p>
                      Đơn hàng chưa thanh toán sẽ được hủy ngay lập tức sau khi bạn xác nhận.
                    </p>
                  ) : (
                    <p>
                      Đơn hàng đã thanh toán hoặc đang trong quy trình xưởng. Yêu cầu hủy sẽ được chuyển tới bộ phận vận hành để đối soát và hoàn tiền.
                    </p>
                  )}
                </div>
              );
            })()}

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#181615] block">
                Lý do hủy đơn <span className="text-[#B83B2A]">*</span>
              </label>
              <textarea
                rows={3}
                value={cancellationReason}
                onChange={(e) => setCancellationReason(e.target.value)}
                placeholder="Ví dụ: Muốn thay đổi chiều cao mẫu in hoặc đổi chất liệu Resin"
                className="w-full rounded-xl bg-[#F6F3EE] border border-[#231F1E]/12 focus:border-[#B83B2A] px-3.5 py-2.5 text-sm text-[#181615] placeholder:text-[#7B7266] outline-none resize-none transition-colors"
              />
              {cancellationError && (
                <p className="text-xs text-[#B83B2A] flex items-center gap-1.5 pt-0.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.7} />
                  <span>{cancellationError}</span>
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setCancellationTarget(null)}
                disabled={isCancelling}
                className="h-9 px-4 rounded-full bg-[#F6F3EE] hover:bg-[#EFE9DF] text-[#231F1E] border border-[#231F1E]/12 text-xs font-medium cursor-pointer transition-colors"
              >
                Quay lại
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                disabled={isCancelling}
                className="h-9 px-4 rounded-full bg-[#B83B2A] hover:bg-[#9E2F20] text-[#FDFBF7] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
              >
                {isCancelling ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.8} />
                    <span>Đang gửi</span>
                  </>
                ) : (
                  <span>Xác nhận hủy đơn</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Defect Report Modal */}
      {defectTarget && (
        <DefectReportModal
          isOpen={Boolean(defectTarget)}
          onClose={() => setDefectTarget(null)}
          orderId={defectTarget.orderId}
          orderCode={defectTarget.orderCode}
          deliveredAtUtc={defectTarget.deliveredAtUtc}
          onSuccess={() => {
            setDefectTarget(null);
            setActionNotice({
              type: 'success',
              message: `Đã gửi hồ sơ khiếu nại cho đơn hàng #${defectTarget.orderCode}. Bộ phận kỹ thuật sẽ phản hồi trong 24 giờ.`,
            });
            void fetchOrders();
          }}
        />
      )}
    </div>
  );
}
