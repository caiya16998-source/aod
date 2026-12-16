import type { EventBus } from '../core/EventBus';
import { ChoiceManager, type ConditionContext } from '../story/ChoiceManager';
import type { StoryCondition } from '../story/StoryTypes';
import type {
  EvaluatedHotspot,
  HotspotData,
  HotspotInteractionType,
  HotspotVisualState,
} from './SceneTypes';

export interface HotspotTriggerResult {
  triggered: boolean;
  newlyExplored?: boolean;
  reason?:
    | 'not_found'
    | 'disabled'
    | 'hidden'
    | 'condition_unmet'
    | 'already_triggered_once'
    | 'cooldown';
  hotspot?: HotspotData;
  semanticType?: HotspotInteractionType;
}

/**
 * 3D 场景点击热点管理器（第04阶段基础 + 第06阶段场景交互增量增强）：
 * 1. 严格区分“鼠标悬停（Hover）”与“点击触发（Trigger）”，桌面/移动端均无需依赖 Hover 即可触发。
 * 2. 同时支持显示条件（visibilityCondition）与交互解锁条件（unlockCondition / interactionCondition / conditions）。
 * 3. 支持 7 种标准热点状态（未交互/悬停/可交互/条件不足/已完成/已发现/当前重点目标）与优先级排序。
 * 4. 完整持久化一次性防重（triggeredOnce）与完成状态（completed），并支持独立 INTERACTION_TEST / SCENE_TEST 清理。
 */
export class HotspotManager {
  private hotspots = new Map<string, HotspotData>();
  private explored = new Set<string>();
  private triggeredOnce = new Set<string>();
  private completed = new Set<string>();
  private disabled = new Set<string>();
  private hidden = new Set<string>();
  private hoveredHotspotId: string | null = null;
  private lastTriggerTime = new Map<string, number>();
  private clickCooldownMs = 160;
  private conditionEvaluator = new ChoiceManager();
  private eventBus: EventBus;

  constructor(eventBus: EventBus) {
    this.eventBus = eventBus;
  }

  public registerHotspots(list: HotspotData[]): void {
    for (const item of list) {
      this.hotspots.set(item.hotspotId, item);
      if (item.enabled === false || item.disabled === true) {
        this.disabled.add(item.hotspotId);
      }
      if (item.visible === false) {
        this.hidden.add(item.hotspotId);
      }
    }
  }

  public getHotspot(hotspotId: string): HotspotData | undefined {
    return this.hotspots.get(hotspotId);
  }

  public resolveSemanticType(hotspot: HotspotData): HotspotInteractionType {
    return hotspot.type ?? hotspot.interactionType;
  }

  public resolveTitle(hotspot: HotspotData): string {
    return hotspot.title ?? hotspot.displayName ?? hotspot.name ?? hotspot.hotspotId;
  }

  public isOneTime(hotspot: HotspotData): boolean {
    return Boolean(hotspot.oneTime ?? hotspot.once);
  }

  /**
   * 评估热点显示/隐藏条件（手动隐藏优先，其次评估 visibilityCondition / visibilityConditions）。
   */
  public isVisibilityMet(hotspot: HotspotData, context?: ConditionContext): boolean {
    if (this.hidden.has(hotspot.hotspotId)) return false;
    const visList: StoryCondition[] = [
      ...(hotspot.visibilityCondition ? [hotspot.visibilityCondition] : []),
      ...(hotspot.visibilityConditions ?? []),
    ];
    if (visList.length === 0) return true;
    if (!context) return false;
    return visList.every((cond) => this.conditionEvaluator.evaluateCondition(cond, context));
  }

  /**
   * 兼容第01–04阶段：列出场景中当前未禁用且未隐藏的热点（支持可选条件上下文过滤 visibilityCondition）。
   */
  public listByScene(sceneId: string, context?: ConditionContext): HotspotData[] {
    return Array.from(this.hotspots.values()).filter((h) => {
      if (h.sceneId !== sceneId) return false;
      if (this.disabled.has(h.hotspotId) || this.hidden.has(h.hotspotId)) return false;
      if (context && !this.isVisibilityMet(h, context)) return false;
      return true;
    });
  }

