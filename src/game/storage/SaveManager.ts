import { GAME_CONFIG } from '../core/GameConfig';
import type { EventBus } from '../core/EventBus';
import type { SaveBackupPayload, SaveData } from './StorageTypes';

const STORE_NAME = 'saves';
const MAX_BACKUP_JSON_BYTES = 5 * 1024 * 1024;
const MAX_DIALOGUE_HISTORY_IN_SAVE = 200;

export interface SaveWriteOptions {
  /** 写入队列令牌；若队列中已有更新版本的同槽位请求，则跳过过时写入 */
  epochToken?: number;
}

export interface SaveQueueDiagnostics {
  pendingWriteCount: number;
  lastError: string | null;
  totalWritesCompleted: number;
  totalWritesRejected: number;
}

/**
 * 存档管理器（第07阶段可靠性加固版 · 主存储 IndexedDB，受限环境内存回退）：
 * 1. 串行写入队列 + 槽位版本令牌：杜绝自动保存与手动保存并发竞争或旧快照覆盖新快照。
 * 2. 严格数据完整性校验：拦截 JSON 损坏、字段缺失、未知高版本 Schema 与超大备份文件，不静默覆盖原档。
 * 3. 向下兼容迁移：完整保留 v1 / v2 / v3 迁移路径，不丢弃既有剧情、选择与第06阶段探索档案字段。
 * 4. 读写异常恢复：处理 IDB 事务中止/配额不足/不可用状态，写入未确认完成绝不报错为成功。
 */
export class SaveManager {
  private eventBus: EventBus;
  private db: IDBDatabase | null = null;
  private memoryStore = new Map<string, SaveData>();
  private backend: 'indexeddb' | 'memory-fallback' = 'memory-fallback';

  private writeChain: Promise<void> = Promise.resolve();
  private pendingWriteCount = 0;
  private slotLatestEpoch = new Map<string, number>();
  private slotAutoEpoch = 0;
  private lastError: string | null = null;
  private totalWritesCompleted = 0;
  private totalWritesRejected = 0;
  private forceNextWriteFailForTest: string | null = null;

  constructor(eventBus: EventBus) {
    this.eventBus = eventBus;
  }

  public getBackend(): 'indexeddb' | 'memory-fallback' {
    return this.backend;
  }

  public getDiagnostics(): SaveQueueDiagnostics {
    return {
      pendingWriteCount: this.pendingWriteCount,
      lastError: this.lastError,
      totalWritesCompleted: this.totalWritesCompleted,
      totalWritesRejected: this.totalWritesRejected,
    };
  }

  public nextSlotEpoch(saveId: string): number {
    const next = (this.slotLatestEpoch.get(saveId) ?? 0) + 1;
    this.slotLatestEpoch.set(saveId, next);
    return next;
  }

  public nextAutoSaveEpoch(): number {
    this.slotAutoEpoch = this.nextSlotEpoch('SAVE_AUTO');
    return this.slotAutoEpoch;
  }

  public getCurrentAutoSaveEpoch(): number {
    return this.slotLatestEpoch.get('SAVE_AUTO') ?? this.slotAutoEpoch;
  }

  /**
   * 仅用于 SYSTEM_TEST 验证写入失败保护：强制下一次 writeSave 抛出存储异常，不得错误显示成功。
   */
  public armSimulatedWriteFailure(reason: string | null): void {
    this.forceNextWriteFailForTest = reason;
  }

  public async initialize(): Promise<'indexeddb' | 'memory-fallback'> {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      this.backend = 'memory-fallback';
      return this.backend;
    }

