import type { ChoiceOption } from '../../../game/story/StoryTypes';

/**
 * 第五章《念舟》选择分支（严格保留原著“改回清粥馒头早餐”、“餐桌笨拙对话练习”与“念舟命名”）。
 */
export const CH05_BREAKFAST_CHOICES: ChoiceOption[] = [
  {
    choiceId: 'CHOICE_CH05_HOME_BREAKFAST',
    text: '换回一碗粥、一个馒头、煎蛋和一小碟咸菜',
    nextNodeId: 'NODE_CH05_003_PORRIDGE_APPEARS',
    setFlags: { ch05_requested_home_breakfast: true },
    canonImpactNote: '按原著说出沈慧以往准备的平常早餐标准，体现方舟零浪费重塑。',
  },
  {
    choiceId: 'CHOICE_CH05_REMARK_FIRST',
    text: '先说自己吃不惯牛排和鱼子酱，再指定家常早饭',
    nextNodeId: 'NODE_CH05_002A_HESITATE_STEAK',
    setFlags: { ch05_hesitated_at_steak: true },
    canonImpactNote: '补充感叹精贵食物吃不惯，随即同样换回清粥馒头。',
  },
];

export const CH05_DINNER_PRACTICE_CHOICES: ChoiceOption[] = [
  {
    choiceId: 'CHOICE_CH05_TEACH_FISH_LINE',
    text: '教她：“你可以说，这鱼看起来味道不错。”',
    nextNodeId: 'NODE_CH05_022_TEACH_PRACTICE',
    setFlags: { ch05_taught_useless_talk: true },
    canonImpactNote: '完全贴合原著餐桌“说一些没有用途的话”的笨拙练习。',
  },
  {
    choiceId: 'CHOICE_CH05_INVITE_EAT_FIRST',
    text: '先请她也动筷子陪自己一起吃饭，再教她说话',
    nextNodeId: 'NODE_CH05_021A_INVITE_CHOPSTICKS',
    setFlags: { ch05_invited_chopsticks: true },
    canonImpactNote: '先确认“纳米分解不留残渣”的进食机制，随即进入原著学话练习。',
  },
];
