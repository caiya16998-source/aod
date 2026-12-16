import type { EventBus } from '../core/EventBus';
import { ChoiceManager, type ConditionContext } from '../story/ChoiceManager';
import type {
  ClueData,
  ClueDiscoveryResult,
  ClueDiscoverySource,
  DiscoveredClueRecord,
} from './ClueTypes';

/**
 * 线索与探索发现管理器（第06阶段）：
 * 1. 独立管理全流程可发现线索，绝不阻塞主线推进（漏掉可选线索仍可完成全部九章剧情）。
 * 2. 严格幂等防重复发现，首次发现时校验可选前置条件、记录发现时间与来源并派发 CLUE_DISCOVERED。
 * 3. 支持已读/未读状态维护、与档案解锁联动及独立 INTERACTION_TEST 测试线索清理。
 */
export class ClueManager {
  private clues = new Map<string, ClueData>();
  private discovered = new Map<string, DiscoveredClueRecord>();
  private conditionEvaluator = new ChoiceManager();
  private eventBus: EventBus;

  constructor(eventBus: EventBus) {
    this.eventBus = eventBus;
  }

  public registerClues(list: ClueData[]): void {
    for (const item of list) {
      this.clues.set(item.clueId, item);
    }
  }

  public getClue(clueId: string): ClueData | undefined {
    return this.clues.get(clueId);
  }

  public listAll(): ClueData[] {
    return Array.from(this.clues.values());
  }

  public listStoryClues(): ClueData[] {
    return this.listAll().filter((clue) => !clue.isInteractionTest);
  }

  public getCount(): number {
    return this.clues.size;
  }

  public isDiscovered(clueId: string): boolean {
    return this.discovered.has(clueId);
  }

  public isRead(clueId: string): boolean {
    return Boolean(this.discovered.get(clueId)?.isRead);
  }

  public getDiscoveredIds(): string[] {
    return Array.from(this.discovered.keys());
  }

  public getReadIds(): string[] {
    return Array.from(this.discovered.values())
      .filter((record) => record.isRead)
      .map((record) => record.clueId);
  }

  public getUnreadCount(): number {
    let unread = 0;
    for (const record of this.discovered.values()) {
      if (!record.isRead) unread += 1;
    }
    return unread;
  }

  public getDiscoveredRecord(clueId: string): DiscoveredClueRecord | undefined {
    const rec = this.discovered.get(clueId);
    return rec ? { ...rec } : undefined;
  }

  public exportRecords(): DiscoveredClueRecord[] {
    return Array.from(this.discovered.values()).map((rec) => ({ ...rec }));
  }

  public discoverClue(
    clueId: string,
    source: ClueDiscoverySource = 'hotspot',
    sourceHotspotId?: string | null,
    context?: ConditionContext,
  ): ClueDiscoveryResult {
    const clue = this.clues.get(clueId);
    if (!clue) {
      return {
        discovered: false,
        alreadyDiscovered: false,
        clue: null,
        record: null,
        unlockedArchiveIds: [],
        reason: 'not_found',
      };
    }

    const existing = this.discovered.get(clueId);
    if (existing) {
      return {
        discovered: false,
        alreadyDiscovered: true,
        clue,
        record: { ...existing },
        unlockedArchiveIds: [],
        reason: 'already_discovered',
      };
    }

    if (clue.unlockConditions && clue.unlockConditions.length > 0 && context) {
      const ok = clue.unlockConditions.every((cond) =>
        this.conditionEvaluator.evaluateCondition(cond, context),
      );
      if (!ok) {
        return {
          discovered: false,
          alreadyDiscovered: false,
          clue,
          record: null,
          unlockedArchiveIds: [],
          reason: 'condition_unmet',
        };
      }
    }

    const record: DiscoveredClueRecord = {
      clueId: clue.clueId,
      discoveredAt: Date.now(),
      isRead: false,
      source,
      sourceHotspotId: sourceHotspotId ?? clue.sourceHotspotId ?? null,
    };

    this.discovered.set(clue.clueId, record);

    this.eventBus.emit('CLUE_DISCOVERED', {
      clueId: clue.clueId,
      title: clue.title,
      category: clue.category,
      sourceHotspotId: record.sourceHotspotId,
    });

    return {
      discovered: true,
      alreadyDiscovered: false,
      clue,
      record: { ...record },
      unlockedArchiveIds: [...clue.relatedArchiveIds],
    };
  }

  public markRead(clueId: string): boolean {
    const record = this.discovered.get(clueId);
    if (!record || record.isRead) return false;
    record.isRead = true;
    this.eventBus.emit('CLUE_READ', { clueId });
    return true;
  }

  public markAllRead(): void {
    for (const record of this.discovered.values()) {
      if (!record.isRead) {
        record.isRead = true;
        this.eventBus.emit('CLUE_READ', { clueId: record.clueId });
      }
    }
  }

  public restoreState(records: DiscoveredClueRecord[] = [], readClueIds: string[] = []): void {
    this.discovered.clear();
    const readSet = new Set(readClueIds);
    for (const item of records) {
      if (!item || typeof item.clueId !== 'string') continue;
      if (!this.clues.has(item.clueId)) continue;
      this.discovered.set(item.clueId, {
        clueId: item.clueId,
        discoveredAt: typeof item.discoveredAt === 'number' ? item.discoveredAt : Date.now(),
        isRead: Boolean(item.isRead || readSet.has(item.clueId)),
        source: item.source ?? 'story',
        sourceHotspotId: item.sourceHotspotId ?? null,
      });
    }
  }

  public resetInteractionTestClues(): void {
    for (const clue of this.clues.values()) {
      if (clue.isInteractionTest) {
        this.discovered.delete(clue.clueId);
      }
    }
  }
}
