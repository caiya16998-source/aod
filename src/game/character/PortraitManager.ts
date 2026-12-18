import type { EventBus } from '../core/EventBus';
import type { PortraitSlotPosition } from '../story/StoryTypes';
import type {
  ActivePortraitState,
  CharacterBrightnessState,
  CharacterData,
  CharacterEasing,
  CharacterEnterDirection,
  CharacterExitDirection,
  CharacterExpression,
  CharacterPresentationActionType,
  CharacterPresentationCommand,
  CharacterPresentationResult,
  CustomPortraitCoords,
  PortraitAssetEntry,
  ResponsivePortraitLayout,
} from './CharacterTypes';
import { PortraitAssetLoader } from './PortraitAssetLoader';

interface PendingPresentationTask {
  taskId: number;
  characterId: string | null;
  action: CharacterPresentationActionType;
  skippable: boolean;
  interruptible: boolean;
  delayTimer: ReturnType<typeof setTimeout> | null;
  completeTimer: ReturnType<typeof setTimeout> | null;
  finalize: (interrupted: boolean) => void;
  abort: () => void;
  resolve: (result: CharacterPresentationResult) => void;
}

type StageChangeListener = (portraits: ActivePortraitState[]) => void;

/**
 * 计算不同分辨率（1920×1080 / 1600×900 / 1366×768 / 平板 / 手机）的立绘响应式舞台布局参数。
 */
export function computeResponsivePortraitLayout(
  viewportWidth: number,
  viewportHeight: number,
): ResponsivePortraitLayout {
  const w = Math.max(320, viewportWidth);
  const h = Math.max(240, viewportHeight);

  // 手机横屏高紧凑视口（如 667×375、844×390、932×430）
  if (w > h && h <= 540) {
    return {
      viewportWidth: w,
      viewportHeight: h,
      breakpoint: 'mobile',
      stageScale: 0.96,
      maxCardWidthPx: Math.round(Math.min(185, Math.max(120, h * 0.44))),
      bottomClearancePx: Math.min(136, Math.max(108, Math.round(h * 0.33))),
      slotPercents: { left: 20, center: 50, right: 80 },
    };
  }

  if (w < 640) {
    return {
      viewportWidth: w,
      viewportHeight: h,
      breakpoint: 'mobile',
      stageScale: 0.9,
      maxCardWidthPx: Math.min(180, Math.round(w * 0.46)),
      bottomClearancePx: 170,
      slotPercents: { left: 22, center: 50, right: 78 },
    };
  }
  if (w < 1024) {
    return {
      viewportWidth: w,
      viewportHeight: h,
      breakpoint: 'tablet',
      stageScale: 1.05,
      maxCardWidthPx: Math.min(250, Math.round(h * 0.34)),
      bottomClearancePx: Math.min(176, Math.round(h * 0.25)),
      slotPercents: { left: 21, center: 50, right: 79 },
    };
  }
  if (w < 1600) {
    return {
      viewportWidth: w,
      viewportHeight: h,
      breakpoint: 'desktop_hd',
      stageScale: 1.15,
      maxCardWidthPx: 320,
      bottomClearancePx: 190,
      slotPercents: { left: 20, center: 50, right: 80 },
    };
  }
  return {
    viewportWidth: w,
    viewportHeight: h,
    breakpoint: 'desktop_fhd',
    stageScale: 1.25,
    maxCardWidthPx: 380,
    bottomClearancePx: 200,
    slotPercents: { left: 20, center: 50, right: 80 },
  };
}

/**
 * 2D 人物立绘、表情、姿态与电影化人物演出管理器（第05阶段）：
 * 1. 支持单人物与 3+ 多人物同屏独立站位（left / center / right / custom）、缩放、层级、透明度、明暗与入退场动作。
 * 2. 严格按 characterId 隔离角色状态，严禁混淆陆恒（CH_LUHENG）与陆默（CH_LUMO）。
 * 3. 内置完整 18 类电影化人物演出指令、delay/duration/waitForCompletion/skip 落位与统一计时器清理（零泄漏 rAF）。
 * 4. 内置第一人称主观视角保护（第六章《陆默》期间自动避免 CH_LUMO 自身立绘覆盖主观镜头）。
 */
export class PortraitManager {
  private activeSlots = new Map<string, ActivePortraitState>();
  private assetLoader: PortraitAssetLoader;
  private eventBus: EventBus | null;
  private listeners = new Set<StageChangeListener>();

  private activeTasks = new Map<number, PendingPresentationTask>();
  private nextTaskId = 1;
  private reducedMotion = false;
  private stageVersion = 0;
  private disposed = false;
  private loadSeqByChar = new Map<string, number>();

  // 第一人称主观视角保护状态（例如第六章 CH_LUMO）
  private firstPersonPovActive = false;
  private firstPersonProtagonistId: string | null = null;

  constructor(assetLoader?: PortraitAssetLoader, eventBus?: EventBus) {
    this.assetLoader = assetLoader ?? new PortraitAssetLoader();
    this.eventBus = eventBus ?? null;
  }

  public getStageVersion(): number {
    return this.stageVersion;
  }

  public setEventBus(eventBus: EventBus): void {
    this.eventBus = eventBus;
  }

  public getAssetLoader(): PortraitAssetLoader {
    return this.assetLoader;
  }

