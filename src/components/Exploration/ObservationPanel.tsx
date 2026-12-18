import { useEffect } from 'react';
import { ArrowLeft, BookOpen, Eye, X } from 'lucide-react';
import type { GameEngine } from '../../game/core/GameEngine';
import type { GameStateSnapshot } from '../../game/core/GameState';
import { StatusIndicator } from '../Hologram';

interface ObservationPanelProps {
  engine: GameEngine;
  state: GameStateSnapshot;
}

/**
 * 场景观察信息面板（第06阶段）：
 * - 点击 inspect 热点后开启，背景适度暗化聚焦，绝不创建第二个 Three.js 渲染器。
 * - 支持对象名称、简述、详细观察文本、原著/原创设定来源标记、视觉资源预览、相关人物、相关科技、关联线索与相关档案直达入口。
 * - 支持关闭按钮、返回按钮与 ESC 快捷键安全退出，退出后立即清理相机推进与输入锁定状态。
 */
export function ObservationPanel({ engine, state }: ObservationPanelProps) {
  const { activeObservation } = state;
  const hotspot = activeObservation.hotspot;

  useEffect(() => {
    if (!activeObservation.open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        engine.closeObservation('esc');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeObservation.open, engine]);

  if (!activeObservation.open || !hotspot) {
    return null;
  }

  const detail = hotspot.observationDetail;
  const objectName = detail?.objectName ?? hotspot.title ?? hotspot.displayName;
  const shortDescription = detail?.shortDescription ?? hotspot.description;
  const detailedText = detail?.detailedText ?? hotspot.description;
  const canonLabel =
    detail?.canonSource === 'original_supplement' ? '游戏原创补充设定' : '原著核对设定';
  const canonRef = detail?.canonChapterRef;

  const sceneInfo = engine.sceneManager.getScene(hotspot.sceneId);
  const visualId = detail?.imageAssetId ?? sceneInfo?.backgroundAsset ?? null;
  const visual = visualId ? engine.resourceManager.resolveOrPlaceholder(visualId) : null;

  const relatedCharNames = (detail?.relatedCharacterIds ?? []).map((charId) => {
    const profile = engine.characterManager.getCharacter(charId);
    return profile ? (profile.alias ? `${profile.name} (${profile.alias})` : profile.name) : charId;
  });

  const relatedArchiveIds = Array.from(
    new Set([
      ...(detail?.relatedArchiveIds ?? []),
      ...(hotspot.archiveEntryId ? [hotspot.archiveEntryId] : []),
      ...(hotspot.unlockArchiveId ? [hotspot.unlockArchiveId] : []),
    ]),
  );

  const relatedClueIds = Array.from(
    new Set([
      ...(detail?.relatedClueIds ?? []),
      ...(hotspot.unlockClueId ? [hotspot.unlockClueId] : []),
      ...(hotspot.unlockClueIds ?? []),
    ]),
  );

  const unlockedSet = new Set(state.unlockedArchives);
  const discoveredClueSet = new Set(state.discoveredClues.map((c) => c.clueId));

  return (
    <div
      className="fixed inset-0 z-45 flex items-center justify-center p-4 sm:p-6"
      style={{ backgroundColor: 'rgba(4, 7, 13, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="observation-panel-title"
      onClick={(e) => {
        e.stopPropagation();
        engine.closeObservation('close_button');
      }}
    >
      <div
        className="ark-panel-holo ark-fade-in flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden"
        style={{ backgroundColor: 'rgba(8, 12, 21, 0.96)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶栏 */}
        <div
          className="flex items-start justify-between gap-4 px-5 py-4"
          style={{ borderBottom: '1px solid var(--ark-border-hairline)' }}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono-tabular">
              <span style={{ color: 'var(--ark-accent-ice)' }}>场景观察模式</span>
              <span aria-hidden="true" style={{ color: 'var(--ark-text-muted)' }}>
                ·
              </span>
              <span style={{ color: 'var(--ark-text-secondary)' }}>
                {sceneInfo?.sceneName ?? hotspot.sceneId}
              </span>
              <span aria-hidden="true" style={{ color: 'var(--ark-text-muted)' }}>
                ·
              </span>
              <span style={{ color: 'var(--ark-text-muted)' }}>
                {canonLabel}
                {canonRef ? ` / ${canonRef}` : ''}
              </span>
            </div>

            <h2
              id="observation-panel-title"
              className="mt-1.5 flex items-center gap-2 text-lg font-semibold"
              style={{ color: 'var(--ark-text-primary)' }}
            >
              <Eye className="h-4 w-4 shrink-0" style={{ color: 'var(--ark-accent-ice)' }} />
              <span className="truncate">{objectName}</span>
            </h2>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--ark-text-secondary)' }}>
              {shortDescription}
            </p>
          </div>

          <button
            type="button"
            onClick={() => engine.closeObservation('close_button')}
            className="ark-btn ark-btn-ghost min-h-[40px] min-w-[40px] shrink-0 px-2.5"
            aria-label="关闭观察面板"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 内容滚动区 */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* 局部参考影像 / 占位视框 */}
          <div
            className="flex min-h-[150px] flex-col items-center justify-center p-4 text-center"
            style={{
              backgroundColor: 'var(--ark-bg-obsidian)',
              border: '1px solid var(--ark-border-hairline)',
            }}
          >
            {visual?.available && visual.expectedPath ? (
              <img
                src={visual.expectedPath}
                alt={objectName}
                referrerPolicy="no-referrer"
                draggable={false}
                className="max-h-52 w-auto object-contain select-none"
              />
            ) : sceneInfo?.imagePath ? (
              <img
                src={sceneInfo.imagePath}
                alt={objectName}
                referrerPolicy="no-referrer"
                draggable={false}
                className="max-h-52 w-auto object-contain select-none"
              />
            ) : (
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono-tabular" style={{ color: 'var(--ark-accent-ice)' }}>
                  {visual?.resourceId ?? hotspot.hotspotId}
                </div>
                <p className="text-xs font-medium" style={{ color: 'var(--ark-text-primary)' }}>
                  {detail?.imageCaption ?? visual?.placeholderLabel ?? `${objectName} · 场景观察视口参考`}
                </p>
                <p className="text-[11px]" style={{ color: 'var(--ark-text-muted)' }}>
                  当前观察视口已聚焦目标区域
                </p>
              </div>
            )}
          </div>

          {/* 详细观察正文 */}
          <div
            className="p-4"
            style={{
              backgroundColor: 'var(--ark-panel-muted)',
              border: '1px solid var(--ark-border-hairline)',
            }}
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular">
              <span style={{ color: 'var(--ark-accent-ice)' }}>详细观察记录</span>
              <StatusIndicator
                status="normal"
                label={activeObservation.discoveredNow ? '首次发现并记录' : '已发现观察点'}
                compact
              />
            </div>
            <div
              className="space-y-2.5 whitespace-pre-line text-sm leading-relaxed"
              style={{ color: 'var(--ark-text-primary)' }}
            >
              {detailedText}
            </div>
          </div>

          {/* 相关人物、科技、线索与档案元数据 */}
          <div
            className="grid grid-cols-1 gap-3 p-4 text-xs sm:grid-cols-2"
            style={{
              backgroundColor: 'var(--ark-bg-obsidian)',
              border: '1px solid var(--ark-border-hairline)',
            }}
          >
            <div>
              <div className="font-mono-tabular" style={{ color: 'var(--ark-text-muted)' }}>
                相关人物
              </div>
              <div className="mt-1 leading-relaxed" style={{ color: 'var(--ark-text-primary)' }}>
                {relatedCharNames.length > 0 ? relatedCharNames.join(' · ') : '无直接关联人物'}
              </div>
            </div>

            <div>
              <div className="font-mono-tabular" style={{ color: 'var(--ark-text-muted)' }}>
                相关科技 / 系统
              </div>
              <div className="mt-1 leading-relaxed" style={{ color: 'var(--ark-text-primary)' }}>
                {detail?.relatedTechLabels && detail.relatedTechLabels.length > 0
                  ? detail.relatedTechLabels.join(' · ')
                  : '无特定科技装置'}
              </div>
            </div>

            {relatedClueIds.length > 0 && (
              <div className="sm:col-span-2">
                <div className="font-mono-tabular" style={{ color: 'var(--ark-text-muted)' }}>
                  关联探索线索
                </div>
                <div className="mt-1.5 space-y-1">
                  {relatedClueIds.map((clueId) => {
                    const clue = engine.clueManager.getClue(clueId);
                    const discovered = discoveredClueSet.has(clueId);
                    return (
                      <div
                        key={clueId}
                        className="flex flex-wrap items-center justify-between gap-2 py-1 text-xs"
                        style={{ borderBottom: '1px solid rgba(148, 163, 184, 0.12)' }}
                      >
                        <span style={{ color: discovered ? 'var(--ark-text-primary)' : 'var(--ark-text-muted)' }}>
                          {clue ? clue.title : clueId}
                        </span>
                        <span className="font-mono-tabular" style={{ color: 'var(--ark-accent-ice)' }}>
                          {discovered ? '已发现' : '待发现'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {relatedArchiveIds.length > 0 && (
              <div className="sm:col-span-2">
                <div className="font-mono-tabular" style={{ color: 'var(--ark-text-muted)' }}>
                  相关剧情档案入口
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {relatedArchiveIds.map((archiveId) => {
                    const entry = engine.archiveManager.getEntry(archiveId);
                    const unlocked = unlockedSet.has(archiveId);
                    return (
                      <button
                        key={archiveId}
                        type="button"
                        onClick={() => engine.openArchiveEntry(archiveId)}
                        className="ark-btn ark-btn-secondary min-h-[40px] px-3 py-1.5 text-xs"
                      >
                        <BookOpen className="h-3.5 w-3.5" style={{ color: 'var(--ark-accent-ice)' }} />
                        <span>
                          {entry ? entry.title : archiveId}
                          {unlocked ? ' · 查看档案' : ' · 查看解锁说明'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 底部操作区 */}
        <div
          className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
          style={{
            backgroundColor: 'rgba(6, 9, 15, 0.94)',
            borderTop: '1px solid var(--ark-border-hairline)',
          }}
        >
          <span className="text-[11px] font-mono-tabular" style={{ color: 'var(--ark-text-muted)' }}>
            按 ESC 或点击下方按钮可安全退出观察并恢复镜头控制
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => engine.closeObservation('close_button')}
              className="ark-btn ark-btn-primary min-h-[40px] px-4 py-1.5 text-xs"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              返回场景
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
