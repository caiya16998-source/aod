import { AlertTriangle, Ban, CheckCircle2, ImageOff, Loader2 } from 'lucide-react';

export type ArkStatusKind = 'normal' | 'loading' | 'warning' | 'unavailable' | 'missing';

interface StatusIndicatorProps {
  status: ArkStatusKind;
  label?: string;
  compact?: boolean;
}

const STATUS_META: Record<
  ArkStatusKind,
  { defaultLabel: string; colorVar: string; Icon: typeof CheckCircle2 }
> = {
  normal: {
    defaultLabel: '正常',
    colorVar: 'var(--ark-status-ok)',
    Icon: CheckCircle2,
  },
  loading: {
    defaultLabel: '加载中',
    colorVar: 'var(--ark-accent-ice)',
    Icon: Loader2,
  },
  warning: {
    defaultLabel: '警告',
    colorVar: 'var(--ark-status-warning)',
    Icon: AlertTriangle,
  },
  unavailable: {
    defaultLabel: '不可用',
    colorVar: 'var(--ark-status-danger)',
    Icon: Ban,
  },
  missing: {
    defaultLabel: '素材缺失',
    colorVar: 'var(--ark-status-muted)',
    Icon: ImageOff,
  },
};

/**
 * 通用静态状态指示器：
 * 遵循零闪烁、零胶囊标签规范，始终以“图标 + 明确文字”双通道表达状态。
 */
export function StatusIndicator({ status, label, compact = false }: StatusIndicatorProps) {
  const { defaultLabel, colorVar, Icon } = STATUS_META[status];
  const displayLabel = label ?? defaultLabel;

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-mono-tabular whitespace-nowrap shrink-0 ${
        compact ? 'text-[11px]' : 'text-xs'
      }`}
      style={{ color: colorVar }}
    >
      <Icon className={compact ? 'h-3 w-3 shrink-0' : 'h-3.5 w-3.5 shrink-0'} aria-hidden="true" />
      <span>{displayLabel}</span>
    </span>
  );
}
