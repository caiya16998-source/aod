import type { EventBus } from '../core/EventBus';
import { ChoiceManager, type ConditionContext } from '../story/ChoiceManager';
import type { EvaluatedHotspot, HotspotData } from './SceneTypes';

export interface HotspotTriggerResult {
  triggered: boolean;
  reason?: 'not_found' | 'disabled' | 'hidden' | 'condition_unmet' | 'already_triggered_once' | 'cooldown';
  hotspot?: HotspotData;
}

/**
 * 3D 场景点击热点管理器（第04阶段）：
 * 1. 严格区分“鼠标悬停（Hover）”与“点击触发（Trigger）”。
 * 2. 支持启用/禁用、显示/隐藏、剧情条件评估与一次性热点防重触发。
 * 3. 与 EventBus 联动派发 HOTSPOT_HOVER、HOTSPOT_TRIGGERED 与兼容事件 hotspot:explored。
 */
export class HotspotManager {
  private hotspots = new Map<string, HotspotData>();
  private explored = new Set<string>();
  private triggeredOnce = new Set<string>();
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
      if (item.enabled === false) {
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

  /**
   * 兼容第01–03阶段：列出场景中当前未禁用且未隐藏的热点。
   */
  public listByScene(sceneId: string): HotspotData[] {
    return Array.from(this.hotspots.values()).filter(
      (h) => h.sceneId === sceneId && !this.disabled.has(h.hotspotId) && !this.hidden.has(h.hotspotId),
    );
  }

  /**
   * 第04阶段增强查询：返回包含默认/悬停/已探索/禁用状态与条件评估的完整列表，供 UI 清晰区分展示。
   */
  public evaluateByScene(
    sceneId: string,
    context: ConditionContext,
    projectedCoords?: Map<string, { x: number; y: number }>,
  ): EvaluatedHotspot[] {
    const out: EvaluatedHotspot[] = [];
    for (const hotspot of this.hotspots.values()) {
      if (hotspot.sceneId !== sceneId) continue;
      const visible = !this.hidden.has(hotspot.hotspotId);
      if (!visible) continue;

      const conditionMet = this.isConditionMet(hotspot, context);
      const manuallyDisabled = this.disabled.has(hotspot.hotspotId);
      const isOnceTriggered = Boolean(hotspot.once && this.triggeredOnce.has(hotspot.hotspotId));
      const enabled = !manuallyDisabled && conditionMet && !isOnceTriggered;

      let disabledReason: string | undefined;
      if (manuallyDisabled) {
        disabledReason = '当前不可交互';
      } else if (!conditionMet) {
        disabledReason = '前置条件未满足';
      } else if (isOnceTriggered) {
        disabledReason = '已触发完成';
      }

      const projected = projectedCoords?.get(hotspot.hotspotId);
      out.push({
        hotspot,
        visible,
        enabled,
        conditionMet,
        explored: this.explored.has(hotspot.hotspotId),
        triggeredOnce: isOnceTriggered,
        hovered: this.hoveredHotspotId === hotspot.hotspotId,
        screenPosition: projected ?? hotspot.position.screenFallback,
        disabledReason,
      });
    }
    return out;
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
      ...(hotspot.conditions ?? []),
    ];
    if (list.length === 0) return true;
    return list.every((cond) => this.conditionEvaluator.evaluateCondition(cond, context));
  }

  /**
   * 正式点击触发接口：严格校验可见性、启用态、剧情条件、一次性防重与连点冷却。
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
    if (this.hidden.has(hotspotId)) {
      return { triggered: false, reason: 'hidden', hotspot };
    }
    if (this.disabled.has(hotspotId)) {
      return { triggered: false, reason: 'disabled', hotspot };
    }
    if (!this.isConditionMet(hotspot, context)) {
      return { triggered: false, reason: 'condition_unmet', hotspot };
    }
    if (hotspot.once && this.triggeredOnce.has(hotspotId)) {
      return { triggered: false, reason: 'already_triggered_once', hotspot };
    }

    const now = Date.now();
    const lastAt = this.lastTriggerTime.get(hotspotId) ?? 0;
    if (!options?.bypassCooldown && now - lastAt < this.clickCooldownMs) {
      return { triggered: false, reason: 'cooldown', hotspot };
    }
    this.lastTriggerTime.set(hotspotId, now);

    if (hotspot.once) {
      this.triggeredOnce.add(hotspotId);
    }

    this.markExplored(hotspotId);
    this.eventBus.emit('HOTSPOT_TRIGGERED', {
      hotspotId: hotspot.hotspotId,
      sceneId: hotspot.sceneId,
      interactionType: hotspot.interactionType,
    });

    return { triggered: true, hotspot };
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

  public restoreExplored(ids: string[]): void {
    this.explored = new Set(ids);
  }

  public resetTestHotspots(): void {
    for (const hotspot of this.hotspots.values()) {
      if (!hotspot.isSceneTest) continue;
      this.explored.delete(hotspot.hotspotId);
      this.triggeredOnce.delete(hotspot.hotspotId);
      this.lastTriggerTime.delete(hotspot.hotspotId);
      if (hotspot.enabled === false) {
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
    this.setHoveredHotspot(null);
  }
}
