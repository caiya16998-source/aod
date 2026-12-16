import type { ChoiceOption } from '../../../game/story/StoryTypes';

/**
 * 第一章《最优解》原著校验分支选项（严守原著主线与人物关系，仅丰富细节探索与叙事体验）。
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

export const CH01_ARK_DINING_CHOICES: ChoiceOption[] = [
  {
    choiceId: 'CHOICE_CH01_DAYU_FIRST',
    text: '放下筷子，给陆羽讲大禹治水的办法',
    nextNodeId: 'NODE_CH01_017A_DAYU',
    setFlags: { ch01_dining_focus: 'dayu' },
    canonImpactNote: '按原著回应“能装下全世界的方舟造不出来，大禹把水疏开”，随即进入玩具邮轮对答。',
  },
  {
    choiceId: 'CHOICE_CH01_TOY_CRUISE_FIRST',
    text: '望向酱油瓶边的白色玩具邮轮，沉思片刻',
    nextNodeId: 'NODE_CH01_017B_FLOOD',
    setFlags: { ch01_dining_focus: 'cruise' },
    discoverClueIds: ['CLUE_CH01_ARK_SEED_PROMISE'],
    unlockArchiveIds: ['ARC_EXP_TOY_CRUISE'],
    canonImpactNote: '先聚焦白色小船，仍完整讲述大禹疏水与“方舟装的是活下去的念头”。',
  },
];

export const CH01_BRIDGE_CHOICES: ChoiceOption[] = [
  {
    choiceId: 'CHOICE_CH01_GAZE_LIGHT',
    text: '俯下身，细看江底深处一明一灭的微光',
    nextNodeId: 'NODE_CH01_028A_LIGHT_RITUAL',
    setFlags: { ch01_noticed_river_light: true },
    canonImpactNote: '细察水底像呼吸般开关的仪式感微光，汇入理性声音提醒与跃江结局。',
  },
  {
    choiceId: 'CHOICE_CH01_TRUST_RATIONAL',
    text: '压下异样感，听从理性的幻觉判定',
    nextNodeId: 'NODE_CH01_028B_HALLUCINATION',
    setFlags: { ch01_noticed_river_light: false },
    canonImpactNote: '将其视为肿瘤压迫视神经导致的幻觉，汇入跃江主线。',
  },
];
