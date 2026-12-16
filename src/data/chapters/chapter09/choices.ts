import type { ChoiceOption } from '../../../game/story/StoryTypes';

/**
 * 第九章《恐龙人》分支选择（严格保留原著解冻约定与太平洋海面哲学对话，绝不改写原著主线）。
 */
export const CH09_DEFROST_CHOICES: ChoiceOption[] = [
  {
    choiceId: 'CHOICE_CH09_PROMISE_ON_ARK',
    text: '让陆浩立下“只能在方舟里活动”的约定，破例批准解冻',
    nextNodeId: 'NODE_CH09_008_LUHENG_APPROVES',
    setFlags: { ch09_ark_rule_agreed: true },
    canonImpactNote: '按原著由陆恒以长兄般的理解破例批准：恐龙人只能在方舟内活动。',
  },
  {
    choiceId: 'CHOICE_CH09_ASK_CONTAINMENT_RISK',
    text: '先向念舟确认“若只留在船上，影响究竟有多大”',
    nextNodeId: 'NODE_CH09_007A_NIANZHOU_ANALYSIS',
    setFlags: { ch09_asked_containment_analysis: true },
    canonImpactNote: '听取念舟“船内影响几乎为零，一旦放出后果不可估量”的精确评估后，汇入批准解冻分支。',
  },
];

export const CH09_PACIFIC_CHOICES: ChoiceOption[] = [
  {
    choiceId: 'CHOICE_CH09_EARTH_CALCULATION',
    text: '望着海面问念舟：“地球究竟是怎么计算的？”',
    nextNodeId: 'NODE_CH09_046_EARTH_CALCULATION',
    setFlags: { ch09_asked_earth_calculation: true },
    canonImpactNote: '按原著直接进入“生存和繁衍”与进化宿命的对话。',
  },
  {
    choiceId: 'CHOICE_CH09_WATCH_POOL_PROJECTION',
    text: '再看一眼谛听投屏里在泳池边擦水的陆浩与旺旺',
    nextNodeId: 'NODE_CH09_045A_SPECIES_REFLECTION',
    setFlags: { ch09_watched_pool_reflection: true },
    canonImpactNote: '从泳池欢笑过渡回海面阳光，随念舟继续阐述“地球只计算生存和繁衍”。',
  },
];
