import type { ChoiceOption } from '../../../game/story/StoryTypes';

/**
 * 第七章《方舟·启航》分支选择（严格保留陆恒决策、陆默神经驾驶、念舟统筹全船的原著分工）。
 */
export const CH07_COMMAND_BRIDGE_CHOICES: ChoiceOption[] = [
  {
    choiceId: 'CHOICE_CH07_INSPECT_CHAIR',
    text: '先细看没有屏幕与按钮的固定驾驶座，再让陆默坐上去',
    nextNodeId: 'NODE_CH07_010A_CHAIR_DETAIL',
    setFlags: { ch07_inspected_neural_chair: true },
    actions: [{ type: 'hotspot_enable', hotspotIds: ['HS_CH07_NEURAL_CHAIR'] }],
    canonImpactNote: '完整展示如驯服坐骑般无按钮、唯待神经接驳的驾驶座描写。',
  },
  {
    choiceId: 'CHOICE_CH07_ASSIGN_ROLES',
    text: '直接听念舟明确三人权限与分工，准备启航',
    nextNodeId: 'NODE_CH07_011_ROLE_SPLIT',
    setFlags: { ch07_inspected_neural_chair: false },
    canonImpactNote: '直接进入三人权责明确与“方舟，启航”核心指令段落。',
  },
];
