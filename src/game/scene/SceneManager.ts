import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { EventBus } from '../core/EventBus';
import type { ResourceManager } from '../core/ResourceManager';
import type { GraphicsQuality } from '../storage/StorageTypes';
import type { HotspotData, SceneData, SceneObjectDescriptor, TransitionType } from './SceneTypes';
import type { CameraManager } from './CameraManager';
import type { TransitionManager } from './TransitionManager';
import { detectWebGLCapability, disposeObject3D, type WebGLCapabilityReport } from '../../utils/webgl';

const MOOD_COLORS: Record<
  NonNullable<SceneData['lightingMood']>,
  { bg: number; fog: number; key: number; rim: number; accent: number }
> = {
  cold_clinical: { bg: 0x09111b, fog: 0x09111b, key: 0xe2eef8, rim: 0x38bdf8, accent: 0x7dd3fc },
  warm_home: { bg: 0x10131a, fog: 0x10131a, key: 0xffdfb8, rim: 0x60a5fa, accent: 0xfbbf24 },
  abyss_blue: { bg: 0x040b14, fog: 0x040b14, key: 0x93c5fd, rim: 0x0ea5e9, accent: 0x38bdf8 },
  hologram_sun: { bg: 0x0a141c, fog: 0x0a141c, key: 0xfde68a, rim: 0x38bdf8, accent: 0x67e8f9 },
  surgical_white: { bg: 0x0d1520, fog: 0x0d1520, key: 0xf8fafc, rim: 0x7dd3fc, accent: 0x38bdf8 },
  pacific_sun: { bg: 0x071524, fog: 0x071524, key: 0xfef3c7, rim: 0x38bdf8, accent: 0x38bdf8 },
  starlight: { bg: 0x03060c, fog: 0x03060c, key: 0xcbd5e1, rim: 0x38bdf8, accent: 0x7dd3fc },
};

const _projVec = new THREE.Vector3();
const _ndcVec = new THREE.Vector2();
const HOTSPOT_RAYCAST_LAYER = 1;

interface CachedSceneBundle {
  sceneId: string;
  root: THREE.Group;
  animatedGroup: THREE.Object3D | null;
  objectRegistry: Map<string, THREE.Object3D>;
}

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

/**
 * 3D 场景管理器（第04阶段 · 统一单 WebGLRenderer 生命周期）：
 * 1. 整个游戏生命周期内至多创建一个 WebGLRenderer，挂载/切屏只迁移 canvas 并启停渲染循环，绝不重复创建上下文。
 * 2. 支持数据驱动场景定义（环境、雾效、多类型灯光、星空、复合对象与占位资源安全降级）。
 * 3. 明确区分跨场景共享资源（Renderer、PMREM 环境贴图）、可复用场景缓存（cachePolicy: 'reuse'）与单场景卸载即释放资源。
 * 4. 集成 Layer 1 轻量热点碰撞代理与节流射线检测，及 3D->2D 屏幕投影坐标。
 */
export class SceneManager {
  private scenes = new Map<string, SceneData>();
  private currentSceneData: SceneData | null = null;
  private eventBus: EventBus;
  private resourceManager: ResourceManager;
  private cameraManager: CameraManager;
  private transitionManager: TransitionManager;

  // 跨场景共享资源（仅在 dispose() 时彻底销毁）
  private capability: WebGLCapabilityReport;
  private container: HTMLElement | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private rendererCreationCount = 0;
  private threeScene: THREE.Scene | null = null;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;

  // 当前场景灯光与对象容器
  private sceneLightsGroup: THREE.Group | null = null;
  private activeBundle: CachedSceneBundle | null = null;
  private sceneCache = new Map<string, CachedSceneBundle>();
  private disposedSceneCount = 0;

  // 热点 Layer 1 代理碰撞体与节流射线检测
  private hotspotColliderGroup: THREE.Group | null = null;
  private hotspotColliders: THREE.Mesh[] = [];
  private raycaster = new THREE.Raycaster();
  private lastHoverRaycastMs = 0;

  // 加载与转场并发守护
  private loadingSceneId: string | null = null;
  private lastSceneError: string | null = null;

