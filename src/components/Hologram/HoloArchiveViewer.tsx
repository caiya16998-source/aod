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
  civilization: '文明档案',
  history: '历史档案',
  clue: '线索汇总',
  chronicle: '纪年档案',
};

/**
 * 全息资料检视器（可复用组件 · 第06阶段增强）：
 * - 覆盖全部分类（人物/科技/探索/文明/历史/线索/纪年）。
 * - 清晰区分原著核对正文（fullContent）与游戏原创补充设定标注，支持关联线索发现状态与关联角色/科技。
 */
export function HoloArchiveViewer({ entry, unlocked, engine, onClose }: HoloArchiveViewerProps) {
  if (!entry) return null;

  const visual = entry.visualResourceId
    ? engine.resourceManager.resolveOrPlaceholder(entry.visualResourceId)
    : null;
  const canonLabel =
    entry.canonSource === 'original_supplement' ? '游戏原创补充设定' : '原著核对设定';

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
        {/* 统一影像/立绘预览区 */}
        <div
          className="flex min-h-[200px] w-full flex-col items-center justify-center p-5 text-center overflow-hidden relative"
          style={{
            backgroundColor: 'var(--ark-bg-obsidian)',
            border: '1px solid var(--ark-border-hairline)',
          }}
        >
          {unlocked ? (
            <div className="flex flex-col items-center gap-3 relative z-10 py-2">
              <img
                src={
                  visual?.expectedPath ||
                  (entry.category === 'character' && entry.relatedCharacterIds?.[0]
                    ? `/assets/portraits/${entry.relatedCharacterIds[0]}/${entry.relatedCharacterIds[0]}_avatar.webp`
                    : '/assets/scenes/ch01/SC_HOSPITAL_01.webp')
                }
                alt={entry.title}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                draggable={false}
                className="max-h-60 w-auto object-contain select-none shadow-xl"
              />
              <StatusIndicator status="normal" label="正式高清视觉资源已载入" compact />
            </div>
          ) : (
            <>
              <span
                className="text-[11px] font-mono-tabular tracking-widest"
                style={{ color: 'var(--ark-accent-ice)' }}
              >
                {visual ? visual.resourceId : `${entry.archiveId} · 影像参考位`}
              </span>
              <p className="mt-2 text-sm font-medium" style={{ color: 'var(--ark-text-primary)' }}>
                资料尚未解锁，影像通道保持静默
              </p>
              <div className="mt-3">
                <StatusIndicator status="unavailable" label="档案加密中" compact />
              </div>
            </>
          )}
        </div>

        {/* 文字档案正文区 */}
        <div className="ark-panel p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular">
            <span style={{ color: 'var(--ark-accent-ice)' }}>
              {unlocked
                ? entry.subtitle
                : entry.unlockSourceHint ?? `解锁来源：推进 ${entry.relatedChapterId} 或探索关联热点`}
            </span>
            {unlocked && (
              <span style={{ color: 'var(--ark-text-muted)' }}>
                {canonLabel}
                {entry.canonChapterRef ? ` / ${entry.canonChapterRef}` : ''}
              </span>
            )}
          </div>

          <div
            className="mt-3 space-y-2.5 whitespace-pre-line text-sm leading-relaxed"
            style={{ color: 'var(--ark-text-primary)' }}
          >
            {unlocked
              ? entry.fullContent ?? entry.summary
              : '该档案已在 ArchiveManager 注册。为严格保护原著叙事节奏，未解锁条目的详细内容不会提前泄露。'}
          </div>

          {unlocked && entry.relatedCharacterIds && entry.relatedCharacterIds.length > 0 && (
            <div
              className="mt-4 flex flex-wrap items-center gap-x-2 pt-3 text-xs font-mono-tabular"
              style={{
                borderTop: '1px solid var(--ark-border-hairline)',
                color: 'var(--ark-text-secondary)',
              }}
            >
              <span style={{ color: 'var(--ark-text-muted)' }}>关联人物：</span>
              <span>
                {entry.relatedCharacterIds
                  .map((id) => engine.characterManager.getCharacter(id)?.name ?? id)
                  .join(' · ')}
              </span>
            </div>
          )}

          {unlocked && entry.relatedTechnologies && entry.relatedTechnologies.length > 0 && (
            <div
              className="mt-2 flex flex-wrap items-center gap-x-2 text-xs font-mono-tabular"
              style={{ color: 'var(--ark-text-secondary)' }}
            >
              <span style={{ color: 'var(--ark-text-muted)' }}>相关科技：</span>
              <span>{entry.relatedTechnologies.join(' · ')}</span>
            </div>
          )}

          {unlocked && entry.relatedClueIds && entry.relatedClueIds.length > 0 && (
            <div
              className="mt-2 flex flex-col gap-1 pt-2 text-xs"
              style={{ borderTop: '1px solid rgba(148, 163, 184, 0.14)' }}
            >
              <span className="font-mono-tabular" style={{ color: 'var(--ark-text-muted)' }}>
                关联探索线索：
              </span>
              {entry.relatedClueIds.map((clueId) => {
                const clue = engine.clueManager.getClue(clueId);
                const discovered = engine.clueManager.isDiscovered(clueId);
                return (
                  <div
                    key={clueId}
                    className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular"
                  >
                    <span style={{ color: discovered ? 'var(--ark-text-primary)' : 'var(--ark-text-muted)' }}>
                      {clue ? clue.title : clueId}
                    </span>
                    <span style={{ color: discovered ? 'var(--ark-accent-ice)' : 'var(--ark-text-muted)' }}>
                      {discovered ? '已发现' : '未发现'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </HoloModal>
  );
}
