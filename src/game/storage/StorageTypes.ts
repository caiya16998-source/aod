import type { ActivePortraitState } from '../character/CharacterTypes';
import type { DialogueHistoryEntry } from '../story/StoryTypes';

export type SaveSlotType = 'auto' | 'manual';

export interface ChoiceRecord {
  nodeId: string;
  choiceId: string;
  choiceText: string;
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
}

export type GraphicsQuality = 'low' | 'medium' | 'high';
export type DisplayMode = 'cinematic_16_9' | 'responsive_fill';

export interface GameSettings {
  masterVolume: number;
  bgmVolume: number;
  ambientVolume: number;
  sfxVolume: number;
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