  /**
   * 第06阶段增强查询：
   * 返回经 visibilityCondition 过滤、按 priority 排序且包含 7 种视觉状态与条件说明的完整评估列表。
   */
  public evaluateByScene(
    sceneId: string,
    context: ConditionContext,
    projectedCoords?: Map<string, { x: number; y: number }>,
  ): EvaluatedHotspot[] {
    const out: EvaluatedHotspot[] = [];

    for (const hotspot of this.hotspots.values()) {
      if (hotspot.sceneId !== sceneId) continue;

      const visible = this.isVisibilityMet(hotspot, context);
      if (!visible) continue;

      const conditionMet = this.isConditionMet(hotspot, context);
      const manuallyDisabled = this.disabled.has(hotspot.hotspotId);
      const oneTime = this.isOneTime(hotspot);
      const isOnceTriggered = oneTime && this.triggeredOnce.has(hotspot.hotspotId);
      const isCompleted = this.completed.has(hotspot.hotspotId) || isOnceTriggered;
      const isExplored = this.explored.has(hotspot.hotspotId);
      const isHovered = this.hoveredHotspotId === hotspot.hotspotId;
      const semanticType = this.resolveSemanticType(hotspot);
      const priority = hotspot.priority ?? (hotspot.isPriorityTarget ? 10 : 0);
      const isPriorityTarget = Boolean(hotspot.isPriorityTarget || priority >= 10);

      const enabled = !manuallyDisabled && conditionMet && !isOnceTriggered;

      let disabledReason: string | undefined;
      if (manuallyDisabled) {
        disabledReason = '当前不可交互';
      } else if (!conditionMet) {
        disabledReason = '前置条件未满足';
      } else if (isOnceTriggered) {
        disabledReason = '已完成交互';
      }

      const visualState = this.resolveVisualState({
        enabled,
        conditionMet,
        manuallyDisabled,
        isHovered,
        isCompleted,
        isExplored,
        isPriorityTarget,
        semanticType,
      });

      const projected = projectedCoords?.get(hotspot.hotspotId);
      out.push({
        hotspot,
        visible,
        enabled,
        conditionMet,
        explored: isExplored,
        discovered: isExplored,
        completed: isCompleted,
        triggeredOnce: isOnceTriggered,
        hovered: isHovered,
        semanticType,
        visualState,
        isPriorityTarget,
        priority,
        effectiveTitle: this.resolveTitle(hotspot),
        screenPosition: projected ?? hotspot.position.screenFallback,
        disabledReason,
      });
    }

    out.sort((a, b) => b.priority - a.priority);
    return out;
  }

  private resolveVisualState(params: {
    enabled: boolean;
    conditionMet: boolean;
    manuallyDisabled: boolean;
    isHovered: boolean;
    isCompleted: boolean;
    isExplored: boolean;
    isPriorityTarget: boolean;
    semanticType: HotspotInteractionType;
  }): HotspotVisualState {
    if (!params.conditionMet || params.manuallyDisabled) {
      return 'condition_unmet';
    }
    if (params.isCompleted) {
      return 'completed';
    }
    if (params.isHovered) {
      return 'hovered';
    }
    if (params.isPriorityTarget && !params.isExplored) {
      return 'priority';
    }
    if (params.isExplored) {
      return 'discovered';
    }
    if (
      params.semanticType === 'interact' ||
      params.semanticType === 'trigger' ||
      params.semanticType === 'dialogue' ||
      params.semanticType === 'trigger_dialogue' ||
      params.semanticType === 'open_hologram' ||
      params.semanticType === 'investigate'
    ) {
      return 'interactive';
    }
    return 'uninteracted';
  }

  public setHoveredHotspot(hotspotId: string | null): void {
    if (this.hoveredHotspotId === hotspotId) return;
    this.hoveredHotspotId = hotspotId;
    this.eventBus.emit('HOTSPOT_HOVER', { hotspotId });
  }

  public getHoveredHotspotId(): string | null {
    return this.hoveredHotspotId;
  }

  public enableHotspots(ids: string[]): void {
    for (const id of ids) {
      this.disabled.delete(id);
    }
  }

  public disableHotspots(ids: string[]): void {
    for (const id of ids) {
      this.disabled.add(id);
      if (this.hoveredHotspotId === id) {
        this.setHoveredHotspot(null);
      }
    }
  }

  public setHotspotVisible(hotspotId: string, visible: boolean): void {
    if (visible) {
      this.hidden.delete(hotspotId);
    } else {
      this.hidden.add(hotspotId);
      if (this.hoveredHotspotId === hotspotId) {
        this.setHoveredHotspot(null);
      }
    }
  }

  public markCompleted(hotspotId: string): void {
    const hotspot = this.hotspots.get(hotspotId);
    if (!hotspot) return;
    if (!this.completed.has(hotspotId)) {
      this.completed.add(hotspotId);
      this.eventBus.emit('HOTSPOT_STATE_CHANGED', {
        hotspotId,
        sceneId: hotspot.sceneId,
        visualState: 'completed',
      });
    }
  }

  public isCompleted(hotspotId: string): boolean {
    return this.completed.has(hotspotId) || this.triggeredOnce.has(hotspotId);
  }

  public isDisabled(hotspotId: string): boolean {
    return this.disabled.has(hotspotId);
  }

  public isVisible(hotspotId: string): boolean {
    return !this.hidden.has(hotspotId);
  }

  public getCount(): number {
    return this.hotspots.size;
  }

  public isConditionMet(hotspot: HotspotData, context: ConditionContext): boolean {
    const list = [
      ...(hotspot.unlockCondition ? [hotspot.unlockCondition] : []),
      ...(hotspot.interactionCondition ? [hotspot.interactionCondition] : []),
      ...(hotspot.conditions ?? []),
    ];
    if (list.length === 0) return true;
    return list.every((cond) => this.conditionEvaluator.evaluateCondition(cond, context));
  }

