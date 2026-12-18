import { Suspense, lazy, useEffect, useState } from 'react';
import type { ScreenRouteId } from './routes/screenRoutes';
import { CharacterPortraitLayer } from '../components/CharacterPortrait/CharacterPortraitLayer';
import { DialogueBox } from '../components/DialogueBox/DialogueBox';
import { HotspotOverlay } from '../components/Exploration/HotspotOverlay';
import { GameplayBottomBar } from '../components/GameViewport/GameplayBottomBar';
import { GameplayTopBar } from '../components/GameViewport/GameplayTopBar';
import { GameViewport } from '../components/GameViewport/GameViewport';
import { MainMenu } from '../components/MainMenu/MainMenu';
import { GAME_CONFIG } from '../game/core/GameConfig';
import { useGameEngine } from '../hooks/useGameEngine';

const ArchivePanel = lazy(() =>
  import('../components/Archive/ArchivePanel').then((m) => ({ default: m.ArchivePanel })),
);
const ChapterSelect = lazy(() =>
  import('../components/ChapterSelect/ChapterSelect').then((m) => ({ default: m.ChapterSelect })),
);
const SaveLoadPanel = lazy(() =>
  import('../components/SaveLoad/SaveLoadPanel').then((m) => ({ default: m.SaveLoadPanel })),
);
const SettingsPanel = lazy(() =>
  import('../components/Settings/SettingsPanel').then((m) => ({ default: m.SettingsPanel })),
);
const DialogueLogModal = lazy(() =>
  import('../components/DialogueBox/DialogueLogModal').then((m) => ({ default: m.DialogueLogModal })),
);
const DitingInfoPanel = lazy(() =>
  import('../components/Hologram/DitingInfoPanel').then((m) => ({ default: m.DitingInfoPanel })),
);
const ProbeEarthPanel = lazy(() =>
  import('../components/Hologram/ProbeEarthPanel').then((m) => ({ default: m.ProbeEarthPanel })),
);

const SECONDARY_NAV_LINKS: Array<{ id: ScreenRouteId; label: string }> = [
  { id: 'main-menu', label: '主菜单' },
  { id: 'chapter-select', label: '章节' },
  { id: 'archive', label: '档案' },
  { id: 'save-load', label: '存档' },
  { id: 'settings', label: '设置' },
];

