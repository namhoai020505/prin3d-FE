import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  page: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
  onPrev: () => void;
  onNext: () => void;
  pageSize?: number;
  totalItemsOnPage?: number;
  disabled?: boolean;
}

export const Pagination: React.FC<PaginationProps> = ({
  page,
  hasNextPage,
  hasPrevPage,
  onPrev,
  onNext,
  pageSize = 20,
  totalItemsOnPage,
  disabled = false,
}) => {
  return (
    <div className="bento-card flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs text-[var(--bento-muted)] select-none">
      <div className="flex items-center gap-2">
        <span>Hiển thị tối đa {pageSize} mục/trang</span>
        {typeof totalItemsOnPage === 'number' && (
          <span className="font-mono font-semibold text-[var(--bento-ink)] tabular-nums">
            (Hiện có {totalItemsOnPage} mục)
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onPrev}
          disabled={!hasPrevPage || disabled}
          className="inline-flex h-8 items-center gap-1 rounded-full border border-[var(--bento-border-strong)] bg-[var(--bento-surface-soft)] px-3.5 text-xs font-medium text-[var(--bento-ink)] hover:bg-[var(--bento-inset)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span>Trang trước</span>
        </button>

        <div className="flex h-8 items-center rounded-full bg-[var(--bento-active-bg)] px-3.5 font-mono text-xs font-semibold text-[var(--bento-active-fg)] tabular-nums">
          Trang {page}
        </div>

        <button
          type="button"
          onClick={onNext}
          disabled={!hasNextPage || disabled}
          className="inline-flex h-8 items-center gap-1 rounded-full border border-[var(--bento-border-strong)] bg-[var(--bento-surface-soft)] px-3.5 text-xs font-medium text-[var(--bento-ink)] hover:bg-[var(--bento-inset)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          <span>Trang sau</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};

export default Pagination;
