import type { ChapterData } from '../../../game/story/StoryTypes';
import { CHAPTER08_STORY_NODES } from './storyNodes';

export * from './scenes';
export * from './events';
export * from './choices';
export * from './dialogues';
export * from './storyNodes';

export const CHAPTER_08: ChapterData = {
  chapterId: 'CH_08',
  chapterNumber: 8,
  title: '陆浩',
  description:
    '十二三岁的童年人格陆浩在方舟触碰江底沙脊时苏醒，一度以为地震而拉着两人躲桌底。指挥室应对浅滩搁浅危机并决定后退静默三日清淤后，陆浩参观原木卧室、水培仓、聚变能源室与白垩纪历史博物馆，最终在独立冷冻室发现六千多万年前的智慧恐龙人。',
  firstSceneId: 'SC_CULTIVATION_BAY_02',
  storyNodes: CHAPTER08_STORY_NODES.map((node) => node.nodeId),
  sceneIds: ['SC_CULTIVATION_BAY_02', 'SC_ARK_COMMAND_01', 'SC_LUHAO_ROOM_01', 'SC_MUSEUM_01', 'SC_CRYO_CHAMBER_01'],
  characterIds: ['CH_LUHAO', 'CH_LUHENG', 'CH_NIANZHOU', 'CH_LUMO', 'CH_WANGWANG'],
  archiveIds: ['ARC_CHAR_LUHAO', 'ARC_EXP_SHOAL_SILENT', 'ARC_TECH_HYDROPONIC', 'ARC_EXP_MUSEUM', 'ARC_CIV_CRETACEOUS_SPINOSAURID', 'ARC_EXP_CRYO_VAULT'],
  unlockConditions: [{ type: 'previous_chapter', requiredChapterId: 'CH_07' }],
  povCharacterId: 'CH_LUHAO',
  povMode: 'third_person_limited',
  canonAnchor: '原著第八章：陆浩苏醒、浅滩危机与二十八台清淤机器人、史前卧室、博物馆与独立冷冻室恐龙人。',
  developmentStatus: 'playable',
};
