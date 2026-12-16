import type { ChoiceOption } from '../../../game/story/StoryTypes';

/**
 * 第八章《陆浩》分支选择（严格保留原著浅滩 68% vs 5% 决策与白垩纪棘龙科探索）。
 */
export const CH08_SHOAL_CHOICES: ChoiceOption[] = [
  {
    choiceId: 'CHOICE_CH08_RETREAT_DEEP',
    text: '赞同后退至深水区静默，派出二十八台清淤机器人开辟通道',
    nextNodeId: 'NODE_CH08_015_TWENTY_EIGHT_ROBOTS',
    setFlags: { ch08_shoal_retreat_confirmed: true },
    discoverClueIds: ['CLUE_CH07_SHALLOW_SHOAL_PLAN'],
    unlockArchiveIds: ['ARC_EXP_SHOAL_SILENT'],
    canonImpactNote: '按原著采纳陆恒决策：放弃 68% 暴露强穿，等待三日后雨夜 5% 静默通过。',
  },
  {
    choiceId: 'CHOICE_CH08_CHECK_LUMO_STATUS',
    text: '先向驾驶室确认“泥沙堆向船边”的险情细节，再下令后退',
    nextNodeId: 'NODE_CH08_014A_LUMO_WARN',
    setFlags: { ch08_checked_lumo_shoal_detail: true },
    canonImpactNote: '先听陆默说明“退慢推回、退快埋尾”的两难水情，随即汇入后退清淤方案。',
  },
];

export const CH08_MUSEUM_CHOICES: ChoiceOption[] = [
  {
    choiceId: 'CHOICE_CH08_WATCH_CRETACEOUS_COAST',
    text: '调出白垩纪浅水区全息影像，看那群会磨制骨片的恐龙人',
    nextNodeId: 'NODE_CH08_038_SPINOSAURID_HOLO',
    setFlags: { ch08_inspected_spinosaurid_holo: true },
    discoverClueIds: ['CLUE_CH08_SPINOSAURID_CIVILIZATION'],
    unlockArchiveIds: ['ARC_CIV_CRETACEOUS_SPINOSAURID'],
    canonImpactNote: '按原著切换到海岸浅水投影，见证棘龙科智慧族群及小行星海啸灭绝画面。',
  },
  {
    choiceId: 'CHOICE_CH08_ASK_CRYO_SEED',
    text: '先感叹冷冻室的“诺亚方舟”生态种子，再看智慧恐龙影像',
    nextNodeId: 'NODE_CH08_037A_NOAH_SEEDS',
    setFlags: { ch08_asked_noah_seeds: true },
    canonImpactNote: '先听念舟阐释“重塑地球生态的种子”，随即完整进入白垩纪恐龙人与独立冷冻室。',
  },
];
