import { Suspense, lazy, useEffect, useState } from 'react';
import type { ScreenRouteId } from './routes/screenRoutes';
import { MainMenu } from '../components/MainMenu/MainMenu';
import { GAME_CONFIG } from '../game/core/GameConfig';
import { useGameEngine } from '../hooks/useGameEngine';
import { useTouchLandscapeShell } from '../hooks/useTouchLandscapeShell';

const GameplayStage = lazy(() =>
  import('../components/GameViewport/GameplayStage').then((m) => ({ default: m.GameplayStage })),
);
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
  const touchShell = useTouchLandscapeShell();
  const [logOpen, setLogOpen] = useState(false);
  const [ditingOpen, setDitingOpen] = useState(false);
  const [probeOpen, setProbeOpen] = useState(false);
  const [finaleOpen, setFinaleOpen] = useState(false);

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

  const isAnyTestMode = Boolean(
    state.isEngineTestMode ||
      state.isSceneTestMode ||
      state.isCharacterTestMode ||
      state.isInteractionTestMode ||
      state.isSystemTestMode,
  );
  const isFinalChapterEndNode = Boolean(
    isGameplay && state.currentNode?.nodeId === 'NODE_CH09_END' && !isAnyTestMode,
  );
  const isPart1FinaleReady = Boolean(
    isFinalChapterEndNode &&
      !state.isPresentationLocked &&
      state.dialoguePlaybackState !== 'typing' &&
      !state.activeObservation.open &&
      !logOpen &&
      !ditingOpen &&
      !probeOpen,
  );

  useEffect(() => {
    if (!isFinalChapterEndNode && finaleOpen) {
      setFinaleOpen(false);
    }
  }, [finaleOpen, isFinalChapterEndNode]);

  const handleOpenFinale = () => {
    if (!isPart1FinaleReady || finaleOpen) return;
    void engine.audioManager.playUiCue('SFX_UI_CONFIRM');
    void engine.audioManager.playBgm('BGM_MAIN_MENU');
    setFinaleOpen(true);
  };

  const handleCloseFinale = () => {
    void engine.audioManager.playUiCue('SFX_UI_BACK');
    const currentScene = engine.sceneManager.getCurrentScene();
    if (currentScene?.musicId) {
      void engine.audioManager.playBgm(currentScene.musicId);
    }
    setFinaleOpen(false);
  };

  const handleGameplayStageClick = () => {
    if (!isFinalChapterEndNode || finaleOpen || state.isPresentationLocked || state.activeObservation.open) {
      return;
    }
    if (logOpen || ditingOpen || probeOpen) {
      return;
    }
    if (state.dialoguePlaybackState === 'typing') {
      engine.revealDialogueImmediately();
      return;
    }
    handleOpenFinale();
  };

  return (
    <div
      className="ark-app-shell flex min-h-screen flex-col"
      style={{ backgroundColor: 'var(--ark-bg-abyss)', color: 'var(--ark-text-primary)' }}
    >
      {/* 仅在章节/档案/存档/设置等辅助界面显示精简三区导航顶栏；主菜单与剧情视口保持电影级全沉浸 */}
      {showSecondaryHeader && (
        <header
          className={`sticky top-0 z-40 flex items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 ${
            touchShell.isCompactLandscape ? 'h-11' : 'h-14'
          }`}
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

      <main className={`flex flex-1 flex-col ${touchShell.isTouchDevice ? 'min-h-0' : ''}`}>
        {isMainMenu && (
          <MainMenu
            engine={engine}
            state={state}
            isTouchViewport={touchShell.isTouchDevice}
            isCompactLandscape={touchShell.isCompactLandscape}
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
          <Suspense
            fallback={
              <div className="flex flex-1 items-center justify-center p-12 text-xs font-mono-tabular" style={{ color: 'var(--ark-text-muted)' }}>
                正在载入剧情视口...
              </div>
            }
          >
            <GameplayStage
              engine={engine}
              state={state}
              isTouchViewport={touchShell.isTouchDevice}
              isCompactLandscape={touchShell.isCompactLandscape}
              finaleOpen={finaleOpen}
              isPart1FinaleReady={isPart1FinaleReady}
              onStageClick={handleGameplayStageClick}
              onOpenLog={() => setLogOpen(true)}
              onOpenDiting={() => setDitingOpen(true)}
              onOpenProbe={() => setProbeOpen(true)}
              onOpenFinale={handleOpenFinale}
              onCloseFinale={handleCloseFinale}
            />
          </Suspense>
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
