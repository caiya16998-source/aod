import type { DialogueNode } from '../../game/story/StoryTypes';

const CHAPTER_LOADERS: Record<string, () => Promise<DialogueNode[]>> = {
  CH_01: () => import('../chapters/chapter01/storyNodes').then((m) => m.CHAPTER01_STORY_NODES),
  CH_02: () => import('../chapters/chapter02/storyNodes').then((m) => m.CHAPTER02_STORY_NODES),
  CH_03: () => import('../chapters/chapter03/storyNodes').then((m) => m.CHAPTER03_STORY_NODES),
  CH_04: () => import('../chapters/chapter04/storyNodes').then((m) => m.CHAPTER04_STORY_NODES),
  CH_05: () => import('../chapters/chapter05/storyNodes').then((m) => m.CHAPTER05_STORY_NODES),
  CH_06: () => import('../chapters/chapter06/storyNodes').then((m) => m.CHAPTER06_STORY_NODES),
  CH_07: () => import('../chapters/chapter07/storyNodes').then((m) => m.CHAPTER07_STORY_NODES),
  CH_08: () => import('../chapters/chapter08/storyNodes').then((m) => m.CHAPTER08_STORY_NODES),
  CH_09: () => import('../chapters/chapter09/storyNodes').then((m) => m.CHAPTER09_STORY_NODES),
};

const inFlightChapterLoads = new Map<string, Promise<DialogueNode[]>>();

export async function loadChapterNodes(chapterId: string): Promise<DialogueNode[]> {
  const loader = CHAPTER_LOADERS[chapterId];
  if (!loader) return [];

  const existing = inFlightChapterLoads.get(chapterId);
  if (existing) return existing;

  const promise = loader().catch((err) => {
    inFlightChapterLoads.delete(chapterId);
    throw err;
  });
  inFlightChapterLoads.set(chapterId, promise);
  return promise;
}

export async function loadAllChaptersNodes(): Promise<DialogueNode[]> {
  const all = await Promise.all(Object.keys(CHAPTER_LOADERS).map((id) => loadChapterNodes(id)));
  return all.flat();
}
