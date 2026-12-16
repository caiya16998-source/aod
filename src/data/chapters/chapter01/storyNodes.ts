import type { DialogueNode } from '../../../game/story/StoryTypes';
import { CHAPTER01_VERIFIED_DIALOGUE_NODES } from './dialogues';

/**
 * 第一章《最优解》正式剧情节点集合（不含 ENGINE_TEST 测试脚本）。
 */
export const CHAPTER01_STORY_NODES: DialogueNode[] = [...CHAPTER01_VERIFIED_DIALOGUE_NODES];
