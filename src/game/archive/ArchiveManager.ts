import type { EventBus } from '../core/EventBus';
import { ChoiceManager, type ConditionContext } from '../story/ChoiceManager';
import type {
  ArchiveCategory,
  ArchiveEntry,
  ArchiveUnlockRecord,
  ArchiveUnlockSource,
} from './ArchiveTypes';

export class ArchiveManager {
  private entries = new Map<string, ArchiveEntry>();
  private unlocked = new Map<string, ArchiveUnlockRecord>();
  private readIds = new Set<string>();
  private conditionEvaluator = new ChoiceManager();
  private eventBus: EventBus;

  constructor(eventBus: EventBus) {
    this.eventBus = eventBus;
  }

  public registerEntries(list: ArchiveEntry[]): void {
    for (const entry of list) {
      this.entries.set(entry.archiveId, entry);
      if (entry.defaultUnlocked && !this.unlocked.has(entry.archiveId)) {
        this.unlocked.set(entry.archiveId, {
          archiveId: entry.archiveId,
          unlockedAt: Date.now(),
          source: 'default',
          isRead: true,
        });
        this.readIds.add(entry.archiveId);
      }
    }
  }

  public getEntry(archiveId: string): ArchiveEntry | undefined {
    return this.entries.get(archiveId);
  }

  public listAll(): ArchiveEntry[] {
    return Array.from(this.entries.values());
  }

  public listStoryEntries(): ArchiveEntry[] {
    return this.listAll().filter((entry) => !entry.isInteractionTest);
  }

  public listByCategory(category: ArchiveCategory): ArchiveEntry[] {
    return this.listAll().filter((entry) => entry.category === category);
  }

  public getCount(): number {
    return this.entries.size;
  }

  public unlock(archiveId: string, source: ArchiveUnlockSource = 'story'): boolean {
    if (!this.entries.has(archiveId)) return false;
    if (this.unlocked.has(archiveId)) return false;

    this.unlocked.set(archiveId, {
      archiveId,
      unlockedAt: Date.now(),
      source,
      isRead: false,
    });
    this.eventBus.emit('archive:unlocked', { archiveId });
    return true;
  }

  /**
   * 依据条件自动检查尚未解锁但已满足 unlockCondition 的档案（例如收集关联线索/旗标后自动解锁）。
   */
  public evaluateConditionalUnlocks(
    context: ConditionContext,
    source: ArchiveUnlockSource = 'clue',
  ): string[] {
    const newlyUnlocked: string[] = [];
    for (const entry of this.entries.values()) {
      if (this.unlocked.has(entry.archiveId)) continue;
      if (!entry.unlockCondition) continue;
      if (this.conditionEvaluator.evaluateCondition(entry.unlockCondition, context)) {
        if (this.unlock(entry.archiveId, source)) {
          newlyUnlocked.push(entry.archiveId);
        }
      }
    }
    return newlyUnlocked;
  }

  public isUnlocked(archiveId: string): boolean {
    return this.unlocked.has(archiveId);
  }

  public getUnlockedIds(): string[] {
    return Array.from(this.unlocked.keys());
  }

  public getUnlockRecord(archiveId: string): ArchiveUnlockRecord | undefined {
    const rec = this.unlocked.get(archiveId);
    return rec ? { ...rec, isRead: this.readIds.has(archiveId) } : undefined;
  }

  public exportUnlockRecords(): ArchiveUnlockRecord[] {
    return Array.from(this.unlocked.values()).map((rec) => ({
      ...rec,
      isRead: this.readIds.has(rec.archiveId),
    }));
  }

  public markAsRead(archiveId: string): boolean {
    if (!this.unlocked.has(archiveId)) return false;
    if (this.readIds.has(archiveId)) return false;
    this.readIds.add(archiveId);
    const rec = this.unlocked.get(archiveId);
    if (rec) {
      rec.isRead = true;
    }
    this.eventBus.emit('ARCHIVE_READ', { archiveId });
    return true;
  }

  public isRead(archiveId: string): boolean {
    return this.readIds.has(archiveId);
  }

  public getReadIds(): string[] {
    return Array.from(this.readIds);
  }

  public getUnreadIds(): string[] {
    return Array.from(this.unlocked.keys()).filter((id) => !this.readIds.has(id));
  }

  public getUnreadCount(): number {
    let count = 0;
    for (const id of this.unlocked.keys()) {
      if (!this.readIds.has(id)) count += 1;
    }
    return count;
  }

  public restoreUnlocked(ids: string[]): void {
    this.restoreState(ids, [], []);
  }

  public restoreState(
    ids: string[],
    records: ArchiveUnlockRecord[] = [],
    readIds: string[] = [],
  ): void {
    this.unlocked.clear();
    this.readIds.clear();

    for (const entry of this.entries.values()) {
      if (entry.defaultUnlocked) {
        this.unlocked.set(entry.archiveId, {
          archiveId: entry.archiveId,
          unlockedAt: Date.now(),
          source: 'default',
          isRead: true,
        });
        this.readIds.add(entry.archiveId);
      }
    }

    const recordMap = new Map<string, ArchiveUnlockRecord>();
    for (const rec of records) {
      if (rec && typeof rec.archiveId === 'string') {
        recordMap.set(rec.archiveId, rec);
      }
    }

    const readSet = new Set(readIds);
    // 兼容第01-05阶段旧存档：旧版存档没有 readArchives 字段时，将历史已解锁条目默认视为已读，避免首次迁移产生误导红点
    const legacyAssumeRead = records.length === 0 && readIds.length === 0;

    for (const id of ids) {
      if (!this.entries.has(id)) continue;
      if (!this.unlocked.has(id)) {
        const rec = recordMap.get(id);
        const markedRead = Boolean(rec?.isRead || readSet.has(id) || legacyAssumeRead);
        this.unlocked.set(id, {
          archiveId: id,
          unlockedAt: rec?.unlockedAt ?? Date.now(),
          source: rec?.source ?? 'story',
          isRead: markedRead,
        });
        if (markedRead) {
          this.readIds.add(id);
        }
      } else if (readSet.has(id)) {
        this.readIds.add(id);
      }
    }

    for (const readId of readSet) {
      if (this.unlocked.has(readId)) {
        this.readIds.add(readId);
        const rec = this.unlocked.get(readId);
        if (rec) rec.isRead = true;
      }
    }
  }

  public resetInteractionTestArchives(): void {
    for (const entry of this.entries.values()) {
      if (entry.isInteractionTest) {
        this.unlocked.delete(entry.archiveId);
        this.readIds.delete(entry.archiveId);
      }
    }
  }
}
