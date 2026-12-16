import type { ChapterData } from './StoryTypes';

export type ChapterProgressStatus = 'not_started' | 'in_progress' | 'completed' | 'locked';

export class ChapterManager {
  private chapters = new Map<string, ChapterData>();

  public registerChapters(list: ChapterData[]): void {
    const sorted = [...list].sort((a, b) => a.chapterNumber - b.chapterNumber);
    for (const chapter of sorted) {
      this.chapters.set(chapter.chapterId, chapter);
    }
  }

  public getChapter(chapterId: string): ChapterData | undefined {
    return this.chapters.get(chapterId);
  }

  public listChapters(): ChapterData[] {
    return Array.from(this.chapters.values()).sort((a, b) => a.chapterNumber - b.chapterNumber);
  }

  public getCount(): number {
    return this.chapters.size;
  }

  public isUnlocked(chapterId: string, completedChapters: Set<string>, flags: Record<string, string | number | boolean>): boolean {
    const chapter = this.chapters.get(chapterId);
    if (!chapter) return false;
    if (chapter.unlockConditions.length === 0) return true;

    return chapter.unlockConditions.every((cond) => {
      if (cond.type === 'always') return true;
      if (cond.type === 'previous_chapter' && cond.requiredChapterId) {
        return completedChapters.has(cond.requiredChapterId);
      }
      if (cond.type === 'flag' && cond.requiredFlag) {
        return Boolean(flags[cond.requiredFlag]);
      }
      return false;
    });
  }

  public getProgressStatus(
    chapterId: string,
    currentChapterId: string,
    visitedChapters: Set<string>,
    completedChapters: Set<string>,
    flags: Record<string, string | number | boolean>,
  ): ChapterProgressStatus {
    if (completedChapters.has(chapterId)) {
      return 'completed';
    }
    const unlocked = this.isUnlocked(chapterId, completedChapters, flags);
    if (!unlocked) {
      return 'locked';
    }
    if (chapterId === currentChapterId && visitedChapters.has(chapterId)) {
      return 'in_progress';
    }
    if (visitedChapters.has(chapterId)) {
      return 'in_progress';
    }
    return 'not_started';
  }
}
