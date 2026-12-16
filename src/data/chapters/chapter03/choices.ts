import type { ChoiceOption } from '../../../game/story/StoryTypes';

/**
 * 第三章《江底》分支选择（严格保留原著叙事与探针、盲区、回家变量设定）。
 */
export const CH03_PROBE_CHOICES: ChoiceOption[] = [
  {
    choiceId: 'CHOICE_CH03_ASK_PROBE_DETAIL',
    text: '追问地壳深处“探针”的尺寸与运作原理',
    nextNodeId: 'NODE_CH03_016_PROBE_DEPTH',
    setFlags: { ch03_asked_probe_first: true },
    discoverClueIds: ['CLUE_CH03_PROBE_BLINDSPOT'],
    unlockArchiveIds: ['ARC_TECH_PROBE'],
    canonImpactNote: '聚焦地下两公里探针与三千公里根须网络，完整衔接盲区与能量守恒对话。',
  },
  {
    choiceId: 'CHOICE_CH03_ASK_HOME_IMPACT',
    text: '先追问若自己回去，为何会改变末日的进程',
    nextNodeId: 'NODE_CH03_016A_IMPACT_THOUGHT',
    setFlags: { ch03_asked_home_impact_first: true },
    canonImpactNote: '先反思自身变量意义，随即同样获知探针网络与盲区真相。',
  },
];