    try {
      this.db = await this.openDatabase();
      this.db.onversionchange = () => {
        this.db?.close();
        this.db = null;
        this.backend = 'memory-fallback';
      };
      this.backend = 'indexeddb';
      return this.backend;
    } catch {
      this.db = null;
      this.backend = 'memory-fallback';
      return this.backend;
    }
  }

  public async flushPendingWrites(): Promise<void> {
    await this.writeChain.catch(() => undefined);
  }

  public async writeSave(save: SaveData, options?: SaveWriteOptions): Promise<SaveData> {
    const epoch = options?.epochToken ?? this.nextSlotEpoch(save.saveId);
    if (options?.epochToken !== undefined) {
      const latest = this.slotLatestEpoch.get(save.saveId) ?? 0;
      if (epoch > latest) {
        this.slotLatestEpoch.set(save.saveId, epoch);
      }
    }

    this.pendingWriteCount += 1;
    const operation = this.writeChain.then(async () => {
      try {
        if (this.forceNextWriteFailForTest) {
          const reason = this.forceNextWriteFailForTest;
          this.forceNextWriteFailForTest = null;
          throw new Error(reason);
        }

        const latestEpoch = this.slotLatestEpoch.get(save.saveId) ?? epoch;
        if (epoch < latestEpoch) {
          const existing = await this.readRawUnvalidated(save.saveId);
          if (existing) {
            return this.migrateSaveData(this.assertValidRawSave(existing));
          }
        }

        const normalized = this.migrateSaveData(this.assertValidRawSave(save));
        const sanitizedForWrite = this.trimForStorageBudget(normalized);

        if (this.db) {
          await new Promise<void>((resolve, reject) => {
            try {
              const tx = this.db!.transaction(STORE_NAME, 'readwrite');
              const store = tx.objectStore(STORE_NAME);
              store.put(sanitizedForWrite);
              tx.oncomplete = () => resolve();
              tx.onerror = () => reject(tx.error ?? new Error('IndexedDB 事务写入失败'));
              tx.onabort = () => reject(tx.error ?? new Error('IndexedDB 事务被中止（可能存储空间不足）'));
            } catch (err) {
              reject(err instanceof Error ? err : new Error('IndexedDB 事务启动失败'));
            }
          });
        } else {
          this.memoryStore.set(sanitizedForWrite.saveId, sanitizedForWrite);
        }

        this.lastError = null;
        this.totalWritesCompleted += 1;
        this.eventBus.emit('save:completed', { save: sanitizedForWrite });
        return sanitizedForWrite;
      } catch (err) {
        const message = err instanceof Error ? err.message : '未知存档写入错误';
        this.lastError = message;
        this.totalWritesRejected += 1;
        throw err instanceof Error ? err : new Error(message);
      } finally {
        this.pendingWriteCount = Math.max(0, this.pendingWriteCount - 1);
      }
    });

    this.writeChain = operation.then(
      () => undefined,
      () => undefined,
    );
    return operation;
  }

  public async readSave(saveId: string): Promise<SaveData | null> {
    await this.flushPendingWrites();
    const raw = await this.readRawUnvalidated(saveId);
    if (!raw) return null;
    try {
      return this.migrateSaveData(this.assertValidRawSave(raw));
    } catch (err) {
      const msg = err instanceof Error ? err.message : '存档记录结构已损坏';
      this.lastError = msg;
      throw new Error(msg);
    }
  }

  public async listSaves(): Promise<SaveData[]> {
    await this.flushPendingWrites();
    let records: unknown[] = [];
    if (this.db) {
      records = await new Promise<unknown[]>((resolve, reject) => {
        try {
          const tx = this.db!.transaction(STORE_NAME, 'readonly');
          const req = tx.objectStore(STORE_NAME).getAll();
          req.onsuccess = () => resolve((req.result as unknown[]) ?? []);
          req.onerror = () => reject(req.error ?? new Error('读取存档列表失败'));
        } catch (err) {
          reject(err instanceof Error ? err : new Error('读取存档列表失败'));
        }
      });
    } else {
      records = Array.from(this.memoryStore.values());
    }

    const valid: SaveData[] = [];
    for (const item of records) {
      try {
        valid.push(this.migrateSaveData(this.assertValidRawSave(item)));
      } catch (err) {
        this.lastError = err instanceof Error ? err.message : '发现损坏的存档记录已跳过';
      }
    }
    return valid.sort((a, b) => b.saveTimestamp - a.saveTimestamp);
  }

  public async deleteSave(saveId: string): Promise<void> {
    const epoch = this.nextSlotEpoch(saveId);
    this.pendingWriteCount += 1;
    const op = this.writeChain.then(async () => {
      try {
        const latest = this.slotLatestEpoch.get(saveId) ?? epoch;
        if (epoch < latest) return;
        if (this.db) {
          await new Promise<void>((resolve, reject) => {
            const tx = this.db!.transaction(STORE_NAME, 'readwrite');
            tx.objectStore(STORE_NAME).delete(saveId);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error ?? new Error('删除存档失败'));
            tx.onabort = () => reject(tx.error ?? new Error('删除存档事务被中止'));
          });
        } else {
          this.memoryStore.delete(saveId);
        }
      } finally {
        this.pendingWriteCount = Math.max(0, this.pendingWriteCount - 1);
      }
    });
    this.writeChain = op.then(
      () => undefined,
      () => undefined,
    );
    return op;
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
    if (typeof rawJson !== 'string' || rawJson.trim().length === 0) {
      throw new Error('备份内容为空，无法导入');
    }
    if (rawJson.length > MAX_BACKUP_JSON_BYTES) {
      throw new Error('备份文件体积过大（超过 5MB 上限），已拒绝导入');
    }

    let parsed: Partial<SaveBackupPayload>;
    try {
      parsed = JSON.parse(rawJson) as Partial<SaveBackupPayload>;
    } catch {
      throw new Error('JSON 语法解析失败，备份文件可能已损坏');
    }

    if (!parsed || typeof parsed !== 'object' || parsed.format !== 'doomsday-ark-save-backup' || !Array.isArray(parsed.saves)) {
      throw new Error('无效的《末日方舟》存档备份格式');
    }
    if (
      typeof parsed.schemaVersion === 'number' &&
      parsed.schemaVersion > GAME_CONFIG.saveSchemaVersion
    ) {
      throw new Error(
        `不支持的备份版本 Schema v${parsed.schemaVersion}（当前仅支持最高 v${GAME_CONFIG.saveSchemaVersion}）`,
      );
    }

    const validatedList: SaveData[] = [];
    for (const item of parsed.saves) {
      // 任何条目损坏或未知版本均在写入前拦截，避免覆盖现有合法存档
      const checked = this.assertValidRawSave(item);
      validatedList.push(this.migrateSaveData(checked));
    }

    if (validatedList.length === 0) {
      throw new Error('备份文件中未包含任何有效存档记录');
    }

    let imported = 0;
    for (const normalized of validatedList) {
      await this.writeSave(normalized);
      imported += 1;
    }
    return imported;
  }

  /**
   * 严格校验原始存档或旧版（v1 / v2 / v3）记录，阻断损坏对象或未知高版本静默覆盖。
   */
  public assertValidRawSave(raw: unknown): SaveData {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new Error('存档记录格式损坏：非有效 JSON 对象');
    }
    const candidate = raw as Record<string, unknown>;
    if (typeof candidate.saveId !== 'string' || candidate.saveId.trim().length === 0) {
      throw new Error('存档字段缺失：saveId 无效');
    }
    if (typeof candidate.chapterId !== 'string' || candidate.chapterId.trim().length === 0) {
      throw new Error(`存档 ${candidate.saveId} 缺少必填字段 chapterId`);
    }
    if (typeof candidate.sceneId !== 'string' || candidate.sceneId.trim().length === 0) {
      throw new Error(`存档 ${candidate.saveId} 缺少必填字段 sceneId`);
    }
    if (candidate.schemaVersion !== undefined) {
      if (
        typeof candidate.schemaVersion !== 'number' ||
        !Number.isInteger(candidate.schemaVersion) ||
        candidate.schemaVersion < 1
      ) {
        throw new Error(`存档 ${candidate.saveId} 的 schemaVersion 非法`);
      }
      if (candidate.schemaVersion > GAME_CONFIG.saveSchemaVersion) {
        throw new Error(
          `存档 ${candidate.saveId} 来自更高版本 Schema v${candidate.schemaVersion}，当前版本不支持直接覆盖或降级`,
        );
      }
    }
    if (
      candidate.flags !== undefined &&
      (typeof candidate.flags !== 'object' || candidate.flags === null || Array.isArray(candidate.flags))
    ) {
      throw new Error(`存档 ${candidate.saveId} 的 flags 字段已损坏`);
    }
    return candidate as unknown as SaveData;
  }

  /**
   * 向下兼容版本迁移（v1 -> v3 / v2 -> v3 / v3 标准化）：
   * 保持当前 Schema v3 不做无必要升级，完整保留历史数据与第06阶段探索档案字段。
   */
  public migrateSaveData(raw: SaveData): SaveData {
    const explored = Array.isArray(raw.exploredHotspots) ? [...raw.exploredHotspots] : [];
    const inferredSlotType = raw.saveId === 'SAVE_AUTO' ? 'auto' : 'manual';
    const inferredSlotIndex =
      typeof raw.slotIndex === 'number'
        ? raw.slotIndex
        : raw.saveId.startsWith('SAVE_MANUAL_')
          ? Number(raw.saveId.replace('SAVE_MANUAL_', '')) || 1
          : 0;

    return {
      ...raw,
      schemaVersion: GAME_CONFIG.saveSchemaVersion,
      gameVersion: raw.gameVersion ?? GAME_CONFIG.gameVersion,
      slotType: raw.slotType ?? inferredSlotType,
      slotIndex: inferredSlotIndex,
      label: typeof raw.label === 'string' && raw.label.trim().length > 0
        ? raw.label
        : raw.saveId === 'SAVE_AUTO'
          ? `自动存档 · ${raw.chapterId}`
          : `手动存档 0${inferredSlotIndex}`,
      currentNodeId: typeof raw.currentNodeId === 'string' ? raw.currentNodeId : '',
      currentShotId: typeof raw.currentShotId === 'string' ? raw.currentShotId : '',
      exploredHotspots: explored,
      choiceHistory: Array.isArray(raw.choiceHistory) ? [...raw.choiceHistory] : [],
      unlockedArchives: Array.isArray(raw.unlockedArchives) ? [...raw.unlockedArchives] : [],
      flags: raw.flags && typeof raw.flags === 'object' ? { ...raw.flags } : {},
      playTime: typeof raw.playTime === 'number' && Number.isFinite(raw.playTime) ? raw.playTime : 0,
      saveTimestamp:
        typeof raw.saveTimestamp === 'number' && Number.isFinite(raw.saveTimestamp)
          ? raw.saveTimestamp
          : Date.now(),
      activePortraits: Array.isArray(raw.activePortraits) ? [...raw.activePortraits] : [],
      executedEventNodeIds: Array.isArray(raw.executedEventNodeIds) ? [...raw.executedEventNodeIds] : [],
      visitedChapters:
        Array.isArray(raw.visitedChapters) && raw.visitedChapters.length > 0
          ? [...raw.visitedChapters]
          : [raw.chapterId].filter(Boolean),
      completedChapters: Array.isArray(raw.completedChapters) ? [...raw.completedChapters] : [],
      dialogueHistory: Array.isArray(raw.dialogueHistory) ? [...raw.dialogueHistory] : [],
      storyRuntimeStatus: raw.storyRuntimeStatus ?? 'active',
      triggeredOneTimeHotspots: Array.isArray(raw.triggeredOneTimeHotspots)
        ? [...raw.triggeredOneTimeHotspots]
        : [],
      completedHotspots: Array.isArray(raw.completedHotspots) ? [...raw.completedHotspots] : explored,
      discoveredClues: Array.isArray(raw.discoveredClues) ? [...raw.discoveredClues] : [],
      readClues: Array.isArray(raw.readClues) ? [...raw.readClues] : [],
      readArchives: Array.isArray(raw.readArchives) ? [...raw.readArchives] : [],
      archiveUnlockRecords: Array.isArray(raw.archiveUnlockRecords) ? [...raw.archiveUnlockRecords] : [],
    };
  }

  private trimForStorageBudget(save: SaveData): SaveData {
    if (!save.dialogueHistory || save.dialogueHistory.length <= MAX_DIALOGUE_HISTORY_IN_SAVE) {
      return save;
    }
    return {
      ...save,
      dialogueHistory: save.dialogueHistory.slice(-MAX_DIALOGUE_HISTORY_IN_SAVE),
    };
  }

  private async readRawUnvalidated(saveId: string): Promise<unknown> {
    if (this.db) {
      return new Promise<unknown>((resolve, reject) => {
        try {
          const tx = this.db!.transaction(STORE_NAME, 'readonly');
          const req = tx.objectStore(STORE_NAME).get(saveId);
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error ?? new Error(`读取存档 ${saveId} 失败`));
        } catch (err) {
          reject(err instanceof Error ? err : new Error(`读取存档 ${saveId} 失败`));
        }
      });
    }
    return this.memoryStore.get(saveId) ?? null;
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
