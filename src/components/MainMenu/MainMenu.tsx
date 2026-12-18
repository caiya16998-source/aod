import { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, FolderArchive, Play, Radio, RotateCcw, Save, Settings, Volume2, VolumeX } from 'lucide-react';
import { GAME_CONFIG } from '../../game/core/GameConfig';
import type { GameEngine } from '../../game/core/GameEngine';
import type { GameStateSnapshot } from '../../game/core/GameState';
import type { SaveData } from '../../game/storage/StorageTypes';

interface MainMenuProps {
  engine: GameEngine;
  state: GameStateSnapshot;
  isTouchViewport?: boolean;
  isCompactLandscape?: boolean;
  onOpenDiting: () => void;
}

const prefetchGameplay = () => {
  void import('../GameViewport/GameplayStage');
};

export function MainMenu({
  engine,
  state,
  isTouchViewport = false,
  isCompactLandscape = false,
  onOpenDiting,
}: MainMenuProps) {
  const [latestSave, setLatestSave] = useState<SaveData | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void engine.listSaves().then((saves) => {
      if (active) {
        setLatestSave(saves.length > 0 ? saves[0] : null);
      }
    });
    return () => {
      active = false;
    };
  }, [engine, state.initialized]);

  const handleStartNew = () => {
    void engine.audioManager.playUiCue('SFX_UI_CONFIRM');
    void engine.enterChapter('CH_01', true);
  };

  const handleContinue = async () => {
    void engine.audioManager.playUiCue('SFX_UI_CONFIRM');
    if (latestSave) {
      const ok = await engine.loadSave(latestSave.saveId);
      if (!ok) {
        setStatusNotice('存档读取异常，已保持在主菜单。');
      }
      return;
    }
    setStatusNotice('当前尚无本地存档，已进入第一章《最优解》入口。');
    void engine.enterChapter('CH_01', true);
  };

  const menuItems = [
    {
      id: 'start',
      label: '开始游戏',
      meta: '第一章 · 最优解',
      icon: Play,
      primary: true,
      onClick: handleStartNew,
    },
    {
      id: 'continue',
      label: '继续游戏',
      meta: latestSave ? `${latestSave.chapterId} · ${latestSave.sceneId}` : '无存档记录',
      icon: RotateCcw,
      primary: false,
      onClick: () => void handleContinue(),
    },
    {
      id: 'chapters',
      label: '章节选择',
      meta: '第一部九章',
      icon: BookOpen,
      primary: false,
      onClick: () => {
        void engine.audioManager.playUiCue('SFX_UI_CONFIRM');
        engine.navigateTo('chapter-select');
      },
    },
    {
      id: 'saves',
      label: '存档管理',
      meta: latestSave ? '已有存档' : 'IndexedDB',
      icon: Save,
      primary: false,
      onClick: () => {
        void engine.audioManager.playUiCue('SFX_UI_CONFIRM');
        engine.navigateTo('save-load');
      },
    },
    {
      id: 'archive',
      label: '剧情档案',
      meta: `${state.unlockedArchives.filter((id) => !id.startsWith('INTERACTION_TEST_')).length}/${engine.archiveManager.listStoryEntries().length}`,
      icon: FolderArchive,
      primary: false,
      onClick: () => {
        void engine.audioManager.playUiCue('SFX_UI_CONFIRM');
        engine.openArchive('all');
      },
    },
    {
      id: 'settings',
      label: '游戏设置',
      meta: state.settings.graphicsQuality.toUpperCase(),
      icon: Settings,
      primary: false,
      onClick: () => {
        void engine.audioManager.playUiCue('SFX_UI_CONFIRM');
        engine.navigateTo('settings');
      },
    },
  ];

  return (
    <div
      className={`flex flex-1 flex-col items-center justify-center ${
        isTouchViewport ? 'min-h-0 p-0' : 'p-0 sm:p-4 lg:p-6'
      }`}
      style={{ backgroundColor: 'var(--ark-bg-letterbox)' }}
    >
      {/* 16:9 电影画幅主菜单容器（平板及手机端自动横屏最大化铺满） */}
      <section
        className={`ark-fade-in relative flex w-full flex-col justify-between overflow-hidden ${
          isTouchViewport
            ? 'h-full flex-1 max-w-none'
            : 'max-w-[1440px] sm:aspect-video sm:min-h-[600px]'
        }`}
        style={{
          backgroundColor: 'var(--ark-bg-abyss)',
          border: isTouchViewport ? 'none' : '1px solid var(--ark-border-hairline)',
          boxShadow: isTouchViewport ? 'none' : 'var(--ark-shadow-panel)',
        }}
        aria-label="主菜单"
      >
        {/* 主菜单电影视觉背景（首屏最高优先级直出，不阻塞于游戏场景与剧情包） */}
        <div className="absolute inset-0 z-0 overflow-hidden" style={{ backgroundColor: 'var(--ark-bg-abyss)' }}>
          <img
            src="/assets/scenes/ch09/SC_MAIN_MENU_BG.webp"
            alt="深空轨域·黑色十字架母舰主视觉背景"
            fetchPriority="high"
            decoding="async"
            className="h-full w-full object-cover"
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(95deg, rgba(6,9,15,0.92) 0%, rgba(6,9,15,0.68) 44%, rgba(6,9,15,0.28) 100%)',
            }}
          />
        </div>

        {/* 顶部低存在感版本与背景占位标注 */}
        <div
          className={`relative z-10 flex flex-wrap items-center justify-between gap-3 ${
            isCompactLandscape ? 'px-5 pt-2.5' : 'px-6 pt-5 sm:px-10 sm:pt-7'
          }`}
        >
          <div
            className="flex items-center gap-2.5 text-xs font-mono-tabular"
            style={{ color: 'var(--ark-text-secondary)' }}
          >
            <span>{GAME_CONFIG.partLabel}</span>
            <span aria-hidden="true">·</span>
            <span>第一至九章</span>
            <span aria-hidden="true">·</span>
            <span>v{GAME_CONFIG.gameVersion}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {state.audio.autoplayBlocked && (
              <button
                type="button"
                onClick={() => void engine.unlockAudio()}
                className="ark-btn ark-btn-primary min-h-[34px] px-3 py-1 text-xs whitespace-nowrap shrink-0"
              >
                <Volume2 className="h-3.5 w-3.5" style={{ color: 'var(--ark-accent-ice)' }} />
                激活声音
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                const nextMuted = !state.settings.muted;
                engine.updateSettings({ muted: nextMuted });
                if (!nextMuted) {
                  void engine.audioManager.playUiCue('SFX_UI_CONFIRM');
                }
              }}
              className="ark-btn ark-btn-secondary min-h-[34px] px-2.5 py-1 text-xs whitespace-nowrap shrink-0"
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
                onOpenDiting();
              }}
              className="ark-btn ark-btn-secondary min-h-[34px] px-3 py-1 text-xs whitespace-nowrap shrink-0"
            >
              <Radio className="h-3.5 w-3.5" style={{ color: 'var(--ark-accent-ice)' }} />
              谛听终端
            </button>
          </div>
        </div>

        {/* 中下部电影海报排版与六项核心菜单 */}
        <div
          className={`relative z-10 flex flex-1 flex-col ${
            isCompactLandscape
              ? 'justify-center px-5 py-2'
              : 'justify-end px-6 py-8 sm:px-10 sm:py-10 lg:px-14 lg:py-12'
          }`}
        >
          <div
            className={
              isCompactLandscape
                ? 'grid w-full grid-cols-12 items-end gap-5'
                : 'max-w-xl'
            }
          >
            <div className={isCompactLandscape ? 'col-span-5' : undefined}>
              <p
                className="text-xs font-mono-tabular tracking-[0.32em]"
                style={{ color: 'var(--ark-accent-ice)' }}
              >
                {GAME_CONFIG.englishTitle}
              </p>
              <h1
                className={`text-balance font-semibold tracking-[0.14em] ${
                  isCompactLandscape ? 'mt-1.5' : 'mt-2.5'
                }`}
                style={{
                  fontSize: 'var(--ark-text-display)',
                  lineHeight: 1.12,
                  color: 'var(--ark-text-primary)',
                }}
              >
                {GAME_CONFIG.gameTitle}
              </h1>
              <p
                className={`max-w-md leading-relaxed ${
                  isCompactLandscape ? 'mt-2 text-xs' : 'mt-3 text-xs sm:text-sm'
                }`}
                style={{ color: 'var(--ark-text-secondary)' }}
              >
                方舟装的从来不是动物，是活下去的念头……
              </p>
            </div>

            <div className={isCompactLandscape ? 'col-span-7' : undefined}>
              {/* 垂直精简电影菜单（手机横屏自动排为紧凑双列，零滚动铺满） */}
              <nav
                className={
                  isCompactLandscape
                    ? 'grid grid-cols-2 gap-2'
                    : 'mt-7 flex max-w-sm flex-col gap-2'
                }
                aria-label="游戏主菜单操作"
              >
                {menuItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={item.onClick}
                      onMouseEnter={item.id === 'start' || item.id === 'continue' ? prefetchGameplay : undefined}
                      onFocus={item.id === 'start' || item.id === 'continue' ? prefetchGameplay : undefined}
                      className={`ark-btn group w-full justify-between text-left ${
                        isCompactLandscape ? 'px-3 py-2' : 'px-4 py-2.5'
                      } ${item.primary ? 'ark-btn-primary' : 'ark-btn-secondary'}`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className="h-4 w-4 shrink-0"
                          style={{
                            color: item.primary ? 'var(--ark-accent-ice)' : 'var(--ark-text-secondary)',
                          }}
                        />
                        <span className="truncate tracking-wider">{item.label}</span>
                      </span>
                      <span className="flex items-center gap-1.5 text-[11px] font-mono-tabular shrink-0">
                        {!isCompactLandscape && (
                          <span style={{ color: 'var(--ark-text-muted)' }}>{item.meta}</span>
                        )}
                        <ArrowRight
                          className="h-3.5 w-3.5 opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100"
                          style={{ color: 'var(--ark-accent-ice)' }}
                        />
                      </span>
                    </button>
                  );
                })}
              </nav>

              {statusNotice && (
                <p className="mt-2 text-xs" style={{ color: 'var(--ark-accent-ice)' }}>
                  {statusNotice}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* 底部极简信息行 */}
        <footer
          className={`relative z-10 flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono-tabular ${
            isCompactLandscape ? 'px-5 py-2' : 'px-6 py-3.5 sm:px-10'
          }`}
          style={{
            borderTop: '1px solid var(--ark-border-hairline)',
            backgroundColor: 'rgba(6, 9, 15, 0.72)',
            color: 'var(--ark-text-muted)',
          }}
        >
          <span>{GAME_CONFIG.stageLabel}</span>
          <span>
            {state.initialized
              ? '系统已就绪 · 9 章正式剧情与高清视口在线'
              : '系统初始化中'}
          </span>
        </footer>
      </section>
    </div>
  );
}
