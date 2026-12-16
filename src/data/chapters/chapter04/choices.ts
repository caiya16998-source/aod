import type { ChoiceOption } from '../../../game/story/StoryTypes';

/**
 * 第四章《家》选择分支（严格保留五岁陆羽投出决定性一票、以及江底陆恒查看成绩单释怀的原著主线）。
 */
export const CH04_VOTE_CHOICES: ChoiceOption[] = [
  {
    choiceId: 'CHOICE_CH04_LUYU_BETTER',
    text: '让五岁的陆羽回答：“我要变得更好。”',
    nextNodeId: 'NODE_CH04_014_BETTER_REASON',
    setFlags: { ch04_luyu_vote_focused: true },
    canonImpactNote: '完全遵循原著五岁陆羽“累了睡一觉就不累了，变笨了怎么办”的决定性一票。',
  },
  {
    choiceId: 'CHOICE_CH04_LUHENG_WEIGHT',
    text: '先记起陆恒心里对贷款与隐藏理由的权衡，再听陆羽的选择',
    nextNodeId: 'NODE_CH04_013A_SILENT_REASON',
    setFlags: { ch04_recalled_hidden_reason: true },
    canonImpactNote: '补充回顾陆恒暗藏病症却仍坚持把选择权交给儿子的心思，随后同一票定买学区房。',
  },
];

export const CH04_OBSERVE_REPORT_CHOICES: ChoiceOption[] = [
  {
    choiceId: 'CHOICE_CH04_REQUEST_REPORT',
    text: '让方舟调出十岁陆羽的学校成绩单',
    nextNodeId: 'NODE_CH04_028_REPORT_CARD',
    setFlags: { ch04_viewed_luyu_report: true },
    unlockArchiveIds: ['ARC_EXP_LUYU_REPORT'],
    canonImpactNote: '查看模糊成绩单最后一行，触发“分数是学校手里的尺子，量不了他”。',
  },
  {
    choiceId: 'CHOICE_CH04_LOOK_EMPTY_WALL',
    text: '再看一眼如今黑着灯的客厅与那块空墙，再看成绩单',
    nextNodeId: 'NODE_CH04_027A_WALL_FIRST',
    setFlags: { ch04_checked_empty_wall_first: true },
    unlockArchiveIds: ['ARC_EXP_FAMILY_PHOTO', 'ARC_EXP_LUYU_REPORT'],
    canonImpactNote: '先凝望收起全家福后的客厅空墙，随即完整进入成绩单与安心入睡结局。',
  },
];
