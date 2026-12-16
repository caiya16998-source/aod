export type ArchiveCategory = 'character' | 'technology' | 'exploration' | 'chronicle';

export interface ArchiveEntry {
  archiveId: string;
  category: ArchiveCategory;
  title: string;
  subtitle: string;
  summary: string;
  relatedChapterId: string;
  relatedCharacterIds?: string[];
  visualResourceId?: string;
  defaultUnlocked: boolean;
}

export interface ArchiveUnlockRecord {
  archiveId: string;
  unlockedAt: number;
  source: 'default' | 'story' | 'hotspot' | 'choice';
}
