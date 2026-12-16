import type { EventBus } from '../core/EventBus';
import type { ArchiveCategory, ArchiveEntry, ArchiveUnlockRecord } from './ArchiveTypes';

export class ArchiveManager {
  private entries = new Map<string, ArchiveEntry>();
  private unlocked = new Map<string, ArchiveUnlockRecord>();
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
        });
      }
    }
  }

  public listAll(): ArchiveEntry[] {
    return Array.from(this.entries.values());
  }

  public listByCategory(category: ArchiveCategory): ArchiveEntry[] {
    return this.listAll().filter((entry) => entry.category === category);
  }

  public getCount(): number {
    return this.entries.size;
  }

  public unlock(archiveId: string, source: ArchiveUnlockRecord['source'] = 'story'): boolean {
    if (!this.entries.has(archiveId)) return false;
    if (this.unlocked.has(archiveId)) return false;

    this.unlocked.set(archiveId, {
      archiveId,
      unlockedAt: Date.now(),
      source,
    });
    this.eventBus.emit('archive:unlocked', { archiveId });
    return true;
  }

  public isUnlocked(archiveId: string): boolean {
    return this.unlocked.has(archiveId);
  }

  public getUnlockedIds(): string[] {
    return Array.from(this.unlocked.keys());
  }

  public restoreUnlocked(ids: string[]): void {
    this.unlocked.clear();
    for (const entry of this.entries.values()) {
      if (entry.defaultUnlocked) {
        this.unlocked.set(entry.archiveId, {
          archiveId: entry.archiveId,
          unlockedAt: Date.now(),
          source: 'default',
        });
      }
    }
    for (const id of ids) {
      if (this.entries.has(id) && !this.unlocked.has(id)) {
        this.unlocked.set(id, {
          archiveId: id,
          unlockedAt: Date.now(),
          source: 'story',
        });
      }
    }
  }
}
