import { memo } from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  Cpu,
  Crosshair,
  Eye,
  Lock,
  MessageSquare,
  Search,
  Target,
  X,
  Zap,
} from 'lucide-react';
import type { GameEngine } from '../../game/core/GameEngine';
import type { GameStateSnapshot } from '../../game/core/GameState';
import type {
  HotspotIconType,
  HotspotInteractionType,
  HotspotVisualState,
} from '../../game/scene/SceneTypes';
import { ObservationPanel } from './ObservationPanel';

interface HotspotOverlayProps {
  engine: GameEngine;
  state: GameStateSnapshot;
  isCompactLandscape?: boolean;
}

const VISUAL_STATE_LABELS: Record<HotspotVisualState, string> = {
  uninteracted: '可观察',
  hovered: '聚焦目标',
  interactive: '可交互',
  condition_unmet: '条件未满足',
  completed: '已完成',
  discovered: '已发现',
  priority: '重点目标',
};

function renderHotspotIcon(
  icon: HotspotIconType | undefined,
  semantic: HotspotInteractionType,
  visualState: HotspotVisualState,
) {
  if (visualState === 'condition_unmet') {
    return <Lock className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--ark-text-muted)' }} />;
  }
  if (visualState === 'completed') {
    return <CheckCircle2 className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--ark-text-secondary)' }} />;
  }
  if (visualState === 'discovered') {
    return <Check className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--ark-text-secondary)' }} />;
  }

  const iconColor = 'var(--ark-accent-ice)';
  switch (icon) {
    case 'eye':
      return <Eye className="h-3.5 w-3.5 shrink-0" style={{ color: iconColor }} />;
    case 'message':
      return <MessageSquare className="h-3.5 w-3.5 shrink-0" style={{ color: iconColor }} />;
    case 'search':
      return <Search className="h-3.5 w-3.5 shrink-0" style={{ color: iconColor }} />;
    case 'cpu':
      return <Cpu className="h-3.5 w-3.5 shrink-0" style={{ color: iconColor }} />;
    case 'book':
      return <BookOpen className="h-3.5 w-3.5 shrink-0" style={{ color: iconColor }} />;
    case 'zap':
      return <Zap className="h-3.5 w-3.5 shrink-0" style={{ color: iconColor }} />;
    case 'target':
      return <Target className="h-3.5 w-3.5 shrink-0" style={{ color: iconColor }} />;
    default:
      break;
  }

  if (semantic === 'inspect') return <Eye className="h-3.5 w-3.5 shrink-0" style={{ color: iconColor }} />;
  if (semantic === 'dialogue' || semantic === 'trigger_dialogue') {
    return <MessageSquare className="h-3.5 w-3.5 shrink-0" style={{ color: iconColor }} />;
  }
  if (semantic === 'investigate') return <Search className="h-3.5 w-3.5 shrink-0" style={{ color: iconColor }} />;
  if (semantic === 'interact' || semantic === 'open_hologram' || semantic === 'focus_camera') {
    return <Cpu className="h-3.5 w-3.5 shrink-0" style={{ color: iconColor }} />;
  }
  if (semantic === 'archive' || semantic === 'unlock_archive') {
    return <BookOpen className="h-3.5 w-3.5 shrink-0" style={{ color: iconColor }} />;
  }
  if (semantic === 'trigger') return <Zap className="h-3.5 w-3.5 shrink-0" style={{ color: iconColor }} />;
  return <Crosshair className="h-3.5 w-3.5 shrink-0" style={{ color: iconColor }} />;
}

/**
 * 3D 场景交互热点覆盖层（第04阶段基础 + 第06阶段增强）：
 * - 完整区分并呈现 7 种视觉状态：未交互 / 悬停 / 可交互 / 条件不足 / 已完成 / 已发现 / 重点目标。
 * - 支持触摸屏无 hover 依赖操作；点击未解锁或一次性已完成热点提供克制反馈，杜绝“点击无响应”。
 * - 挂载独立场景观察面板（ObservationPanel）与轻量探索发现回执条。
 */