  public setReducedMotion(enabled: boolean): void {
    this.reducedMotion = enabled;
  }

  public setFirstPersonPovGuard(active: boolean, protagonistCharacterId: string | null = 'CH_LUMO'): void {
    this.firstPersonPovActive = active;
    this.firstPersonProtagonistId = active ? protagonistCharacterId : null;
  }

  public isFirstPersonPovGuarded(characterId: string, allowOverride?: boolean): boolean {
    if (allowOverride) return false;
    return this.firstPersonPovActive && this.firstPersonProtagonistId === characterId;
  }

  public subscribe(listener: StageChangeListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getActiveTaskCount(): number {
    return this.activeTasks.size;
  }

  public isPresenting(): boolean {
    return this.activeTasks.size > 0;
  }

  public getSlot(characterId: string): ActivePortraitState | undefined {
    const slot = this.activeSlots.get(characterId);
    return slot ? { ...slot } : undefined;
  }

  /**
   * 兼容第01–04阶段同步展示入口。
   */
  public show(
    character: CharacterData,
    options?: {
      expression?: CharacterExpression;
      poseId?: string;
      position?: PortraitSlotPosition;
      customCoords?: CustomPortraitCoords;
      clothingId?: string;
      speaking?: boolean;
      scale?: number;
      layer?: number;
      opacity?: number;
      enterDirection?: CharacterEnterDirection;
      durationMs?: number;
      easing?: CharacterEasing;
      allowDuringFirstPersonPov?: boolean;
    },
  ): ActivePortraitState | null {
    if (this.isFirstPersonPovGuarded(character.characterId, options?.allowDuringFirstPersonPov)) {
      return null;
    }

    const existing = this.activeSlots.get(character.characterId);
    const requestedExpression = options?.expression ?? existing?.expression ?? character.defaultExpression;
    const requestedPose = options?.poseId ?? options?.clothingId ?? existing?.poseId ?? character.defaultPose;
    const position = options?.position ?? existing?.position ?? character.defaultPosition;

    const resolved = this.resolveManifestEntry(character, requestedExpression, requestedPose);
    const prevAssetId = existing?.resolvedAssetId;
    if (!prevAssetId) {
      this.assetLoader.acquireRef(resolved.entry.assetId);
    } else if (prevAssetId !== resolved.entry.assetId) {
      this.assetLoader.releaseRef(prevAssetId);
      this.assetLoader.acquireRef(resolved.entry.assetId);
    }

    const cached = this.assetLoader.getCached(resolved.entry.assetId);
    const validCached = cached && cached.src === resolved.entry.src && cached.status !== 'error' ? cached : undefined;
    const initialLoadStatus =
      validCached?.status ?? (resolved.entry.src.startsWith('placeholder://') ? 'placeholder' : 'loading');
    const isPlaceholder = initialLoadStatus !== 'loaded';

    const scale = options?.scale ?? existing?.scale ?? this.resolveDefaultScaleForPose(character, resolved.poseId);
    const layer = options?.layer ?? existing?.layer ?? this.getDefaultLayerForPosition(position);
    const speaking = options?.speaking ?? existing?.speaking ?? false;
    const brightness: CharacterBrightnessState = speaking ? 'highlighted' : (existing?.brightness ?? 'normal');

    const state: ActivePortraitState = {
      characterId: character.characterId,
      name: character.name,
      clothingId: resolved.poseId,
      poseId: resolved.poseId,
      expression: requestedExpression,
      resolvedExpression: resolved.expression,
      position,
      customCoords: position === 'custom' ? (options?.customCoords ?? existing?.customCoords ?? { xPercent: 50 }) : undefined,
      scale,
      layer,
      opacity: options?.opacity ?? 1,
      brightness,
      visible: position !== 'offscreen',
      speaking,
      assetResourceId:
        character.expressionAssets[resolved.expression] ??
        character.portraitAssets[resolved.poseId] ??
        resolved.entry.assetId,
      resolvedAssetId: resolved.entry.assetId,
      resolvedSrc: initialLoadStatus === 'loaded' ? resolved.entry.src : null,
      previousValidSrc:
        existing?.resolvedSrc ?? existing?.previousValidSrc ?? (initialLoadStatus === 'loaded' ? resolved.entry.src : null),
      loadStatus: initialLoadStatus,
      isPlaceholder,
      fallbackApplied: resolved.fallbackApplied,
      fallbackReason: resolved.fallbackReason,
      motionState: options?.enterDirection ? 'entering' : 'idle',
      enterDirection: options?.enterDirection,
      exitDirection: undefined,
      transitionDurationMs: this.effectiveDuration(options?.durationMs ?? character.animationConfig.enterDurationMs),
      transitionEasing: options?.easing ?? 'easeOut',
      expressionNonce: (existing?.expressionNonce ?? 0) + (existing && existing.resolvedExpression !== resolved.expression ? 1 : 0),
      silhouetteKind: character.metadata.silhouetteKind,
      accentColor: character.metadata.accentColor,
      ageStageLabel: resolved.entry.stageVariant ?? character.metadata.ageStage,
      frameWidthRatio: character.metadata.frameWidthRatio ?? 1,
      breathingEnabled: character.animationConfig.breathingEnabled,
    };

    this.activeSlots.set(character.characterId, state);
    this.notify();
    void this.loadSlotAssetAsync(character.characterId, resolved.entry);
    return { ...state };
  }

  /**
   * 仅更新目标人物表情：
   * - 不影响其他在场人物状态。
   * - 绝不重置位置、缩放或层级。
   * - 不支持的表情自动回退至该角色 defaultExpression。
   * - 图片加载期间保留 previousValidSrc 防止闪烁。
   */
  public setExpression(
    character: CharacterData,
    expression: CharacterExpression,
    durationMs?: number,
  ): ActivePortraitState | null {
    const existing = this.activeSlots.get(character.characterId);
    if (!existing) return null;

    const resolved = this.resolveManifestEntry(character, expression, existing.poseId);
    if (existing.resolvedAssetId !== resolved.entry.assetId) {
      this.assetLoader.releaseRef(existing.resolvedAssetId);
      this.assetLoader.acquireRef(resolved.entry.assetId);
    }

    const cached = this.assetLoader.getCached(resolved.entry.assetId);
    const validCached = cached && cached.src === resolved.entry.src && cached.status !== 'error' ? cached : undefined;
    const loadStatus =
      validCached?.status ?? (resolved.entry.src.startsWith('placeholder://') ? 'placeholder' : 'loading');
    const nextResolvedSrc =
      loadStatus === 'loaded' ? resolved.entry.src : loadStatus === 'loading' ? existing.resolvedSrc : null;
    const nextPreviousValidSrc =
      loadStatus === 'loading' ? (existing.resolvedSrc ?? existing.previousValidSrc) : loadStatus === 'loaded' ? resolved.entry.src : null;

    const updated: ActivePortraitState = {
      ...existing,
      expression,
      resolvedExpression: resolved.expression,
      assetResourceId:
        character.expressionAssets[resolved.expression] ??
        character.portraitAssets[existing.poseId] ??
        resolved.entry.assetId,
      resolvedAssetId: resolved.entry.assetId,
      previousValidSrc: nextPreviousValidSrc,
      resolvedSrc: nextResolvedSrc,
      loadStatus,
      isPlaceholder: loadStatus !== 'loaded' && !(loadStatus === 'loading' && Boolean(nextPreviousValidSrc)),
      fallbackApplied: resolved.fallbackApplied,
      fallbackReason: resolved.fallbackReason,
      transitionDurationMs: this.effectiveDuration(durationMs ?? character.animationConfig.expressionFadeMs),
      expressionNonce: existing.expressionNonce + 1,
    };

    this.activeSlots.set(character.characterId, updated);
    this.notify();
    void this.loadSlotAssetAsync(character.characterId, resolved.entry);
    return { ...updated };
  }

  /**
   * 切换姿态/年龄阶段（如陆羽 age_5 <-> age_10、旺旺 awake_default <-> holding_bone_shard）。
   */
  public setPose(
    character: CharacterData,
    poseId: string,
    durationMs?: number,
  ): ActivePortraitState | null {
    const existing = this.activeSlots.get(character.characterId);
    if (!existing) return null;

    const resolved = this.resolveManifestEntry(character, existing.expression, poseId);
    if (existing.resolvedAssetId !== resolved.entry.assetId) {
      this.assetLoader.releaseRef(existing.resolvedAssetId);
      this.assetLoader.acquireRef(resolved.entry.assetId);
    }

    const cached = this.assetLoader.getCached(resolved.entry.assetId);
    const validCached = cached && cached.src === resolved.entry.src && cached.status !== 'error' ? cached : undefined;
    const loadStatus =
      validCached?.status ?? (resolved.entry.src.startsWith('placeholder://') ? 'placeholder' : 'loading');
    const nextResolvedSrc =
      loadStatus === 'loaded' ? resolved.entry.src : loadStatus === 'loading' ? existing.resolvedSrc : null;
    const nextPreviousValidSrc =
      loadStatus === 'loading' ? (existing.resolvedSrc ?? existing.previousValidSrc) : loadStatus === 'loaded' ? resolved.entry.src : null;

    // 若角色针对不同年龄阶段有不同默认缩放（如陆羽 5 岁 vs 10 岁），且当前未自定义特殊缩放则自动同步
    const nextScale = this.resolveDefaultScaleForPose(character, resolved.poseId, existing.scale);

    const updated: ActivePortraitState = {
      ...existing,
      poseId: resolved.poseId,
      clothingId: resolved.poseId,
      scale: nextScale,
      assetResourceId:
        character.portraitAssets[resolved.poseId] ??
        character.expressionAssets[resolved.expression] ??
        resolved.entry.assetId,
      resolvedAssetId: resolved.entry.assetId,
      previousValidSrc: nextPreviousValidSrc,
      resolvedSrc: nextResolvedSrc,
      loadStatus,
      isPlaceholder: loadStatus !== 'loaded' && !(loadStatus === 'loading' && Boolean(nextPreviousValidSrc)),
      fallbackApplied: resolved.fallbackApplied,
      fallbackReason: resolved.fallbackReason,
      ageStageLabel: resolved.entry.stageVariant ?? character.metadata.ageStage,
      transitionDurationMs: this.effectiveDuration(durationMs ?? character.animationConfig.expressionFadeMs),
      expressionNonce: existing.expressionNonce + 1,
    };

    this.activeSlots.set(character.characterId, updated);
    this.notify();
    void this.loadSlotAssetAsync(character.characterId, resolved.entry);
    return { ...updated };
  }

  /**
   * 讲话人物高亮与非讲话人物柔和暗化：
   * - characterId === null（旁白）时保留在场人物原状态并取消单独高亮，绝不随意突出某人。
   */
  public setSpeaker(characterId: string | null, dimOthers = true): void {
    let changed = false;
    for (const [id, slot] of this.activeSlots.entries()) {
      let nextSpeaking = slot.speaking;
      let nextBrightness = slot.brightness;
      if (characterId === null) {
        nextSpeaking = false;
        nextBrightness = 'normal';
      } else if (id === characterId) {
        nextSpeaking = true;
        nextBrightness = 'highlighted';
      } else {
        nextSpeaking = false;
        nextBrightness = dimOthers ? 'dimmed' : slot.brightness === 'highlighted' ? 'normal' : slot.brightness;
      }

      if (nextSpeaking !== slot.speaking || nextBrightness !== slot.brightness) {
        this.activeSlots.set(id, {
          ...slot,
          speaking: nextSpeaking,
          brightness: nextBrightness,
        });
        changed = true;
      }
    }
    if (changed) {
      this.notify();
    }
  }

  public focusCharacter(characterId: string, dimOthers = true): void {
    this.setSpeaker(characterId, dimOthers);
  }

  public dimCharacter(characterId: string, opacity?: number): void {
    const slot = this.activeSlots.get(characterId);
    if (!slot) return;
    this.activeSlots.set(characterId, {
      ...slot,
      speaking: false,
      brightness: 'dimmed',
      opacity: opacity ?? slot.opacity,
    });
    this.notify();
  }

  public restoreCharacter(characterId?: string): void {
    if (characterId) {
      const slot = this.activeSlots.get(characterId);
      if (!slot) return;
      this.activeSlots.set(characterId, {
        ...slot,
        brightness: 'normal',
        opacity: 1,
        motionState: 'idle',
      });
    } else {
      for (const [id, slot] of this.activeSlots.entries()) {
        this.activeSlots.set(id, {
          ...slot,
          brightness: 'normal',
          opacity: 1,
          motionState: 'idle',
        });
      }
    }
    this.notify();
  }

  public moveCharacter(
    characterId: string,
    position: PortraitSlotPosition,
    customCoords?: CustomPortraitCoords,
    durationMs?: number,
    easing: CharacterEasing = 'easeInOut',
  ): ActivePortraitState | null {
    const slot = this.activeSlots.get(characterId);
    if (!slot) return null;
    const updated: ActivePortraitState = {
      ...slot,
      position,
      customCoords: position === 'custom' ? (customCoords ?? { xPercent: 50 }) : undefined,
      visible: position !== 'offscreen',
      motionState: 'moving',
      transitionDurationMs: this.effectiveDuration(durationMs ?? 260),
      transitionEasing: easing,
    };
    this.activeSlots.set(characterId, updated);
    this.notify();
    return { ...updated };
  }

  public setScale(characterId: string, scale: number, durationMs = 220): ActivePortraitState | null {
    const slot = this.activeSlots.get(characterId);
    if (!slot) return null;
    const clamped = Math.max(0.5, Math.min(1.6, scale));
    const updated: ActivePortraitState = {
      ...slot,
      scale: clamped,
      transitionDurationMs: this.effectiveDuration(durationMs),
    };
    this.activeSlots.set(characterId, updated);
    this.notify();
    return { ...updated };
  }

  public setLayer(characterId: string, layer: number): ActivePortraitState | null {
    const slot = this.activeSlots.get(characterId);
    if (!slot) return null;
    const updated: ActivePortraitState = {
      ...slot,
      layer: Math.max(1, Math.min(20, Math.round(layer))),
    };
    this.activeSlots.set(characterId, updated);
    this.notify();
    return { ...updated };
  }

  public hide(characterId: string): void {
    const existing = this.activeSlots.get(characterId);
    if (existing) {
      this.assetLoader.releaseRef(existing.resolvedAssetId);
      this.activeSlots.delete(characterId);
      this.notify();
    }
  }

  public clearAll(): void {
    for (const slot of this.activeSlots.values()) {
      this.assetLoader.releaseRef(slot.resolvedAssetId);
    }
    this.activeSlots.clear();
    this.notify();
  }

  public restoreSlots(
    slots: ActivePortraitState[],
    characters?: Map<string, CharacterData>,
  ): void {
    this.abortAllPendingTasks();
    this.clearAll();
    const pendingLoads: Array<{ characterId: string; entry: PortraitAssetEntry }> = [];

    for (const slot of slots) {
      if (this.isFirstPersonPovGuarded(slot.characterId, false)) {
        continue;
      }

      const character = characters?.get(slot.characterId);
      const requestedPose = slot.poseId ?? slot.clothingId ?? character?.defaultPose ?? 'default';
      const requestedExp = slot.resolvedExpression ?? slot.expression ?? character?.defaultExpression ?? 'neutral';

      let resolvedAssetId = slot.resolvedAssetId ?? slot.assetResourceId;
      let resolvedExpression = requestedExp;
      let resolvedPose = requestedPose;
      let fallbackApplied = slot.fallbackApplied ?? false;
      let fallbackReason = slot.fallbackReason;
      let loadStatus = slot.loadStatus ?? 'placeholder';
      let resolvedSrc: string | null = null;
      let isPlaceholder = true;
      let ageStageLabel = slot.ageStageLabel ?? character?.metadata.ageStage;
      let resolvedScale = slot.scale ?? (character ? this.resolveDefaultScaleForPose(character, requestedPose) : 1);

      if (character) {
        const resolved = this.resolveManifestEntry(character, requestedExp, requestedPose);
        resolvedAssetId = resolved.entry.assetId;
        resolvedExpression = resolved.expression;
        resolvedPose = resolved.poseId;
        fallbackApplied = resolved.fallbackApplied;
        fallbackReason = resolved.fallbackReason;
        ageStageLabel = resolved.entry.stageVariant ?? character.metadata.ageStage;
        if (typeof slot.scale !== 'number') {
          resolvedScale = this.resolveDefaultScaleForPose(character, resolved.poseId);
        }

        const cached = this.assetLoader.getCached(resolved.entry.assetId);
        const validCached = cached && cached.src === resolved.entry.src && cached.status !== 'error' ? cached : undefined;
        loadStatus =
          validCached?.status ?? (resolved.entry.src.startsWith('placeholder://') ? 'placeholder' : 'loading');
        resolvedSrc = loadStatus === 'loaded' ? resolved.entry.src : null;
        isPlaceholder = loadStatus !== 'loaded';
        pendingLoads.push({ characterId: character.characterId, entry: resolved.entry });
      } else {
        // 无注册角色定义时强制安全降级为占位，绝不盲信可能已失效的旧存档 URL
        loadStatus = 'placeholder';
        resolvedSrc = null;
        isPlaceholder = true;
      }

      const normalized: ActivePortraitState = {
        ...slot,
        name: character?.name ?? slot.name,
        poseId: resolvedPose,
        clothingId: resolvedPose,
        expression: slot.expression ?? resolvedExpression,
        resolvedExpression,
        scale: resolvedScale,
        layer: slot.layer ?? this.getDefaultLayerForPosition(slot.position),
        opacity: slot.opacity ?? 1,
        brightness: slot.brightness ?? (slot.speaking ? 'highlighted' : 'normal'),
        resolvedAssetId,
        resolvedSrc,
        previousValidSrc: resolvedSrc,
        loadStatus,
        isPlaceholder,
        fallbackApplied,
        fallbackReason,
        motionState: 'idle',
        enterDirection: undefined,
        exitDirection: undefined,
        transitionDurationMs: slot.transitionDurationMs ?? 220,
        transitionEasing: slot.transitionEasing ?? 'easeOut',
        expressionNonce: slot.expressionNonce ?? 0,
        silhouetteKind: character?.metadata.silhouetteKind ?? slot.silhouetteKind ?? 'adult_male',
        accentColor: character?.metadata.accentColor ?? slot.accentColor ?? '#7cc8f8',
        ageStageLabel,
        frameWidthRatio: character?.metadata.frameWidthRatio ?? slot.frameWidthRatio ?? 1,
        breathingEnabled: character?.animationConfig.breathingEnabled ?? slot.breathingEnabled ?? true,
      };
      this.assetLoader.acquireRef(normalized.resolvedAssetId);
      this.activeSlots.set(normalized.characterId, normalized);
    }

    this.notify();
    for (const item of pendingLoads) {
      void this.loadSlotAssetAsync(item.characterId, item.entry);
    }
  }

  public listActive(): ActivePortraitState[] {
    return Array.from(this.activeSlots.values())
      .filter((slot) => slot.visible)
      .sort((a, b) => a.layer - b.layer);
  }

  /**
   * 统一电影化人物演出执行入口（完整覆盖 18 类动作）：
   * 支持 delayMs、durationMs、easing、waitForCompletion、skippable、interruptible，
   * 返回可靠的 Promise<CharacterPresentationResult>，绝不挂死或残留计时器。
   */
  public executePresentation(
    characters: Map<string, CharacterData>,
    cmd: CharacterPresentationCommand,
  ): Promise<CharacterPresentationResult> {
    const characterId = cmd.characterId ?? null;
    const character = characterId ? characters.get(characterId) : undefined;

    if (cmd.action !== 'clear_all' && cmd.action !== 'restore' && !character) {
      return Promise.resolve({
        action: cmd.action,
        characterId,
        completed: false,
        interrupted: false,
        errorMessage: `人物演出失败：未找到已注册角色 ID "${characterId ?? ''}"`,
      });
    }

    // 第六章第一人称 POV 防护：避免陆默自身立绘意外覆盖第一人称观察视角
    if (
      character &&
      ['show', 'enter_left', 'enter_right', 'enter_center', 'fade_in'].includes(cmd.action) &&
      this.isFirstPersonPovGuarded(character.characterId, cmd.allowDuringFirstPersonPov)
    ) {
      return Promise.resolve({
        action: cmd.action,
        characterId: character.characterId,
        completed: true,
        interrupted: false,
        skippedByPovGuard: true,
      });
    }

    // 并发防护：
    // 1. 执行 clear_all 前立即中止所有挂起（含延迟未启动）人物任务，杜绝旧节点延迟入场在清场后复活。
    // 2. 若当前有正在淡出中的 clear_all 任务，在新人物演出启动前先完成结算，杜绝旧 clear_all 误删新登场人物。
    // 3. 若同角色已有可中断进行中演出，先安全结算旧任务，防止动画互相覆盖。
    if (cmd.action === 'clear_all') {
      this.abortAllPendingTasks();
    } else {
      this.settlePendingClearAllTasks();
      if (characterId) {
        this.cancelInterruptibleTasksForCharacter(characterId);
      }
    }

    const delayMs = Math.max(0, cmd.delayMs ?? 0);
    const defaultDuration = this.getDefaultDurationForAction(cmd.action, character);
    const durationMs = this.effectiveDuration(cmd.durationMs ?? defaultDuration);
    const easing: CharacterEasing = cmd.easing ?? 'easeOut';
    const skippable = cmd.skippable !== false;
    const interruptible = cmd.interruptible !== false;

    const applyStartState = () => {
      switch (cmd.action) {
        case 'show':
          if (character) {
            this.show(character, {
              expression: cmd.expression,
              poseId: cmd.poseId ?? cmd.clothingId,
              position: cmd.position,
              customCoords: cmd.customCoords,
              scale: cmd.scale,
              layer: cmd.layer,
              opacity: cmd.opacity ?? 1,
              speaking: cmd.highlightSpeaker,
              durationMs,
              easing,
              allowDuringFirstPersonPov: cmd.allowDuringFirstPersonPov,
            });
            if (cmd.highlightSpeaker) this.setSpeaker(character.characterId, cmd.dimOthers !== false);
          }
          break;
        case 'enter_left':
        case 'enter_right':
        case 'enter_center':
        case 'fade_in': {
          if (!character) break;
          const dir: CharacterEnterDirection =
            cmd.action === 'enter_left'
              ? 'left'
              : cmd.action === 'enter_right'
                ? 'right'
                : cmd.action === 'enter_center'
                  ? 'center'
                  : 'fade';
          const defaultTargetPos: PortraitSlotPosition =
            cmd.position ??
            (dir === 'left' ? 'left' : dir === 'right' ? 'right' : dir === 'center' ? 'center' : character.defaultPosition);
          this.show(character, {
            expression: cmd.expression,
            poseId: cmd.poseId ?? cmd.clothingId,
            position: defaultTargetPos,
            customCoords: cmd.customCoords,
            scale: cmd.scale,
            layer: cmd.layer,
            opacity: cmd.opacity ?? 1,
            speaking: cmd.highlightSpeaker,
            enterDirection: dir,
            durationMs,
            easing,
            allowDuringFirstPersonPov: cmd.allowDuringFirstPersonPov,
          });
          if (cmd.highlightSpeaker) this.setSpeaker(character.characterId, cmd.dimOthers !== false);
          break;
        }
        case 'hide':
          if (characterId) this.hide(characterId);
          break;
        case 'exit_left':
        case 'exit_right':
        case 'fade_out': {
          if (!characterId) break;
          const existing = this.activeSlots.get(characterId);
          if (!existing) break;
          const exitDir: CharacterExitDirection =
            cmd.action === 'exit_left' ? 'left' : cmd.action === 'exit_right' ? 'right' : 'fade';
          this.activeSlots.set(characterId, {
            ...existing,
            motionState: cmd.action === 'fade_out' ? 'fading' : 'exiting',
            exitDirection: exitDir,
            opacity: 0,
            transitionDurationMs: durationMs,
            transitionEasing: easing,
          });
          this.notify();
          break;
        }
        case 'move_to':
          if (characterId) {
            this.moveCharacter(
              characterId,
              cmd.position ?? 'center',
              cmd.customCoords,
              durationMs,
              easing,
            );
          }
          break;
        case 'change_expression':
          if (character && cmd.expression) {
            this.setExpression(character, cmd.expression, durationMs);
          }
          break;
        case 'change_pose':
          if (character && (cmd.poseId || cmd.clothingId)) {
            this.setPose(character, (cmd.poseId ?? cmd.clothingId)!, durationMs);
          }
          break;
        case 'focus':
          if (characterId) {
            this.focusCharacter(characterId, cmd.dimOthers !== false);
          }
          break;
        case 'dim':
          if (characterId) {
            this.dimCharacter(characterId, cmd.opacity);
          }
          break;
        case 'restore':
          this.restoreCharacter(characterId ?? undefined);
          break;
        case 'set_scale':
          if (characterId && typeof cmd.scale === 'number') {
            this.setScale(characterId, cmd.scale, durationMs);
          }
          break;
        case 'set_layer':
          if (characterId && typeof cmd.layer === 'number') {
            this.setLayer(characterId, cmd.layer);
          }
          break;
        case 'clear_all': {
          if (durationMs > 0 && this.activeSlots.size > 0) {
            for (const [id, slot] of this.activeSlots.entries()) {
              this.activeSlots.set(id, {
                ...slot,
                motionState: 'fading',
                exitDirection: 'fade',
                opacity: 0,
                transitionDurationMs: durationMs,
              });
            }
            this.notify();
          } else {
            this.clearAll();
          }
          break;
        }
      }
    };

    const applyFinalState = () => {
      if (cmd.action === 'exit_left' || cmd.action === 'exit_right' || cmd.action === 'fade_out') {
        if (characterId) {
          this.hide(characterId);
        }
        return;
      }
      if (cmd.action === 'clear_all') {
        this.clearAll();
        return;
      }
      if (characterId) {
        const slot = this.activeSlots.get(characterId);
        if (slot) {
          const restoresOpacity =
            cmd.action === 'show' ||
            cmd.action === 'enter_left' ||
            cmd.action === 'enter_right' ||
            cmd.action === 'enter_center' ||
            cmd.action === 'fade_in' ||
            cmd.action === 'restore';
          const finalOpacity =
            typeof cmd.opacity === 'number'
              ? cmd.opacity
              : restoresOpacity
                ? 1
                : slot.opacity;
          this.activeSlots.set(characterId, {
            ...slot,
            motionState: 'idle',
            enterDirection: undefined,
            exitDirection: undefined,
            opacity: finalOpacity,
          });
          this.notify();
        }
      }
    };

    // 瞬时动作（零延迟且零时长）立即完成
    if (delayMs === 0 && durationMs <= 0) {
      applyStartState();
      applyFinalState();
      this.eventBus?.emit('CHARACTER_PRESENTATION_COMPLETE', {
        characterId,
        action: cmd.action,
        interrupted: false,
      });
      return Promise.resolve({
        action: cmd.action,
        characterId,
        completed: true,
        interrupted: false,
      });
    }

    const taskId = this.nextTaskId++;
    return new Promise<CharacterPresentationResult>((resolve) => {
      let started = false;
      let finished = false;

      const finalize = (interrupted: boolean) => {
        if (finished) return;
        finished = true;
        const t = this.activeTasks.get(taskId);
        if (t) {
          if (t.delayTimer !== null) globalThis.clearTimeout(t.delayTimer);
          if (t.completeTimer !== null) globalThis.clearTimeout(t.completeTimer);
          this.activeTasks.delete(taskId);
        }
        if (!started) {
          started = true;
          applyStartState();
        }
        applyFinalState();
        this.eventBus?.emit('CHARACTER_PRESENTATION_COMPLETE', {
          characterId,
          action: cmd.action,
          interrupted,
        });
        resolve({
          action: cmd.action,
          characterId,
          completed: true,
          interrupted,
        });
      };

      const abort = () => {
        if (finished) return;
        finished = true;
        const t = this.activeTasks.get(taskId);
        if (t) {
          if (t.delayTimer !== null) globalThis.clearTimeout(t.delayTimer);
          if (t.completeTimer !== null) globalThis.clearTimeout(t.completeTimer);
          this.activeTasks.delete(taskId);
        }
        this.eventBus?.emit('CHARACTER_PRESENTATION_COMPLETE', {
          characterId,
          action: cmd.action,
          interrupted: true,
        });
        resolve({
          action: cmd.action,
          characterId,
          completed: false,
          interrupted: true,
        });
      };

      const task: PendingPresentationTask = {
        taskId,
        characterId,
        action: cmd.action,
        skippable,
        interruptible,
        delayTimer: null,
        completeTimer: null,
        finalize,
        abort,
        resolve,
      };
      this.activeTasks.set(taskId, task);

      const startNow = () => {
        if (finished) return;
        started = true;
        applyStartState();
        if (durationMs <= 0) {
          finalize(false);
        } else {
          task.completeTimer = globalThis.setTimeout(() => finalize(false), durationMs);
        }
      };

      if (delayMs > 0) {
        task.delayTimer = globalThis.setTimeout(startNow, delayMs);
      } else {
        startNow();
      }
    });
  }

  /**
   * 跳过当前所有可跳过的人物演出：立即落位至最终状态并解析全部等待 Promise。
   */
  public skipActivePresentations(forceAll = false): number {
    let skippedCount = 0;
    for (const task of Array.from(this.activeTasks.values())) {
      if (forceAll || task.skippable) {
        task.finalize(true);
        skippedCount += 1;
      }
    }
    return skippedCount;
  }

  public dispose(): void {
    this.disposed = true;
    this.abortAllPendingTasks();
    this.clearAll();
    this.loadSeqByChar.clear();
    this.listeners.clear();
    this.assetLoader.clearUnusedCache();
  }

  private settlePendingClearAllTasks(): void {
    for (const task of Array.from(this.activeTasks.values())) {
      if (task.action === 'clear_all') {
        task.finalize(true);
      }
    }
  }

  private abortAllPendingTasks(): void {
    for (const task of Array.from(this.activeTasks.values())) {
      task.abort();
    }
  }

  private cancelInterruptibleTasksForCharacter(characterId: string): void {
    for (const task of Array.from(this.activeTasks.values())) {
      if (task.characterId === characterId && task.interruptible) {
        task.finalize(true);
      }
    }
  }

  private resolveManifestEntry(
    character: CharacterData,
    requestedExpression: CharacterExpression,
    requestedPose: string,
  ): {
    entry: PortraitAssetEntry;
    expression: CharacterExpression;
    poseId: string;
    fallbackApplied: boolean;
    fallbackReason?: string;
  } {
    const manifest = character.portraitManifest;
    let fallbackApplied = false;
    const reasons: string[] = [];

    let poseId = requestedPose;
    if (!character.availablePoses.includes(poseId)) {
      poseId = character.defaultPose;
      fallbackApplied = true;
      reasons.push(`unsupported_pose:${requestedPose}->${poseId}`);
    }

    let expression = requestedExpression;
    if (!character.availableExpressions.includes(expression)) {
      expression = character.defaultExpression;
      fallbackApplied = true;
      reasons.push(`unsupported_expression:${requestedExpression}->${expression}`);
    }

    const exact = manifest.find(
      (item) =>
        item.characterId === character.characterId &&
        item.poseId === poseId &&
        item.expressionId === expression &&
        item.assetType !== 'avatar' &&
        item.assetType !== 'thumbnail',
    );
    if (exact) {
      return {
        entry: exact,
        expression,
        poseId,
        fallbackApplied,
        fallbackReason: reasons.length > 0 ? reasons.join(';') : undefined,
      };
    }

    const poseDefault = manifest.find(
      (item) =>
        item.characterId === character.characterId &&
        item.poseId === poseId &&
        item.expressionId === character.defaultExpression,
    );
    if (poseDefault) {
      return {
        entry: poseDefault,
        expression: character.defaultExpression,
        poseId,
        fallbackApplied: true,
        fallbackReason: reasons.length > 0 ? reasons.join(';') : 'manifest_expression_fallback',
      };
    }

    const charDefault =
      manifest.find((item) => item.assetType === 'default') ??
      manifest[0] ?? {
        assetId: `${character.characterId}_${character.defaultExpression}_${character.defaultPose}`,
        characterId: character.characterId,
        expressionId: character.defaultExpression,
        poseId: character.defaultPose,
        assetType: 'default' as const,
        src: `placeholder:///assets/characters/${character.characterId}/default.webp`,
        format: 'webp' as const,
        width: 1024,
        height: 1600,
        hasAlpha: true,
        fallbackAssetId: null,
      };

    return {
      entry: charDefault,
      expression: charDefault.expressionId,
      poseId: charDefault.poseId,
      fallbackApplied: true,
      fallbackReason: reasons.length > 0 ? reasons.join(';') : 'default_manifest_fallback',
    };
  }

  private async loadSlotAssetAsync(characterId: string, entry: PortraitAssetEntry): Promise<void> {
    const seq = (this.loadSeqByChar.get(characterId) ?? 0) + 1;
    this.loadSeqByChar.set(characterId, seq);

    const record = await this.assetLoader.loadAsset(entry);
    if (this.disposed) return;
    if (this.loadSeqByChar.get(characterId) !== seq) return;

    const current = this.activeSlots.get(characterId);
    // 防止过期异步回调覆盖已切换的表情/退场状态
    if (!current || current.resolvedAssetId !== entry.assetId) {
      return;
    }

    if (record.status === 'loaded') {
      this.activeSlots.set(characterId, {
        ...current,
        resolvedSrc: record.src,
        previousValidSrc: record.src,
        loadStatus: 'loaded',
        isPlaceholder: false,
      });
    } else if (record.status === 'error') {
      // 加载失败必须清除旧表情残留引用，安全降级至明确标注的占位框
      this.activeSlots.set(characterId, {
        ...current,
        resolvedSrc: null,
        previousValidSrc: null,
        loadStatus: 'error',
        isPlaceholder: true,
        fallbackApplied: true,
        fallbackReason: record.errorMessage ?? 'image_load_failed',
      });
    } else {
      this.activeSlots.set(characterId, {
        ...current,
        resolvedSrc: null,
        previousValidSrc: null,
        loadStatus: 'placeholder',
        isPlaceholder: true,
      });
    }
    this.notify();
  }

  private resolveDefaultScaleForPose(
    character: CharacterData,
    poseId: string,
    existingScale?: number,
  ): number {
    // 陆羽五岁与十岁高度比例严格区分
    if (character.characterId === 'CH_LUYU') {
      if (poseId === 'age_10') return 0.88;
      if (poseId === 'age_5' || poseId === 'age_5_toy_ship') return 0.74;
    }
    return existingScale ?? character.defaultScale;
  }

  private getDefaultLayerForPosition(position: PortraitSlotPosition): number {
    switch (position) {
      case 'center':
        return 3;
      case 'left':
        return 2;
      case 'right':
        return 2;
      case 'custom':
        return 4;
      default:
        return 1;
    }
  }

  private getDefaultDurationForAction(
    action: CharacterPresentationActionType,
    character?: CharacterData,
  ): number {
    switch (action) {
      case 'enter_left':
      case 'enter_right':
      case 'enter_center':
      case 'fade_in':
        return character?.animationConfig.enterDurationMs ?? 260;
      case 'exit_left':
      case 'exit_right':
      case 'fade_out':
        return character?.animationConfig.exitDurationMs ?? 220;
      case 'move_to':
        return character?.animationConfig.moveDurationMs ?? 260;
      case 'change_expression':
      case 'change_pose':
        return character?.animationConfig.expressionFadeMs ?? 160;
      case 'set_scale':
        return 200;
      case 'show':
      case 'hide':
      case 'focus':
      case 'dim':
      case 'restore':
      case 'set_layer':
      case 'clear_all':
      default:
        return 0;
    }
  }

  private effectiveDuration(ms: number): number {
    if (this.reducedMotion) {
      return Math.min(ms, 40);
    }
    return Math.max(0, ms);
  }

  private notify(): void {
    this.stageVersion += 1;
    const active = this.listActive();
    for (const listener of Array.from(this.listeners)) {
      listener(active);
    }
  }
}
