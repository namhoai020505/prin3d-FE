import React from 'react';
import TableSkeleton from './TableSkeleton';
import EmptyState from './EmptyState';

export interface Column<T> {
  key: string;
  header: string;
  render?: (item: T, index: number) => React.ReactNode;
  className?: string;
  headerClassName?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  loading?: boolean;
  error?: string | null;
  onRowClick?: (item: T) => void;
  keyExtractor: (item: T, index: number) => string;
  emptyTitle?: string;
  emptyDescription?: string;
}

export function DataTable<T>({
  columns,
  data,
  loading = false,
  error = null,
  onRowClick,
  keyExtractor,
  emptyTitle,
  emptyDescription,
}: DataTableProps<T>) {
  if (loading) {
    return (
      <div className="bento-card overflow-hidden">
        <TableSkeleton rows={6} columns={columns.length} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bento-card border-[var(--bento-accent)]/30 bg-[var(--bento-rose-soft)] p-8 text-center text-[var(--bento-accent)]">
        <p className="mb-1 text-sm font-semibold">Lỗi khi tải dữ liệu</p>
        <p className="text-xs opacity-90">{error}</p>
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="bento-card p-6">
        <EmptyState title={emptyTitle} description={emptyDescription} />
      </div>
    );
  }

  return (
    <div className="bento-card w-full overflow-hidden">
      <div className="w-full overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="sticky top-0 z-10 border-b border-[var(--bento-border)] bg-[var(--bento-surface-soft)] text-[11px] font-semibold tracking-wide text-[var(--bento-muted)]">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`px-5 py-3.5 font-semibold ${col.headerClassName || ''}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--bento-border)] text-[var(--bento-ink)]">
            {data.map((item, idx) => (
              <tr
                key={keyExtractor(item, idx)}
                onClick={() => onRowClick?.(item)}
                className={`group transition-colors ${
                  onRowClick
                    ? 'cursor-pointer hover:bg-[var(--bento-surface-soft)]'
                    : 'hover:bg-[var(--bento-surface-soft)]/60'
                }`}
              >
                {columns.map((col) => (
                  <td key={col.key} className={`px-5 py-3.5 ${col.className || ''}`}>
                    {col.render
                      ? col.render(item, idx)
                      : String((item as Record<string, unknown>)[col.key] ?? '')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default DataTable;
