import React from 'react';

interface TableSkeletonProps {
  rows?: number;
  columns?: number;
}

export const TableSkeleton: React.FC<TableSkeletonProps> = ({
  rows = 5,
  columns = 6,
}) => {
  return (
    <div className="w-full space-y-2.5 p-5 animate-pulse">
      {Array.from({ length: rows }).map((_, rIdx) => (
        <div
          key={rIdx}
          className="flex items-center gap-4 rounded-2xl border border-[var(--bento-border)] bg-[var(--bento-surface-soft)] px-4 py-3.5"
        >
          {Array.from({ length: columns }).map((_, cIdx) => (
            <div
              key={cIdx}
              className="h-3.5 rounded-full bg-[var(--bento-inset)]"
              style={{
                width: cIdx === 0 ? '18%' : cIdx === 1 ? '22%' : '15%',
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
};

export default TableSkeleton;
