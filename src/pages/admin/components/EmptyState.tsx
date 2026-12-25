import React from 'react';
import { Inbox } from 'lucide-react';

interface EmptyStateProps {
  title?: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title = 'Không có dữ liệu',
  description = 'Hiện tại chưa có dữ liệu nào phù hợp với bộ lọc đã chọn.',
  icon,
  action,
}) => {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--bento-border-strong)] bg-[var(--bento-surface-soft)] p-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--bento-surface)] text-[var(--bento-muted)] shadow-xs border border-[var(--bento-border)]">
        {icon || <Inbox className="h-5 w-5" strokeWidth={1.6} />}
      </div>
      <h3 className="mb-1 text-sm font-semibold text-[var(--bento-ink)]">{title}</h3>
      <p className="mb-4 max-w-sm text-xs text-[var(--bento-muted)]">{description}</p>
      {action && <div>{action}</div>}
    </div>
  );
};

export default EmptyState;
