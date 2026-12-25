import React, { useMemo, useState } from 'react';
import { useLocation, useParams, useNavigate } from 'react-router-dom';
import { RefreshCw, Search, X } from 'lucide-react';
import { usePagedQuery } from '../../../hooks/usePagedQuery';
import { adminOrderService, type OrderSummaryItem } from '../../../services/admin/adminOrderService';
import { BentoReveal } from '../../../components/bento/BentoPrimitives';
import { DataTable, type Column } from '../components/DataTable';
import { Pagination } from '../components/Pagination';
import { StatusBadge } from '../components/StatusBadge';
import { OrderDetailDrawer } from './OrderDetailDrawer';
import { CancelOrderModal } from './CancelOrderModal';
import {
  getFulfillmentStatusMeta,
  getPaymentStatusMeta,
  formatVND,
  formatDateTime,
} from './orderStatus';

const QUICK_FULFILLMENT_TABS = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'PendingPayment', label: 'Chờ thanh toán' },
  { key: 'AwaitingAssignment', label: 'Chờ gán xưởng' },
  { key: 'InProduction', label: 'Đang sản xuất' },
  { key: 'Shipped', label: 'Đang giao' },
  { key: 'Delivered', label: 'Đã giao' },
  { key: 'Cancelled', label: 'Đã hủy' },
];