  // 渲染循环状态（使用 performance.now 替代已弃用的 THREE.Clock）
  private frameId = 0;
  private running = false;
  private lastFrameMs = 0;
  private elapsedSeconds = 0;
  private reducedMotion = false;
  private graphicsQuality: GraphicsQuality = 'high';
  private resizeObserver: ResizeObserver | null = null;
  private handleContextLost: ((e: Event) => void) | null = null;
  private handleContextRestored: (() => void) | null = null;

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
    this.raycaster.layers.set(HOTSPOT_RAYCAST_LAYER);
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
      rendererCreationCount: this.rendererCreationCount,
      hasRenderer: this.renderer !== null,
      isLoopRunning: this.running,
      activeSceneId: this.currentSceneData?.sceneId ?? null,
      cachedSceneIds: Array.from(this.sceneCache.keys()),
      disposedSceneCount: this.disposedSceneCount,
      sceneObjectCount: this.activeBundle ? this.activeBundle.objectRegistry.size : 0,
      hotspotColliderCount: this.hotspotColliders.length,
    };
  }

  public setRenderOptions(options: { quality?: GraphicsQuality; reducedMotion?: boolean }): void {
    if (typeof options.reducedMotion === 'boolean') {
      this.reducedMotion = options.reducedMotion;
    }
    if (options.quality) {
      this.graphicsQuality = options.quality;
      this.applyQualityToRenderer();
    }
  }

  /**
   * 挂载 3D 视口：首次创建唯一 WebGLRenderer，后续复用同一渲染器，绝不重复创建上下文。
   */
  public mount(container: HTMLElement): boolean {
    if (!this.capability.supported) {
      this.cameraManager.setExternalLoopActive(false);
      return false;
    }

    if (this.container === container && this.renderer) {
      this.startLoop();
      return true;
    }

    // 从旧容器安全分离（不销毁单一 WebGLRenderer）
    this.detachViewport();

    this.container = container;
    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 180);

    if (!this.renderer) {
      this.createSharedRendererAndStage(width, height);
    }

    if (!this.renderer || !this.threeScene) {
      return false;
    }

    this.renderer.setSize(width, height, false);
    this.applyQualityToRenderer();

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);
    this.cameraManager.resize(width, height);

    // 若当前已有激活场景但尚未构建 Three.js 对象树，则立即构建
    if (!this.activeBundle && this.currentSceneData) {
      this.activateSceneVisuals(this.currentSceneData);
    }

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        if (!this.container || !this.renderer) return;
        const w = Math.max(this.container.clientWidth, 1);
        const h = Math.max(this.container.clientHeight, 1);
        this.cameraManager.resize(w, h);
        this.renderer.setSize(w, h, false);
      });
      this.resizeObserver.observe(container);
    }

    this.startLoop();
    return true;
  }

  /**
   * 从 DOM 容器卸载视口并停止循环，但保留单一 WebGLRenderer 供后续界面切换复用。
   */
  public unmount(): void {
    this.detachViewport();
  }

  private detachViewport(): void {
    this.stopLoop();
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    if (this.renderer && this.renderer.domElement.parentElement) {
      this.renderer.domElement.parentElement.removeChild(this.renderer.domElement);
    }
    this.container = null;
  }

  /**
   * 数据驱动异步场景加载与切换：
   * - 防重复并发加载同一场景。
   * - 在转场黑场/遮罩中点执行旧场景卸载与新场景装配。
   * - 加载结束后派发 SCENE_LOADED 完成反馈事件供 StoryEngine 解除等待。
   */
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
      // 预请求场景资源依赖（缺失时自动标记 missing 并由占位舞台承接，绝不崩溃）
      const deps = new Set<string>([
        nextScene.scene3DAsset,
        nextScene.backgroundAsset,
        ...(nextScene.resourceDependencies ?? []),
      ]);
      for (const dep of deps) {
        if (dep) {
          await this.resourceManager.requestLoad(dep);
        }
      }

      await this.transitionManager.play(effectiveTransition, durationMs, () => {
        // 切场时安全终止旧镜头动画，防止残留过渡影响新场景
        this.cameraManager.cancelAnimation(false);

        const prevId = this.currentSceneData?.sceneId;
        if (prevId && prevId !== nextScene.sceneId) {
          this.detachOrDisposeCurrentBundle();
          this.eventBus.emit('SCENE_UNLOADED', { sceneId: prevId });
        }

        this.currentSceneData = nextScene;

        const initialCam = nextScene.camera ?? nextScene.initialCamera;
        this.cameraManager.applyPreset(initialCam, true);

        if (this.threeScene) {
          reusedCache = this.activateSceneVisuals(nextScene);
        } else if (nextScene.cachePolicy === 'reuse' && this.sceneCache.has(nextScene.sceneId)) {
          reusedCache = true;
        }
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

  /**
   * 显式卸载指定场景并彻底释放其缓存资源。
   */
  public unloadScene(sceneId: string): boolean {
    let unloaded = false;
    if (this.activeBundle && this.activeBundle.sceneId === sceneId) {
      this.cameraManager.cancelAnimation(false);
      this.disposeBundle(this.activeBundle);
      this.activeBundle = null;
      unloaded = true;
    }
    const cached = this.sceneCache.get(sceneId);
    if (cached) {
      this.sceneCache.delete(sceneId);
      this.disposeBundle(cached);
      unloaded = true;
    }
    if (this.currentSceneData?.sceneId === sceneId) {
      this.currentSceneData = null;
      this.clearHotspotColliders();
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
    for (const bundle of this.sceneCache.values()) {
      this.disposeBundle(bundle);
    }
    this.sceneCache.clear();
  }

  /**
   * 统一场景对象添加/查询/移除释放接口。
   */
  public addSceneObject(objectId: string, object: THREE.Object3D): void {
    if (!this.activeBundle) return;
    if (this.activeBundle.objectRegistry.has(objectId)) {
      this.removeSceneObject(objectId);
    }
    object.name = objectId;
    this.activeBundle.root.add(object);
    this.activeBundle.objectRegistry.set(objectId, object);
  }

  public removeSceneObject(objectId: string): boolean {
    if (!this.activeBundle) return false;
    const obj = this.activeBundle.objectRegistry.get(objectId);
    if (!obj) return false;
    this.activeBundle.root.remove(obj);
    disposeObject3D(obj);
    this.activeBundle.objectRegistry.delete(objectId);
    return true;
  }

  public getSceneObject(objectId: string): THREE.Object3D | undefined {
    return this.activeBundle?.objectRegistry.get(objectId);
  }

  public listSceneObjectIds(): string[] {
    if (!this.activeBundle) return [];
    return Array.from(this.activeBundle.objectRegistry.keys());
  }

  /**
   * 同步当前场景热点的 3D 不可见碰撞代理（Layer 1），避免对全场景网格做无谓射线检测。
   */
  public syncHotspotColliders(hotspots: HotspotData[]): void {
    this.clearHotspotColliders();
    if (!this.threeScene) return;

    const group = new THREE.Group();
    group.name = 'HOTSPOT_COLLIDERS';

    for (const hotspot of hotspots) {
      const radius = hotspot.colliderRadius ?? 0.42;
      const geo = hotspot.size
        ? new THREE.BoxGeometry(hotspot.size.x, hotspot.size.y, hotspot.size.z)
        : new THREE.SphereGeometry(radius, 10, 10);
      const mat = new THREE.MeshBasicMaterial({ visible: false });
      const collider = new THREE.Mesh(geo, mat);
      collider.position.set(hotspot.position.world.x, hotspot.position.world.y, hotspot.position.world.z);
      collider.layers.set(HOTSPOT_RAYCAST_LAYER);
      collider.userData = { hotspotId: hotspot.hotspotId };
      group.add(collider);
      this.hotspotColliders.push(collider);
    }

    this.hotspotColliderGroup = group;
    this.threeScene.add(group);
  }

  /**
   * 按需热点射线检测（仅在存在热点碰撞体时执行；悬停模式内置节流）。
   */
  public raycastHotspotAtClientPoint(
    clientX: number,
    clientY: number,
    mode: 'hover' | 'click',
  ): string | null {
    if (!this.container || this.hotspotColliders.length === 0) {
      return null;
    }
    if (mode === 'hover') {
      const now = performance.now();
      if (now - this.lastHoverRaycastMs < 48) {
        return null;
      }
      this.lastHoverRaycastMs = now;
    }

    const rect = this.container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    _ndcVec.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _ndcVec.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(_ndcVec, this.cameraManager.getCamera());
    const hits = this.raycaster.intersectObjects(this.hotspotColliders, false);
    if (hits.length === 0) return null;
    const hitId = hits[0].object.userData?.hotspotId;
    return typeof hitId === 'string' ? hitId : null;
  }

  /**
   * 将 3D 热点世界坐标投影到 [0, 1] 视口归一化屏幕坐标（无 WebGL 时自动回退 screenFallback）。
   */
  public projectHotspotsToScreen(hotspots: HotspotData[]): Map<string, { x: number; y: number }> {
    const result = new Map<string, { x: number; y: number }>();
    if (!this.renderer) {
      for (const h of hotspots) {
        result.set(h.hotspotId, h.position.screenFallback);
      }
      return result;
    }

    const camera = this.cameraManager.getCamera();
    camera.updateMatrixWorld();

    for (const h of hotspots) {
      _projVec.set(h.position.world.x, h.position.world.y, h.position.world.z).project(camera);
      // 位于相机后方或严重出界时回退到声明的屏幕安全坐标
      if (_projVec.z > 1 || _projVec.x < -1.1 || _projVec.x > 1.1 || _projVec.y < -1.1 || _projVec.y > 1.1) {
        result.set(h.hotspotId, h.position.screenFallback);
      } else {
        const sx = Math.max(0.08, Math.min(0.92, (_projVec.x + 1) * 0.5));
        const sy = Math.max(0.14, Math.min(0.76, (1 - _projVec.y) * 0.5));
        result.set(h.hotspotId, { x: sx, y: sy });
      }
    }
    return result;
  }

  /**
   * 仅在整套 GameEngine 销毁时调用，彻底释放唯一 WebGLRenderer、环境贴图与全部场景缓存。
   */
  public dispose(): void {
    this.detachViewport();
    this.cameraManager.dispose();
    this.clearHotspotColliders();

    if (this.activeBundle) {
      this.disposeBundle(this.activeBundle);
      this.activeBundle = null;
    }
    this.clearSceneCache();

    if (this.sceneLightsGroup && this.threeScene) {
      this.threeScene.remove(this.sceneLightsGroup);
      disposeObject3D(this.sceneLightsGroup);
      this.sceneLightsGroup = null;
    }

    if (this.renderer && this.handleContextLost && this.handleContextRestored) {
      this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
      this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    }
    this.handleContextLost = null;
    this.handleContextRestored = null;

    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
      this.envRenderTarget = null;
    }

    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }

    this.threeScene = null;
    this.currentSceneData = null;
  }

  private createSharedRendererAndStage(width: number, height: number): void {
    const renderer = new THREE.WebGLRenderer({
      antialias: !this.capability.isSoftwareGl && this.graphicsQuality !== 'low',
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !this.capability.isSoftwareGl && this.graphicsQuality === 'high';
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(width, height, false);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    this.renderer = renderer;
    this.rendererCreationCount += 1;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040b14);
    scene.fog = new THREE.FogExp2(0x040b14, 0.042);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    this.envRenderTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = this.envRenderTarget.texture;
    pmremGenerator.dispose();

    this.threeScene = scene;

    this.handleContextLost = (event: Event) => {
      event.preventDefault();
      this.stopLoop();
    };
    this.handleContextRestored = () => {
      this.startLoop();
    };
    renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored, false);

    this.activateSceneVisuals(this.currentSceneData);

    if (!this.capability.isSoftwareGl) {
      renderer.compile(scene, this.cameraManager.getCamera());
    }
  }

  private applyQualityToRenderer(): void {
    if (!this.renderer) return;
    if (this.capability.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      return;
    }
    const maxDpr = this.graphicsQuality === 'low' ? 1 : this.graphicsQuality === 'medium' ? 1.5 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  }

  private detachOrDisposeCurrentBundle(): void {
    if (!this.activeBundle || !this.threeScene) return;
    const bundle = this.activeBundle;
    this.threeScene.remove(bundle.root);
    this.activeBundle = null;

    const prevSceneDef = this.scenes.get(bundle.sceneId);
    if (prevSceneDef?.cachePolicy === 'reuse') {
      this.sceneCache.set(bundle.sceneId, bundle);
    } else {
      this.disposeBundle(bundle);
    }
  }

  private disposeBundle(bundle: CachedSceneBundle): void {
    if (this.threeScene && bundle.root.parent === this.threeScene) {
      this.threeScene.remove(bundle.root);
    }
    disposeObject3D(bundle.root);
    bundle.objectRegistry.clear();
    this.disposedSceneCount += 1;
  }

  private clearHotspotColliders(): void {
    if (this.hotspotColliderGroup && this.threeScene) {
      this.threeScene.remove(this.hotspotColliderGroup);
      disposeObject3D(this.hotspotColliderGroup);
    }
    this.hotspotColliderGroup = null;
    this.hotspotColliders = [];
  }

  private activateSceneVisuals(sceneData: SceneData | null): boolean {
    if (!this.threeScene) return false;

    this.applySceneEnvironmentAndLighting(sceneData);

    if (this.activeBundle && sceneData && this.activeBundle.sceneId === sceneData.sceneId) {
      return true;
    }

    this.detachOrDisposeCurrentBundle();

    if (sceneData && sceneData.cachePolicy === 'reuse' && this.sceneCache.has(sceneData.sceneId)) {
      const cached = this.sceneCache.get(sceneData.sceneId)!;
      this.sceneCache.delete(sceneData.sceneId);
      this.activeBundle = cached;
      this.threeScene.add(cached.root);
      return true;
    }

    const bundle = this.buildSceneBundle(sceneData);
    this.activeBundle = bundle;
    this.threeScene.add(bundle.root);
    return false;
  }

  private applySceneEnvironmentAndLighting(sceneData: SceneData | null): void {
    if (!this.threeScene) return;

    const moodKey = sceneData?.lightingMood ?? 'abyss_blue';
    const palette = MOOD_COLORS[moodKey];
    const env = sceneData?.environment;
    const lighting = sceneData?.lighting;

    // 背景与环境反射
    const bgHex = env?.backgroundColor ?? palette.bg;
    this.threeScene.background = new THREE.Color(bgHex);
    const useEnvReflection = env?.useEnvironmentReflection !== false;
    this.threeScene.environment = useEnvReflection && this.envRenderTarget ? this.envRenderTarget.texture : null;

    // 雾效
    const fogType = env?.fogType ?? 'exp2';
    const fogColor = env?.fogColor ?? palette.fog;
    if (fogType === 'none') {
      this.threeScene.fog = null;
    } else if (fogType === 'linear') {
      this.threeScene.fog = new THREE.Fog(fogColor, env?.fogNear ?? 6, env?.fogFar ?? 34);
    } else {
      this.threeScene.fog = new THREE.FogExp2(fogColor, env?.fogDensity ?? 0.042);
    }

    // 重建当前场景灯光组（支持环境光、半球光、方向光、点光源、聚光灯）
    if (this.sceneLightsGroup) {
      this.threeScene.remove(this.sceneLightsGroup);
      disposeObject3D(this.sceneLightsGroup);
    }
    const lights = new THREE.Group();
    lights.name = 'SCENE_LIGHTS';

    if (lighting?.ambientIntensity && lighting.ambientIntensity > 0) {
      lights.add(new THREE.AmbientLight(lighting.ambientColor ?? 0xdbeafe, lighting.ambientIntensity));
    }

    const hemi = new THREE.HemisphereLight(
      lighting?.hemisphereSky ?? 0x7dd3fc,
      lighting?.hemisphereGround ?? 0x0b1220,
      lighting?.hemisphereIntensity ?? 0.78,
    );
    lights.add(hemi);

    const keyLight = new THREE.DirectionalLight(
      lighting?.keyColor ?? palette.key,
      lighting?.keyIntensity ?? 1.45,
    );
    const keyPos = lighting?.keyPosition ?? { x: 5, y: 7, z: 4 };
    keyLight.position.set(keyPos.x, keyPos.y, keyPos.z);
    if (this.renderer?.shadowMap.enabled) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    lights.add(keyLight);

    const rimLight = new THREE.DirectionalLight(
      lighting?.rimColor ?? palette.rim,
      lighting?.rimIntensity ?? 0.88,
    );
    const rimPos = lighting?.rimPosition ?? { x: -5, y: 3, z: -5 };
    rimLight.position.set(rimPos.x, rimPos.y, rimPos.z);
    lights.add(rimLight);

    if (lighting?.pointLights) {
      for (const pl of lighting.pointLights) {
        const point = new THREE.PointLight(pl.color, pl.intensity, pl.distance);
        point.position.set(pl.position.x, pl.position.y, pl.position.z);
        point.name = pl.id;
        lights.add(point);
      }
    }

    if (lighting?.spotLights) {
      for (const sl of lighting.spotLights) {
        const spot = new THREE.SpotLight(sl.color, sl.intensity, sl.distance, sl.angle, sl.penumbra ?? 0.35);
        spot.position.set(sl.position.x, sl.position.y, sl.position.z);
        spot.target.position.set(sl.target.x, sl.target.y, sl.target.z);
        spot.name = sl.id;
        lights.add(spot);
        lights.add(spot.target);
      }
    }

    this.sceneLightsGroup = lights;
    this.threeScene.add(lights);
  }

  private buildSceneBundle(sceneData: SceneData | null): CachedSceneBundle {
    const moodKey = sceneData?.lightingMood ?? 'abyss_blue';
    const palette = MOOD_COLORS[moodKey];
    const root = new THREE.Group();
    root.name = `SCENE_ROOT_${sceneData?.sceneId ?? 'DEFAULT'}`;
    const objectRegistry = new Map<string, THREE.Object3D>();
    let animatedGroup: THREE.Object3D | null = null;

    // 星空背景点云（当配置 starfieldCount 或 backgroundType === 'starfield'）
    const starCount =
      sceneData?.environment?.starfieldCount ?? (sceneData?.backgroundType === 'starfield' ? 420 : 0);
    if (starCount > 0) {
      const stars = this.createStarfield(starCount);
      root.add(stars);
      objectRegistry.set('ENV_STARFIELD', stars);
    }

    // 数据驱动或特例化 3D 场景构建（根据用户提供的医院病房与走廊参考图自动生成专用 3D 舞台）
    if (sceneData?.sceneId === 'SC_HOSPITAL_01') {
      const hospitalRoom = this.createHospitalWardAndCorridor(palette.accent);
      root.add(hospitalRoom);
      objectRegistry.set('ENV_HOSPITAL_WARD_CORRIDOR', hospitalRoom);
    } else {
      // 地面/空间基底
      const floorStyle = sceneData?.environment?.floorStyle ?? 'grid_platform';
      if (floorStyle === 'grid_platform') {
        const floorGroup = this.createGridPlatform(palette.accent);
        root.add(floorGroup);
        objectRegistry.set('ENV_FLOOR_PLATFORM', floorGroup);
      } else if (floorStyle === 'minimal_room') {
        const room = this.createMinimalWhiteRoom(palette.accent);
        root.add(room);
        objectRegistry.set('ENV_MINIMAL_ROOM', room);
      }
    }

    // 根据 SceneDefinition.objects 构建声明式对象；未指定时回退为统一占位参考信标
    const descriptors = sceneData?.objects;
    if (descriptors && descriptors.length > 0) {
      for (const desc of descriptors) {
        const obj = this.createSceneObjectFromDescriptor(desc, palette.accent);
        root.add(obj);
        objectRegistry.set(desc.objectId, obj);
        if (!animatedGroup && (desc.kind === 'composite_beacon' || desc.kind === 'holo_pillar')) {
          animatedGroup = obj;
        }
      }
    } else if (sceneData?.sceneId !== 'SC_HOSPITAL_01') {
      const beacon = this.createCompositeArkBeacon(palette.accent);
      beacon.position.set(0, 1.55, 0);
      root.add(beacon);
      objectRegistry.set('PLACEHOLDER_ARK_BEACON', beacon);
      animatedGroup = beacon;

      const pillars = this.createPerimeterPillars();
      root.add(pillars);
      objectRegistry.set('PLACEHOLDER_PERIMETER_PILLARS', pillars);
    }

    return {
      sceneId: sceneData?.sceneId ?? 'DEFAULT',
      root,
      animatedGroup,
      objectRegistry,
    };
  }

  private createHospitalWardAndCorridor(accentHex: number): THREE.Group {
    const group = new THREE.Group();
    group.userData = { isPlaceholder: false, generatedFromReference: 'image_3a0104f1.png', label: '市一医院病房与走廊' };

    const floorMat = new THREE.MeshStandardMaterial({ color: 0x2a3544, roughness: 0.35, metalness: 0.25 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xd8e2ec, roughness: 0.75, metalness: 0.08 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.85 });
    const bedMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.7 });
    const screenMat = new THREE.MeshStandardMaterial({ color: 0x020617, emissive: 0x0ea5e9, emissiveIntensity: 0.4, roughness: 0.2 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.35, roughness: 0.1, transmission: 0.9 });
    const mriMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });

    // 1. Floor
    const floor = new THREE.Mesh(new THREE.BoxGeometry(16, 0.1, 14), floorMat);
    floor.position.set(0, -0.05, 0);
    floor.receiveShadow = true;
    group.add(floor);

    // 2. Ward Room Back Wall & Left Wall
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(16, 4, 0.2), wallMat);
    backWall.position.set(0, 2, -5);
    backWall.receiveShadow = true;
    group.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4, 14), wallMat);
    leftWall.position.set(-8, 2, 0);
    leftWall.receiveShadow = true;
    group.add(leftWall);

    // 3. Hospital Bed (Left Foreground)
    const bedGroup = new THREE.Group();
    bedGroup.position.set(-3.2, 0, 0.5);

    const bedBase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.6, 1.3), metalMat);
    bedBase.position.y = 0.3;
    bedBase.castShadow = true;
    bedGroup.add(bedBase);

    const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.3, 1.2), bedMat);
    mattress.position.y = 0.75;
    mattress.castShadow = true;
    bedGroup.add(mattress);

    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 1.0), bedMat);
    pillow.position.set(-0.75, 0.96, 0);
    bedGroup.add(pillow);

    const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.22, 1.2), new THREE.MeshStandardMaterial({ color: 0xcfd8dc, roughness: 0.8 }));
    blanket.position.set(0.25, 0.82, 0);
    bedGroup.add(blanket);

    const headboard = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.1, 1.3), frameMat);
    headboard.position.set(-1.05, 0.85, 0);
    bedGroup.add(headboard);

    const footboard = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.85, 1.3), frameMat);
    footboard.position.set(1.05, 0.72, 0);
    bedGroup.add(footboard);

    group.add(bedGroup);

    // 4. Bedside Table & Flowers
    const table = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.75, 0.7), metalMat);
    table.position.set(-3.2, 0.375, -2.2);
    group.add(table);

    const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.35, 16), glassMat);
    vase.position.set(-3.2, 0.92, -2.2);
    group.add(vase);

    // 5. IV Stand & Monitor
    const ivPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2), metalMat);
    ivPole.position.set(-2.0, 1.1, 0.2);
    group.add(ivPole);

    const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.35, 0.18), screenMat);
    monitor.position.set(-2.0, 1.5, -0.5);
    group.add(monitor);

    // 6. MRI Scan Display on Back Wall
    const mriScreen = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 0.08), mriMat);
    mriScreen.position.set(0, 2.3, -4.85);
    group.add(mriScreen);

    // 7. Connecting Doorway & Receding Corridor (Right side)
    const corridorGroup = new THREE.Group();
    corridorGroup.position.set(2.5, 0, 0);

    const cFloor = new THREE.Mesh(new THREE.BoxGeometry(8, 0.1, 14), floorMat);
    cFloor.position.set(4, -0.05, 0);
    corridorGroup.add(cFloor);

    const cRightWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4, 14), wallMat);
    cRightWall.position.set(8, 2, 0);
    corridorGroup.add(cRightWall);

    for (let z = -5; z <= 5; z += 3) {
      const lightMesh = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.05, 0.4), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      lightMesh.position.set(4, 3.9, z);
      corridorGroup.add(lightMesh);

      const pl = new THREE.PointLight(0xe2e8f0, 0.6, 5);
      pl.position.set(4, 3.7, z);
      corridorGroup.add(pl);
    }

    group.add(corridorGroup);

    return group;
  }

  private createStarfield(count: number): THREE.Points {
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      // 使用确定性分布避免每次重建闪烁
      const theta = ((i * 137.508) % 360) * (Math.PI / 180);
      const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
      const r = 34 + (i % 7) * 2.5;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = Math.abs(r * Math.cos(phi)) + 1.5;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xdbeafe,
      size: 0.14,
      transparent: true,
      opacity: 0.85,
      sizeAttenuation: true,
    });
    const points = new THREE.Points(geo, mat);
    points.userData = { isPlaceholder: true, role: 'starfield' };
    return points;
  }

  private createGridPlatform(accentHex: number): THREE.Group {
    const group = new THREE.Group();
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0d1522,
      roughness: 0.82,
      metalness: 0.18,
    });
    const floorDisc = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 8.8, 0.16, 48), floorMat);
    floorDisc.position.y = -0.08;
    floorDisc.receiveShadow = true;
    group.add(floorDisc);

    const contactMat = new THREE.MeshBasicMaterial({
      color: 0x02060d,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const contactDisc = new THREE.Mesh(new THREE.CircleGeometry(2.1, 36), contactMat);
    contactDisc.rotation.x = -Math.PI / 2;
    contactDisc.position.y = 0.015;
    group.add(contactDisc);

    const grid = new THREE.GridHelper(16, 16, accentHex, 0x1e293b);
    grid.position.y = 0.025;
    const gridMat = grid.material as THREE.Material;
    gridMat.transparent = true;
    gridMat.opacity = 0.28;
    group.add(grid);

    const ringMat = new THREE.MeshStandardMaterial({ color: 0x263548, metalness: 0.85, roughness: 0.25 });
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.035, 16, 64), ringMat);
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.y = 0.08;
    group.add(outerRing);

    const holoMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 0.65,
      roughness: 0.3,
      metalness: 0.4,
    });
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.015, 12, 64), holoMat);
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = 0.14;
    group.add(innerRing);

    return group;
  }

  /**
   * 极简观测室空间外壳（供 SCENE_TEST_04 第一人称视线验证，清楚标记为占位结构）。
   */
  private createMinimalWhiteRoom(accentHex: number): THREE.Group {
    const room = new THREE.Group();
    room.userData = { isPlaceholder: true, placeholderNote: '第一人称观察测试极简占位室' };

    const floorMat = new THREE.MeshStandardMaterial({ color: 0x182230, roughness: 0.72, metalness: 0.2 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x243244, roughness: 0.65, metalness: 0.15 });
    const accentMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 0.5,
      roughness: 0.3,
      metalness: 0.5,
    });

    const floor = new THREE.Mesh(new THREE.BoxGeometry(10, 0.12, 10), floorMat);
    floor.position.y = -0.06;
    floor.receiveShadow = true;
    room.add(floor);

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(10, 3.6, 0.16), wallMat);
    backWall.position.set(0, 1.8, -4.8);
    room.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.6, 10), wallMat);
    leftWall.position.set(-4.8, 1.8, 0);
    room.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.6, 10), wallMat);
    rightWall.position.set(4.8, 1.8, 0);
    room.add(rightWall);

    // 墙面观测基准光带（区分前/左/右方向，方便验证第一人称转向）
    const northStrip = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.06, 0.08), accentMat);
    northStrip.position.set(0, 1.65, -4.68);
    room.add(northStrip);

    const westMarker = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.4, 1.6), accentMat);
    westMarker.position.set(-4.68, 1.4, -0.8);
    room.add(westMarker);

    const eastPanel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.1, 2.2), accentMat);
    eastPanel.position.set(4.68, 1.5, -0.5);
    room.add(eastPanel);

    return room;
  }

  private createCompositeArkBeacon(accentHex: number): THREE.Group {
    const beacon = new THREE.Group();
    beacon.userData = { isPlaceholder: true, placeholderNote: '黑色十字架空间信标占位参考体' };

    const hullMat = new THREE.MeshStandardMaterial({ color: 0x161f2e, metalness: 0.88, roughness: 0.26 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.65, roughness: 0.55 });
    const holoMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 0.65,
      roughness: 0.3,
      metalness: 0.4,
    });

    const verticalSpine = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.05, 0.24), hullMat);
    verticalSpine.castShadow = true;
    beacon.add(verticalSpine);

    const horizontalArm = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.22, 0.22), hullMat);
    horizontalArm.position.y = 0.28;
    horizontalArm.castShadow = true;
    beacon.add(horizontalArm);

    const coreCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.16, 24), trimMat);
    coreCollar.rotation.x = Math.PI / 2;
    coreCollar.position.y = 0.28;
    beacon.add(coreCollar);

    const coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.016, 12, 48), holoMat);
    coreRing.position.y = 0.28;
    beacon.add(coreRing);

    const lowerKeel = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 4), trimMat);
    lowerKeel.rotation.x = Math.PI;
    lowerKeel.position.y = -1.18;
    beacon.add(lowerKeel);

    return beacon;
  }

  private createPerimeterPillars(): THREE.InstancedMesh {
    const pillarGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.7, 8);
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.4 });
    const count = 24;
    const pillars = new THREE.InstancedMesh(pillarGeo, pillarMat, count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2;
      const radius = 5.6 + (i % 3) * 0.45;
      dummy.position.set(Math.cos(angle) * radius, 0.35, Math.sin(angle) * radius);
      dummy.scale.set(1, 0.75 + (i % 4) * 0.22, 1);
      dummy.updateMatrix();
      pillars.setMatrixAt(i, dummy.matrix);
    }
    pillars.instanceMatrix.needsUpdate = true;
    pillars.computeBoundingSphere();
    return pillars;
  }

  private createSceneObjectFromDescriptor(desc: SceneObjectDescriptor, fallbackAccent: number): THREE.Object3D {
    const accent = desc.accentColor ?? fallbackAccent;
    let obj: THREE.Object3D;

    switch (desc.kind) {
      case 'composite_beacon':
        obj = this.createCompositeArkBeacon(accent);
        break;
      case 'room_shell':
        obj = this.createMinimalWhiteRoom(accent);
        break;
      case 'pedestal': {
        const g = new THREE.Group();
        const baseMat = new THREE.MeshStandardMaterial({
          color: desc.color ?? 0x1e293b,
          metalness: desc.metalness ?? 0.75,
          roughness: desc.roughness ?? 0.32,
        });
        const trimMat = new THREE.MeshStandardMaterial({
          color: accent,
          emissive: accent,
          emissiveIntensity: desc.emissiveIntensity ?? 0.55,
          metalness: 0.4,
          roughness: 0.3,
        });
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.82, 0.2, 24), baseMat);
        base.position.y = 0.1;
        g.add(base);
        const column = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.9, 24), baseMat);
        column.position.y = 0.65;
        g.add(column);
        const capRing = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.025, 12, 36), trimMat);
        capRing.rotation.x = Math.PI / 2;
        capRing.position.y = 1.12;
        g.add(capRing);
        obj = g;
        break;
      }
      case 'holo_pillar': {
        const g = new THREE.Group();
        const frameMat = new THREE.MeshStandardMaterial({ color: desc.color ?? 0x223044, metalness: 0.82, roughness: 0.25 });
        const glowMat = new THREE.MeshStandardMaterial({
          color: accent,
          emissive: accent,
          emissiveIntensity: desc.emissiveIntensity ?? 0.7,
          roughness: 0.25,
          metalness: 0.35,
          transparent: true,
          opacity: 0.82,
        });
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.22, 0.75), frameMat);
        plinth.position.y = 0.11;
        g.add(plinth);
        const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), glowMat);
        core.position.y = 1.15;
        g.add(core);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.018, 12, 36), glowMat);
        ring.position.y = 1.15;
        g.add(ring);
        obj = g;
        break;
      }
      case 'glb_placeholder': {
        const g = new THREE.Group();
        const hullMat = new THREE.MeshStandardMaterial({
          color: desc.color ?? 0x1e2d40,
          metalness: 0.72,
          roughness: 0.38,
        });
        const wireMat = new THREE.MeshBasicMaterial({ color: accent, wireframe: true, transparent: true, opacity: 0.45 });
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.35, 0.65), hullMat);
        body.position.y = 0.68;
        g.add(body);
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.42, 0.72), wireMat);
        frame.position.y = 0.68;
        g.add(frame);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.35, 0.14, 16), hullMat);
        cap.position.y = 1.44;
        g.add(cap);
        obj = g;
        break;
      }
      case 'primitive_cylinder': {
        const mat = new THREE.MeshStandardMaterial({
          color: desc.color ?? 0x334155,
          metalness: desc.metalness ?? 0.6,
          roughness: desc.roughness ?? 0.4,
        });
        obj = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.42, 1.1, 24), mat);
        break;
      }
      case 'primitive_torus': {
        const mat = new THREE.MeshStandardMaterial({
          color: desc.color ?? accent,
          emissive: desc.emissive ?? accent,
          emissiveIntensity: desc.emissiveIntensity ?? 0.4,
          metalness: desc.metalness ?? 0.7,
          roughness: desc.roughness ?? 0.3,
        });
        obj = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.06, 16, 48), mat);
        break;
      }
      case 'primitive_box':
      default: {
        const mat = new THREE.MeshStandardMaterial({
          color: desc.color ?? 0x263548,
          metalness: desc.metalness ?? 0.55,
          roughness: desc.roughness ?? 0.45,
        });
        obj = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), mat);
        break;
      }
    }

    obj.name = desc.objectId;
    obj.position.set(desc.position.x, desc.position.y, desc.position.z);
    if (desc.rotation) {
      obj.rotation.set(desc.rotation.x, desc.rotation.y, desc.rotation.z);
    }
    if (desc.scale) {
      obj.scale.set(desc.scale.x, desc.scale.y, desc.scale.z);
    }
    obj.userData = {
      ...obj.userData,
      isPlaceholder: true,
      objectId: desc.objectId,
      baseY: desc.position.y,
      resourceId: desc.resourceId ?? null,
      placeholderNote: desc.placeholderNote ?? '阶段04占位几何体，待正式美术资产替换',
    };
    return obj;
  }

  private startLoop(): void {
    if (this.running) return;
    this.running = true;
    this.cameraManager.setExternalLoopActive(true);
    this.lastFrameMs = performance.now();
    this.tick();
  }

  private stopLoop(): void {
    this.running = false;
    this.cameraManager.setExternalLoopActive(false);
    if (this.frameId) {
      if (typeof window !== 'undefined') {
        window.cancelAnimationFrame(this.frameId);
      }
      globalThis.clearTimeout(this.frameId);
      this.frameId = 0;
    }
  }

  private afterSoftwareDraw(cb: () => void): void {
    if (!this.renderer || !this.running) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (!this.running) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 90);
    }
  }

  private tick = (): void => {
    if (!this.running || !this.renderer || !this.threeScene) return;

    const now = performance.now();
    const delta = Math.min((now - this.lastFrameMs) / 1000, 0.1);
    this.lastFrameMs = now;
    this.elapsedSeconds += delta;

    this.cameraManager.update(delta, this.reducedMotion);

    const animated = this.activeBundle?.animatedGroup;
    if (animated && !this.reducedMotion) {
      animated.rotation.y += delta * 0.22;
      if (animated.userData?.objectId !== 'SCENE_TEST_ROOM_SHELL') {
        animated.position.y = (animated.userData?.baseY ?? 1.55) + Math.sin(this.elapsedSeconds * 0.9) * 0.05;
      }
    }

    this.renderer.render(this.threeScene, this.cameraManager.getCamera());

    if (this.capability.isSoftwareGl) {
      this.afterSoftwareDraw(this.tick);
    } else {
      this.frameId = window.requestAnimationFrame(this.tick);
    }
  };
}
