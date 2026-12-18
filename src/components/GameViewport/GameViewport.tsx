import { Suspense, lazy, memo, useEffect, useRef } from 'react';
import {
  AlertTriangle,
  Camera,
  FastForward,
} from 'lucide-react';
import type { GameEngine } from '../../game/core/GameEngine';
import type { GameStateSnapshot } from '../../game/core/GameState';
import { StatusIndicator } from '../Hologram/StatusIndicator';

const TestModeToolbar = lazy(() =>
  import('./TestModeToolbar').then((m) => ({ default: m.TestModeToolbar })),
);

interface GameViewportProps {
  engine: GameEngine;
  state: GameStateSnapshot;
  mode?: 'gameplay' | 'backdrop';
  isCompactLandscape?: boolean;
}

export const GameViewport = memo(function GameViewport({
  engine,
  state,
  mode = 'gameplay',
  isCompactLandscape = false,
}: GameViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef<{ active: boolean; moved: boolean; lastX: number; lastY: number }>({
    active: false,
    moved: false,
    lastX: 0,
    lastY: 0,
  });

  const currentScene = engine.sceneManager.getScene(state.currentSceneId);
  const shots = currentScene ? engine.cameraManager.getShotsByScene(currentScene.sceneId) : [];
  const scene3DPlaceholder = currentScene
    ? engine.resourceManager.resolveOrPlaceholder(currentScene.scene3DAsset)
    : null;

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    engine.mountViewport(el);
    return () => {
      engine.unmountViewport();
    };
  }, [engine]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode !== 'gameplay') return;
    if (state.firstPersonCamera.active && state.firstPersonCamera.allowLookControl) {
      draggingRef.current = { active: true, moved: false, lastX: e.clientX, lastY: e.clientY };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode !== 'gameplay') return;
    if (draggingRef.current.active && state.firstPersonCamera.active) {
      const dx = e.clientX - draggingRef.current.lastX;
      const dy = e.clientY - draggingRef.current.lastY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
        draggingRef.current.moved = true;
      }
      draggingRef.current.lastX = e.clientX;
      draggingRef.current.lastY = e.clientY;
      const isCssRotated =
        typeof document !== 'undefined' &&
        document.documentElement.dataset.arkLandscapeRotated === 'true';
      const localDx = isCssRotated ? dy : dx;
      const localDy = isCssRotated ? -dx : dy;
      engine.adjustFirstPersonLook(-localDx * 0.28, -localDy * 0.22);
      return;
    }
    engine.handleViewportPointerMove(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode !== 'gameplay') return;
    const wasDragging = draggingRef.current.active && draggingRef.current.moved;
    draggingRef.current.active = false;
    draggingRef.current.moved = false;
    if (!wasDragging) {
      engine.handleViewportPointerClick(e.clientX, e.clientY);
    }
  };

  const transitionBg =
    state.transitionType === 'hologram_dissolve'
      ? 'rgba(10, 26, 44, 0.94)'
      : state.transitionType === 'water_veil'
        ? 'rgba(6, 18, 34, 0.94)'
        : 'rgba(3, 6, 11, 0.98)';

  return (
    <div className="relative h-full w-full overflow-hidden" style={{ backgroundColor: 'var(--ark-bg-abyss)' }}>
      {/* 若当前场景配有正式高清图片路径 (imagePath) 或处于主菜单 backdrop 模式，优先以电影级背景图片展示 */}
      {(mode === 'backdrop' || currentScene?.imagePath) && (
        <div className="absolute inset-0 z-0 overflow-hidden">
          <img
            src={mode === 'backdrop' ? '/assets/scenes/ch09/SC_MAIN_MENU_BG.webp' : currentScene?.imagePath}
            alt={mode === 'backdrop' ? '深空轨域·黑色十字架母舰主视觉背景' : (currentScene?.sceneName ?? '场景背景')}
            decoding="async"
            fetchPriority="high"
            className="h-full w-full object-cover transition-transform duration-1000"
            style={{
              transform: state.isCameraAnimating ? 'scale(1.04)' : 'scale(1.0)',
            }}
          />
        </div>
      )}

      {/* 空间测试视口容器：仅在无正式高清图片底图的独立测试场景（如 SCENE_TEST / SYSTEM_TEST）时激活 */}
      {mode === 'gameplay' && !currentScene?.imagePath && (
        <div
          ref={mountRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={() => {
            draggingRef.current.active = false;
          }}
          className={`relative z-10 flex h-full w-full items-center justify-center overflow-hidden ${state.firstPersonCamera.active ? 'cursor-grab active:cursor-grabbing' : ''}`}
          style={{
            background:
              'radial-gradient(circle at 50% 42%, rgba(56, 189, 248, 0.14), rgba(6, 9, 15, 0.98) 72%)',
          }}
          aria-label="空间测试场景视口"
        >
          <div
            className="pointer-events-none flex flex-col items-center gap-2 text-center transition-transform duration-150"
            style={{
              transform: state.firstPersonCamera.active
                ? `translate(${Math.round(-state.firstPersonCamera.yawDeg * 2.4)}px, ${Math.round(state.firstPersonCamera.pitchDeg * 1.8)}px)`
                : undefined,
            }}
          >
            <div
              className="h-24 w-24 border border-sky-400/35 rotate-45 flex items-center justify-center"
              style={{ boxShadow: '0 0 40px rgba(56, 189, 248, 0.12)' }}
            >
              <div className="h-12 w-12 border border-sky-300/45" />
            </div>
            <p className="mt-4 text-xs font-mono-tabular tracking-widest" style={{ color: 'var(--ark-accent-ice)' }}>
              {currentScene?.sceneId ?? 'SPATIAL_TEST_STAGE'}
            </p>
            <p className="text-sm font-medium" style={{ color: 'var(--ark-text-primary)' }}>
              {currentScene?.sceneName ?? '空间测试参考舞台'}
            </p>
          </div>
        </div>
      )}

      {/* 电影边缘暗角（纯 CSS 渐变，零 backdrop-blur） */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            mode === 'backdrop'
              ? 'linear-gradient(95deg, rgba(6,9,15,0.92) 0%, rgba(6,9,15,0.68) 44%, rgba(6,9,15,0.28) 100%)'
              : 'linear-gradient(180deg, rgba(6,9,15,0.52) 0%, rgba(6,9,15,0) 18%, rgba(6,9,15,0) 68%, rgba(6,9,15,0.72) 100%)',
        }}
      />

      {/* 场景转场遮罩层（纯透明度过渡，零 backdrop-blur） */}
      {mode === 'gameplay' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-25 transition-opacity duration-200"
          style={{
            backgroundColor: transitionBg,
            opacity: state.isTransitioning ? state.transitionOpacity : 0,
          }}
        />
      )}

      {/* 剧情模式下：低调的资源占位提示、SCENE_TEST 控制条、第一人称视角控制与镜头切换条 */}
      {mode === 'gameplay' && (
        <>
          {/* 左上：占位标记、SYSTEM_TEST / INTERACTION_TEST / SCENE_TEST / CHARACTER_TEST 独立测试控制条 */}
          <div
            onClick={(e) => e.stopPropagation()}
            className={`absolute left-4 z-20 flex max-w-[min(620px,calc(100%-2rem))] flex-col gap-1.5 ${
              isCompactLandscape ? 'top-11' : 'top-14'
            }`}
          >
            {(state.isSystemTestMode ||
              state.isInteractionTestMode ||
              state.isCharacterTestMode ||
              state.isSceneTestMode) ? (
              <Suspense fallback={null}>
                <TestModeToolbar engine={engine} state={state} />
              </Suspense>
            ) : (
              !currentScene?.imagePath &&
              scene3DPlaceholder &&
              !scene3DPlaceholder.available && (
                <div
                  className="pointer-events-none px-3 py-1.5"
                  style={{
                    backgroundColor: 'var(--ark-panel-muted)',
                    border: '1px solid var(--ark-border-hairline)',
                  }}
                >
                  <div className="flex items-center gap-2 text-[11px] font-mono-tabular">
                    <StatusIndicator status="missing" label="测试空间视口" compact />
                    <span className="truncate" style={{ color: 'var(--ark-text-muted)' }}>
                      {currentScene?.sceneId}
                    </span>
                  </div>
                </div>
              )
            )}

            {state.sceneError && (
              <div
                className="flex items-center gap-2 px-3 py-1.5 text-xs"
                style={{
                  backgroundColor: 'rgba(42, 16, 20, 0.9)',
                  border: '1px solid var(--ark-status-danger)',
                  color: 'var(--ark-text-primary)',
                }}
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--ark-status-danger)' }} />
                <span>{state.sceneError}</span>
              </div>
            )}

            {state.characterError && (
              <div
                className="flex items-center gap-2 px-3 py-1.5 text-xs"
                style={{
                  backgroundColor: 'rgba(42, 30, 14, 0.92)',
                  border: '1px solid var(--ark-status-warning)',
                  color: 'var(--ark-text-primary)',
                }}
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--ark-status-warning)' }} />
                <span>{state.characterError}</span>
              </div>
            )}
          </div>

          {/* 右上：镜头切换条与演出跳过按钮 */}
          <div
            onClick={(e) => e.stopPropagation()}
            className={`absolute right-4 z-20 flex flex-col items-end gap-1.5 ${
              isCompactLandscape ? 'top-11' : 'top-14'
            }`}
          >
            {shots.length > 0 && (
              <div
                className="flex max-w-[min(460px,calc(100%-2rem))] flex-wrap items-center justify-end gap-1 p-1"
                style={{
                  backgroundColor: 'var(--ark-panel-muted)',
                  border: '1px solid var(--ark-border-hairline)',
                }}
              >
                <span
                  className="hidden items-center gap-1 px-2 text-[11px] sm:inline-flex"
                  style={{ color: 'var(--ark-text-muted)' }}
                >
                  <Camera className="h-3 w-3" />
                  镜头
                </span>
                {shots.map((shot) => {
                  const active = shot.shotId === state.currentShotId;
                  return (
                    <button
                      key={shot.shotId}
                      type="button"
                      onClick={() => void engine.playShot(shot.shotId)}
                      className="min-h-[28px] px-2 py-0.5 text-[11px] font-mono-tabular transition-colors whitespace-nowrap"
                      style={{
                        backgroundColor: active ? 'var(--ark-accent-ice-subtle)' : 'transparent',
                        color: active ? 'var(--ark-text-primary)' : 'var(--ark-text-secondary)',
                      }}
                    >
                      {shot.label ?? shot.shotType}
                    </button>
                  );
                })}
              </div>
            )}

            {(state.isPresentationLocked || state.isCameraAnimating || state.isCharacterPresenting) && (
              <button
                type="button"
                onClick={() => engine.skipPresentation()}
                className="ark-btn ark-btn-secondary min-h-[28px] px-2.5 py-0.5 text-[11px]"
              >
                <FastForward className="h-3 w-3" style={{ color: 'var(--ark-accent-ice)' }} />
                <span>{state.presentationLockReason ?? '人物/镜头演出中'} · 跳过</span>
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
});
