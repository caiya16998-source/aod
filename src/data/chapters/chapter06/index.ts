import type { ChapterData } from '../../../game/story/StoryTypes';
import { CHAPTER06_STORY_NODES } from './storyNodes';

export * from './scenes';
export * from './events';
export * from './choices';
export * from './dialogues';
export * from './storyNodes';

export const CHAPTER_06: ChapterData = {
  chapterId: 'CH_06',
  chapterNumber: 6,
  title: '陆默',
  description:
    '严格保留陆默第一人称视角：在极简白室苏醒后三分钟测完蝉衣性能并清空虚拟办公室，随念舟穿行四百米长廊抵达培育区，见到其余六座培养舱与本体陆恒。揭晓“脑肿瘤实为受颅骨限制的更高级脑组织”之谜，得名“陆默”，正式出任方舟驾驶员。',
  firstSceneId: 'SC_LUMO_ROOM_01',
  storyNodes: CHAPTER06_STORY_NODES.map((node) => node.nodeId),
  sceneIds: ['SC_LUMO_ROOM_01', 'SC_ARK_CORRIDOR_01', 'SC_CULTIVATION_BAY_01'],
  characterIds: ['CH_LUMO', 'CH_NIANZHOU', 'CH_LUHENG'],
  archiveIds: ['ARC_CHAR_LUMO', 'ARC_TECH_ARK_SUBVESSEL', 'ARC_CIV_OBSERVATION_EPOCH', 'ARC_CLUE_TUMOR_TRUTH'],
  unlockConditions: [{ type: 'previous_chapter', requiredChapterId: 'CH_05' }],
  povCharacterId: 'CH_LUMO',
  povMode: 'first_person',
  canonAnchor: '原著第六章：陆默第一人称观察、培育区八个人格、高级脑组织真相与驾驶员使命确立。',
  developmentStatus: 'playable',
};
