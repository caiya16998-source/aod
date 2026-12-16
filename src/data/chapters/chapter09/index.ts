import type { ChapterData } from '../../../game/story/StoryTypes';
import { CHAPTER09_STORY_NODES } from './storyNodes';

export * from './scenes';
export * from './events';
export * from './choices';
export * from './dialogues';
export * from './storyNodes';

export const CHAPTER_09: ChapterData = {
  chapterId: 'CH_09',
  chapterNumber: 9,
  title: '恐龙人',
  description:
    '陆浩连续三日探望冷冻恐龙人并力排众议请求解冻，获陆恒批准限船内活动。恐龙人苏醒吠叫经翻译器校准，与陆浩隔力场建立信任并得名“旺旺”，随后在博物馆与卧室浅水池相伴成长。暴雨夜方舟顺利穿过浅滩，三月后抵达太平洋中心浮出水面，晴朗星夜升空穿过云层，飞向黑色十字架母舰（第一部完）。',
  firstSceneId: 'SC_CRYO_CHAMBER_01',
  storyNodes: CHAPTER09_STORY_NODES.map((node) => node.nodeId),
  sceneIds: ['SC_CRYO_CHAMBER_01', 'SC_MUSEUM_01', 'SC_PACIFIC_01', 'SC_MOTHERSHIP_01'],
  characterIds: ['CH_LUHAO', 'CH_WANGWANG', 'CH_LUHENG', 'CH_NIANZHOU', 'CH_LUMO'],
  archiveIds: ['ARC_CHAR_WANGWANG', 'ARC_HIS_TRANSLATOR_BOND', 'ARC_EXP_PACIFIC_ASCENT'],
  unlockConditions: [{ type: 'previous_chapter', requiredChapterId: 'CH_08' }],
  povCharacterId: 'CH_LUHAO',
  povMode: 'multi_perspective',
  canonAnchor: '原著第九章：旺旺解冻、翻译交流、命名与伙伴关系、太平洋浮出与升空飞向黑色十字架母舰（第一部完）。',
  developmentStatus: 'playable',
};
