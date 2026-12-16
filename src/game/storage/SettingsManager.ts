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
      this.settings = this.sanitize({ ...DEFAULT_GAME_SETTINGS, ...parsed });
    } catch {
      this.settings = { ...DEFAULT_GAME_SETTINGS };
    }
    return this.getSettings();
  }

  public getSettings(): GameSettings {
    return { ...this.settings };
  }

  public update(partial: Partial<GameSettings>): GameSettings {
    this.settings = this.sanitize({
      ...this.settings,
      ...partial,
    });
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

  private sanitize(candidate: GameSettings): GameSettings {
    const clampUnit = (value: unknown, fallback: number): number => {
      if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
      return Math.min(1, Math.max(0, Math.round(value * 100) / 100));
    };
    const clampRange = (value: unknown, min: number, max: number, fallback: number): number => {
      if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
      return Math.min(max, Math.max(min, value));
    };

    return {
      masterVolume: clampUnit(candidate.masterVolume, DEFAULT_GAME_SETTINGS.masterVolume),
      bgmVolume: clampUnit(candidate.bgmVolume, DEFAULT_GAME_SETTINGS.bgmVolume),
      ambientVolume: clampUnit(candidate.ambientVolume, DEFAULT_GAME_SETTINGS.ambientVolume),
      sfxVolume: clampUnit(candidate.sfxVolume, DEFAULT_GAME_SETTINGS.sfxVolume),
      voiceVolume: clampUnit(candidate.voiceVolume, DEFAULT_GAME_SETTINGS.voiceVolume),
      uiVolume: clampUnit(candidate.uiVolume, DEFAULT_GAME_SETTINGS.uiVolume),
      muted: typeof candidate.muted === 'boolean' ? candidate.muted : DEFAULT_GAME_SETTINGS.muted,
      bgmEnabled: typeof candidate.bgmEnabled === 'boolean' ? candidate.bgmEnabled : DEFAULT_GAME_SETTINGS.bgmEnabled,
      ambientEnabled:
        typeof candidate.ambientEnabled === 'boolean'
          ? candidate.ambientEnabled
          : DEFAULT_GAME_SETTINGS.ambientEnabled,
      sfxEnabled: typeof candidate.sfxEnabled === 'boolean' ? candidate.sfxEnabled : DEFAULT_GAME_SETTINGS.sfxEnabled,
      voiceEnabled:
        typeof candidate.voiceEnabled === 'boolean' ? candidate.voiceEnabled : DEFAULT_GAME_SETTINGS.voiceEnabled,
      uiEnabled: typeof candidate.uiEnabled === 'boolean' ? candidate.uiEnabled : DEFAULT_GAME_SETTINGS.uiEnabled,
      autoPlayDefault:
        typeof candidate.autoPlayDefault === 'boolean'
          ? candidate.autoPlayDefault
          : DEFAULT_GAME_SETTINGS.autoPlayDefault,
      graphicsQuality:
        candidate.graphicsQuality === 'low' ||
        candidate.graphicsQuality === 'medium' ||
        candidate.graphicsQuality === 'high'
          ? candidate.graphicsQuality
          : DEFAULT_GAME_SETTINGS.graphicsQuality,
      displayMode:
        candidate.displayMode === 'cinematic_16_9' || candidate.displayMode === 'responsive_fill'
          ? candidate.displayMode
          : DEFAULT_GAME_SETTINGS.displayMode,
      textSpeed: clampRange(candidate.textSpeed, 16, 120, DEFAULT_GAME_SETTINGS.textSpeed),
      autoPlayDelayMs: clampRange(candidate.autoPlayDelayMs, 600, 8000, DEFAULT_GAME_SETTINGS.autoPlayDelayMs),
      reducedMotion:
        typeof candidate.reducedMotion === 'boolean' ? candidate.reducedMotion : DEFAULT_GAME_SETTINGS.reducedMotion,
      showHotspotHints:
        typeof candidate.showHotspotHints === 'boolean'
          ? candidate.showHotspotHints
          : DEFAULT_GAME_SETTINGS.showHotspotHints,
    };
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
