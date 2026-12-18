import { useEffect, useState } from 'react';
import { ArrowLeft, BookOpen, Eye, EyeOff, FolderArchive, Home, Volume2, VolumeX } from 'lucide-react';
import { GAME_CONFIG } from '../../game/core/GameConfig';
import type { GameEngine } from '../../game/core/GameEngine';
import type { GameStateSnapshot } from '../../game/core/GameState';

interface Part1FinaleOverlayProps {
  engine: GameEngine;
  state: GameStateSnapshot;
  isCompactLandscape?: boolean;
  onReturnToScene: () => void;
}

const FINALE_IMAGE_PATH = '/assets/scenes/ch09/SC_MAIN_MENU_BG.webp';

/**
 * 第一部终幕画面（与主菜单深空母舰主视觉首尾呼应）：
 * 玩家在第九章最终节点（NODE_CH09_END）点击画面或终章按钮后进入，
 * 展示地球、升空方舟与群星间黑色十字架母舰的完整全景。
 */
export function Part1FinaleOverlay({
  engine,
  state,
  isCompactLandscape = false,
  onReturnToScene,
}: Part1FinaleOverlayProps) {
  const [hideOverlayText, setHideOverlayText] = useState(false);
  const [imageLoadError, setImageLoadError] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (hideOverlayText) {
          setHideOverlayText(false);
        } else {
          onReturnToScene();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [hideOverlayText, onReturnToScene]);

  return (
    <section
      className="ark-fade-in absolute inset-0 z-40 flex flex-col justify-between overflow-hidden select-none"
      style={{ backgroundColor: 'var(--ark-bg-abyss)' }}
      aria-label="第一部终幕画面"
      onClick={(e) => e.stopPropagation()}
    >
      {/* 底层首尾呼应深空全景图：地球、升空方舟与群星间黑色十字架母舰 */}
      <div
        className="absolute inset-0 z-0 overflow-hidden"
        style={{
          background:
            'radial-gradient(circle at 22% 78%, rgba(30, 64, 110, 0.35), rgba(6, 9, 15, 0.98) 65%)',
        }}
      >
        {!imageLoadError ? (
          <img
            src={FINALE_IMAGE_PATH}
            alt="地球、升空方舟与深空黑色十字架母舰首尾呼应全景"
            referrerPolicy="no-referrer"
            draggable={false}
            onError={() => setImageLoadError(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center p-8 text-center">
            <div className="space-y-2">
              <p className="text-xs font-mono-tabular tracking-[0.28em]" style={{ color: 'var(--ark-accent-ice)' }}>
                {GAME_CONFIG.englishTitle}
              </p>
              <p className="text-lg font-semibold" style={{ color: 'var(--ark-text-primary)' }}>
                {GAME_CONFIG.gameTitle} · 第一部 完
              </p>
            </div>
          </div>
        )}
      </div>

      {/* 与主菜单一致的左强右弱电影级渐变遮罩（纯观赏模式时淡出以完整保留画面） */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 transition-opacity duration-300"
        style={{
          opacity: hideOverlayText ? 0 : 1,
          background:
            'linear-gradient(95deg, rgba(6,9,15,0.90) 0%, rgba(6,9,15,0.62) 42%, rgba(6,9,15,0.22) 100%)',
        }}
      />

      {/* 顶部栏：章节完结标识与纯画面观赏切换 */}
      <div
        className={`relative z-10 flex flex-wrap items-center justify-between gap-3 ${
          isCompactLandscape ? 'px-5 pt-3' : 'px-6 pt-5 sm:px-10 sm:pt-7'
        }`}
      >
        <div
          className={`flex items-center gap-2.5 text-xs font-mono-tabular transition-opacity duration-300 ${
            hideOverlayText ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
          style={{ color: 'var(--ark-text-secondary)' }}
        >
          <span>{GAME_CONFIG.partLabel}</span>
          <span aria-hidden="true">·</span>
          <span>第一至九章</span>
          <span aria-hidden="true">·</span>
          <span style={{ color: 'var(--ark-accent-ice)' }}>全篇完</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              void engine.audioManager.playUiCue('SFX_UI_CONFIRM');
              setHideOverlayText((prev) => !prev);
            }}
            className="ark-btn ark-btn-secondary min-h-[34px] px-3 py-1 text-xs whitespace-nowrap shrink-0"
            title={hideOverlayText ? '显示文字与操作' : '隐藏文字欣赏全图'}
          >
            {hideOverlayText ? (
              <Eye className="h-3.5 w-3.5" style={{ color: 'var(--ark-accent-ice)' }} />
            ) : (
              <EyeOff className="h-3.5 w-3.5" style={{ color: 'var(--ark-accent-ice)' }} />
            )}
            <span>{hideOverlayText ? '显示文字' : '隐藏文字'}</span>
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
        </div>
      </div>

      {/* 中下部电影排版：直接呼应开始界面的标题与核心台词 */}
      <div
        className={`relative z-10 flex min-h-0 flex-1 flex-col justify-end overflow-y-auto transition-opacity duration-300 ${
          isCompactLandscape ? 'px-5 py-3' : 'px-6 py-8 sm:px-10 sm:py-10 lg:px-14 lg:py-12'
        } ${hideOverlayText ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
      >
        <div className={isCompactLandscape ? 'max-w-2xl' : 'max-w-xl'}>
          <p
            className="text-xs font-mono-tabular tracking-[0.32em]"
            style={{ color: 'var(--ark-accent-ice)' }}
          >
            {GAME_CONFIG.englishTitle}
          </p>
          <h2
            className={`${isCompactLandscape ? 'mt-1.5' : 'mt-2.5'} text-balance font-semibold tracking-[0.14em]`}
            style={{
              fontSize: 'var(--ark-text-display)',
              lineHeight: 1.12,
              color: 'var(--ark-text-primary)',
            }}
          >
            {GAME_CONFIG.gameTitle}
          </h2>
          <p
            className={`${isCompactLandscape ? 'mt-1.5' : 'mt-3'} max-w-md text-xs leading-relaxed sm:text-sm`}
            style={{ color: 'var(--ark-text-primary)' }}
          >
            方舟装的从来不是动物，是活下去的念头……
          </p>

          <div
            className={`${isCompactLandscape ? 'mt-2.5 pt-2.5' : 'mt-5 pt-4'} max-w-md text-xs leading-relaxed sm:text-sm`}
            style={{
              borderTop: '1px solid var(--ark-border-hairline)',
              color: 'var(--ark-text-secondary)',
            }}
          >
            <p>方舟穿过云层，向群星之间那座等待已久的黑色十字架飞去。</p>
            <p className="mt-1 font-medium" style={{ color: 'var(--ark-accent-ice)' }}>
              ——《末日方舟》第一部 完。
            </p>
          </div>

          <nav
            className={`${isCompactLandscape ? 'mt-3 gap-2' : 'mt-7 gap-2.5'} flex flex-wrap items-center`}
            aria-label="终幕导航"
          >
            <button
              type="button"
              onClick={() => {
                void engine.audioManager.playUiCue('SFX_UI_CONFIRM');
                engine.navigateTo('main-menu');
              }}
              className={`ark-btn ark-btn-primary whitespace-nowrap shrink-0 ${
                isCompactLandscape ? 'min-h-[32px] px-3 py-1 text-xs' : ''
              }`}
            >
              <Home className="h-4 w-4" style={{ color: 'var(--ark-accent-ice)' }} />
              <span>返回主菜单</span>
            </button>

            <button
              type="button"
              onClick={() => {
                void engine.audioManager.playUiCue('SFX_UI_CONFIRM');
                engine.navigateTo('chapter-select');
              }}
              className={`ark-btn ark-btn-secondary whitespace-nowrap shrink-0 ${
                isCompactLandscape ? 'min-h-[32px] px-3 py-1 text-xs' : ''
              }`}
            >
              <BookOpen className="h-4 w-4" style={{ color: 'var(--ark-text-secondary)' }} />
              <span>章节选择</span>
            </button>

            <button
              type="button"
              onClick={() => {
                void engine.audioManager.playUiCue('SFX_UI_CONFIRM');
                engine.openArchive('all');
              }}
              className={`ark-btn ark-btn-secondary whitespace-nowrap shrink-0 ${
                isCompactLandscape ? 'min-h-[32px] px-3 py-1 text-xs' : ''
              }`}
            >
              <FolderArchive className="h-4 w-4" style={{ color: 'var(--ark-text-secondary)' }} />
              <span>剧情档案</span>
            </button>

            <button
              type="button"
              onClick={onReturnToScene}
              className={`ark-btn ark-btn-ghost whitespace-nowrap shrink-0 ${
                isCompactLandscape ? 'min-h-[32px] px-3 py-1 text-xs' : ''
              }`}
            >
              <ArrowLeft className="h-4 w-4" />
              <span>回到终幕对话</span>
            </button>
          </nav>
        </div>
      </div>

      {/* 底部信息行：与主菜单底部结构呼应 */}
      <footer
        className={`relative z-10 flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono-tabular transition-opacity duration-300 ${
          isCompactLandscape ? 'px-5 py-2' : 'px-6 py-3.5 sm:px-10'
        } ${hideOverlayText ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
        style={{
          borderTop: '1px solid var(--ark-border-hairline)',
          backgroundColor: 'rgba(6, 9, 15, 0.72)',
          color: 'var(--ark-text-muted)',
        }}
      >
        <span>第一部 · 第九章《恐龙人》终章</span>
        <span>从江底五十米的静默巨构，到群星之间的黑色十字架</span>
      </footer>
    </section>
  );
}
