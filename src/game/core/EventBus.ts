import type { ArchiveUnlockSource } from '../archive/ArchiveTypes';
import type { AudioChannel, AudioRuntimeSnapshot, VoiceCueRequest } from '../audio/AudioTypes';
import type {
  CharacterEasing,
  CharacterEnterDirection,
  CharacterExitDirection,
  CharacterPresentationActionType,
  CustomPortraitCoords,
  ExpressionId,
} from '../character/CharacterTypes';
import type { ClueCategory } from '../exploration/ClueTypes';
import type {
  HotspotInteractionType,
  HotspotVisualState,
  SceneData,
  ShotData,
  TransitionType,
} from '../scene/SceneTypes';
import type {
  DialogueNode,
  EvaluatedChoice,
  PortraitSlotPosition,
  StoryNodeType,
} from '../story/StoryTypes';
import type { AutoSaveStatus, GameSettings, SaveData } from '../storage/StorageTypes';
import type { ResourceDescriptor } from '../../types';

export interface GameEventMap {
  // 核心与既有事件（兼容第01、02阶段）
  'engine:initialized': { timestamp: number; subsystemsReady: number };
  'chapter:entered': { chapterId: string };
  'scene:changed': { scene: SceneData; transition: TransitionType };
  'shot:changed': { shot: ShotData };
  'dialogue:updated': { node: DialogueNode | null };
  'choice:selected': { nodeId: string; choiceId: string };
  'hotspot:explored': { hotspotId: string; sceneId: string };
  'archive:unlocked': { archiveId: string };
  'audio:cue': { audioId: string; action: 'play' | 'stop' | 'fade_in' | 'fade_out' };
  'resource:statusChanged': { descriptor: ResourceDescriptor };
  'save:completed': { save: SaveData };
  'settings:updated': { settings: GameSettings };

  // 第03阶段统一标准剧情事件协议（第05阶段增量扩展人物演出参数）
  DIALOGUE_START: { nodeId: string; chapterId: string; speakerId: string | null; textLength: number };
  DIALOGUE_COMPLETE: { nodeId: string; chapterId: string; skipped: boolean };
  DIALOGUE_ADVANCE: { fromNodeId: string; toNodeId: string | null; source: 'manual' | 'auto' | 'choice' };
  CHOICE_PRESENTED: { nodeId: string; choices: EvaluatedChoice[] };
  CHOICE_SELECTED: { nodeId: string; choiceId: string; nextNodeId: string };
  STORY_NODE_ENTER: { nodeId: string; chapterId: string; nodeType: StoryNodeType; restored: boolean };
  STORY_NODE_EXIT: { nodeId: string; chapterId: string; nextNodeId: string | null };
  CHARACTER_SHOW: {
    characterId: string;
    expression?: ExpressionId;
    poseId?: string;
    position?: PortraitSlotPosition;
    customCoords?: CustomPortraitCoords;
    clothingId?: string;
    scale?: number;
    layer?: number;
    opacity?: number;
    speaking?: boolean;
    dimOthers?: boolean;
    enterDirection?: CharacterEnterDirection;
    durationMs?: number;
    delayMs?: number;
    easing?: CharacterEasing;
    waitForCompletion?: boolean;
    skippable?: boolean;
    linkedShotId?: string;
    allowDuringFirstPersonPov?: boolean;
  };
  CHARACTER_HIDE: {
    characterId: string;
    exitDirection?: CharacterExitDirection;
    durationMs?: number;
    delayMs?: number;
    waitForCompletion?: boolean;
    skippable?: boolean;
  };
  CHARACTER_EXPRESSION: {
    characterId: string;
    expression: ExpressionId;
    durationMs?: number;
    waitForCompletion?: boolean;
  };
  // 第05阶段人物姿态、移动、高亮、暗化、缩放、层级与演出完成标准事件
  CHARACTER_POSE: {
    characterId: string;
    poseId: string;
    durationMs?: number;
    waitForCompletion?: boolean;
  };
  CHARACTER_MOVE: {
    characterId: string;
    position: PortraitSlotPosition;
    customCoords?: CustomPortraitCoords;
    durationMs?: number;
    easing?: CharacterEasing;
    waitForCompletion?: boolean;
  };
  CHARACTER_FOCUS: {
    characterId: string;
    dimOthers?: boolean;
    durationMs?: number;
  };
  CHARACTER_DIM: {
    characterId: string;
    opacity?: number;
    durationMs?: number;
  };
  CHARACTER_RESTORE: {
    characterId?: string;
    durationMs?: number;
  };
  CHARACTER_SCALE: {
    characterId: string;
    scale: number;
    durationMs?: number;
    waitForCompletion?: boolean;
  };
  CHARACTER_LAYER: {
    characterId: string;
    layer: number;
  };
  CHARACTER_CLEAR_ALL: {
    fadeOut?: boolean;
    durationMs?: number;
    waitForCompletion?: boolean;
  };
  CHARACTER_PRESENTATION_COMPLETE: {
    characterId: string | null;
    action: CharacterPresentationActionType;
    interrupted: boolean;
  };
  SCENE_REQUEST: { sceneId: string; transition: TransitionType; waitForCompletion?: boolean };
  SHOT_REQUEST: { shotId: string; waitForCompletion?: boolean; instantCut?: boolean };
  HOTSPOT_ENABLE: { hotspotIds: string[] };
  HOTSPOT_DISABLE: { hotspotIds: string[] };
  HOTSPOT_SHOW: { hotspotIds: string[] };
  HOTSPOT_HIDE: { hotspotIds: string[] };
  AUDIO_PLAY: {
    audioId: string;
    channel?: AudioChannel;
    fadeInMs?: number;
    temporaryOverride?: boolean;
    volume?: number;
  };
  AUDIO_STOP: {
    channel: AudioChannel | 'all';
    audioId?: string;
    fadeOutMs?: number;
  };
  AUDIO_VOICE_PLAY: VoiceCueRequest;
  AUDIO_VOICE_STOP: { onlyIfInterruptible?: boolean };
  'audio:stateChanged': { audio: AudioRuntimeSnapshot };
  'autosave:statusChanged': {
    status: AutoSaveStatus;
    reason: string | null;
    at: number | null;
    error: string | null;
  };
  ARCHIVE_UNLOCK: { archiveId: string; source: ArchiveUnlockSource };
  CHAPTER_COMPLETE: { chapterId: string; nodeId: string };

