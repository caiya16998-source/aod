import type { StoryCondition } from '../story/StoryTypes';

/** 第07阶段统一 5 通道（兼容第01-06阶段 'story' 别名） */
export type AudioChannel = 'bgm' | 'ambient' | 'sfx' | 'voice' | 'ui';
export type AudioCategory = AudioChannel;
export type AudioTrackType = AudioChannel | 'story';

export type AudioPreloadPolicy = 'boot' | 'chapter' | 'scene' | 'on_demand';

export type BgmPlaybackState =
  | 'stopped'
  | 'loading'
  | 'playing'
  | 'paused'
  | 'fading_in'
  | 'fading_out'
  | 'blocked'
  | 'error';

export type AudioAssetLoadStatus = 'unloaded' | 'loading' | 'loaded' | 'missing' | 'error';

export interface AudioTrackData {
  audioId: string;
  audioType: AudioTrackType;
  /** 统一 5 通道分类（若未显式提供，由 audioType 自动映射：'story' -> 'sfx'） */
  category?: AudioCategory;
  assetPath: string;
  /** 标准资源路径别名 */
  src?: string;
  resourceId: string;
  volume: number;
  loop: boolean;
  fadeIn: number;
  fadeOut: number;
  triggerCondition: StoryCondition | null;
  preload?: AudioPreloadPolicy;
  duration?: number;
  priority?: number;
  maxConcurrent?: number;
  dedupeMs?: number;
  sceneId?: string;
  chapterId?: string;
  /** 仅用于人物语音接口隔离（严禁混用 CH_LUHENG 与 CH_LUMO） */
  characterId?: string;
  description?: string;
}

export interface AudioChannelVolumes {
  master: number;
  bgm: number;
  ambient: number;
  sfx: number;
  ui: number;
  voice: number;
  /** 兼容第01-06阶段调用方 */
  story: number;
}

export interface AudioChannelSettings {
  masterVolume: number;
  bgmVolume: number;
  ambientVolume: number;
  sfxVolume: number;
  voiceVolume: number;
  uiVolume: number;
  muted: boolean;
  bgmEnabled: boolean;
  ambientEnabled: boolean;
  sfxEnabled: boolean;
  voiceEnabled: boolean;
  uiEnabled: boolean;
}

export interface VoiceCueRequest {
  voiceId: string;
  characterId: string;
  audioId?: string;
  nodeId?: string;
  subtitleText?: string;
  interruptible?: boolean;
  volume?: number;
}

export interface VoicePlaybackState {
  active: boolean;
  voiceId: string | null;
  characterId: string | null;
  audioId: string | null;
  nodeId: string | null;
  interruptible: boolean;
  status: 'idle' | 'playing' | 'missing_degraded' | 'blocked';
}

export interface AudioCacheStats {
  totalRequests: number;
  networkFetches: number;
  cacheHits: number;
  dedupedInFlightHits: number;
  loadedCount: number;
  missingCount: number;
  failedCount: number;
  cachedAssetCount: number;
  activeRefCount: number;
  missingAssetIds: string[];
}

export interface AudioRuntimeSnapshot {
  initialized: boolean;
  contextState: 'uninitialized' | 'running' | 'suspended' | 'closed' | 'interrupted' | 'headless';
  autoplayBlocked: boolean;
  userUnlocked: boolean;
  bgmState: BgmPlaybackState;
  currentBgmId: string | null;
  previousBgmId: string | null;
  currentAmbientId: string | null;
  pendingBlockedBgmId: string | null;
  pendingBlockedAmbientId: string | null;
  activeSfxIds: string[];
  voiceState: VoicePlaybackState;
  volumes: AudioChannelVolumes;
  channelEnabled: Record<AudioChannel, boolean>;
  muted: boolean;
  cacheStats: AudioCacheStats;
}

export function resolveAudioCategory(track: Pick<AudioTrackData, 'category' | 'audioType'>): AudioCategory {
  if (track.category) return track.category;
  if (track.audioType === 'story') return 'sfx';
  return track.audioType;
}
