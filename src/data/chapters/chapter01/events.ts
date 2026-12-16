import type { StoryAction } from '../../../game/story/StoryTypes';
import { CHAPTER01_SHOT_IDS } from './scenes';

/**
 * 第一章《最优解》标准化剧情事件动作集。
 * 所有副作用均通过 StoryEngine 经 EventBus 分发给各子系统。
 */
export const CH01_ACTIONS_HOSPITAL_OPENING: StoryAction[] = [
  { type: 'shot_request', shotId: CHAPTER01_SHOT_IDS.hospitalWide },
  { type: 'audio_play', audioId: 'BGM_CH01' },
  { type: 'hotspot_enable', hotspotIds: ['HS_CH01_MRI_SCAN'] },
];

export const CH01_ACTIONS_DOCTOR_DIAGNOSIS: StoryAction[] = [
  { type: 'shot_request', shotId: CHAPTER01_SHOT_IDS.hospitalClose },
  { type: 'character_show', characterId: 'CH_LUHENG', expression: 'tired', poseId: 'pre_rebirth', position: 'left' },
  { type: 'archive_unlock', archiveId: 'ARC_CHAR_LUHENG' },
];

export const CH01_ACTIONS_PHONE_CALL_SHENHUI: StoryAction[] = [
  { type: 'character_expression', characterId: 'CH_LUHENG', expression: 'calm' },
  { type: 'archive_unlock', archiveId: 'ARC_CHAR_SHENHUI' },
];

export const CH01_ACTIONS_ENTER_KINDERGARTEN: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: true, durationMs: 220 },
  { type: 'shot_request', shotId: CHAPTER01_SHOT_IDS.kindergarten },
];

export const CH01_ACTIONS_ENTER_DINING: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: true, durationMs: 220 },
  { type: 'shot_request', shotId: CHAPTER01_SHOT_IDS.diningWide },
  { type: 'hotspot_enable', hotspotIds: ['HS_CH01_TOY_CRUISE'] },
];

export const CH01_ACTIONS_ENTER_BRIDGE: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: true, durationMs: 280 },
  { type: 'shot_request', shotId: CHAPTER01_SHOT_IDS.bridge },
];