  // 第04阶段场景、镜头、转场与热点完成反馈协议
  SCENE_LOADED: { sceneId: string; success: boolean; reusedCache: boolean; errorMessage?: string };
  SCENE_UNLOADED: { sceneId: string };
  SHOT_STARTED: { shotId: string; sceneId: string };
  SHOT_COMPLETED: { shotId: string; sceneId: string; interrupted: boolean };
  TRANSITION_STARTED: { type: TransitionType; durationMs: number };
  TRANSITION_COMPLETED: { type: TransitionType; skipped: boolean };
  HOTSPOT_HOVER: { hotspotId: string | null };
  HOTSPOT_TRIGGERED: { hotspotId: string; sceneId: string; interactionType: HotspotInteractionType };

  // 第06阶段场景交互、观察面板、线索发现与档案已读状态事件
  HOTSPOT_STATE_CHANGED: { hotspotId: string; sceneId: string; visualState: HotspotVisualState };
  OBSERVATION_OPENED: { hotspotId: string; objectName: string; sceneId: string };
  OBSERVATION_CLOSED: {
    hotspotId: string | null;
    reason: 'close_button' | 'esc' | 'scene_change' | 'skip' | 'engine';
  };
  CLUE_DISCOVERED: {
    clueId: string;
    title: string;
    category: ClueCategory;
    sourceHotspotId?: string | null;
  };
  CLUE_READ: { clueId: string };
  CLUE_DISCOVER_REQUEST: { clueId: string; source?: 'story' | 'choice' | 'dialogue' | 'hotspot' };
  ARCHIVE_READ: { archiveId: string };
  EXPLORATION_FEEDBACK: {
    kind: 'inspect' | 'clue' | 'archive' | 'dialogue' | 'interact' | 'locked';
    title: string;
    message: string;
    hotspotId?: string;
    archiveId?: string;
    clueId?: string;
  };
}

type EventHandler<T> = (payload: T) => void;

export class EventBus {
  private listeners = new Map<keyof GameEventMap, Set<EventHandler<unknown>>>();

  public on<K extends keyof GameEventMap>(event: K, handler: EventHandler<GameEventMap[K]>): () => void {
    let bucket = this.listeners.get(event);
    if (!bucket) {
      bucket = new Set();
      this.listeners.set(event, bucket);
    }
    const wrapped = handler as EventHandler<unknown>;
    // Set 天然保证同一 handler 不会对同一事件重复注册
    bucket.add(wrapped);

    return () => {
      bucket?.delete(wrapped);
      if (bucket && bucket.size === 0) {
        this.listeners.delete(event);
      }
    };
  }

  public emit<K extends keyof GameEventMap>(event: K, payload: GameEventMap[K]): void {
    const bucket = this.listeners.get(event);
    if (!bucket) return;
    for (const handler of Array.from(bucket)) {
      try {
        handler(payload);
      } catch (err) {
        // 单个订阅方异常不阻断其他系统接收事件
        console.error(`[EventBus] listener error on "${String(event)}":`, err);
      }
    }
  }

  public getListenerCount(event?: keyof GameEventMap): number {
    if (event) {
      return this.listeners.get(event)?.size ?? 0;
    }
    let total = 0;
    for (const bucket of this.listeners.values()) {
      total += bucket.size;
    }
    return total;
  }

  public clear(): void {
    this.listeners.clear();
  }
}
