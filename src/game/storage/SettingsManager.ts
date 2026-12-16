import { DEFAULT_GAME_SETTINGS, GAME_CONFIG } from '../core/GameConfig';
import type { EventBus } from '../core/EventBus';
import type { GameSettings } from './StorageTypes';

/**
 * 轻量级设置管理器（持久化至 localStorage）。
 */
export class SettingsManager {
  private settings: GameSettings = { ...DEFAULT_GAME_SETTINGS };
  private eventBus: EventBus;

  constructor(eventBus: EventBus) {
    this.eventBus = eventBus;
  }

  public load(): GameSettings {
    try {
      if (typeof window === 'undefined' || !window.localStorage) {
        return this.getSettings();
      }
      const raw = window.localStorage.getItem(GAME_CONFIG.settingsStorageKey);
      if (!raw) {
        return this.getSettings();
      }
      const parsed = JSON.parse(raw) as Partial<GameSettings>;
      this.settings = {
        ...DEFAULT_GAME_SETTINGS,
        ...parsed,
      };
    } catch {
      this.settings = { ...DEFAULT_GAME_SETTINGS };
    }
    return this.getSettings();
  }

  public getSettings(): GameSettings {
    return { ...this.settings };
  }

  public update(partial: Partial<GameSettings>): GameSettings {
    this.settings = {
      ...this.settings,
      ...partial,
    };
    this.persist();
    this.eventBus.emit('settings:updated', { settings: this.getSettings() });
    return this.getSettings();
  }

  public reset(): GameSettings {
    this.settings = { ...DEFAULT_GAME_SETTINGS };
    this.persist();
    this.eventBus.emit('settings:updated', { settings: this.getSettings() });
    return this.getSettings();
  }

  private persist(): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(GAME_CONFIG.settingsStorageKey, JSON.stringify(this.settings));
      }
    } catch {
      // 忽略隐私模式或配额限制导致的写入异常，保留内存态设置
    }
  }
}
