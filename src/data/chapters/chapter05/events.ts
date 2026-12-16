import type { StoryAction } from '../../../game/story/StoryTypes';
import { CHAPTER05_SHOT_IDS } from './scenes';

export const CH05_ACTIONS_OPENING: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: false },
  { type: 'shot_request', shotId: CHAPTER05_SHOT_IDS.diningMedium },
  { type: 'audio_play', audioId: 'BGM_CH05' },
  { type: 'hotspot_enable', hotspotIds: ['HS_CH05_PRINT_DOOR'] },
  { type: 'character_show', characterId: 'CH_LUHENG', expression: 'calm', poseId: 'chanyi_default', position: 'left' },
];

export const CH05_ACTIONS_ENTER_PRINT_BAY: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: true, durationMs: 200 },
  { type: 'shot_request', shotId: CHAPTER05_SHOT_IDS.printBay },
  { type: 'character_show', characterId: 'CH_LUHENG', expression: 'thoughtful', poseId: 'chanyi_default', position: 'left' },
];

export const CH05_ACTIONS_ENTER_LOUNGE_NIANZHOU: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: true, durationMs: 200 },
  { type: 'shot_request', shotId: CHAPTER05_SHOT_IDS.lounge },
  { type: 'audio_play', audioId: 'SFX_DOOR_OPEN' },
  { type: 'character_show', characterId: 'CH_LUHENG', expression: 'surprised', poseId: 'chanyi_default', position: 'left' },
  { type: 'character_show', characterId: 'CH_NIANZHOU', expression: 'gentle', poseId: 'trench_wine_red', position: 'right' },
  { type: 'clue_discover', clueId: 'CLUE_CH05_NIANZHOU_CREATION' },
  { type: 'archive_unlock', archiveId: 'ARC_CHAR_NIANZHOU' },
];
