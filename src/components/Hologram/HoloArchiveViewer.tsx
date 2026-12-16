import type { ArchiveEntry } from '../../game/archive/ArchiveTypes';
import type { GameEngine } from '../../game/core/GameEngine';
import { HoloModal } from './HoloModal';
import { StatusIndicator } from './StatusIndicator';

interface HoloArchiveViewerProps {
  entry: ArchiveEntry | null;
  unlocked: boolean;
  engine: GameEngine;
  onClose: () => void;
}

const CATEGORY_LABEL: Record<ArchiveEntry['category'], string> = {
  character: '人物档案',
  technology: '科技档案',
  exploration: '探索资料',
  chronicle: '纪年档案',
};

/**
 * 全息资料检视器（可复用组件）：
 * 统一展示文字资料、人物信息、科技条目及经由 ResourceManager 解析的图片/影像占位框架。
 */
export function HoloArchiveViewer({ entry, unlocked, engine, onClose }: HoloArchiveViewerProps) {
  if (!entry) return null;

  const visual = entry.visualResourceId
    ? engine.resourceManager.resolveOrPlaceholder(entry.visualResourceId)
    : null;

  return (
    <HoloModal
      open={Boolean(entry)}
      title={unlocked ? entry.title : '加密档案 · 待解锁'}
      subtitle={`${CATEGORY_LABEL[entry.category]} · ${entry.archiveId} · 关联 ${entry.relatedChapterId}`}
      status={unlocked ? 'normal' : 'unavailable'}
      statusLabel={unlocked ? '已解密' : '尚未解锁'}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        {/* 统一影像/立绘占位预览区 */}
        <div
          className="flex aspect-video w-full flex-col items-center justify-center p-6 text-center"
          style={{
            backgroundColor: 'var(--ark-bg-obsidian)',
            border: '1px solid var(--ark-border-hairline)',
          }}
        >
          <span
            className="text-[11px] font-mono-tabular uppercase tracking-widest"
            style={{ color: 'var(--ark-accent-ice)' }}
          >
            {visual ? visual.resourceId : `${entry.archiveId} · MEDIA SLOT`}
          </span>
          <p className="mt-2 text-sm font-medium" style={{ color: 'var(--ark-text-primary)' }}>
            {unlocked
              ? visual?.placeholderLabel ?? `${entry.title} · 全息影像占位`
              : '资料尚未解锁，影像通道保持静默'}
          </p>
          <div className="mt-3">
            <StatusIndicator
              status={visual?.available ? 'normal' : 'missing'}
              label={visual?.available ? '正式视觉资源已载入' : '正式图片 / 影像资源待后续阶段接入'}
              compact
            />
          </div>
        </div>

        {/* 文字档案正文区 */}
        <div className="ark-panel p-4">
          <div className="text-xs font-mono-tabular" style={{ color: 'var(--ark-accent-ice)' }}>
            {unlocked ? entry.subtitle : `解锁来源：推进 ${entry.relatedChapterId} 或探索关联热点`}
          </div>
          <p className="mt-2.5 text-sm leading-relaxed" style={{ color: 'var(--ark-text-primary)' }}>
            {unlocked
              ? entry.summary
              : '该档案已在 ArchiveManager 注册。为严格保护原著叙事节奏，未解锁条目的详细内容不会提前泄露。'}
          </p>

          {unlocked && entry.relatedCharacterIds && entry.relatedCharacterIds.length > 0 && (
            <div
              className="mt-4 flex flex-wrap items-center gap-x-2 pt-3 text-xs font-mono-tabular"
              style={{
                borderTop: '1px solid var(--ark-border-hairline)',
                color: 'var(--ark-text-secondary)',
              }}
            >
              <span style={{ color: 'var(--ark-text-muted)' }}>关联角色 ID：</span>
              <span>{entry.relatedCharacterIds.join(' / ')}</span>
            </div>
          )}
        </div>
      </div>
    </HoloModal>
  );
}
