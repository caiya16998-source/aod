import type { ChapterData } from '../../../game/story/StoryTypes';
import { CHAPTER02_STORY_NODES } from './storyNodes';

export * from './scenes';
export * from './events';
export * from './choices';
export * from './dialogues';
export * from './storyNodes';

export const CHAPTER_02: ChapterData = {
  chapterId: 'CH_02',
  chapterNumber: 2,
  title: '神说',
  description:
    '陆恒在仿制的阳光与草地中苏醒，病痛与颅内嘈杂声音一并消失。方舟管理员为其配备液态/固态可变贴身战衣“蝉衣”与两枚悬浮圆盘“谛听”，乘悬浮椅至金色银杏树下享用纳米凝聚餐食，陆恒暂留方舟但尚未交付信任。',
  firstSceneId: 'SC_SIM_MEADOW_01',
  storyNodes: CHAPTER02_STORY_NODES.map((node) => node.nodeId),
  sceneIds: ['SC_SIM_MEADOW_01', 'SC_GINKGO_TABLE_01'],
  characterIds: ['CH_LUHENG', 'CH_NIANZHOU'],
  archiveIds: ['ARC_TECH_CHANYI', 'ARC_TECH_DITING'],
  unlockConditions: [{ type: 'previous_chapter', requiredChapterId: 'CH_01' }],
  povCharacterId: 'CH_LUHENG',
  povMode: 'third_person_limited',
  canonAnchor: '原著第二章：医疗舱苏醒、模拟草地、蝉衣、谛听、悬浮椅、银杏树纳米餐食与首次对话。',
  developmentStatus: 'playable',
};
