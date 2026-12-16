import type { StoryAction } from '../../../game/story/StoryTypes';
import { CHAPTER06_SHOT_IDS } from './scenes';

export const CH06_ACTIONS_OPENING: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: false },
  { type: 'shot_request', shotId: CHAPTER06_SHOT_IDS.lumoPov },
  { type: 'audio_play', audioId: 'BGM_CH06' },
  { type: 'archive_unlock', archiveId: 'ARC_CHAR_LUMO' },
];

export const CH06_ACTIONS_ENTER_CORRIDOR: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: true, durationMs: 200 },
  { type: 'shot_request', shotId: CHAPTER06_SHOT_IDS.corridorPov },
  { type: 'audio_play', audioId: 'SFX_DOOR_OPEN' },
  { type: 'character_show', characterId: 'CH_NIANZHOU', expression: 'calm', poseId: 'trench_wine_red', position: 'right' },
  { type: 'archive_unlock', archiveId: 'ARC_TECH_ARK_SUBVESSEL' },
  { type: 'archive_unlock', archiveId: 'ARC_CIV_OBSERVATION_EPOCH' },
];

export const CH06_ACTIONS_ENTER_CULTIVATION: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: true, durationMs: 200 },
  { type: 'shot_request', shotId: CHAPTER06_SHOT_IDS.cultivationPov },
  { type: 'hotspot_enable', hotspotIds: ['HS_CH06_CULTIVATION_PODS'] },
  { type: 'character_show', characterId: 'CH_LUHENG', expression: 'calm', poseId: 'chanyi_default', position: 'left' },
  { type: 'character_show', characterId: 'CH_NIANZHOU', expression: 'calm', poseId: 'trench_wine_red', position: 'right' },
  { type: 'clue_discover', clueId: 'CLUE_CH06_EIGHT_PERSONALITIES' },
];

export const CH06_ACTIONS_TUMOR_REVEAL: StoryAction[] = [
  { type: 'archive_unlock', archiveId: 'ARC_CLUE_TUMOR_TRUTH' },
];