export const OrdersPage: React.FC = () => {
  const { id: routeOrderId } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const portalBasePath = location.pathname.startsWith('/manager') ? '/manager' : '/admin';

  const [searchTerm, setSearchTerm] = useState('');
  const [fulfillmentFilter, setFulfillmentFilter] = useState('ALL');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [cancelTarget, setCancelTarget] = useState<{ id: string; code: string } | null>(null);

  const {
    data: rawOrders,
    loading,
    error,
    page,
    hasNextPage,
    hasPrevPage,
    nextPage,
    prevPage,
    refetch,
  } = usePagedQuery<OrderSummaryItem>({
    queryFn: (pageNumber, signal) => adminOrderService.getOrders(pageNumber, signal),
    pageSize: 20,
  });

  const filteredOrders = useMemo(() => {
    return rawOrders.filter((order) => {
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase().trim();
        const codeMatch = order.orderCode?.toLowerCase().includes(query);
        const nameMatch = order.receiverName?.toLowerCase().includes(query);
        const phoneMatch = order.receiverPhone?.toLowerCase().includes(query);
        if (!codeMatch && !nameMatch && !phoneMatch) return false;
      }

      if (fulfillmentFilter !== 'ALL') {
        const fStatus = order.fulfillmentStatus || order.status;
        if (fStatus?.toLowerCase() !== fulfillmentFilter.toLowerCase()) {
          return false;
        }
      }

      if (paymentFilter !== 'ALL') {
        const pStatus = order.orderPaymentStatus || 'Unpaid';
        if (pStatus.toLowerCase() !== paymentFilter.toLowerCase()) {
          return false;
        }
      }

      return true;
    });
  }, [rawOrders, searchTerm, fulfillmentFilter, paymentFilter]);

  const handleOpenDetail = (orderId: string) => {
    navigate(`${portalBasePath}/orders/${orderId}`);
  };

  const handleCloseDetail = () => {
    navigate(`${portalBasePath}/orders`);
  };

  const columns: Column<OrderSummaryItem>[] = [
    {
      key: 'orderCode',
      header: 'Mã đơn',
      render: (item) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleOpenDetail(item.id);
          }}
          className="font-mono font-semibold text-[var(--bento-accent)] hover:underline text-left cursor-pointer"
        >
          {item.orderCode}
        </button>
      ),
    },
    {
      key: 'customer',
      header: 'Khách hàng',
      render: (item) => (
        <div>
          <div className="font-semibold text-[var(--bento-ink)]">
            {item.receiverName || 'Khách vãng lai'}
          </div>
          <div className="font-mono text-[11px] text-[var(--bento-muted)]">
            {item.receiverPhone || '—'}
          </div>
        </div>
      ),
    },
    {
      key: 'fulfillment',
      header: 'Vận hành',
      render: (item) => {
        const status = item.fulfillmentStatus || item.status;
        const meta = getFulfillmentStatusMeta(status);
        return <StatusBadge label={meta.label} variant={meta.variant} />;
      },
    },
    {
      key: 'payment',
      header: 'Thanh toán',
      render: (item) => {
        const status = item.orderPaymentStatus || 'Unpaid';
        const meta = getPaymentStatusMeta(status);
        return <StatusBadge label={meta.label} variant={meta.variant} />;
      },
    },
    {
      key: 'total',
      header: 'Tổng tiền',
      className: 'text-right',
      headerClassName: 'text-right',
      render: (item) => (
        <span className="font-mono font-semibold text-[var(--bento-ink)] tabular-nums">
          {formatVND(item.totalVnd || item.subtotalVnd || 0)}
        </span>
      ),
    },
    {
      key: 'createdAt',
      header: 'Ngày tạo',
      render: (item) => (
        <span className="text-xs text-[var(--bento-muted)] tabular-nums">
          {formatDateTime(item.createdAtUtc)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Thao tác',
      className: 'text-center',
      headerClassName: 'text-center',
      render: (item) => {
        const fStatus = item.fulfillmentStatus || item.status;
        const canCancel = fStatus !== 'Cancelled' && fStatus !== 'Delivered';
        return (
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleOpenDetail(item.id);
              }}
              className="rounded-full border border-[var(--bento-border-strong)] bg-[var(--bento-surface-soft)] px-3 py-1 text-xs font-medium text-[var(--bento-ink)] hover:bg-[var(--bento-inset)] transition-colors cursor-pointer"
              title="Xem chi tiết đơn"
            >
              Chi tiết
            </button>
            {canCancel && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setCancelTarget({ id: item.id, code: item.orderCode });
                }}
                className="rounded-full bg-[var(--bento-rose-soft)] px-3 py-1 text-xs font-medium text-[var(--bento-accent)] hover:opacity-85 transition-opacity cursor-pointer"
                title="Hủy đơn hàng"
              >
                Hủy
              </button>
            )}
          </div>
        );
      },
    },
  ];

  const hasFilters = Boolean(searchTerm || fulfillmentFilter !== 'ALL' || paymentFilter !== 'ALL');

  return (
    <div className="space-y-5">
      {/* Haven Estates 2-Tier Bento Filter Card */}
      <BentoReveal index={0}>
        <div className="bento-card p-4 sm:p-5 space-y-3.5">
          {/* Tier 1: Segmented Status Tabs + Refresh */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar rounded-full bg-[var(--bento-inset)] p-1">
              {QUICK_FULFILLMENT_TABS.map((tab) => {
                const active = fulfillmentFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFulfillmentFilter(tab.key)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--bento-surface)] text-[var(--bento-ink)] font-semibold shadow-xs'
                        : 'text-[var(--bento-muted)] hover:text-[var(--bento-ink)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => refetch()}
              className="bento-solid-btn inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--bento-active-bg)] px-4 text-xs font-semibold text-[var(--bento-active-fg)] hover:opacity-90 transition-opacity cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Làm mới</span>
            </button>
          </div>

          {/* Tier 2: Search Input + Payment Filter + Summary */}
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between border-t border-[var(--bento-border)] pt-3.5">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-[var(--bento-muted)]" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm theo mã đơn (TB-...), tên khách, số điện thoại..."
                className="h-9 w-full rounded-full border border-[var(--bento-border-strong)] bg-[var(--bento-surface-soft)] pl-10 pr-8 text-xs text-[var(--bento-ink)] placeholder:text-[var(--bento-muted)] outline-none focus:border-[var(--bento-ink)] transition-colors"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2.5 top-2.5 text-[var(--bento-muted)] hover:text-[var(--bento-ink)] cursor-pointer"
                  aria-label="Xóa từ khóa"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={paymentFilter}
                onChange={(e) => setPaymentFilter(e.target.value)}
                className="h-9 rounded-full border border-[var(--bento-border-strong)] bg-[var(--bento-surface-soft)] px-3.5 text-xs font-medium text-[var(--bento-ink)] outline-none cursor-pointer"
              >
                <option value="ALL">Thanh toán: Tất cả</option>
                <option value="Unpaid">Chưa thanh toán</option>
                <option value="Paid">Đã thanh toán</option>
                <option value="Refunding">Đang hoàn tiền</option>
                <option value="Refunded">Đã hoàn tiền</option>
              </select>

              {hasFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    setFulfillmentFilter('ALL');
                    setPaymentFilter('ALL');
                  }}
                  className="h-9 rounded-full px-3 text-xs font-medium text-[var(--bento-accent)] hover:bg-[var(--bento-rose-soft)] transition-colors cursor-pointer"
                >
                  Xóa bộ lọc
                </button>
              )}

              <span className="ml-1 text-xs text-[var(--bento-muted)] font-mono tabular-nums">
                <strong className="text-[var(--bento-ink)]">{filteredOrders.length}</strong> đơn trên trang {page}
              </span>
            </div>
          </div>
        </div>
      </BentoReveal>

      {/* Main Bento Table */}
      <BentoReveal index={1}>
        <DataTable<OrderSummaryItem>
          columns={columns}
          data={filteredOrders}
          loading={loading}
          error={error}
          keyExtractor={(item) => item.id}
          onRowClick={(item) => handleOpenDetail(item.id)}
          emptyTitle="Không có đơn hàng nào"
          emptyDescription="Không tìm thấy đơn hàng nào phù hợp với bộ lọc."
        />
      </BentoReveal>

      {/* Pagination */}
      <BentoReveal index={2}>
        <Pagination
          page={page}
          hasNextPage={hasNextPage}
          hasPrevPage={hasPrevPage}
          onPrev={prevPage}
          onNext={nextPage}
          pageSize={20}
          totalItemsOnPage={filteredOrders.length}
          disabled={loading}
        />
      </BentoReveal>

      {/* Order Detail Drawer */}
      <OrderDetailDrawer
        orderId={routeOrderId || null}
        onClose={handleCloseDetail}
        onOrderUpdated={refetch}
      />

      {/* Cancel Order Modal */}
      <CancelOrderModal
        isOpen={Boolean(cancelTarget)}
        orderId={cancelTarget?.id || null}
        orderCode={cancelTarget?.code}
        onClose={() => setCancelTarget(null)}
        onSuccess={() => {
          setCancelTarget(null);
          refetch();
        }}
      />
    </div>
  );
};

export default OrdersPage;
