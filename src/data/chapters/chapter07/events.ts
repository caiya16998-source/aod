import type { StoryAction } from '../../../game/story/StoryTypes';
import { CHAPTER07_SHOT_IDS } from './scenes';

export const CH07_ACTIONS_OPENING: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: false },
  { type: 'shot_request', shotId: CHAPTER07_SHOT_IDS.commandWide },
  { type: 'audio_play', audioId: 'BGM_CH07' },
  { type: 'audio_play', audioId: 'SFX_HOVER_CHAIR' },
  { type: 'hotspot_enable', hotspotIds: ['HS_CH07_HOLO_TABLE'] },
  { type: 'character_show', characterId: 'CH_LUHENG', expression: 'calm', poseId: 'chanyi_default', position: 'left' },
  { type: 'character_show', characterId: 'CH_LUMO', expression: 'focused', poseId: 'chanyi_minimal', position: 'center' },
  { type: 'character_show', characterId: 'CH_NIANZHOU', expression: 'calm', poseId: 'trench_wine_red', position: 'right' },
];

export const CH07_ACTIONS_COMMAND_UNLOCK: StoryAction[] = [
  { type: 'audio_play', audioId: 'SFX_HOLOGRAM' },
  { type: 'archive_unlock', archiveId: 'ARC_EXP_ARK_COMMAND' },
];

export const CH07_ACTIONS_ENTER_BRIDGE: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: true, durationMs: 200 },
  { type: 'shot_request', shotId: CHAPTER07_SHOT_IDS.bridgeClose },
  { type: 'audio_play', audioId: 'SFX_DOOR_OPEN' },
  { type: 'hotspot_enable', hotspotIds: ['HS_CH07_NEURAL_CHAIR'] },
  { type: 'character_show', characterId: 'CH_LUHENG', expression: 'serious', poseId: 'chanyi_default', position: 'left' },
  { type: 'character_show', characterId: 'CH_LUMO', expression: 'focused', poseId: 'neural_pilot', position: 'center' },
  { type: 'character_show', characterId: 'CH_NIANZHOU', expression: 'serious', poseId: 'trench_wine_red', position: 'right' },
];

export const CH07_ACTIONS_ENTER_LUMO_POV: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: true, durationMs: 220 },
  { type: 'audio_play', audioId: 'SFX_HOLOGRAM' },
  { type: 'clue_discover', clueId: 'CLUE_CH07_BINARY_NEURAL_LINK' },
  { type: 'archive_unlock', archiveId: 'ARC_EXP_NEURAL_LINK' },
];

export const CH07_ACTIONS_RETURN_COMMAND_AFTER_LAUNCH: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: true, durationMs: 200 },
  { type: 'shot_request', shotId: CHAPTER07_SHOT_IDS.commandWide },
  { type: 'character_show', characterId: 'CH_LUHENG', expression: 'thoughtful', poseId: 'chanyi_default', position: 'left' },
  { type: 'character_show', characterId: 'CH_NIANZHOU', expression: 'calm', poseId: 'trench_wine_red', position: 'right' },
];

export const CH07_ACTIONS_ENTER_SILENT_NAV: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: true, durationMs: 240 },
  { type: 'shot_request', shotId: CHAPTER07_SHOT_IDS.silentNav },
  { type: 'character_show', characterId: 'CH_LUHENG', expression: 'gentle', poseId: 'chanyi_default', position: 'left' },
  { type: 'character_show', characterId: 'CH_NIANZHOU', expression: 'calm', poseId: 'trench_wine_red', position: 'right' },
];
