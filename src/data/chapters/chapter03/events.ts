import type { StoryAction } from '../../../game/story/StoryTypes';
import { CHAPTER03_SHOT_IDS } from './scenes';

export const CH03_ACTIONS_OPENING: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: false },
  { type: 'shot_request', shotId: CHAPTER03_SHOT_IDS.riverbedWide },
  { type: 'audio_play', audioId: 'BGM_CH03' },
  { type: 'character_show', characterId: 'CH_LUHENG', expression: 'serious', poseId: 'chanyi_default', position: 'left' },
];

export const CH03_ACTIONS_XIRANG_DISCOVER: StoryAction[] = [
  { type: 'clue_discover', clueId: 'CLUE_CH03_XIRANG_IMMUNITY' },
  { type: 'archive_unlock', archiveId: 'ARC_TECH_XIRANG' },
];

export const CH03_ACTIONS_ENTER_HOLO_HOME: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: true, durationMs: 220 },
  { type: 'shot_request', shotId: CHAPTER03_SHOT_IDS.holoHome },
  { type: 'audio_play', audioId: 'SFX_HOLOGRAM' },
  { type: 'hotspot_enable', hotspotIds: ['HS_CH03_PROBE_MAP'] },
];

export const CH03_ACTIONS_PROBE_UNLOCK: StoryAction[] = [
  { type: 'shot_request', shotId: CHAPTER03_SHOT_IDS.probeNetwork },
  { type: 'audio_play', audioId: 'SFX_HOLOGRAM' },
  { type: 'hotspot_enable', hotspotIds: ['HS_CH03_PROBE_MAP'] },
  { type: 'clue_discover', clueId: 'CLUE_CH03_PROBE_BLINDSPOT' },
  { type: 'archive_unlock', archiveId: 'ARC_TECH_PROBE' },
];

export const CH03_ACTIONS_ENTER_MOTHERSHIP: StoryAction[] = [
  { type: 'character_clear_all', fadeOut: true, durationMs: 220 },
  { type: 'shot_request', shotId: CHAPTER03_SHOT_IDS.mothershipHolo },
  { type: 'audio_play', audioId: 'SFX_HOLOGRAM' },
  { type: 'archive_unlock', archiveId: 'ARC_TECH_MOTHERSHIP' },
];
