import type { ActivePortraitState } from '../character/CharacterTypes';
import type { DialogueHistoryEntry } from '../story/StoryTypes';

import type { ArchiveUnlockRecord } from '../archive/ArchiveTypes';
import type { DiscoveredClueRecord } from '../exploration/ClueTypes';

export type SaveSlotType = 'auto' | 'manual';

export interface ChoiceRecord {
  chapterId?: string;
  nodeId: string;
  choiceId: string;
  choiceText: string;
  resultFlags?: Record<string, string | number | boolean>;
  timestamp: number;
}

export type StoryRuntimeStatus = 'active' | 'waiting_choice' | 'chapter_end';

export interface SaveData {
  saveId: string;
  schemaVersion: number;
  gameVersion: string;
  slotType: SaveSlotType;
  slotIndex: number;
  label: string;
  chapterId: string;
  sceneId: string;
  currentNodeId: string;
  currentShotId: string;
  exploredHotspots: string[];
  choiceHistory: ChoiceRecord[];
  unlockedArchives: string[];
  flags: Record<string, string | number | boolean>;
  playTime: number;
  saveTimestamp: number;
  /** 第03阶段扩展字段（旧版存档通过 migrateSaveData 自动兼容） */
  activePortraits?: ActivePortraitState[];
  executedEventNodeIds?: string[];
  visitedChapters?: string[];
  completedChapters?: string[];
  dialogueHistory?: DialogueHistoryEntry[];
  storyRuntimeStatus?: StoryRuntimeStatus;
  /** 第06阶段扩展字段（旧版 v1/v2 存档通过 migrateSaveData 自动补齐默认值） */
  triggeredOneTimeHotspots?: string[];
  completedHotspots?: string[];
  discoveredClues?: DiscoveredClueRecord[];
  readClues?: string[];
  readArchives?: string[];
  archiveUnlockRecords?: ArchiveUnlockRecord[];
}

export type GraphicsQuality = 'low' | 'medium' | 'high';
export type DisplayMode = 'cinematic_16_9' | 'responsive_fill';
export type AutoSaveStatus = 'idle' | 'scheduled' | 'saving' | 'saved' | 'error';

export interface GameSettings {
  masterVolume: number;
  bgmVolume: number;
  ambientVolume: number;
  sfxVolume: number;
  voiceVolume: number;
  uiVolume: number;
  muted: boolean;
  bgmEnabled: boolean;
  ambientEnabled: boolean;
  sfxEnabled: boolean;
  voiceEnabled: boolean;
  uiEnabled: boolean;
  autoPlayDefault: boolean;
  graphicsQuality: GraphicsQuality;
  displayMode: DisplayMode;
  textSpeed: number; // 字符/秒
  autoPlayDelayMs: number;
  reducedMotion: boolean;
  showHotspotHints: boolean;
}

export interface SaveBackupPayload {
  format: 'doomsday-ark-save-backup';
  exportedAt: number;
  schemaVersion: number;
  gameVersion: string;
  saves: SaveData[];
}
