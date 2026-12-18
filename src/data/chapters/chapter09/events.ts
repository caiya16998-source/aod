import type { StoryAction } from '../../../game/story/StoryTypes';
import { CHAPTER09_SHOT_IDS } from './scenes';

export const CH09_ACTIONS_OPENING: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: false },
  { type: 'shot_request', shotId: CHAPTER09_SHOT_IDS.cryoMedium },
  { type: 'audio_play', audioId: 'BGM_CH09' },
  { type: 'hotspot_enable', hotspotIds: ['HS_CH09_FOSSIL_BONE'] },
  { type: 'character_show', characterId: 'CH_LUHAO', expression: 'curious', poseId: 'chanyi_youth', position: 'left' },
];

export const CH09_ACTIONS_LUNCH_DEBATE: StoryAction[] = [
  { type: 'character_show', characterId: 'CH_LUHENG', expression: 'serious', poseId: 'chanyi_default', position: 'left' },
  { type: 'character_show', characterId: 'CH_LUHAO', expression: 'serious', poseId: 'chanyi_youth', position: 'center' },
  { type: 'character_show', characterId: 'CH_NIANZHOU', expression: 'serious', poseId: 'trench_wine_red', position: 'right' },
];

export const CH09_ACTIONS_DEFROST_CHAMBER: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: true, durationMs: 200 },
  { type: 'shot_request', shotId: CHAPTER09_SHOT_IDS.cryoMedium },
  { type: 'audio_play', audioId: 'SFX_DOOR_OPEN' },
  { type: 'character_show', characterId: 'CH_LUHENG', expression: 'calm', poseId: 'chanyi_default', position: 'left' },
  { type: 'character_show', characterId: 'CH_LUHAO', expression: 'worried', poseId: 'chanyi_youth', position: 'center' },
  { type: 'character_show', characterId: 'CH_NIANZHOU', expression: 'calm', poseId: 'trench_wine_red', position: 'right' },
];

export const CH09_ACTIONS_WANGWANG_AWAKEN: StoryAction[] = [
  { type: 'character_hide', characterId: 'CH_LUHENG', durationMs: 180 },
  { type: 'character_show', characterId: 'CH_LUHAO', expression: 'surprised', poseId: 'chanyi_youth', position: 'left' },
  { type: 'character_show', characterId: 'CH_WANGWANG', expression: 'surprised', poseId: 'holding_bone_shard', position: 'right' },
  { type: 'character_show', characterId: 'CH_NIANZHOU', expression: 'calm', poseId: 'trench_wine_red', position: 'center' },
];

export const CH09_ACTIONS_NAMED_BOND: StoryAction[] = [
  { type: 'audio_play', audioId: 'SFX_HOLOGRAM' },
  { type: 'clue_discover', clueId: 'CLUE_CH09_FOSSIL_BONE_MEMORY' },
  { type: 'archive_unlock', archiveId: 'ARC_CHAR_WANGWANG' },
  { type: 'archive_unlock', archiveId: 'ARC_HIS_TRANSLATOR_BOND' },
  { type: 'character_show', characterId: 'CH_LUHAO', expression: 'happy', poseId: 'chanyi_youth', position: 'left' },
  { type: 'character_show', characterId: 'CH_WANGWANG', expression: 'gentle', poseId: 'holding_bone_shard', position: 'right' },
];

export const CH09_ACTIONS_ENTER_MUSEUM: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: true, durationMs: 220 },
  { type: 'shot_request', shotId: CHAPTER09_SHOT_IDS.museumWide },
  { type: 'audio_play', audioId: 'SFX_HOLOGRAM' },
  { type: 'character_show', characterId: 'CH_LUHAO', expression: 'gentle', poseId: 'chanyi_youth', position: 'left' },
  { type: 'character_show', characterId: 'CH_WANGWANG', expression: 'sad', poseId: 'museum_gaze', position: 'right' },
];

export const CH09_ACTIONS_ENTER_PACIFIC: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: true, durationMs: 260 },
  { type: 'shot_request', shotId: CHAPTER09_SHOT_IDS.pacificWide },
  { type: 'character_show', characterId: 'CH_LUHENG', expression: 'calm', poseId: 'pacific_casual', position: 'left' },
  { type: 'character_show', characterId: 'CH_NIANZHOU', expression: 'smile', poseId: 'pacific_summer', position: 'right' },
];

export const CH09_ACTIONS_ENTER_MOTHERSHIP: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: true, durationMs: 260 },
  { type: 'shot_request', shotId: CHAPTER09_SHOT_IDS.ascentWide },
  { type: 'audio_play', audioId: 'SFX_SCENE_TRANSITION' },
  { type: 'hotspot_enable', hotspotIds: ['HS_CH09_MOTHERSHIP_CROSS'] },
  { type: 'character_show', characterId: 'CH_LUHENG', expression: 'calm', poseId: 'chanyi_default', position: 'left' },
  { type: 'character_show', characterId: 'CH_LUHAO', expression: 'happy', poseId: 'chanyi_youth', position: 'center' },
  { type: 'character_show', characterId: 'CH_WANGWANG', expression: 'curious', poseId: 'awake_default', position: 'right' },
  { type: 'clue_discover', clueId: 'CLUE_CH09_MOTHERSHIP_ASCENT' },
  { type: 'archive_unlock', archiveId: 'ARC_EXP_PACIFIC_ASCENT' },
];
