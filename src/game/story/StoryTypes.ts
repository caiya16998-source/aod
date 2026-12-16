import type { AudioChannel } from '../audio/AudioTypes';
import type {
  CharacterEasing,
  CharacterEnterDirection,
  CharacterExitDirection,
  CustomPortraitCoords,
  ExpressionId,
} from '../character/CharacterTypes';
import type { TransitionType } from '../scene/SceneTypes';

export type ConditionOperator = 'eq' | 'neq' | 'has' | 'not_has' | 'gte' | 'lte';

export interface StoryCondition {
  type:
    | 'flag'
    | 'chapter_completed'
    | 'hotspot_explored'
    | 'choice_made'
    | 'archive_unlocked'
    | 'clue_discovered';
  key: string;
  operator?: ConditionOperator;
  value?: string | number | boolean;
}

export type PortraitSlotPosition = 'left' | 'center' | 'right' | 'custom' | 'offscreen';

export type StoryNodeType =
  | 'narration'
  | 'dialogue'
  | 'choice'
  | 'event'
  | 'sceneTransition'
  | 'chapterEnd';

/** 兼容第01/02阶段字段别名 */
export type NodePresentationKind = 'narration' | 'dialogue' | 'choice' | 'system_notice' | 'pov_shift';

export type StoryAction =
  | {
      type: 'character_show';
      characterId: string;
      expression?: ExpressionId;
      poseId?: string;
      position?: PortraitSlotPosition;
      customCoords?: CustomPortraitCoords;
      clothingId?: string;
      scale?: number;
      layer?: number;
      opacity?: number;
      enterDirection?: CharacterEnterDirection;
      durationMs?: number;
      delayMs?: number;
      easing?: CharacterEasing;
      waitForCompletion?: boolean;
      highlightSpeaker?: boolean;
      linkedShotId?: string;
    }
  | {
      type: 'character_hide';
      characterId: string;
      exitDirection?: CharacterExitDirection;
      durationMs?: number;
      delayMs?: number;
      waitForCompletion?: boolean;
    }
  | {
      type: 'character_expression';
      characterId: string;
      expression: ExpressionId;
      durationMs?: number;
      waitForCompletion?: boolean;
    }
  | {
      type: 'character_pose';
      characterId: string;
      poseId: string;
      durationMs?: number;
      waitForCompletion?: boolean;
    }
  | {
      type: 'character_move';
      characterId: string;
      position: PortraitSlotPosition;
      customCoords?: CustomPortraitCoords;
      durationMs?: number;
      easing?: CharacterEasing;
      waitForCompletion?: boolean;
    }
  | {
      type: 'character_focus';
      characterId: string;
      dimOthers?: boolean;
      durationMs?: number;
    }
  | {
      type: 'character_dim';
      characterId: string;
      opacity?: number;
      durationMs?: number;
    }
  | {
      type: 'character_restore';
      characterId?: string;
      durationMs?: number;
    }
  | {
      type: 'character_scale';
      characterId: string;
      scale: number;
      durationMs?: number;
      waitForCompletion?: boolean;
    }
  | {
      type: 'character_layer';
      characterId: string;
      layer: number;
    }
  | {
      type: 'character_clear_all';
      fadeOut?: boolean;
      durationMs?: number;
      waitForCompletion?: boolean;
    }
  | {
      type: 'scene_request';
      sceneId: string;
      transition?: TransitionType;
      waitForCompletion?: boolean;
    }
  | {
      type: 'shot_request';
      shotId: string;
      waitForCompletion?: boolean;
      instantCut?: boolean;
    }
  | {
      type: 'hotspot_enable';
      hotspotIds: string[];
    }
  | {
      type: 'hotspot_disable';
      hotspotIds: string[];
    }
  | {
      type: 'audio_play';
      audioId: string;
      channel?: AudioChannel;
      fadeInMs?: number;
      temporaryOverride?: boolean;
    }
  | {
      type: 'audio_stop';
      channel: AudioChannel | 'all';
      audioId?: string;
      fadeOutMs?: number;
    }
  | {
      type: 'archive_unlock';
      archiveId: string;
    }
  | {
      type: 'clue_discover';
      clueId: string;
    }
  | {
      type: 'hotspot_show';
      hotspotIds: string[];
    }
  | {
      type: 'hotspot_hide';
      hotspotIds: string[];
    }
  | {
      type: 'set_flag';
      key: string;
      value: string | number | boolean;
    }
  | {
      type: 'autosave';
      label?: string;
    }
  | {
      type: 'pause_autoplay';
      reason?: string;
    };

export interface StoryAudioEvent {
  audioId: string;
  action: 'play' | 'stop' | 'fade_in' | 'fade_out';
  channel?: AudioChannel;
  fadeMs?: number;
  temporaryOverride?: boolean;
  volume?: number;
}

export interface StoryVoiceCue {
  voiceId: string;
  characterId: string;
  audioId?: string;
  subtitleText?: string;
  interruptible?: boolean;
}

