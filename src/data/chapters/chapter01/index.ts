import type { ChapterData } from '../../../game/story/StoryTypes';
import { CHAPTER01_STORY_NODES } from './storyNodes';

export * from './scenes';
export * from './events';
export * from './choices';
export * from './dialogues';
export * from './storyNodes';
export * from './engineTest';

export const CHAPTER_01: ChapterData = {
  chapterId: 'CH_01',
  chapterNumber: 1,
  title: '最优解',
  description:
    '三十五岁的陆恒在市一医院被确诊晚期脑肿瘤。他接五岁的儿子陆羽放学，送上白色玩具邮轮，并在餐桌旁与家人谈起诺亚方舟与大禹治水。深夜多重人格激烈争论后，他于凌晨四点五十走向跨江大桥，纵身坠入江底，被沉默千万年的巨物接纳。',
  firstSceneId: 'SC_HOSPITAL_01',
  storyNodes: CHAPTER01_STORY_NODES.map((node) => node.nodeId),
  sceneIds: ['SC_HOSPITAL_01', 'SC_KINDERGARTEN_01', 'SC_HOME_DINING_01', 'SC_BRIDGE_NIGHT_01'],
  characterIds: ['CH_LUHENG', 'CH_SHENHUI', 'CH_LUYU'],
  archiveIds: ['ARC_CHAR_LUHENG', 'ARC_CHAR_SHENHUI', 'ARC_CHAR_LUYU', 'ARC_EXP_TOY_CRUISE'],
  unlockConditions: [{ type: 'always' }],
  povCharacterId: 'CH_LUHENG',
  povMode: 'third_person_limited',
  canonAnchor: '原著第一章：市一医院确诊、玩具邮轮、餐桌方舟对话、跨江大桥坠江与江底巨物接纳。',
  developmentStatus: 'in_production',
};
