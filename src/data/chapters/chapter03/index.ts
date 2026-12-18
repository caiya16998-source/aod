import type { ChapterData } from '../../../game/story/StoryTypes';
import { CHAPTER03_STORY_NODES } from './storyNodes';

export * from './scenes';
export * from './events';
export * from './choices';
export * from './dialogues';
export * from './storyNodes';

export const CHAPTER_03: ChapterData = {
  chapterId: 'CH_03',
  chapterNumber: 3,
  title: '江底',
  description:
    '虚拟景致褪去，陆恒置身五十米深的黑暗江底舱室。方舟揭示其身体耗时五年重塑至二十岁巅峰、由“息壤”维持机能的真相；通过地壳深处两公里长、根须延展三千公里的“探针”网络呈现五年后的家与妻儿，并展示太空中旋转的黑色十字架母舰。',
  firstSceneId: 'SC_RIVERBED_01',
  storyNodes: CHAPTER03_STORY_NODES.map((node) => node.nodeId),
  sceneIds: ['SC_RIVERBED_01', 'SC_HOLO_HOME_FEED_01', 'SC_PROBE_NETWORK_01', 'SC_MOTHERSHIP_HOLO_01'],
  characterIds: ['CH_LUHENG', 'CH_NIANZHOU', 'CH_SHENHUI', 'CH_LUYU'],
  archiveIds: ['ARC_TECH_ARK_CORE', 'ARC_TECH_XIRANG', 'ARC_TECH_PROBE', 'ARC_TECH_MOTHERSHIP'],
  unlockConditions: [{ type: 'previous_chapter', requiredChapterId: 'CH_02' }],
  povCharacterId: 'CH_LUHENG',
  povMode: 'third_person_limited',
  canonAnchor: '原著第三章：江底真相、五年重塑、息壤、地下探针网络与盲区、黑色十字架母舰初现。',
  developmentStatus: 'playable',
};