export const HotspotOverlay = memo(function HotspotOverlay({
  engine,
  state,
  isCompactLandscape = false,
}: HotspotOverlayProps) {
  const evaluated = state.evaluatedHotspots;
  const showHints = state.settings.showHotspotHints && !state.activeObservation.open;
  const feedback = state.explorationFeedback;

  return (
    <>
      {showHints && evaluated.length > 0 && (
        <div className="pointer-events-none absolute inset-0 z-15">
          {evaluated.map((item) => {
            const { hotspot, enabled, visualState, semanticType, hovered, screenPosition, disabledReason } =
              item;
            const label = item.effectiveTitle;
            const prompt = hotspot.promptText ?? (item.explored ? '再次查看' : '点击交互');

            const isMuted = visualState === 'condition_unmet' || visualState === 'completed';
            const isPriority = visualState === 'priority';

            const borderColor =
              visualState === 'condition_unmet'
                ? 'rgba(148, 163, 184, 0.24)'
                : visualState === 'hovered'
                  ? 'var(--ark-accent-ice)'
                  : isPriority
                    ? 'rgba(124, 200, 248, 0.85)'
                    : visualState === 'completed' || visualState === 'discovered'
                      ? 'var(--ark-border-hairline)'
                      : 'var(--ark-border-accent)';

            const bgColor =
              visualState === 'condition_unmet'
                ? 'rgba(8, 12, 20, 0.72)'
                : visualState === 'hovered'
                  ? 'rgba(15, 31, 50, 0.94)'
                  : isPriority
                    ? 'rgba(12, 26, 44, 0.92)'
                    : visualState === 'completed' || visualState === 'discovered'
                      ? 'rgba(9, 14, 23, 0.82)'
                      : 'var(--ark-panel-elevated)';

            return (
              <div
                key={hotspot.hotspotId}
                style={{
                  left: `${screenPosition.x * 100}%`,
                  top: `${screenPosition.y * 100}%`,
                }}
                className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
              >
                <button
                  type="button"
                  aria-disabled={!enabled}
                  onMouseEnter={() => engine.setHoveredHotspot(hotspot.hotspotId)}
                  onMouseLeave={() => engine.setHoveredHotspot(null)}
                  onFocus={() => engine.setHoveredHotspot(hotspot.hotspotId)}
                  onBlur={() => engine.setHoveredHotspot(null)}
                  onClick={(e) => {
                    e.stopPropagation();
                    engine.triggerHotspot(hotspot.hotspotId);
                  }}
                  style={{
                    backgroundColor: bgColor,
                    border: `1px solid ${borderColor}`,
                    color: isMuted
                      ? 'var(--ark-text-muted)'
                      : visualState === 'discovered'
                        ? 'var(--ark-text-secondary)'
                        : 'var(--ark-text-primary)',
                  }}
                  className={`flex min-h-[40px] items-center gap-2 px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    visualState === 'condition_unmet' ? 'opacity-70' : ''
                  }`}
                >
                  {renderHotspotIcon(hotspot.icon, semanticType, visualState)}
                  <span className="whitespace-nowrap">{label}</span>
                  <span
                    className="hidden text-[11px] font-mono-tabular sm:inline"
                    style={{
                      color: isPriority ? 'var(--ark-accent-ice)' : 'var(--ark-text-muted)',
                    }}
                  >
                    · {disabledReason ?? VISUAL_STATE_LABELS[visualState]}
                  </span>
                </button>

                {hovered && (
                  <div
                    className="pointer-events-none mt-1 px-2.5 py-1 text-[11px] whitespace-nowrap"
                    style={{
                      backgroundColor: 'rgba(6, 11, 18, 0.94)',
                      border: '1px solid var(--ark-border-accent)',
                      color: enabled ? 'var(--ark-accent-ice)' : 'var(--ark-text-muted)',
                    }}
                  >
                    {enabled ? prompt : (disabledReason ?? '当前不可交互')}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* 探索发现 / 档案解锁 / 状态回执条（克制呈现，不遮挡主要角色与剧情区） */}
      {feedback && !state.activeObservation.open && (
        <div
          onClick={(e) => e.stopPropagation()}
          className={`ark-panel-holo ark-fade-in absolute right-3 z-30 w-[min(400px,calc(100%-1.5rem))] overflow-y-auto ${
            isCompactLandscape
              ? 'bottom-[136px] max-h-[48%] p-3'
              : 'bottom-[204px] p-3.5 sm:right-5 sm:bottom-[214px]'
          }`}
          role="status"
          aria-live="polite"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-mono-tabular" style={{ color: 'var(--ark-accent-ice)' }}>
                {feedback.kind === 'clue'
                  ? '线索探索记录'
                  : feedback.kind === 'archive'
                    ? '剧情档案收录'
                    : feedback.kind === 'locked'
                      ? '交互条件提示'
                      : '场景探索反馈'}
                {' · '}
                {feedback.title}
              </div>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--ark-text-primary)' }}>
                {feedback.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => engine.clearExplorationFeedback()}
              className="ark-btn ark-btn-ghost min-h-[32px] min-w-[32px] shrink-0 px-1.5"
              aria-label="关闭探索提示"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {feedback.archiveId && (
            <div
              className="mt-2.5 flex items-center justify-end pt-2"
              style={{ borderTop: '1px solid var(--ark-border-hairline)' }}
            >
              <button
                type="button"
                onClick={() => {
                  const targetId = feedback.archiveId;
                  engine.clearExplorationFeedback();
                  if (targetId) {
                    engine.openArchiveEntry(targetId);
                  }
                }}
                className="ark-btn ark-btn-secondary min-h-[32px] px-2.5 py-1 text-xs"
              >
                <BookOpen className="h-3.5 w-3.5" style={{ color: 'var(--ark-accent-ice)' }} />
                <span>查看关联档案</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* 独立场景观察模式面板 */}
      <ObservationPanel engine={engine} state={state} />
    </>
  );
});
