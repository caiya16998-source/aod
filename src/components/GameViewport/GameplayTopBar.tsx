import { memo } from 'react';
import { Box, Compass, FlaskConical, Globe2, HardDrive, Home, Radio, Settings, Users, Volume2, VolumeX } from 'lucide-react';
import type { GameEngine } from '../../game/core/GameEngine';
import type { GameStateSnapshot } from '../../game/core/GameState';
import { formatChapterNumber } from '../../utils/formatters';

interface GameplayTopBarProps {
  engine: GameEngine;
  state: GameStateSnapshot;
  isCompactLandscape?: boolean;
  onOpenDiting: () => void;
  onOpenProbe: () => void;
}

/**
 * 游戏主界面顶部低存在感信息栏：
 * 显示当前章节与当前场景，并提供菜单、设置、音轨静音、全息终端与独立测试套件快捷入口。
 */
export const GameplayTopBar = memo(function GameplayTopBar({
  engine,
  state,
  isCompactLandscape = false,
  onOpenDiting,
  onOpenProbe,
}: GameplayTopBarProps) {
  const chapter = engine.chapterManager.getChapter(state.currentChapterId);
  const scene = engine.sceneManager.getScene(state.currentSceneId);
  const btnSizeClass = isCompactLandscape
    ? 'min-h-[26px] px-1.5 py-0.5 text-[11px]'
    : 'min-h-[32px] px-2 py-1 text-xs';

  return (
    <header
      onClick={(e) => e.stopPropagation()}
      className={`absolute inset-x-0 top-0 z-20 flex items-center justify-between ${
        isCompactLandscape ? 'h-9 gap-2 px-2.5' : 'h-11 gap-3 px-3 sm:px-5'
      }`}
      style={{
        backgroundColor: 'rgba(6, 9, 15, 0.78)',
        borderBottom: '1px solid var(--ark-border-hairline)',
      }}
    >
      {/* 左侧：当前章节与场景 */}
      <div className="flex min-w-0 items-center gap-2 text-xs">
        <span className="font-semibold whitespace-nowrap shrink-0" style={{ color: 'var(--ark-text-primary)' }}>
          {state.isSystemTestMode
            ? `${state.activeSystemTestId ?? 'SYSTEM_TEST'} · 存档与音频校验`
            : state.isInteractionTestMode
              ? `${state.activeInteractionTestId ?? 'INTERACTION_TEST'} · 场景交互与档案校验`
              : state.isCharacterTestMode
                ? `${state.activeCharacterTestId ?? 'CHARACTER_TEST'} · 人物立绘演出校验`
                : state.isSceneTestMode
                  ? `${state.activeSceneTestId ?? 'SCENE_TEST'} · 场景镜头校验`
                  : state.isEngineTestMode
                    ? 'ENGINE_TEST · 引擎校验'
                    : chapter
                      ? `${formatChapterNumber(chapter.chapterNumber)}《${chapter.title}》`
                      : state.currentChapterId}
        </span>
        <span aria-hidden="true" style={{ color: 'var(--ark-text-muted)' }}>
          /
        </span>
        <span className="truncate font-mono-tabular" style={{ color: 'var(--ark-text-secondary)' }}>
          {scene?.sceneName ?? state.currentSceneId}
        </span>
      </div>

      {/* 右侧：克制的快捷功能操作 */}
      <div className="flex items-center gap-1 shrink-0">
        {state.audio.autoplayBlocked && (
          <button
            type="button"
            onClick={() => void engine.unlockAudio()}
            className="ark-btn ark-btn-primary min-h-[26px] px-2 py-0.5 text-[11px] whitespace-nowrap shrink-0"
            title="浏览器限制自动播放，点击恢复音频输出"
          >
            <Volume2 className="h-3.5 w-3.5" style={{ color: 'var(--ark-accent-ice)' }} />
            <span>激活声音</span>
          </button>
        )}
        <button
          type="button"
          onClick={() =>
            state.isSystemTestMode
              ? void engine.exitSystemTest()
              : void engine.enterSystemTest('SYSTEM_TEST_01')
          }
          className={`ark-btn ark-btn-ghost ${btnSizeClass} whitespace-nowrap shrink-0`}
          style={
            state.isSystemTestMode
              ? { borderColor: 'var(--ark-border-accent)', color: 'var(--ark-accent-ice)' }
              : undefined
          }
          title={
            state.isSystemTestMode
              ? '退出独立系统测试并返回第一章'
              : '运行独立 SYSTEM_TEST 存档加固与 5 通道音频测试套件'
          }
        >
          <HardDrive className="h-3.5 w-3.5" style={{ color: 'var(--ark-accent-ice)' }} />
          {!isCompactLandscape && (
            <span className="hidden lg:inline">{state.isSystemTestMode ? '退出系统测试' : '系统测试'}</span>
          )}
        </button>
        <button
          type="button"
          onClick={() =>
            state.isInteractionTestMode
              ? void engine.exitInteractionTest()
              : void engine.enterInteractionTest('INTERACTION_TEST_01')
          }
          className={`ark-btn ark-btn-ghost ${btnSizeClass} whitespace-nowrap shrink-0`}
          style={
            state.isInteractionTestMode
              ? { borderColor: 'var(--ark-border-accent)', color: 'var(--ark-accent-ice)' }
              : undefined
          }
          title={
            state.isInteractionTestMode
              ? '退出独立交互测试并返回第一章'
              : '运行独立 INTERACTION_TEST 热点、线索与档案系统测试套件'
          }
        >
          <Compass className="h-3.5 w-3.5" style={{ color: 'var(--ark-accent-ice)' }} />
          {!isCompactLandscape && (
            <span className="hidden lg:inline">{state.isInteractionTestMode ? '退出交互测试' : '交互测试'}</span>
          )}
        </button>
        <button
          type="button"
          onClick={() =>
            state.isCharacterTestMode
              ? void engine.exitCharacterTest()
              : void engine.enterCharacterTest('CHARACTER_TEST_01')
          }
          className={`ark-btn ark-btn-ghost ${btnSizeClass} whitespace-nowrap shrink-0`}
          style={
            state.isCharacterTestMode
              ? { borderColor: 'var(--ark-border-accent)', color: 'var(--ark-accent-ice)' }
              : undefined
          }
          title={
            state.isCharacterTestMode
              ? '退出独立人物测试并返回第一章'
              : '运行独立 CHARACTER_TEST 人物立绘与演出测试套件'
          }
        >
          <Users className="h-3.5 w-3.5" style={{ color: 'var(--ark-accent-ice)' }} />
          {!isCompactLandscape && (
            <span className="hidden lg:inline">{state.isCharacterTestMode ? '退出人物测试' : '人物测试'}</span>
          )}
        </button>
        <button
          type="button"
          onClick={() => (state.isSceneTestMode ? void engine.exitSceneTest() : void engine.enterSceneTest('SCENE_TEST_01'))}
          className={`ark-btn ark-btn-ghost ${btnSizeClass} whitespace-nowrap shrink-0`}
          style={
            state.isSceneTestMode
              ? { borderColor: 'var(--ark-border-accent)', color: 'var(--ark-accent-ice)' }
              : undefined
          }
          title={state.isSceneTestMode ? '退出独立场景测试并返回第一章' : '运行独立 SCENE_TEST 空间场景与镜头测试套件'}
        >
          <Box className="h-3.5 w-3.5" style={{ color: 'var(--ark-accent-ice)' }} />
          {!isCompactLandscape && (
            <span className="hidden lg:inline">{state.isSceneTestMode ? '退出场景测试' : '场景测试'}</span>
          )}
        </button>
        <button
          type="button"
          onClick={() => (state.isEngineTestMode ? void engine.exitEngineTest() : void engine.startEngineTest())}
          className={`ark-btn ark-btn-ghost ${btnSizeClass} whitespace-nowrap shrink-0`}
          style={
            state.isEngineTestMode
              ? { borderColor: 'var(--ark-border-accent)', color: 'var(--ark-accent-ice)' }
              : undefined
          }
          title={state.isEngineTestMode ? '退出独立测试并返回第一章' : '运行独立 ENGINE_TEST 剧情引擎验证脚本'}
        >
          <FlaskConical className="h-3.5 w-3.5" style={{ color: 'var(--ark-accent-ice)' }} />
          {!isCompactLandscape && (
            <span className="hidden lg:inline">{state.isEngineTestMode ? '退出测试' : '引擎测试'}</span>
          )}
        </button>
        <button
          type="button"
          onClick={onOpenDiting}
          className={`ark-btn ark-btn-ghost ${btnSizeClass} whitespace-nowrap shrink-0`}
          title="打开谛听信息面板"
        >
          <Radio className="h-3.5 w-3.5" style={{ color: 'var(--ark-accent-ice)' }} />
          <span className="hidden md:inline">谛听</span>
        </button>
        <button
          type="button"
          onClick={onOpenProbe}
          className={`ark-btn ark-btn-ghost ${btnSizeClass} whitespace-nowrap shrink-0`}
          title="打开地下探针与地球数据框架"
        >
          <Globe2 className="h-3.5 w-3.5" style={{ color: 'var(--ark-accent-ice)' }} />
          <span className="hidden md:inline">探针</span>
        </button>
        <button
          type="button"
          onClick={() => {
            const nextMuted = !state.settings.muted;
            engine.updateSettings({ muted: nextMuted });
            if (!nextMuted) {
              void engine.audioManager.playUiCue('SFX_UI_CONFIRM');
            }
          }}
          className={`ark-btn ark-btn-ghost ${btnSizeClass} whitespace-nowrap shrink-0`}
          title={state.settings.muted ? '取消静音' : '全局静音'}
          aria-label={state.settings.muted ? '取消静音' : '全局静音'}
        >
          {state.settings.muted ? (
            <VolumeX className="h-3.5 w-3.5" style={{ color: 'var(--ark-status-warning)' }} />
          ) : (
            <Volume2 className="h-3.5 w-3.5" style={{ color: 'var(--ark-accent-ice)' }} />
          )}
        </button>
        <button
          type="button"
          onClick={() => {
            void engine.audioManager.playUiCue('SFX_UI_CONFIRM');
            engine.navigateTo('settings');
          }}
          className={`ark-btn ark-btn-ghost ${btnSizeClass} whitespace-nowrap shrink-0`}
          title="游戏设置"
        >
          <Settings className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">设置</span>
        </button>
        <button
          type="button"
          onClick={() => {
            void engine.audioManager.playUiCue('SFX_UI_BACK');
            engine.navigateTo('main-menu');
          }}
          className={`ark-btn ark-btn-ghost ${btnSizeClass} whitespace-nowrap shrink-0`}
          title="返回主菜单"
        >
          <Home className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">菜单</span>
        </button>
      </div>
    </header>
  );
});
