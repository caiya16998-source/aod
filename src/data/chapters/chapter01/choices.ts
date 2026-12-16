import type { ChoiceOption } from '../../../game/story/StoryTypes';

/**
 * 第一章《最优解》原著校验片段内的可选交互（不改变原著主线与任何人物关系）。
 * 玩家可选择先观察核磁影像片，或直接走出医院致电妻子沈慧，两条路径均汇入同一原著主线节点。
 */
export const CH01_OPENING_CHOICES: ChoiceOption[] = [
  {
    choiceId: 'CHOICE_CH01_CHECK_MRI',
    text: '再看一眼诊断室里的增强核磁片',
    nextNodeId: 'NODE_CH01_004A_MRI_NOTE',
    setFlags: { ch01_inspected_mri_in_dialogue: true },
    unlockArchiveIds: ['ARC_CHAR_LUHENG'],
    actions: [{ type: 'hotspot_enable', hotspotIds: ['HS_CH01_MRI_SCAN'] }],
    canonImpactNote: '仅补充观察停顿，随即回到原著“走出医院、拨通沈慧电话”主线。',
  },
  {
    choiceId: 'CHOICE_CH01_LEAVE_HOSPITAL',
    text: '收起诊断书，走出市一医院',
    nextNodeId: 'NODE_CH01_005_OUTSIDE_STEPS',
    setFlags: { ch01_left_hospital_directly: true },
    canonImpactNote: '直接沿原著叙事推进至医院台阶通话段落。',
  },
];