export interface ChoiceOption {
  choiceId: string;
  text: string;
  nextNodeId: string;
  conditions?: StoryCondition[];
  actions?: StoryAction[];
  /** 是否记入选择历史，默认为 true */
  recordChoice?: boolean;
  setFlags?: Record<string, string | number | boolean>;
  unlockArchiveIds?: string[];
  discoverClueIds?: string[];
  /** 不满足条件时是隐藏（默认 true）还是置灰显示 */
  hideWhenUnavailable?: boolean;
  disabledDisplayText?: string;
  /** 仅影响补充对话、信息获取与探索顺序，不得偏离原著主线结局 */
  canonImpactNote?: string;
}

export interface EvaluatedChoice {
  option: ChoiceOption;
  available: boolean;
  lockedReason?: string;
}

export interface DialogueNode {
  nodeId: string;
  chapterId: string;
  sceneId: string;
  /** 统一第03阶段节点类型（未指定时由引擎根据 speakerId/choices 自动推断） */
  nodeType?: StoryNodeType;
  kind?: NodePresentationKind;
  speakerId: string | null;
  speakerName: string;
  text: string;
  expression: string;
  /** 第05阶段可选姿态/年龄阶段 ID */
  poseId?: string;
  portraitPosition: PortraitSlotPosition;
  customPortraitCoords?: CustomPortraitCoords;
  /** 是否高亮当前讲话人物（默认 speakerId 非空时为 true） */
  highlightSpeaker?: boolean;
  /** 离开该节点时是否将讲话人物恢复为默认表情（由剧情数据决定） */
  resetExpressionOnExit?: boolean;
  nextNodeId: string | null;
  choices: ChoiceOption[];
  conditions: StoryCondition[];
  actions?: StoryAction[];
  shotId?: string;
  audioEvents?: StoryAudioEvent[];
  audioCueIds?: string[];
  /** 可选人物语音预留字段（严格绑定 characterId；缺文件静默降级，读档恢复绝不回放） */
  voice?: StoryVoiceCue;
  unlockArchiveIds: string[];
  discoverClueIds?: string[];
  /** 特殊确认事件时自动播放暂停 */
  requiresConfirmation?: boolean;
  /** 进入本节点时是否等待关联场景加载完成后再解锁剧情推进 */
  waitForScene?: boolean;
  /** 进入本节点时是否等待关联镜头演出完成后再解锁剧情推进 */
  waitForShot?: boolean;
  /** 进入本节点时是否等待人物演出完成后再解锁剧情推进 */
  waitForCharacter?: boolean;
  /** 重要剧情节点可触发自动存档（仅在节点进入后触发，绝不在逐字中写入） */
  autoSaveCheckpoint?: boolean;
  /** 明确区分引擎测试节点与正式原著剧情节点 */
  isEngineTest?: boolean;
  /** 明确区分第04阶段 SCENE_TEST 场景联动测试节点 */
  isSceneTest?: boolean;
  /** 明确区分第05阶段 CHARACTER_TEST 人物演出测试节点 */
  isCharacterTest?: boolean;
  /** 明确区分第06阶段 INTERACTION_TEST 场景交互与档案测试节点 */
  isInteractionTest?: boolean;
  /** 明确区分第07阶段 SYSTEM_TEST 存档与音频测试节点 */
  isSystemTest?: boolean;
}

export type StoryNode = DialogueNode;

export type DialoguePlaybackState = 'idle' | 'typing' | 'completed' | 'paused';

export interface DialogueHistoryEntry {
  sequence: number;
  chapterNumber: number;
  nodeId: string;
  nodeType: StoryNodeType;
  chapterId: string;
  sceneId: string;
  speakerId: string | null;
  speakerName: string;
  text: string;
  timestamp: number;
}

export interface StoryValidationReport {
  valid: boolean;
  totalNodes: number;
  duplicateNodeIds: string[];
  brokenNextLinks: Array<{ nodeId: string; missingTargetId: string }>;
  brokenChoiceLinks: Array<{ nodeId: string; choiceId: string; missingTargetId: string }>;
  unknownSpeakerIds: Array<{ nodeId: string; speakerId: string }>;
}

export interface ChapterUnlockCondition {
  type: 'always' | 'previous_chapter' | 'flag';
  requiredChapterId?: string;
  requiredFlag?: string;
}

export type ChapterStatus = 'registered' | 'in_production' | 'playable';

export interface ChapterData {
  chapterId: string;
  chapterNumber: number;
  title: string;
  description: string;
  firstSceneId: string;
  storyNodes: string[];
  sceneIds: string[];
  characterIds: string[];
  archiveIds: string[];
  unlockConditions: ChapterUnlockCondition[];
  /** 原著叙事视角说明（例如第六章保持陆默第一人称视角） */
  povCharacterId: string;
  povMode: 'third_person_limited' | 'first_person' | 'multi_perspective';
  canonAnchor: string;
  developmentStatus: ChapterStatus;
}
