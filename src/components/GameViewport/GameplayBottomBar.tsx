import { memo, useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Cpu, Crosshair, History, Save, Settings, Users } from 'lucide-react';
import type { GameEngine } from '../../game/core/GameEngine';
import type { GameStateSnapshot } from '../../game/core/GameState';

interface GameplayBottomBarProps {
  engine: GameEngine;
  state: GameStateSnapshot;
  isCompactLandscape?: boolean;
  onOpenLog: () => void;
}

/**
 * 游戏主界面底部功能栏：
 * 默认弱化显示，悬停、聚焦或移动端展开时清晰浮现，避免长期干扰电影画面。
 */
export const GameplayBottomBar = memo(function GameplayBottomBar({
  engine,
  state,
  isCompactLandscape = false,
  onOpenLog,
}: GameplayBottomBarProps) {
  const [pinned, setPinned] = useState(false);
  const hotspotActive = state.settings.showHotspotHints;
  const totalUnread = state.unreadArchiveCount + state.unreadClueCount;
  const btnSizeClass = isCompactLandscape
    ? 'min-h-[28px] px-2 py-0.5 text-[11px]'
    : 'min-h-[34px] px-2.5 py-1 text-xs';

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className={`absolute inset-x-0 bottom-0 z-30 flex flex-col items-center transition-opacity duration-200 ${
        pinned ? 'opacity-100' : 'opacity-65 hover:opacity-100 focus-within:opacity-100'
      }`}
    >
      <button
        type="button"
        onClick={() => setPinned((prev) => !prev)}
        className={`flex items-center gap-1 px-3 text-[10px] font-mono-tabular ${
          isCompactLandscape ? 'py-0' : 'py-0.5'
        }`}
        style={{
          backgroundColor: 'rgba(10, 15, 24, 0.9)',
          borderTop: '1px solid var(--ark-border-hairline)',
          borderLeft: '1px solid var(--ark-border-hairline)',
          borderRight: '1px solid var(--ark-border-hairline)',
          color: 'var(--ark-text-muted)',
        }}
        aria-expanded={pinned}
      >
        {pinned ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
        <span>{pinned ? '收起功能栏' : '功能栏'}</span>
      </button>

      <div
        className={`flex w-full items-center justify-center gap-1 overflow-x-auto ${
          isCompactLandscape ? 'px-2 py-1' : 'px-2 py-1.5 sm:gap-2 sm:px-4'
        }`}
        style={{
          backgroundColor: 'rgba(6, 9, 15, 0.92)',
          borderTop: '1px solid var(--ark-border-hairline)',
        }}
      >
        <button
          type="button"
          onClick={onOpenLog}
          className={`ark-btn ark-btn-ghost ${btnSizeClass} whitespace-nowrap shrink-0`}
        >
          <History className="h-3.5 w-3.5" />
          <span>对话回看</span>
        </button>

        <button
          type="button"
          onClick={() => engine.toggleHotspotHints()}
          className={`ark-btn ${btnSizeClass} whitespace-nowrap shrink-0`}
          style={{
            backgroundColor: hotspotActive ? 'var(--ark-accent-ice-subtle)' : 'transparent',
            border: `1px solid ${hotspotActive ? 'var(--ark-border-accent)' : 'transparent'}`,
            color: hotspotActive ? 'var(--ark-text-primary)' : 'var(--ark-text-secondary)',
          }}
        >
          <Crosshair className="h-3.5 w-3.5" style={{ color: hotspotActive ? 'var(--ark-accent-ice)' : undefined }} />
          <span>场景探索</span>
        </button>

        <button
          type="button"
          onClick={() => engine.openArchive('clue')}
          className={`ark-btn ark-btn-ghost ${btnSizeClass} whitespace-nowrap shrink-0`}
        >
          <BookOpen className="h-3.5 w-3.5" style={{ color: totalUnread > 0 ? 'var(--ark-accent-ice)' : undefined }} />
          <span>
            线索与档案
            {totalUnread > 0 ? ` (${totalUnread})` : ''}
          </span>
        </button>

        <button
          type="button"
          onClick={() => engine.openArchive('character')}
          className={`ark-btn ark-btn-ghost ${btnSizeClass} whitespace-nowrap shrink-0`}
        >
          <Users className="h-3.5 w-3.5" />
          <span>人物档案</span>
        </button>

        <button
          type="button"
          onClick={() => engine.openArchive('technology')}
          className={`ark-btn ark-btn-ghost ${btnSizeClass} whitespace-nowrap shrink-0`}
        >
          <Cpu className="h-3.5 w-3.5" />
          <span>科技档案</span>
        </button>

        <button
          type="button"
          onClick={() => engine.navigateTo('save-load')}
          className={`ark-btn ark-btn-ghost ${btnSizeClass} whitespace-nowrap shrink-0`}
        >
          <Save className="h-3.5 w-3.5" />
          <span>存档</span>
        </button>

        <button
          type="button"
          onClick={() => engine.navigateTo('settings')}
          className={`ark-btn ark-btn-ghost ${btnSizeClass} whitespace-nowrap shrink-0`}
        >
          <Settings className="h-3.5 w-3.5" />
          <span>设置</span>
        </button>
      </div>
    </div>
  );
});
