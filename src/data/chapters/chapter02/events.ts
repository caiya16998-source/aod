import type { StoryAction } from '../../../game/story/StoryTypes';
import { CHAPTER02_SHOT_IDS } from './scenes';

export const CH02_ACTIONS_OPENING: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: false },
  { type: 'shot_request', shotId: CHAPTER02_SHOT_IDS.meadowWide },
  { type: 'audio_play', audioId: 'BGM_CH02' },
  { type: 'archive_unlock', archiveId: 'ARC_TECH_CHANYI' },
];

export const CH02_ACTIONS_ENTER_GINKGO: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: true, durationMs: 220 },
  { type: 'shot_request', shotId: CHAPTER02_SHOT_IDS.ginkgoTable },
  { type: 'audio_play', audioId: 'SFX_HOVER_CHAIR' },
];

export const CH02_ACTIONS_SHOW_DITING: StoryAction[] = [
  { type: 'audio_play', audioId: 'SFX_HOLOGRAM' },
  { type: 'hotspot_enable', hotspotIds: ['HS_CH02_DITING_DISC'] },
  { type: 'clue_discover', clueId: 'CLUE_CH02_CHANYI_AND_DITING' },
  { type: 'archive_unlock', archiveId: 'ARC_TECH_DITING' },
];
