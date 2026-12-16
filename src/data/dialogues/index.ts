import type { DialogueNode } from '../../game/story/StoryTypes';
import { CHAPTER01_STORY_NODES } from '../chapters/chapter01/storyNodes';
import { CHAPTER02_STORY_NODES } from '../chapters/chapter02/storyNodes';
import { CHAPTER03_STORY_NODES } from '../chapters/chapter03/storyNodes';
import { CHAPTER04_STORY_NODES } from '../chapters/chapter04/storyNodes';
import { CHAPTER05_STORY_NODES } from '../chapters/chapter05/storyNodes';
import { CHAPTER06_STORY_NODES } from '../chapters/chapter06/storyNodes';
import { CHAPTER07_STORY_NODES } from '../chapters/chapter07/storyNodes';
import { CHAPTER08_STORY_NODES } from '../chapters/chapter08/storyNodes';
import { CHAPTER09_STORY_NODES } from '../chapters/chapter09/storyNodes';
import { ENGINE_TEST_NODES } from '../chapters/chapter01/engineTest';

/**
 * 第一至九章已全部接入正式剧情节点，此处保留空兼容数组以维持旧引用兼容。
 */
export const CHAPTERS_02_TO_09_ENTRY_NODES: DialogueNode[] = [];

/** 第一部全部正式剧情节点集合 */
export const PART1_STORY_NODES: DialogueNode[] = [
  ...CHAPTER01_STORY_NODES,
  ...CHAPTER02_STORY_NODES,
  ...CHAPTER03_STORY_NODES,
  ...CHAPTER04_STORY_NODES,
  ...CHAPTER05_STORY_NODES,
  ...CHAPTER06_STORY_NODES,
  ...CHAPTER07_STORY_NODES,
  ...CHAPTER08_STORY_NODES,
  ...CHAPTER09_STORY_NODES,
];

/** 兼容第01/02阶段导出名称 */
export const STAGE01_ENTRY_NODES: DialogueNode[] = PART1_STORY_NODES;

/** 独立隔离的 ENGINE_TEST 测试脚本节点集合 */
export { ENGINE_TEST_NODES };
