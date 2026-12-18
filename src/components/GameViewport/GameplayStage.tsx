import type { GameEngine } from '../../game/core/GameEngine';
import type { GameStateSnapshot } from '../../game/core/GameState';
import { CharacterPortraitLayer } from '../CharacterPortrait/CharacterPortraitLayer';
import { DialogueBox } from '../DialogueBox/DialogueBox';
import { HotspotOverlay } from '../Exploration/HotspotOverlay';
import { Part1FinaleOverlay } from '../Finale/Part1FinaleOverlay';
import { GameplayBottomBar } from './GameplayBottomBar';
import { GameplayTopBar } from './GameplayTopBar';
import { GameViewport } from './GameViewport';

interface GameplayStageProps {
  engine: GameEngine;
  state: GameStateSnapshot;
  isTouchViewport?: boolean;
  isCompactLandscape?: boolean;
  finaleOpen: boolean;
  isPart1FinaleReady: boolean;
  onStageClick: () => void;
  onOpenLog: () => void;
  onOpenDiting: () => void;
  onOpenProbe: () => void;
  onOpenFinale: () => void;
  onCloseFinale: () => void;
}

export function GameplayStage({
  engine,
  state,
  isTouchViewport = false,
  isCompactLandscape = false,
  finaleOpen,
  isPart1FinaleReady,
  onStageClick,
  onOpenLog,
  onOpenDiting,
  onOpenProbe,
  onOpenFinale,
  onCloseFinale,
}: GameplayStageProps) {
  return (
    <div
      className={`flex flex-1 flex-col items-center justify-center ${
        isTouchViewport ? 'min-h-0 p-0' : 'p-0 sm:p-3 lg:p-4'
      }`}
      style={{ backgroundColor: 'var(--ark-bg-letterbox)' }}
    >
      <div
        onClick={onStageClick}
        className={`ark-fade-in relative w-full overflow-hidden ${
          isTouchViewport
            ? 'h-full flex-1 max-w-none min-h-0'
            : state.settings.displayMode === 'cinematic_16_9'
              ? 'max-w-[1440px] min-h-[580px] sm:aspect-video'
              : 'h-screen min-h-[580px]'
        } ${isPart1FinaleReady && !finaleOpen ? 'cursor-pointer' : ''}`}
        style={{
          backgroundColor: 'var(--ark-bg-abyss)',
          border: isTouchViewport ? 'none' : '1px solid var(--ark-border-hairline)',
          boxShadow: isTouchViewport ? 'none' : 'var(--ark-shadow-panel)',
        }}
      >
        {/* 1. 主场景高清图片视口区域 */}
        <GameViewport engine={engine} state={state} mode="gameplay" isCompactLandscape={isCompactLandscape} />

        {/* 2. 顶部低存在感信息栏 */}
        <GameplayTopBar
          engine={engine}
          state={state}
          isCompactLandscape={isCompactLandscape}
          onOpenDiting={onOpenDiting}
          onOpenProbe={onOpenProbe}
        />

        {/* 3. 2D 人物立绘区域 */}
        <CharacterPortraitLayer
          engine={engine}
          portraits={state.activePortraits}
          reducedMotion={state.settings.reducedMotion}
        />

        {/* 4. 场景探索热点区域 */}
        <HotspotOverlay engine={engine} state={state} isCompactLandscape={isCompactLandscape} />

        {/* 5. 电影化对话框区域 */}
        <DialogueBox
          engine={engine}
          state={state}
          isCompactLandscape={isCompactLandscape}
          onOpenLog={onOpenLog}
          onFinalChapterEndAction={onOpenFinale}
        />

        {/* 6. 底部弱化功能栏 */}
        <GameplayBottomBar
          engine={engine}
          state={state}
          isCompactLandscape={isCompactLandscape}
          onOpenLog={onOpenLog}
        />

        {/* 7. 第一部终幕首尾呼应全景画面 */}
        {finaleOpen && (
          <Part1FinaleOverlay
            engine={engine}
            state={state}
            isCompactLandscape={isCompactLandscape}
            onReturnToScene={onCloseFinale}
          />
        )}
      </div>
    </div>
  );
}
