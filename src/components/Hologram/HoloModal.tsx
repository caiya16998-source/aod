import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { StatusIndicator, type ArkStatusKind } from './StatusIndicator';

interface HoloModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  status?: ArkStatusKind;
  statusLabel?: string;
  confirmLabel?: string;
  onConfirm?: () => void;
  onClose: () => void;
  maxWidthClass?: string;
  children: ReactNode;
}

/**
 * 通用硬科幻全息弹窗容器：
 * 统一提供标题、分类副标、可滚动内容区、状态提示、确认与关闭按钮，并在卸载时清理键盘事件。
 */
export function HoloModal({
  open,
  title,
  subtitle,
  status,
  statusLabel,
  confirmLabel,
  onConfirm,
  onClose,
  maxWidthClass = 'max-w-2xl',
  children,
}: HoloModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
      style={{ backgroundColor: 'rgba(3, 5, 9, 0.82)' }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className={`ark-panel-holo ark-fade-in flex max-h-[86vh] w-full flex-col ${maxWidthClass}`}>
        <header
          className="flex items-start justify-between gap-4 px-5 py-4"
          style={{ borderBottom: '1px solid var(--ark-border-hairline)' }}
        >
          <div className="min-w-0">
            {subtitle && (
              <div
                className="truncate text-[11px] font-mono-tabular"
                style={{ color: 'var(--ark-text-muted)' }}
              >
                {subtitle}
              </div>
            )}
            <h2
              className="mt-0.5 text-base font-semibold tracking-wide"
              style={{ color: 'var(--ark-text-primary)' }}
            >
              {title}
            </h2>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {status && <StatusIndicator status={status} label={statusLabel} compact />}
            <button
              type="button"
              onClick={onClose}
              aria-label={`关闭${title}`}
              className="ark-btn ark-btn-ghost min-h-[36px] px-2"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

        <footer
          className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
          style={{ borderTop: '1px solid var(--ark-border-hairline)' }}
        >
          <div className="text-[11px] font-mono-tabular" style={{ color: 'var(--ark-text-muted)' }}>
            按 ESC 键关闭终端面板
          </div>
          <div className="flex items-center gap-2">
            {confirmLabel && onConfirm && (
              <button type="button" onClick={onConfirm} className="ark-btn ark-btn-primary">
                {confirmLabel}
              </button>
            )}
            <button type="button" onClick={onClose} className="ark-btn ark-btn-secondary">
              关闭
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