  /**
   * 正式点击触发接口：严格校验可见性（含 visibilityCondition）、启用态、剧情条件、一次性防重与连点冷却。
   */
  public triggerHotspot(
    hotspotId: string,
    context: ConditionContext,
    options?: { bypassCooldown?: boolean },
  ): HotspotTriggerResult {
    const hotspot = this.hotspots.get(hotspotId);
    if (!hotspot) {
      return { triggered: false, reason: 'not_found' };
    }
    const semanticType = this.resolveSemanticType(hotspot);

    if (!this.isVisibilityMet(hotspot, context)) {
      return { triggered: false, reason: 'hidden', hotspot, semanticType };
    }
    if (this.disabled.has(hotspotId)) {
      return { triggered: false, reason: 'disabled', hotspot, semanticType };
    }
    if (!this.isConditionMet(hotspot, context)) {
      return { triggered: false, reason: 'condition_unmet', hotspot, semanticType };
    }
    const oneTime = this.isOneTime(hotspot);
    if (oneTime && this.triggeredOnce.has(hotspotId)) {
      return { triggered: false, reason: 'already_triggered_once', hotspot, semanticType };
    }

    const now = Date.now();
    const lastAt = this.lastTriggerTime.get(hotspotId) ?? 0;
    if (!options?.bypassCooldown && now - lastAt < this.clickCooldownMs) {
      return { triggered: false, reason: 'cooldown', hotspot, semanticType };
    }
    this.lastTriggerTime.set(hotspotId, now);

    if (oneTime) {
      this.triggeredOnce.add(hotspotId);
      this.completed.add(hotspotId);
    }
    if (hotspot.interactionResult?.markCompleted) {
      this.completed.add(hotspotId);
    }

    const newlyExplored = !this.explored.has(hotspotId);
    this.markExplored(hotspotId);

    this.eventBus.emit('HOTSPOT_TRIGGERED', {
      hotspotId: hotspot.hotspotId,
      sceneId: hotspot.sceneId,
      interactionType: semanticType,
    });

    this.eventBus.emit('HOTSPOT_STATE_CHANGED', {
      hotspotId: hotspot.hotspotId,
      sceneId: hotspot.sceneId,
      visualState: this.isCompleted(hotspot.hotspotId) ? 'completed' : 'discovered',
    });

    return { triggered: true, newlyExplored, hotspot, semanticType };
  }

  public markExplored(hotspotId: string): HotspotData | null {
    const hotspot = this.hotspots.get(hotspotId);
    if (!hotspot) return null;

    if (!this.explored.has(hotspotId)) {
      this.explored.add(hotspotId);
      this.eventBus.emit('hotspot:explored', {
        hotspotId: hotspot.hotspotId,
        sceneId: hotspot.sceneId,
      });
    }
    return hotspot;
  }

  public isExplored(hotspotId: string): boolean {
    return this.explored.has(hotspotId);
  }

  public hasTriggeredOnce(hotspotId: string): boolean {
    return this.triggeredOnce.has(hotspotId);
  }

  public getExploredIds(): string[] {
    return Array.from(this.explored);
  }

  public getTriggeredOnceIds(): string[] {
    return Array.from(this.triggeredOnce);
  }

  public getCompletedIds(): string[] {
    return Array.from(this.completed);
  }

  public restoreExplored(ids: string[]): void {
    this.explored = new Set(ids);
  }

  public restoreState(params: {
    exploredIds: string[];
    triggeredOnceIds?: string[];
    completedIds?: string[];
  }): void {
    this.explored = new Set(params.exploredIds);
    this.triggeredOnce = new Set(params.triggeredOnceIds ?? []);
    this.completed = new Set(params.completedIds ?? []);
  }

  public resetTestHotspots(): void {
    for (const hotspot of this.hotspots.values()) {
      if (!hotspot.isSceneTest && !hotspot.isInteractionTest) continue;
      this.resetSingleHotspotRuntime(hotspot);
    }
    this.setHoveredHotspot(null);
  }

  public resetInteractionTestHotspots(): void {
    for (const hotspot of this.hotspots.values()) {
      if (!hotspot.isInteractionTest) continue;
      this.resetSingleHotspotRuntime(hotspot);
    }
    this.setHoveredHotspot(null);
  }

  private resetSingleHotspotRuntime(hotspot: HotspotData): void {
    this.explored.delete(hotspot.hotspotId);
    this.triggeredOnce.delete(hotspot.hotspotId);
    this.completed.delete(hotspot.hotspotId);
    this.lastTriggerTime.delete(hotspot.hotspotId);
    if (hotspot.enabled === false || hotspot.disabled === true) {
      this.disabled.add(hotspot.hotspotId);
    } else {
      this.disabled.delete(hotspot.hotspotId);
    }
    if (hotspot.visible === false) {
      this.hidden.add(hotspot.hotspotId);
    } else {
      this.hidden.delete(hotspot.hotspotId);
    }
  }
}
