import type { EventBus } from '../core/EventBus';
import type { ResourceManager } from '../core/ResourceManager';
import type { GraphicsQuality } from '../storage/StorageTypes';
import type { HotspotData, SceneData, TransitionType } from './SceneTypes';
import type { CameraManager } from './CameraManager';
import type { TransitionManager } from './TransitionManager';
import { detectWebGLCapability, type WebGLCapabilityReport } from '../../utils/webgl';

export interface SceneLifecycleStats {
  rendererCreationCount: number;
  hasRenderer: boolean;
  isLoopRunning: boolean;
  activeSceneId: string | null;
  cachedSceneIds: string[];
  disposedSceneCount: number;
  sceneObjectCount: number;
  hotspotColliderCount: number;
}

const MAX_IMAGE_LRU_CACHE = 8;

/**
 * 统一高清图片场景与轻量空间测试舞台管理器（零 Three.js 依赖）：
 * 1. 所有 27 个正式剧情场景全部基于优化后的 WebP 高清图片运行，支持 LRU 解码缓存与前后节点按需预加载。
 * 2. 兼容 SCENE_TEST_01–05 与 SYSTEM_TEST 空间测试场景：提供镜头同步、第一人称视角、热点透视投影与卸载重加载计数。
 */
export class SceneManager {
  private scenes = new Map<string, SceneData>();
  private currentSceneData: SceneData | null = null;
  private eventBus: EventBus;
  private resourceManager: ResourceManager;
  private cameraManager: CameraManager;
  private transitionManager: TransitionManager;

  private capability: WebGLCapabilityReport;
  private container: HTMLElement | null = null;
  private mountedCount = 0;

  // 场景缓存与图片预加载 LRU 缓存
  private reusableSceneCache = new Set<string>();
  private imageCache = new Map<string, HTMLImageElement>();
  private inflightPreloads = new Map<string, Promise<boolean>>();
  private disposedSceneCount = 0;

  // 当前场景热点与节流悬停检测
  private activeHotspots: HotspotData[] = [];
  private lastHoverCheckMs = 0;

  private loadingSceneId: string | null = null;
  private lastSceneError: string | null = null;

