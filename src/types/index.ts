export type ResourceCategory =
  | 'scene3d'
  | 'background'
  | 'portrait'
  | 'prop'
  | 'audio_bgm'
  | 'audio_ambient'
  | 'audio_sfx'
  | 'audio_voice'
  | 'audio_ui'
  | 'effect'
  | 'ui';

export type ResourceLoadStatus = 'unloaded' | 'loading' | 'loaded' | 'missing' | 'error';

export interface ResourceDescriptor {
  resourceId: string;
  category: ResourceCategory;
  logicalName: string;
  expectedPath: string;
  chapterScope: string[];
  required: boolean;
  status: ResourceLoadStatus;
  placeholderLabel: string;
  placeholderAccent?: string;
  lastError?: string;
}

export interface ResourceSummary {
  total: number;
  loaded: number;
  missing: number;
  error: number;
  unloaded: number;
}

export * from '../game/story/StoryTypes';
export * from '../game/scene/SceneTypes';
export * from '../game/character/CharacterTypes';
export * from '../game/audio/AudioTypes';
export * from '../game/archive/ArchiveTypes';
export * from '../game/storage/StorageTypes';
