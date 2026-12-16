import type { StoryCondition } from '../story/StoryTypes';

export type ClueCategory =
  | 'character'
  | 'technology'
  | 'environment'
  | 'history'
  | 'civilization'
  | 'event';

export type ClueDiscoverySource = 'hotspot' | 'choice' | 'dialogue' | 'story' | 'system';

export interface ClueData {
  clueId: string;
  title: string;
  category: ClueCategory;
  description: string;
  discoveryText: string;
  canonSource: 'novel' | 'original_supplement';
  canonChapterRef?: string;
  chapterId: string;
  sceneId: string;
  sourceHotspotId?: string | null;
  relatedCharacterIds: string[];
  relatedArchiveIds: string[];
  unlockConditions?: StoryCondition[];
  isInteractionTest?: boolean;
}

export interface DiscoveredClueRecord {
  clueId: string;
  discoveredAt: number;
  isRead: boolean;
  source: ClueDiscoverySource;
  sourceHotspotId?: string | null;
}

export interface ClueDiscoveryResult {
  discovered: boolean;
  alreadyDiscovered: boolean;
  clue: ClueData | null;
  record: DiscoveredClueRecord | null;
  unlockedArchiveIds: string[];
  reason?: 'not_found' | 'condition_unmet' | 'already_discovered';
}