  private frameId = 0;
  private running = false;
  private lastFrameMs = 0;
  private reducedMotion = false;
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    eventBus: EventBus,
    resourceManager: ResourceManager,
    cameraManager: CameraManager,
    transitionManager: TransitionManager,
  ) {
    this.eventBus = eventBus;
    this.resourceManager = resourceManager;
    this.cameraManager = cameraManager;
    this.transitionManager = transitionManager;
    this.capability = detectWebGLCapability();
    this.cameraManager.setActivityWakeHandler(() => {
      if (this.container) {
        this.startLoop();
      }
    });
  }

  public registerScenes(list: SceneData[]): void {
    for (const scene of list) {
      this.scenes.set(scene.sceneId, scene);
    }
  }

  public getScene(sceneId: string): SceneData | undefined {
    return this.scenes.get(sceneId);
  }

  public listScenes(): SceneData[] {
    return Array.from(this.scenes.values());
  }

  public getCurrentScene(): SceneData | null {
    return this.currentSceneData;
  }

  public getLastError(): string | null {
    return this.lastSceneError;
  }

  public getCapability(): WebGLCapabilityReport {
    return this.capability;
  }

  public getLifecycleStats(): SceneLifecycleStats {
    return {
      rendererCreationCount: this.mountedCount > 0 ? 1 : 0,
      hasRenderer: this.container !== null,
      isLoopRunning: this.running,
      activeSceneId: this.currentSceneData?.sceneId ?? null,
      cachedSceneIds: Array.from(this.reusableSceneCache),
      disposedSceneCount: this.disposedSceneCount,
      sceneObjectCount: this.currentSceneData?.objects?.length ?? 0,
      hotspotColliderCount: this.activeHotspots.length,
    };
  }

  public setRenderOptions(options: { quality?: GraphicsQuality; reducedMotion?: boolean }): void {
    if (typeof options.reducedMotion === 'boolean') {
      this.reducedMotion = options.reducedMotion;
    }
  }

  public mount(container: HTMLElement): boolean {
    if (this.container === container && this.running) {
      return true;
    }

    this.detachViewport();
    this.container = container;
    this.mountedCount = Math.max(1, this.mountedCount);

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 180);
    this.cameraManager.resize(width, height);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        if (!this.container) return;
        const w = Math.max(this.container.clientWidth, 1);
        const h = Math.max(this.container.clientHeight, 1);
        this.cameraManager.resize(w, h);
      });
      this.resizeObserver.observe(container);
    }

    this.cameraManager.setExternalLoopActive(true);
    if (this.cameraManager.needsFrameUpdate()) {
      this.startLoop();
    }
    return true;
  }

  public unmount(): void {
    this.detachViewport();
  }

  private detachViewport(): void {
    this.stopLoop();
    this.cameraManager.setExternalLoopActive(false);
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    this.container = null;
  }

  /**
   * 预加载单个场景 WebP 图片资源（带去重和 LRU 容量控制）。
   */
  public preloadImage(imagePath: string): Promise<boolean> {
    if (!imagePath || typeof Image === 'undefined') {
      return Promise.resolve(false);
    }

    const cached = this.imageCache.get(imagePath);
    if (cached) {
      // 刷新 LRU 顺序
      this.imageCache.delete(imagePath);
      this.imageCache.set(imagePath, cached);
      return Promise.resolve(true);
    }

    const existing = this.inflightPreloads.get(imagePath);
    if (existing) {
      return existing;
    }

    const promise = new Promise<boolean>((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        const finalize = () => {
          this.inflightPreloads.delete(imagePath);
          this.imageCache.set(imagePath, img);
          while (this.imageCache.size > MAX_IMAGE_LRU_CACHE) {
            const oldestKey = this.imageCache.keys().next().value;
            if (!oldestKey) break;
            this.imageCache.delete(oldestKey);
          }
          resolve(true);
        };
        if (typeof img.decode === 'function') {
          void img.decode().then(finalize, finalize);
        } else {
          finalize();
        }
      };
      img.onerror = () => {
        this.inflightPreloads.delete(imagePath);
        resolve(false);
      };
      img.src = imagePath;
    });

    this.inflightPreloads.set(imagePath, promise);
    return promise;
  }

  /**
   * 按剧情节点前瞻预加载即将进入的 1–2 个场景图片（跳过当前场景及重复请求）。
   */
  public preloadScenesForIds(sceneIds: string[]): void {
    for (const id of sceneIds) {
      const scene = this.scenes.get(id);
      if (scene?.imagePath && scene.sceneId !== this.currentSceneData?.sceneId) {
        void this.preloadImage(scene.imagePath);
      }
    }
  }

  public async loadScene(
    sceneId: string,
    transition?: TransitionType,
    options?: { skipInitialShot?: boolean },
  ): Promise<SceneData | null> {
    const nextScene = this.scenes.get(sceneId);
    if (!nextScene) {
      const msg = `场景加载失败：未找到已注册的场景 ID "${sceneId}"，已保持当前场景降级运行。`;
      this.lastSceneError = msg;
      this.eventBus.emit('SCENE_LOADED', {
        sceneId,
        success: false,
        reusedCache: false,
        errorMessage: msg,
      });
      return null;
    }

    if (this.loadingSceneId === sceneId) {
      return nextScene;
    }

    this.loadingSceneId = sceneId;
    this.lastSceneError = null;
    const effectiveTransition: TransitionType = transition ?? nextScene.transition ?? 'fade_black';
    const durationMs = effectiveTransition === 'cut' ? 0 : 280;
    let reusedCache = false;

    try {
      const deps = new Set<string>([
        nextScene.backgroundAsset,
        ...(nextScene.imagePath ? [] : [nextScene.scene3DAsset]),
        ...(nextScene.resourceDependencies ?? []),
      ]);
      for (const dep of deps) {
        if (dep) {
          await this.resourceManager.requestLoad(dep);
        }
      }

      if (nextScene.imagePath) {
        reusedCache = this.imageCache.has(nextScene.imagePath);
        await this.preloadImage(nextScene.imagePath);
      } else if (nextScene.cachePolicy === 'reuse' && this.reusableSceneCache.has(nextScene.sceneId)) {
        reusedCache = true;
      }

      await this.transitionManager.play(effectiveTransition, durationMs, () => {
        this.cameraManager.cancelAnimation(false);

        const prev = this.currentSceneData;
        if (prev && prev.sceneId !== nextScene.sceneId) {
          if (prev.cachePolicy === 'reuse') {
            this.reusableSceneCache.add(prev.sceneId);
          } else {
            this.disposedSceneCount += 1;
          }
          this.eventBus.emit('SCENE_UNLOADED', { sceneId: prev.sceneId });
        }

        if (nextScene.cachePolicy === 'reuse') {
          this.reusableSceneCache.add(nextScene.sceneId);
        }

        this.currentSceneData = nextScene;
        const initialCam = nextScene.camera ?? nextScene.initialCamera;
        this.cameraManager.applyPreset(initialCam, true);
      });

      if (!options?.skipInitialShot) {
        const firstShotId = nextScene.defaultShotId ?? nextScene.cameraSequence[0];
        if (firstShotId) {
          this.cameraManager.applyShot(firstShotId, false);
        }
      }

      this.eventBus.emit('scene:changed', { scene: nextScene, transition: effectiveTransition });
      this.eventBus.emit('SCENE_LOADED', {
        sceneId: nextScene.sceneId,
        success: true,
        reusedCache,
      });
      return nextScene;
    } catch (err) {
      const msg = `场景 "${sceneId}" 加载异常：${err instanceof Error ? err.message : '未知错误'}`;
      this.lastSceneError = msg;
      this.eventBus.emit('SCENE_LOADED', {
        sceneId,
        success: false,
        reusedCache: false,
        errorMessage: msg,
      });
      return null;
    } finally {
      if (this.loadingSceneId === sceneId) {
        this.loadingSceneId = null;
      }
    }
  }

  public unloadScene(sceneId: string): boolean {
    let unloaded = false;
    if (this.reusableSceneCache.delete(sceneId)) {
      this.disposedSceneCount += 1;
      unloaded = true;
    }
    if (this.currentSceneData?.sceneId === sceneId) {
      this.cameraManager.cancelAnimation(false);
      this.currentSceneData = null;
      this.activeHotspots = [];
      this.disposedSceneCount += 1;
      unloaded = true;
    }
    if (unloaded) {
      this.eventBus.emit('SCENE_UNLOADED', { sceneId });
    }
    return unloaded;
  }

  public unloadCurrentScene(): void {
    if (!this.currentSceneData) return;
    this.unloadScene(this.currentSceneData.sceneId);
  }

  public clearSceneCache(): void {
    this.reusableSceneCache.clear();
    this.imageCache.clear();
    this.inflightPreloads.clear();
  }

  public syncHotspotColliders(hotspots: HotspotData[]): void {
    this.activeHotspots = [...hotspots];
  }

  /**
   * 节流点击/悬停检测：对空间测试场景采用基于透视投影坐标的屏幕命中检测。
   */
  public raycastHotspotAtClientPoint(
    clientX: number,
    clientY: number,
    mode: 'hover' | 'click',
  ): string | null {
    if (!this.container || this.activeHotspots.length === 0) {
      return null;
    }
    if (mode === 'hover') {
      const now = performance.now();
      if (now - this.lastHoverCheckMs < 48) {
        return null;
      }
      this.lastHoverCheckMs = now;
    }

    const rect = this.container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    const isRotated90 =
      this.container.clientWidth > 0 &&
      this.container.clientHeight > 0 &&
      Math.abs(rect.width - this.container.clientHeight) < 8 &&
      Math.abs(rect.height - this.container.clientWidth) < 8 &&
      Math.abs(this.container.clientWidth - this.container.clientHeight) > 20;

    const normX = isRotated90
      ? (clientY - rect.top) / rect.height
      : (clientX - rect.left) / rect.width;
    const normY = isRotated90
      ? 1 - (clientX - rect.left) / rect.width
      : (clientY - rect.top) / rect.height;
    const projected = this.projectHotspotsToScreen(this.activeHotspots);

    for (const h of this.activeHotspots) {
      const p = projected.get(h.hotspotId);
      if (!p) continue;
      if (Math.abs(normX - p.x) <= 0.045 && Math.abs(normY - p.y) <= 0.065) {
        return h.hotspotId;
      }
    }
    return null;
  }

  /**
   * 正式高清图片场景直接采用精确对齐画面物体的 screenFallback 坐标；
   * 无底图的空间测试场景采用纯 TS 3D 透视投影坐标。
   */
  public projectHotspotsToScreen(hotspots: HotspotData[]): Map<string, { x: number; y: number }> {
    const result = new Map<string, { x: number; y: number }>();
    const useProjection = Boolean(this.container && this.currentSceneData && !this.currentSceneData.imagePath);

    if (!useProjection) {
      for (const h of hotspots) {
        result.set(h.hotspotId, h.position.screenFallback);
      }
      return result;
    }

    for (const h of hotspots) {
      const ndc = this.cameraManager.projectWorldToNdc(h.position.world);
      if (ndc.z > 1 || ndc.x < -1.1 || ndc.x > 1.1 || ndc.y < -1.1 || ndc.y > 1.1) {
        result.set(h.hotspotId, h.position.screenFallback);
      } else {
        const sx = Math.max(0.08, Math.min(0.92, (ndc.x + 1) * 0.5));
        const sy = Math.max(0.14, Math.min(0.76, (1 - ndc.y) * 0.5));
        result.set(h.hotspotId, { x: sx, y: sy });
      }
    }
    return result;
  }

  public dispose(): void {
    this.cameraManager.setActivityWakeHandler(null);
    this.detachViewport();
    this.cameraManager.dispose();
    this.activeHotspots = [];
    this.clearSceneCache();
    this.currentSceneData = null;
  }

  private startLoop(): void {
    if (this.running || typeof requestAnimationFrame === 'undefined') return;
    this.running = true;
    this.lastFrameMs = performance.now();

    const tick = (nowMs: number) => {
      if (!this.running) return;
      const dt = Math.min((nowMs - this.lastFrameMs) / 1000, 0.1);
      this.lastFrameMs = nowMs;
      this.cameraManager.update(dt, this.reducedMotion);
      if (!this.cameraManager.needsFrameUpdate()) {
        this.stopLoop();
        return;
      }
      this.frameId = requestAnimationFrame(tick);
    };

    this.frameId = requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    this.running = false;
    if (this.frameId && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.frameId);
      this.frameId = 0;
    }
  }
}
