import type { StoryCondition } from '../story/StoryTypes';

export type AudioTrackType = 'bgm' | 'ambient' | 'sfx' | 'story';

export interface AudioTrackData {
  audioId: string;
  audioType: AudioTrackType;
  assetPath: string;
  resourceId: string;
  volume: number;
  loop: boolean;
  fadeIn: number;
  fadeOut: number;
  triggerCondition: StoryCondition | null;
  description?: string;
}

export interface AudioChannelVolumes {
  master: number;
  bgm: number;
  ambient: number;
  sfx: number;
  story: number;
}
