import type { ChoiceOption } from '../../../game/story/StoryTypes';

/**
 * 第六章《陆默》分支选择（严格锁定陆默第一人称 POV 与原著推理主线）。
 */
export const CH06_SILENCE_CHOICES: ChoiceOption[] = [
  {
    choiceId: 'CHOICE_CH06_DEDUCE_SILENCE',
    text: '先推演“脑内寂静”与虚景冗余，再下令清空',
    nextNodeId: 'NODE_CH06_006A_DEDUCE_THIRD',
    setFlags: { ch06_deduced_third_conclusion: true },
    canonImpactNote: '完整导出“我被处理过”的第三项推论，随即命令生命体清除虚拟场景。',
  },
  {
    choiceId: 'CHOICE_CH06_CLEAR_IMMEDIATELY',
    text: '直接命令：“出来，生命体。说出你们的目的。”',
    nextNodeId: 'NODE_CH06_009_SC_CORRIDOR',
    setFlags: { ch06_cleared_sim_directly: true },
    canonImpactNote: '跳过多余自检，立刻令虚景消散进入四百米白色长廊。',
  },
];

export const CH06_POD_VOTE_CHOICES: ChoiceOption[] = [
  {
    choiceId: 'CHOICE_CH06_CONFESS_VOTE',
    text: '向陆恒坦白：“跳桥那票，我投的赞成。”',
    nextNodeId: 'NODE_CH06_023_VOTE_CONFIRMED',
    setFlags: { ch06_confessed_bridge_vote: true },
    canonImpactNote: '遵循原著，主动交代曾在人格表决中投下赞成票。',
  },
  {
    choiceId: 'CHOICE_CH06_ASK_WAKE_ORDER',
    text: '先询问少年培养舱的苏醒次序与命名，再谈那张赞成票',
    nextNodeId: 'NODE_CH06_022A_ORDER_FIRST',
    setFlags: { ch06_asked_wake_order_first: true },
    canonImpactNote: '先听陆恒谈起少年与陆羽年龄相仿，再完整触发原著“陆浩”命名与赞成票对话。',
  },
];
