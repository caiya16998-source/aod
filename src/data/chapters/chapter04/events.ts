import type { StoryAction } from '../../../game/story/StoryTypes';
import { CHAPTER04_SHOT_IDS } from './scenes';

export const CH04_ACTIONS_OPENING: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: false },
  { type: 'shot_request', shotId: CHAPTER04_SHOT_IDS.homeWide },
  { type: 'audio_play', audioId: 'BGM_CH04' },
  { type: 'hotspot_enable', hotspotIds: ['HS_CH04_EMPTY_WALL'] },
  { type: 'character_show', characterId: 'CH_SHENHUI', expression: 'melancholy', poseId: 'five_years_later', position: 'right' },
];

export const CH04_ACTIONS_ENTER_POLICE: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: true, durationMs: 180 },
  { type: 'shot_request', shotId: CHAPTER04_SHOT_IDS.policeStation },
  { type: 'character_show', characterId: 'CH_SHENHUI', expression: 'worried', poseId: 'five_years_later', position: 'right' },
];

export const CH04_ACTIONS_BACK_TO_HOME_CALL: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: true, durationMs: 180 },
  { type: 'shot_request', shotId: CHAPTER04_SHOT_IDS.homeWide },
  { type: 'hotspot_enable', hotspotIds: ['HS_CH04_EMPTY_WALL'] },
  { type: 'character_show', characterId: 'CH_SHENHUI', expression: 'worried', poseId: 'five_years_later', position: 'right' },
];

export const CH04_ACTIONS_ENTER_VOTE: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: true, durationMs: 220 },
  { type: 'shot_request', shotId: CHAPTER04_SHOT_IDS.homeVote },
  { type: 'character_show', characterId: 'CH_LUHENG', expression: 'serious', poseId: 'pre_rebirth', position: 'left' },
  { type: 'character_show', characterId: 'CH_SHENHUI', expression: 'gentle', poseId: 'home_daily', position: 'right' },
];

export const CH04_ACTIONS_RETURN_HOME: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: true, durationMs: 220 },
  { type: 'shot_request', shotId: CHAPTER04_SHOT_IDS.homeWide },
  { type: 'hotspot_enable', hotspotIds: ['HS_CH04_EMPTY_WALL'] },
  { type: 'character_show', characterId: 'CH_LUYU', expression: 'calm', poseId: 'age_10', position: 'center' },
  { type: 'character_show', characterId: 'CH_SHENHUI', expression: 'tired', poseId: 'five_years_later', position: 'right' },
];

export const CH04_ACTIONS_PHOTO_AWAY: StoryAction[] = [
  { type: 'clue_discover', clueId: 'CLUE_CH04_STORED_PHOTO' },
  { type: 'archive_unlock', archiveId: 'ARC_EXP_FAMILY_PHOTO' },
];

export const CH04_ACTIONS_ENTER_ARK_OBSERVE: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: true, durationMs: 240 },
  { type: 'shot_request', shotId: CHAPTER04_SHOT_IDS.arkObserve },
  { type: 'character_show', characterId: 'CH_LUHENG', expression: 'calm', poseId: 'chanyi_default', position: 'left' },
];
