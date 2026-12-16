import type { ChapterData } from '../../../game/story/StoryTypes';
import { CHAPTER05_STORY_NODES } from './storyNodes';

export * from './scenes';
export * from './events';
export * from './choices';
export * from './dialogues';
export * from './storyNodes';

export const CHAPTER_05: ChapterData = {
  chapterId: 'CH_05',
  chapterNumber: 5,
  title: '念舟',
  description:
    '陆恒将纳米早餐换回清粥馒头煎蛋与咸菜，却难耐孤舰无形对话的空寂。随口一问后，方舟耗时一天打印出酒红风衣人形终端。两人在餐桌笨拙练习“无用的人类对话”，陆恒为其起名“念舟”——思念家人的念，方舟的舟。',
  firstSceneId: 'SC_ARK_DINING_01',
  storyNodes: CHAPTER05_STORY_NODES.map((node) => node.nodeId),
  sceneIds: ['SC_ARK_DINING_01', 'SC_PRINT_BAY_01', 'SC_ARK_LOUNGE_01'],
  characterIds: ['CH_LUHENG', 'CH_NIANZHOU'],
  archiveIds: ['ARC_CHAR_NIANZHOU', 'ARC_CIV_OBSERVATION_EPOCH'],
  unlockConditions: [{ type: 'previous_chapter', requiredChapterId: 'CH_04' }],
  povCharacterId: 'CH_LUHENG',
  povMode: 'third_person_limited',
  canonAnchor: '原著第五章：家常早餐、打印区等待、酒红风衣念舟登场、餐桌对话与“念舟”命名。',
  developmentStatus: 'playable',
};
