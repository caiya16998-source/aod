import type { ChapterData } from '../../../game/story/StoryTypes';
import { CHAPTER04_STORY_NODES } from './storyNodes';

export * from './scenes';
export * from './events';
export * from './choices';
export * from './dialogues';
export * from './storyNodes';

export const CHAPTER_04: ChapterData = {
  chapterId: 'CH_04',
  chapterNumber: 4,
  title: '家',
  description:
    '双线展现陆恒失踪后的五年家庭岁月：沈慧餐桌多摆五年碗筷，回溯五岁陆羽为学区房投下决定票；十岁陆羽独自消化孤立与沉默，深夜端水安慰母亲。清明祭扫衣冠冢后，沈慧将全家福擦净收进储藏箱。江底陆恒看完影像与成绩单，终获心安。',
  firstSceneId: 'SC_HOME_FIVE_YEARS_01',
  storyNodes: CHAPTER04_STORY_NODES.map((node) => node.nodeId),
  sceneIds: ['SC_HOME_FIVE_YEARS_01', 'SC_POLICE_STATION_01', 'SC_HOME_FLASHBACK_VOTE_01', 'SC_ARK_OBSERVE_HOME_01'],
  characterIds: ['CH_SHENHUI', 'CH_LUYU', 'CH_LUHENG', 'CH_NIANZHOU'],
  archiveIds: ['ARC_EXP_FAMILY_PHOTO', 'ARC_EXP_LUYU_REPORT'],
  unlockConditions: [{ type: 'previous_chapter', requiredChapterId: 'CH_03' }],
  povCharacterId: 'CH_SHENHUI',
  povMode: 'multi_perspective',
  canonAnchor: '原著第四章：五年空碗筷、学区房家庭投票、十岁陆羽的沉静成长、收起全家福与陆恒释怀。',
  developmentStatus: 'playable',
};
