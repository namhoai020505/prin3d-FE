import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useParams, useNavigate } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { usePagedQuery } from '../../../hooks/usePagedQuery';
import { adminReviewService, type GenerationTaskItem } from '../../../services/admin/adminReviewService';
import { BentoReveal } from '../../../components/bento/BentoPrimitives';
import { ReviewWorkspace } from './ReviewWorkspace';
import { Pagination } from '../components/Pagination';
import { StatusBadge } from '../components/StatusBadge';
import { formatDateTime } from '../orders/orderStatus';

export const ReviewsPage: React.FC = () => {
  const { generationId: routeGenId } = useParams<{ generationId?: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const portalBasePath = location.pathname.startsWith('/manager') ? '/manager' : '/admin';

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [fetchedTask, setFetchedTask] = useState<GenerationTaskItem | null>(null);
  const [failedFetchId, setFailedFetchId] = useState<string | null>(null);

  const {
    data: rawTasks,
    loading: listLoading,
    error,
    page,
    hasNextPage,
    hasPrevPage,
    nextPage,
    prevPage,
    refetch,
  } = usePagedQuery<GenerationTaskItem>({
    queryFn: (pageNumber, signal) => adminReviewService.getGenerations(pageNumber, signal),
    pageSize: 20,
  });

  const filteredTasks = useMemo(() => {
    if (statusFilter === 'ALL') return rawTasks;
    return rawTasks.filter((t) => t.status?.toLowerCase() === statusFilter.toLowerCase());
  }, [rawTasks, statusFilter]);

  const matchedInList = useMemo(
    () => (routeGenId ? rawTasks.find((t) => t.id.toLowerCase() === routeGenId.toLowerCase()) ?? null : null),
    [routeGenId, rawTasks]
  );

  const fetchedMatchesRoute = Boolean(
    routeGenId && fetchedTask && fetchedTask.id.toLowerCase() === routeGenId.toLowerCase()
  );

  const selectedTask = routeGenId
    ? fetchedMatchesRoute
      ? fetchedTask
      : matchedInList
    : (fetchedTask ?? rawTasks[0] ?? null);

  const detailLoading = Boolean(
    routeGenId && !matchedInList && !fetchedMatchesRoute && failedFetchId !== routeGenId
  );

  useEffect(() => {
    if (!routeGenId || matchedInList || fetchedMatchesRoute) return;

    const abortController = new AbortController();
    adminReviewService
      .getGenerationById(routeGenId, abortController.signal)
      .then((data) => {
        setFetchedTask(data);
        setFailedFetchId(null);
      })
      .catch((err) => {
        if (err.name === 'CanceledError' || err.name === 'AbortError') return;
        console.error('Failed to fetch generation by id:', err);
        setFailedFetchId(routeGenId);
      });

    return () => {
      abortController.abort();
    };
  }, [routeGenId, matchedInList, fetchedMatchesRoute]);

  const handleSelectTask = (task: GenerationTaskItem) => {
    setFetchedTask(task);
    setFailedFetchId(null);
    navigate(`${portalBasePath}/reviews/${task.id}`);
  };

  const handleReviewSuccess = () => {
    refetch();
    if (selectedTask) {
      adminReviewService.getGenerationById(selectedTask.id).then((fresh) => {
        setFetchedTask(fresh);
      });
    }
  };

  const getTaskStatusBadge = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'succeeded':
        return <StatusBadge label="Hoàn tất" variant="success" />;
      case 'processing':
        return <StatusBadge label="Đang tạo 3D" variant="warning" />;
      case 'needsattention':
        return <StatusBadge label="Cần xử lý" variant="warning" />;
      case 'failed':
        return <StatusBadge label="Thất bại" variant="danger" />;
      default:
        return <StatusBadge label={status || 'Chờ xử lý'} variant="neutral" />;
    }
  };

  const getReviewStatusBadge = (task: GenerationTaskItem) => {
    const decision = task.latestPrintReview?.decision || task.reviewStatus;
    if (decision?.toLowerCase() === 'approved') {
      return <StatusBadge label="Đã duyệt" variant="success" />;
    }
    if (decision?.toLowerCase() === 'rejected') {
      return <StatusBadge label="Từ chối" variant="danger" />;
    }
    return <StatusBadge label="Chờ duyệt" variant="neutral" />;
  };

  return (
    <div className="space-y-5">
      {/* Haven Estates Filter Pill Bar */}
      <BentoReveal index={0}>
        <div className="bento-card flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar rounded-full bg-[var(--bento-inset)] p-1 text-xs">
            {[
              { key: 'ALL', label: 'Tất cả' },
              { key: 'Succeeded', label: 'Hoàn tất' },
              { key: 'Processing', label: 'Đang tạo' },
              { key: 'NeedsAttention', label: 'Cần chú ý' },
              { key: 'Failed', label: 'Lỗi' },
            ].map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`rounded-full px-3.5 py-1.5 font-medium whitespace-nowrap transition-colors cursor-pointer ${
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

          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-[var(--bento-muted)] tabular-nums">
              <strong className="text-[var(--bento-ink)]">{filteredTasks.length}</strong> mẫu 3D
            </span>
            <button
              type="button"
              onClick={() => refetch()}
              className="bento-solid-btn inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--bento-active-bg)] px-4 text-xs font-semibold text-[var(--bento-active-fg)] hover:opacity-90 transition-opacity cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${listLoading ? 'animate-spin' : ''}`} />
              <span>Làm mới</span>
            </button>
          </div>
        </div>
      </BentoReveal>

      {/* Master–Detail Bento Layout */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Left Column: Master Task Queue */}
        <BentoReveal index={1} className="space-y-3 lg:col-span-5">
          {listLoading && (
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="bento-card h-24 animate-pulse" />
              ))}
            </div>
          )}

          {error && !listLoading && (
            <div className="bento-card border-[var(--bento-accent)]/30 bg-[var(--bento-rose-soft)] p-5 text-center text-xs text-[var(--bento-accent)]">
              {error}
            </div>
          )}

          {!listLoading && !error && filteredTasks.length === 0 && (
            <div className="bento-card p-8 text-center text-xs text-[var(--bento-muted)]">
              Không có tác vụ nào thuộc bộ lọc này.
            </div>
          )}

          {!listLoading &&
            filteredTasks.map((task) => {
              const isSelected = selectedTask?.id.toLowerCase() === task.id.toLowerCase();
              return (
                <div
                  key={task.id}
                  onClick={() => handleSelectTask(task)}
                  className={`bento-card bento-card-interactive p-4 cursor-pointer transition-all ${
                    isSelected
                      ? 'ring-2 ring-[var(--bento-ink)]'
                      : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h4 className="truncate text-[13px] font-bold text-[var(--bento-ink)]">
                          {task.modelName || 'Mô hình không tên'}
                        </h4>
                        {getReviewStatusBadge(task)}
                      </div>
                      <p className="mt-1 truncate font-mono text-[11px] text-[var(--bento-muted)]">
                        ID: {task.id}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      {getTaskStatusBadge(task.status)}
                      <span className="mt-1 block text-[10.5px] text-[var(--bento-muted)] tabular-nums">
                        {formatDateTime(task.createdAtUtc)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-[var(--bento-border)] pt-2.5 text-[11px] text-[var(--bento-muted)]">
                    <span>
                      Cao:{' '}
                      <strong className="font-mono text-[var(--bento-ink)]">
                        {task.requestedHeightMm} mm
                      </strong>
                    </span>
                    <span>
                      Lưới:{' '}
                      <strong
                        style={{
                          color: task.isWatertight
                            ? 'var(--bento-pine)'
                            : 'var(--bento-accent)',
                        }}
                      >
                        {task.isWatertight ? 'Kín nước' : 'Hở lưới'}
                      </strong>
                    </span>
                    <span>
                      In:{' '}
                      <strong
                        style={{
                          color:
                            task.printability?.status === 'healthy'
                              ? 'var(--bento-pine)'
                              : 'var(--bento-ink-secondary)',
                        }}
                      >
                        {task.printability?.status || 'Chưa đo'}
                      </strong>
                    </span>
                  </div>
                </div>
              );
            })}

          <Pagination
            page={page}
            hasNextPage={hasNextPage}
            hasPrevPage={hasPrevPage}
            onPrev={prevPage}
            onNext={nextPage}
            pageSize={20}
            totalItemsOnPage={filteredTasks.length}
            disabled={listLoading}
          />
        </BentoReveal>

        {/* Right Column: Detail 3D Inspection & Approval Workspace */}
        <BentoReveal index={2} className="lg:col-span-7">
          <ReviewWorkspace
            task={selectedTask}
            loading={detailLoading}
            onSuccess={handleReviewSuccess}
          />
        </BentoReveal>
      </div>
    </div>
  );
};

export default ReviewsPage;
