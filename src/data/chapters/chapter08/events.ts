import type { StoryAction } from '../../../game/story/StoryTypes';
import { CHAPTER08_SHOT_IDS } from './scenes';

export const CH08_ACTIONS_OPENING: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: false },
  { type: 'shot_request', shotId: CHAPTER08_SHOT_IDS.cultivationWake },
  { type: 'audio_play', audioId: 'BGM_CH08' },
  { type: 'character_show', characterId: 'CH_LUHENG', expression: 'gentle', poseId: 'chanyi_default', position: 'left' },
  { type: 'character_show', characterId: 'CH_LUHAO', expression: 'curious', poseId: 'chanyi_youth', position: 'center' },
  { type: 'character_show', characterId: 'CH_NIANZHOU', expression: 'calm', poseId: 'trench_wine_red', position: 'right' },
  { type: 'archive_unlock', archiveId: 'ARC_CHAR_LUHAO' },
];

export const CH08_ACTIONS_ENTER_COMMAND: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: true, durationMs: 200 },
  { type: 'shot_request', shotId: CHAPTER08_SHOT_IDS.commandWide },
  { type: 'audio_play', audioId: 'SFX_HOVER_CHAIR' },
  { type: 'audio_play', audioId: 'SFX_SYSTEM_ALERT' },
  { type: 'hotspot_enable', hotspotIds: ['HS_CH07_HOLO_TABLE'] },
  { type: 'character_show', characterId: 'CH_LUHENG', expression: 'serious', poseId: 'chanyi_default', position: 'left' },
  { type: 'character_show', characterId: 'CH_LUHAO', expression: 'curious', poseId: 'chanyi_youth', position: 'center' },
  { type: 'character_show', characterId: 'CH_NIANZHOU', expression: 'serious', poseId: 'trench_wine_red', position: 'right' },
];

export const CH08_ACTIONS_ENTER_LUHAO_ROOM: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: true, durationMs: 200 },
  { type: 'shot_request', shotId: CHAPTER08_SHOT_IDS.luhaoRoom },
  { type: 'audio_play', audioId: 'SFX_HOLOGRAM' },
  { type: 'character_show', characterId: 'CH_LUHENG', expression: 'gentle', poseId: 'chanyi_default', position: 'left' },
  { type: 'character_show', characterId: 'CH_LUHAO', expression: 'excited', poseId: 'chanyi_youth', position: 'center' },
  { type: 'character_show', characterId: 'CH_NIANZHOU', expression: 'gentle', poseId: 'trench_wine_red', position: 'right' },
];

export const CH08_ACTIONS_ENTER_MUSEUM: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: true, durationMs: 200 },
  { type: 'shot_request', shotId: CHAPTER08_SHOT_IDS.museumWide },
  { type: 'audio_play', audioId: 'SFX_HOLOGRAM' },
  { type: 'hotspot_enable', hotspotIds: ['HS_CH08_CRYO_TANK'] },
  { type: 'character_show', characterId: 'CH_LUHENG', expression: 'calm', poseId: 'chanyi_default', position: 'left' },
  { type: 'character_show', characterId: 'CH_LUHAO', expression: 'excited', poseId: 'chanyi_youth', position: 'center' },
  { type: 'character_show', characterId: 'CH_NIANZHOU', expression: 'calm', poseId: 'trench_wine_red', position: 'right' },
  { type: 'archive_unlock', archiveId: 'ARC_TECH_HYDROPONIC' },
  { type: 'archive_unlock', archiveId: 'ARC_EXP_MUSEUM' },
];

export const CH08_ACTIONS_ENTER_CRYO_CHAMBER: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: true, durationMs: 220 },
  { type: 'shot_request', shotId: CHAPTER08_SHOT_IDS.cryoMedium },
  { type: 'audio_play', audioId: 'SFX_DOOR_OPEN' },
  { type: 'character_show', characterId: 'CH_LUHENG', expression: 'thoughtful', poseId: 'chanyi_default', position: 'left' },
  { type: 'character_show', characterId: 'CH_LUHAO', expression: 'curious', poseId: 'chanyi_youth', position: 'center' },
  { type: 'character_show', characterId: 'CH_NIANZHOU', expression: 'calm', poseId: 'trench_wine_red', position: 'right' },
  { type: 'archive_unlock', archiveId: 'ARC_EXP_CRYO_VAULT' },
];
