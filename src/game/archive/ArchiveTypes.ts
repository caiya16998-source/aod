import type { StoryCondition } from '../story/StoryTypes';

export type ArchiveCategory =
  | 'character'
  | 'technology'
  | 'exploration'
  | 'civilization'
  | 'history'
  | 'clue'
  | 'chronicle';

export type ArchiveUnlockSource =
  | 'default'
  | 'story'
  | 'clue'
  | 'hotspot'
  | 'dialogue'
  | 'chapter'
  | 'choice'
  | 'system';

export interface ArchiveEntry {
  archiveId: string;
  category: ArchiveCategory;
  title: string;
  subtitle: string;
  summary: string;
  /** 第06阶段完整详细文本（含原著校验细节） */
  fullContent?: string;
  /** 严格标注是原著既有事实还是游戏原创补充设定 */
  canonSource?: 'novel' | 'original_supplement';
  canonChapterRef?: string;
  relatedChapterId: string;
  relatedCharacterIds?: string[];
  relatedClueIds?: string[];
  relatedTechnologies?: string[];
  visualResourceId?: string;
  unlockCondition?: StoryCondition | null;
  unlockSourceHint?: string;
  priority?: number;
  defaultUnlocked: boolean;
  isInteractionTest?: boolean;
}

export interface ArchiveUnlockRecord {
  archiveId: string;
  unlockedAt: number;
  source: ArchiveUnlockSource;
  isRead?: boolean;
}
