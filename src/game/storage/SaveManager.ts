import { GAME_CONFIG } from '../core/GameConfig';
import type { EventBus } from '../core/EventBus';
import type { SaveBackupPayload, SaveData } from './StorageTypes';

const STORE_NAME = 'saves';

/**
 * 存档管理器（主存储为 IndexedDB，受限环境下自动回退内存存储）：
 * 支持自动存档、手动槽位、读取、删除、JSON 备份导出/导入与版本迁移钩子。
 */
export class SaveManager {
  private eventBus: EventBus;
  private db: IDBDatabase | null = null;
  private memoryStore = new Map<string, SaveData>();
  private backend: 'indexeddb' | 'memory-fallback' = 'memory-fallback';

  constructor(eventBus: EventBus) {
    this.eventBus = eventBus;
  }

  public getBackend(): 'indexeddb' | 'memory-fallback' {
    return this.backend;
  }

  public async initialize(): Promise<'indexeddb' | 'memory-fallback'> {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      this.backend = 'memory-fallback';
      return this.backend;
    }

    try {
      this.db = await this.openDatabase();
      this.backend = 'indexeddb';
      return this.backend;
    } catch {
      this.db = null;
      this.backend = 'memory-fallback';
      return this.backend;
    }
  }

  public async writeSave(save: SaveData): Promise<SaveData> {
    const normalized = this.migrateSaveData(save);
    if (this.db) {
      await new Promise<void>((resolve, reject) => {
        const tx = this.db!.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(normalized);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } else {
      this.memoryStore.set(normalized.saveId, normalized);
    }

    this.eventBus.emit('save:completed', { save: normalized });
    return normalized;
  }

  public async readSave(saveId: string): Promise<SaveData | null> {
    if (this.db) {
      const raw = await new Promise<SaveData | undefined>((resolve, reject) => {
        const tx = this.db!.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(saveId);
        req.onsuccess = () => resolve(req.result as SaveData | undefined);
        req.onerror = () => reject(req.error);
      });
      return raw ? this.migrateSaveData(raw) : null;
    }

    const found = this.memoryStore.get(saveId);
    return found ? this.migrateSaveData(found) : null;
  }

  public async listSaves(): Promise<SaveData[]> {
    let records: SaveData[] = [];
    if (this.db) {
      records = await new Promise<SaveData[]>((resolve, reject) => {
        const tx = this.db!.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => resolve((req.result as SaveData[]) ?? []);
        req.onerror = () => reject(req.error);
      });
    } else {
      records = Array.from(this.memoryStore.values());
    }

    return records
      .map((item) => this.migrateSaveData(item))
      .sort((a, b) => b.saveTimestamp - a.saveTimestamp);
  }

  public async deleteSave(saveId: string): Promise<void> {
    if (this.db) {
      await new Promise<void>((resolve, reject) => {
        const tx = this.db!.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(saveId);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } else {
      this.memoryStore.delete(saveId);
    }
  }

  public async exportBackupJson(): Promise<string> {
    const saves = await this.listSaves();
    const payload: SaveBackupPayload = {
      format: 'doomsday-ark-save-backup',
      exportedAt: Date.now(),
      schemaVersion: GAME_CONFIG.saveSchemaVersion,
      gameVersion: GAME_CONFIG.gameVersion,
      saves,
    };
    return JSON.stringify(payload, null, 2);
  }

  public async importBackupJson(rawJson: string): Promise<number> {
    const parsed = JSON.parse(rawJson) as Partial<SaveBackupPayload>;
    if (parsed.format !== 'doomsday-ark-save-backup' || !Array.isArray(parsed.saves)) {
      throw new Error('无效的《末日方舟》存档备份格式');
    }

    let imported = 0;
    for (const item of parsed.saves) {
      if (item && typeof item.saveId === 'string' && typeof item.chapterId === 'string') {
        await this.writeSave(item);
        imported += 1;
      }
    }
    return imported;
  }

  /**
   * 未来版本存档迁移入口：确保旧版本存档字段缺失时可自动补齐。
   */
  public migrateSaveData(raw: SaveData): SaveData {
    return {
      ...raw,
      schemaVersion: GAME_CONFIG.saveSchemaVersion,
      gameVersion: raw.gameVersion ?? GAME_CONFIG.gameVersion,
      exploredHotspots: Array.isArray(raw.exploredHotspots) ? raw.exploredHotspots : [],
      choiceHistory: Array.isArray(raw.choiceHistory) ? raw.choiceHistory : [],
      unlockedArchives: Array.isArray(raw.unlockedArchives) ? raw.unlockedArchives : [],
      flags: raw.flags ?? {},
      playTime: typeof raw.playTime === 'number' ? raw.playTime : 0,
      saveTimestamp: typeof raw.saveTimestamp === 'number' ? raw.saveTimestamp : Date.now(),
      activePortraits: Array.isArray(raw.activePortraits) ? raw.activePortraits : [],
      executedEventNodeIds: Array.isArray(raw.executedEventNodeIds) ? raw.executedEventNodeIds : [],
      visitedChapters: Array.isArray(raw.visitedChapters) ? raw.visitedChapters : [raw.chapterId].filter(Boolean),
      completedChapters: Array.isArray(raw.completedChapters) ? raw.completedChapters : [],
      dialogueHistory: Array.isArray(raw.dialogueHistory) ? raw.dialogueHistory : [],
      storyRuntimeStatus: raw.storyRuntimeStatus ?? 'active',
    };
  }

  private openDatabase(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = window.indexedDB.open(GAME_CONFIG.indexedDbName, GAME_CONFIG.indexedDbVersion);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'saveId' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
}
