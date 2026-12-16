import type { ChapterData } from '../../../game/story/StoryTypes';
import { CHAPTER07_STORY_NODES } from './storyNodes';

export * from './scenes';
export * from './events';
export * from './choices';
export * from './dialogues';
export * from './storyNodes';

export const CHAPTER_07: ChapterData = {
  chapterId: 'CH_07',
  chapterNumber: 7,
  title: '方舟·启航',
  description:
    '三人乘悬浮椅前往全白指挥室与二楼单人驾驶室，明确“陆恒决策方向、陆默负责驾驶、念舟统筹全船与乘员”分工。陆恒下达启航指令后，陆默经多线管神经链路与一千五百米方舟子舰合体，拔离江底泥沙引发次日四级微震新闻，开启昼缓夜速的静默航程。',
  firstSceneId: 'SC_ARK_COMMAND_01',
  storyNodes: CHAPTER07_STORY_NODES.map((node) => node.nodeId),
  sceneIds: ['SC_ARK_COMMAND_01', 'SC_ARK_BRIDGE_01', 'SC_RIVER_SILENT_NAV_01'],
  characterIds: ['CH_LUHENG', 'CH_LUMO', 'CH_NIANZHOU'],
  archiveIds: ['ARC_EXP_ARK_COMMAND', 'ARC_EXP_NEURAL_LINK'],
  unlockConditions: [{ type: 'previous_chapter', requiredChapterId: 'CH_06' }],
  povCharacterId: 'CH_LUMO',
  povMode: 'multi_perspective',
  canonAnchor: '原著第七章：指挥室与光圈升降、神经链路驾驶、陆默POV合体启航、江底四级地震与昼缓夜行。',
  developmentStatus: 'playable',
};