export function GameApp() {
  const { engine, state } = useGameEngine();
  const [logOpen, setLogOpen] = useState(false);
  const [ditingOpen, setDitingOpen] = useState(false);
  const [probeOpen, setProbeOpen] = useState(false);

  useEffect(() => {
    if (state.requestedHologramPanel === 'diting') {
      setDitingOpen(true);
      engine.clearRequestedHologramPanel();
    } else if (state.requestedHologramPanel === 'probe') {
      setProbeOpen(true);
      engine.clearRequestedHologramPanel();
    }
  }, [engine, state.requestedHologramPanel]);

  const isMainMenu = state.activeScreen === 'main-menu';
  const isGameplay = state.activeScreen === 'gameplay';
  const showSecondaryHeader = !isMainMenu && !isGameplay;

  return (
    <div
      className="flex min-h-screen flex-col"
      style={{ backgroundColor: 'var(--ark-bg-abyss)', color: 'var(--ark-text-primary)' }}
    >
      {/* 仅在章节/档案/存档/设置等辅助界面显示精简三区导航顶栏；主菜单与剧情视口保持电影级全沉浸 */}
      {showSecondaryHeader && (
        <header
          className="sticky top-0 z-40 flex h-14 items-center justify-between gap-6 px-4 sm:px-6 lg:px-8"
          style={{
            backgroundColor: 'rgba(6, 9, 15, 0.94)',
            borderBottom: '1px solid var(--ark-border-hairline)',
          }}
        >
          <button
            type="button"
            onClick={() => engine.navigateTo('main-menu')}
            className="text-base font-semibold tracking-wider whitespace-nowrap shrink-0"
            style={{ color: 'var(--ark-text-primary)' }}
          >
            {GAME_CONFIG.gameTitle}
          </button>

          <nav className="flex items-center gap-4 overflow-x-auto sm:gap-6" aria-label="系统导航">
            {SECONDARY_NAV_LINKS.map((item) => {
              const active = state.activeScreen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => engine.navigateTo(item.id)}
                  className="whitespace-nowrap shrink-0 border-b-2 py-4 text-xs font-medium transition-colors sm:text-sm"
                  style={{
                    borderColor: active ? 'var(--ark-accent-ice)' : 'transparent',
                    color: active ? 'var(--ark-text-primary)' : 'var(--ark-text-secondary)',
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => engine.navigateTo('gameplay')}
            className="ark-btn ark-btn-primary min-h-[34px] px-3 py-1 text-xs"
          >
            返回视口
          </button>
        </header>
      )}

      <main className="flex flex-1 flex-col">
        {isMainMenu && (
          <MainMenu
            engine={engine}
            state={state}
            onOpenDiting={() => setDitingOpen(true)}
          />
        )}

        {!isMainMenu && !isGameplay && (
          <Suspense
            fallback={
              <div className="flex flex-1 items-center justify-center p-12 text-xs font-mono-tabular" style={{ color: 'var(--ark-text-muted)' }}>
                正在载入界面模块...
              </div>
            }
          >
            {state.activeScreen === 'chapter-select' && <ChapterSelect engine={engine} state={state} />}
            {state.activeScreen === 'archive' && <ArchivePanel engine={engine} state={state} />}
            {state.activeScreen === 'save-load' && <SaveLoadPanel engine={engine} state={state} />}
            {state.activeScreen === 'settings' && <SettingsPanel engine={engine} state={state} />}
          </Suspense>
        )}

        {isGameplay && (
          <div
            className="flex flex-1 flex-col items-center justify-center p-0 sm:p-3 lg:p-4"
            style={{ backgroundColor: 'var(--ark-bg-letterbox)' }}
          >
            <div
              className={`ark-fade-in relative w-full overflow-hidden ${
                state.settings.displayMode === 'cinematic_16_9'
                  ? 'max-w-[1440px] min-h-[580px] sm:aspect-video'
                  : 'h-screen min-h-[580px]'
              }`}
              style={{
                backgroundColor: 'var(--ark-bg-abyss)',
                border: '1px solid var(--ark-border-hairline)',
                boxShadow: 'var(--ark-shadow-panel)',
              }}
            >
              {/* 1. 主场景高清图片视口区域 */}
              <GameViewport engine={engine} state={state} mode="gameplay" />

              {/* 2. 顶部低存在感信息栏 */}
              <GameplayTopBar
                engine={engine}
                state={state}
                onOpenDiting={() => setDitingOpen(true)}
                onOpenProbe={() => setProbeOpen(true)}
              />

              {/* 3. 2D 人物立绘区域 */}
              <CharacterPortraitLayer
                engine={engine}
                portraits={state.activePortraits}
                reducedMotion={state.settings.reducedMotion}
              />

              {/* 4. 场景探索热点区域 */}
              <HotspotOverlay engine={engine} state={state} />

              {/* 5. 电影化对话框区域 */}
              <DialogueBox
                engine={engine}
                state={state}
                onOpenLog={() => setLogOpen(true)}
              />

              {/* 6. 底部弱化功能栏 */}
              <GameplayBottomBar
                engine={engine}
                state={state}
                onOpenLog={() => setLogOpen(true)}
              />
            </div>
          </div>
        )}
      </main>

      {/* 按需懒加载全息终端与对话回看弹窗 */}
      <Suspense fallback={null}>
        {logOpen && (
          <DialogueLogModal
            open={logOpen}
            entries={state.dialogueHistory}
            onClose={() => setLogOpen(false)}
          />
        )}
        {ditingOpen && (
          <DitingInfoPanel
            open={ditingOpen}
            engine={engine}
            state={state}
            onClose={() => setDitingOpen(false)}
          />
        )}
        {probeOpen && (
          <ProbeEarthPanel
            open={probeOpen}
            onClose={() => setProbeOpen(false)}
          />
        )}
      </Suspense>
    </div>
  );
}
