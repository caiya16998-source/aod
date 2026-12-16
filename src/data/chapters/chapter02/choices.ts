import type { ChoiceOption } from '../../../game/story/StoryTypes';

/**
 * 第二章《神说》选择分支（严格保留原著主线与人物关系，不提前剧透念舟人形）。
 */
export const CH02_MEADOW_WAKE_CHOICES: ChoiceOption[] = [
  {
    choiceId: 'CHOICE_CH02_CHECK_BODY',
    text: '先感受毫无痛感、视野清晰的全新身体',
    nextNodeId: 'NODE_CH02_003A_OBSERVE_SELF',
    setFlags: { ch02_observed_clarity: true },
    unlockArchiveIds: ['ARC_TECH_CHANYI'],
    canonImpactNote: '停顿感受重塑后的视觉清晰与颅内安静，随后推门步入模拟草地。',
  },
  {
    choiceId: 'CHOICE_CH02_PUSH_DOOR',
    text: '不作停留，直接推开眼前的门走出去',
    nextNodeId: 'NODE_CH02_003_EXIT_DOOR',
    setFlags: { ch02_observed_clarity: false },
    canonImpactNote: '顺着本能第一时间推门离开医疗唤醒空间。',
  },
];

export const CH02_CHANYI_TEST_CHOICES: ChoiceOption[] = [
  {
    choiceId: 'CHOICE_CH02_TEST_LIQUID_CAMO',
    text: '在心里默念换色并体悟“蝉衣”的液态流转',
    nextNodeId: 'NODE_CH02_018A_LIQUID_FLOW',
    setFlags: { ch02_tested_chanyi_liquid: true },
    unlockArchiveIds: ['ARC_TECH_CHANYI'],
    canonImpactNote: '完整触发原著中蝉衣变为青绿迷彩隐形与液态/固态切换演练。',
  },
  {
    choiceId: 'CHOICE_CH02_CHECK_SHOULDER_MOUNTS',
    text: '直接察看双肩衣料下悄悄挂载的银灰轮廓',
    nextNodeId: 'NODE_CH02_019_DITING_NOTICE',
    setFlags: { ch02_checked_diting_first: true },
    canonImpactNote: '顺着管理员提示率先察觉双肩“谛听”挂点。',
  },
];
