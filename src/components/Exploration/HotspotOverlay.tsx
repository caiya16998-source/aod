import { useState } from 'react';
import { Check, Crosshair, Lock, X } from 'lucide-react';
import type { GameEngine } from '../../game/core/GameEngine';
import type { GameStateSnapshot } from '../../game/core/GameState';
import type { HotspotData } from '../../game/scene/SceneTypes';
import { StatusIndicator } from '../Hologram';

interface HotspotOverlayProps {
  engine: GameEngine;
  state: GameStateSnapshot;
}

/**
 * 3D 场景点击热点覆盖层（第04阶段）：
 * - 严格区分悬停态（Hover 提示）与点击触发（Trigger 交互）
 * - 支持默认 / 悬停 / 已探索 / 禁用（条件未满足或已一次性触发）四种清晰视觉态
 * - 位于对话框层下方（z-15），容器 pointer-events-none，绝不遮挡对话框与系统菜单
 * - 支持移动端与平板触摸点击
 */
export function HotspotOverlay({ engine, state }: HotspotOverlayProps) {
  const [selected, setSelected] = useState<HotspotData | null>(null);
  const evaluated = state.evaluatedHotspots;

  if (!state.settings.showHotspotHints || evaluated.length === 0) {
    return null;
  }

  const handleClickHotspot = (hotspot: HotspotData, enabled: boolean) => {
    if (!enabled) return;
    const res = engine.triggerHotspot(hotspot.hotspotId);
    if (res.triggered && res.hotspot) {
      // 触发剧情节点或打开全息弹窗时不重复弹出侧边卡片，避免界面叠层冲突
      if (res.hotspot.interactionType !== 'trigger_dialogue' && res.hotspot.interactionType !== 'open_hologram') {
        setSelected(res.hotspot);
      } else {
        setSelected(null);
      }
    }
  };

  return (
    <>
      <div className="pointer-events-none absolute inset-0 z-15">
        {evaluated.map(({ hotspot, enabled, explored, hovered, screenPosition, disabledReason }) => {
          const label = hotspot.name ?? hotspot.displayName;
          const prompt = hotspot.promptText ?? (explored ? '再次查看' : '点击探索');

          const borderColor = !enabled
            ? 'var(--ark-border-hairline)'
            : hovered
              ? 'var(--ark-accent-ice)'
              : explored
                ? 'var(--ark-border-hairline)'
                : 'var(--ark-border-accent)';

          const bgColor = !enabled
            ? 'rgba(8, 12, 20, 0.72)'
            : hovered
              ? 'rgba(18, 34, 54, 0.94)'
              : explored
                ? 'var(--ark-panel-muted)'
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
                disabled={!enabled}
                onMouseEnter={() => engine.setHoveredHotspot(hotspot.hotspotId)}
                onMouseLeave={() => engine.setHoveredHotspot(null)}
                onFocus={() => engine.setHoveredHotspot(hotspot.hotspotId)}
                onBlur={() => engine.setHoveredHotspot(null)}
                onClick={() => handleClickHotspot(hotspot, enabled)}
                style={{
                  backgroundColor: bgColor,
                  border: `1px solid ${borderColor}`,
                  color: !enabled
                    ? 'var(--ark-text-muted)'
                    : explored
                      ? 'var(--ark-text-secondary)'
                      : 'var(--ark-text-primary)',
                }}
                className={`flex min-h-[36px] items-center gap-2 px-3 py-1 text-xs font-medium transition-colors ${
                  enabled ? 'cursor-pointer' : 'cursor-not-allowed opacity-65'
                }`}
              >
                {!enabled ? (
                  <Lock className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--ark-text-muted)' }} />
                ) : explored ? (
                  <Check className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--ark-text-secondary)' }} />
                ) : (
                  <Crosshair className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--ark-accent-ice)' }} />
                )}
                <span className="whitespace-nowrap">{label}</span>
                <span className="hidden text-[10px] font-mono-tabular sm:inline" style={{ color: 'var(--ark-text-muted)' }}>
                  {!enabled ? (disabledReason ?? '不可用') : explored ? '已探索' : hotspot.hotspotType}
                </span>
              </button>

              {/* 悬停态明确显示交互提示文字，绝不与点击触发混淆 */}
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

      {selected && (
        <div
          className="ark-panel-holo ark-fade-in absolute right-3 bottom-[206px] z-30 w-[min(360px,calc(100%-1.5rem))] p-4 sm:right-5 sm:bottom-[216px]"
          role="region"
          aria-label="热点详情"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-mono-tabular" style={{ color: 'var(--ark-accent-ice)' }}>
                场景热点 · {selected.hotspotId}
              </div>
              <h3 className="mt-1 text-sm font-semibold" style={{ color: 'var(--ark-text-primary)' }}>
                {selected.name ?? selected.displayName}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setSelected(null)}
              aria-label="关闭热点详情"
              className="ark-btn ark-btn-ghost min-h-[30px] px-1.5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--ark-text-secondary)' }}>
            {selected.description}
          </p>
          <div
            className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2.5 text-[11px] font-mono-tabular"
            style={{ borderTop: '1px solid var(--ark-border-hairline)', color: 'var(--ark-text-muted)' }}
          >
            <StatusIndicator status="normal" label={selected.once ? '一次性记录已归档' : '已记录探索'} compact />
            {selected.unlockArchiveId && (
              <span style={{ color: 'var(--ark-accent-ice)' }}>关联档案 {selected.unlockArchiveId}</span>
            )}
          </div>
        </div>
      )}
    </>
  );
}
