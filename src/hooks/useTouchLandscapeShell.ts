import { useEffect, useState } from 'react';

export interface TouchLandscapeShellState {
  isTouchDevice: boolean;
  isPortrait: boolean;
  isRotatedPortrait: boolean;
  isCompactLandscape: boolean;
  effectiveWidth: number;
  effectiveHeight: number;
}

function detectTouchViewport(): boolean {
  if (typeof window === 'undefined') return false;
  const minSide = Math.min(window.innerWidth, window.innerHeight);
  const coarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const hasTouch = 'ontouchstart' in window || (navigator?.maxTouchPoints ?? 0) > 0;
  // 手机与常见平板（含 iPad Pro 1024×1366）
  return (coarsePointer || hasTouch) && minSide <= 1024;
}

function computeShellState(): TouchLandscapeShellState {
  if (typeof window === 'undefined') {
    return {
      isTouchDevice: false,
      isPortrait: false,
      isRotatedPortrait: false,
      isCompactLandscape: false,
      effectiveWidth: 1280,
      effectiveHeight: 720,
    };
  }
  const w = window.innerWidth;
  const h = window.innerHeight;
  const isTouchDevice = detectTouchViewport();
  const isPortrait = h > w;
  const isRotatedPortrait = isTouchDevice && isPortrait;
  const effectiveWidth = isRotatedPortrait ? h : w;
  const effectiveHeight = isRotatedPortrait ? w : h;
  const isCompactLandscape = isTouchDevice && effectiveHeight <= 520;

  return {
    isTouchDevice,
    isPortrait,
    isRotatedPortrait,
    isCompactLandscape,
    effectiveWidth,
    effectiveHeight,
  };
}

export function tryLockLandscapeOrientation(): void {
  if (typeof screen === 'undefined') return;
  const orientation = screen.orientation as
    | (ScreenOrientation & { lock?: (orientation: string) => Promise<void> })
    | undefined;
  if (orientation && typeof orientation.lock === 'function') {
    void orientation.lock('landscape').catch(() => undefined);
  }
}

/**
 * 平板与手机端横屏最大化自适应钩子：
 * 1. 自动识别触控平板/手机设备，竖屏持握时自动以 90° 横屏全幅容器展开。
 * 2. 真实横屏持握或低高度手机横屏时自动启用紧凑横屏最大化布局。
 * 3. 在进入全屏或横竖屏切换时尽力尝试原生 Screen Orientation 横屏锁定。
 */
export function useTouchLandscapeShell(): TouchLandscapeShellState {
  const [shell, setShell] = useState<TouchLandscapeShellState>(computeShellState);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const sync = () => {
      const next = computeShellState();
      setShell(next);

      const root = document.documentElement;
      root.dataset.arkTouch = next.isTouchDevice ? 'true' : 'false';
      root.dataset.arkLandscapeRotated = next.isRotatedPortrait ? 'true' : 'false';
      root.dataset.arkCompactLandscape = next.isCompactLandscape ? 'true' : 'false';
    };

    const onFullscreenChange = () => {
      if (document.fullscreenElement && detectTouchViewport()) {
        tryLockLandscapeOrientation();
      }
      sync();
    };

    sync();
    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);
    document.addEventListener('fullscreenchange', onFullscreenChange);

    return () => {
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', sync);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      const root = document.documentElement;
      delete root.dataset.arkTouch;
      delete root.dataset.arkLandscapeRotated;
      delete root.dataset.arkCompactLandscape;
    };
  }, []);

  return shell;
}
