import type { StoryCondition } from '../story/StoryTypes';

export interface Vector3Tuple {
  x: number;
  y: number;
  z: number;
}

/**
 * 第04阶段电影化镜头类型（完整兼容第01–03阶段 close / closeup / pov 别名）。
 */
export type ShotType =
  | 'establishing'
  | 'wide'
  | 'medium'
  | 'close'
  | 'closeUp'
  | 'closeup'
  | 'extremeCloseUp'
  | 'overShoulder'
  | 'pointOfView'
  | 'pov'
  | 'detail';

export type CameraMotionType =
  | 'static'
  | 'push_in'
  | 'pull_out'
  | 'pan_left'
  | 'pan_right'
  | 'truck_left'
  | 'truck_right'
  | 'pedestal_up'
  | 'pedestal_down'
  | 'orbit_slow'
  | 'orbit'
  | 'smooth_turn'
  | 'focus_shift'
  | 'handheld_subtle'
  | 'ascend';

export type CameraEasingType =
  | 'linear'
  | 'easeInOutQuad'
  | 'easeOutCubic'
  | 'easeInCubic'
  | 'easeInOutCubic';

export type TransitionType =
  | 'cut'
  | 'fade_in'
  | 'fade_out'
  | 'fade_black'
  | 'crossfade'
  | 'hologram_dissolve'
  | 'water_veil';

export interface CameraPreset {
  position: Vector3Tuple;
  target: Vector3Tuple;
  fov: number;
}

export interface ShotMovementConfig {
  type: CameraMotionType;
  amplitude?: number;
  speed?: number;
  endPosition?: Vector3Tuple;
  endTarget?: Vector3Tuple;
}

export interface FirstPersonCameraConfig {
  eyePosition: Vector3Tuple;
  yawDeg: number;
  pitchDeg: number;
  maxYawDeg?: number;
  maxPitchDeg?: number;
  allowLookControl?: boolean;
}

export interface ShotCharacterAction {
  characterId: string;
  action: 'enter' | 'exit' | 'expression' | 'move';
  expression?: string;
  position?: 'left' | 'center' | 'right';
}

export interface ShotAudioEvent {
  audioId: string;
  action: 'play' | 'stop' | 'fade_in' | 'fade_out';
  delayMs?: number;
}

export interface ShotData {
  shotId: string;
  sceneId: string;
  shotType: ShotType;
  label?: string;
  cameraPosition: Vector3Tuple;
  cameraTarget: Vector3Tuple;
  /** 第04阶段标准别名，若提供则优先同步至 cameraTarget */
  lookAtTarget?: Vector3Tuple;
  fov?: number;
  /** 第04阶段标准别名，若提供则优先同步至 fov */
  fieldOfView?: number;
  duration: number;
  easing?: CameraEasingType;
  cameraMotion: CameraMotionType;
  movement?: ShotMovementConfig;
  focusTarget?: Vector3Tuple;
  startPosition?: Vector3Tuple;
  startTarget?: Vector3Tuple;
  /** 显式配置为 true 时允许瞬切，默认 false 保证平滑过渡 */
  instantCut?: boolean;
  firstPerson?: FirstPersonCameraConfig;
  characterActions: ShotCharacterAction[];
  dialogueNodeId: string | null;
  hotspotIds: string[];
  audioEvents: ShotAudioEvent[];
  transitionType: TransitionType;
  transition?: TransitionType;
  nextShotId?: string | null;
  isSceneTest?: boolean;
}

export type ShotDefinition = ShotData;

export interface ScenePointLightConfig {
  id: string;
  color: number;
  intensity: number;
  distance: number;
  position: Vector3Tuple;
}

export interface SceneSpotLightConfig {
  id: string;
  color: number;
  intensity: number;
  distance: number;
  angle: number;
  penumbra?: number;
  position: Vector3Tuple;
  target: Vector3Tuple;
}

export interface SceneLightingConfig {
  ambientColor?: number;
  ambientIntensity?: number;
  hemisphereSky?: number;
  hemisphereGround?: number;
  hemisphereIntensity?: number;
  keyColor?: number;
  keyIntensity?: number;
  keyPosition?: Vector3Tuple;
  rimColor?: number;
  rimIntensity?: number;
  rimPosition?: Vector3Tuple;
  pointLights?: ScenePointLightConfig[];
  spotLights?: SceneSpotLightConfig[];
}

export interface SceneEnvironmentConfig {
  backgroundColor?: number;
  fogType?: 'none' | 'linear' | 'exp2';
  fogColor?: number;
  fogDensity?: number;
  fogNear?: number;
  fogFar?: number;
  starfieldCount?: number;
  floorStyle?: 'grid_platform' | 'minimal_room' | 'open_space' | 'none';
  useEnvironmentReflection?: boolean;
}

export type SceneObjectKind =
  | 'composite_beacon'
  | 'room_shell'
  | 'pedestal'
  | 'holo_pillar'
  | 'primitive_box'
  | 'primitive_cylinder'
  | 'primitive_torus'
  | 'glb_placeholder';

export interface SceneObjectDescriptor {
  objectId: string;
  kind: SceneObjectKind;
  label?: string;
  position: Vector3Tuple;
  rotation?: Vector3Tuple;
  scale?: Vector3Tuple;
  color?: number;
  accentColor?: number;
  metalness?: number;
  roughness?: number;
  emissive?: number;
  emissiveIntensity?: number;
  resourceId?: string;
  placeholderNote?: string;
}

export interface SceneData {
  sceneId: string;
  chapterId: string;
  sceneName: string;
  description?: string;
  environmentTag: 'hospital' | 'home' | 'city' | 'riverbed' | 'ark_interior' | 'museum' | 'pacific' | 'deep_space';
  backgroundType?: 'solid' | 'starfield' | 'abyss' | 'studio';
  backgroundAsset: string;
  scene3DAsset: string;
  imagePath?: string;
  initialCamera: CameraPreset;
  camera?: CameraPreset;
  cameraSequence: string[];
  defaultShotId?: string;
  hotspotIds: string[];
  hotspots?: string[];
  musicId: string | null;
  ambientAudioId: string | null;
  entryNodeId: string;
  exitNodeId: string | null;
  lightingMood?: 'cold_clinical' | 'warm_home' | 'abyss_blue' | 'hologram_sun' | 'surgical_white' | 'pacific_sun' | 'starlight';
  environment?: SceneEnvironmentConfig;
  lighting?: SceneLightingConfig;
  objects?: SceneObjectDescriptor[];
  transition?: TransitionType;
  resourceDependencies?: string[];
  /** 重复进入同一场景的资源策略：rebuild 立即释放并重建，reuse 缓存复用 */
  cachePolicy?: 'rebuild' | 'reuse';
  isSceneTest?: boolean;
}

export type SceneDefinition = SceneData;

export type HotspotType = 'object' | 'area' | 'story';

/**
 * 统一场景交互语义（保留第01–05阶段现有值，同时原生支持第06阶段 6 类语义）：
 * - inspect: 观察物体/区域并打开观察信息面板
 * - dialogue / trigger_dialogue: 对话触发热点
 * - investigate: 调查热点（获取信息、线索与关联档案）
 * - interact / open_hologram / focus_camera: 设备/环境交互、全息面板或镜头动作
 * - archive / unlock_archive: 档案解锁/直达档案详情
 * - trigger: 通知 StoryEngine 触发指定剧情节点或事件
 */
export type HotspotInteractionType =
  | 'inspect'
  | 'dialogue'
  | 'investigate'
  | 'interact'
  | 'archive'
  | 'trigger'
  | 'focus_camera'
  | 'trigger_dialogue'
  | 'open_hologram'
  | 'unlock_archive';

export type HotspotVisualState =
  | 'uninteracted'
  | 'hovered'
  | 'interactive'
  | 'condition_unmet'
  | 'completed'
  | 'discovered'
  | 'priority';

export type HotspotIconType = 'eye' | 'message' | 'search' | 'cpu' | 'book' | 'zap' | 'target';

export interface HotspotObservationDetail {
  objectName: string;
  shortDescription: string;
  detailedText: string;
  canonSource: 'novel' | 'original_supplement';
  canonChapterRef?: string;
  imageAssetId?: string | null;
  imageCaption?: string;
  relatedCharacterIds?: string[];
  relatedTechLabels?: string[];
  relatedArchiveIds?: string[];
  relatedClueIds?: string[];
  focusShotId?: string;
  cameraFocusOffset?: {
    distanceScale?: number;
    elevationOffset?: number;
    fovDelta?: number;
    durationSec?: number;
  };
}

export interface HotspotInteractionResult {
  feedbackText?: string;
  unlockArchiveIds?: string[];
  discoverClueIds?: string[];
  setFlags?: Record<string, string | number | boolean>;
  focusShotId?: string | null;
  storyNodeId?: string | null;
  hologramPanel?: 'diting' | 'probe' | null;
  archiveEntryId?: string | null;
  markCompleted?: boolean;
}

export interface HotspotData {
  hotspotId: string;
  sceneId: string;
  hotspotType: HotspotType;
  /** 第06阶段统一交互类型别名（若未显式设置则回退至 interactionType） */
  type?: HotspotInteractionType;
  targetId?: string | null;
  /** 3D 世界坐标与 2D 屏幕归一化坐标占位（0~1） */
  position: {
    world: Vector3Tuple;
    screenFallback: { x: number; y: number };
  };
  size?: Vector3Tuple;
  colliderRadius?: number;
  displayName: string;
  /** 第04阶段标准别名 */
  name?: string;
  /** 第06阶段标准标题别名 */
  title?: string;
  description: string;
  promptText?: string;
  icon?: HotspotIconType;
  visible?: boolean;
  enabled?: boolean;
  /** 静默禁用标记（兼容第06阶段字段规范） */
  disabled?: boolean;
  /** 一次性事件防重标记 */
  once?: boolean;
  /** 第06阶段一次性别名 */
  oneTime?: boolean;
  interactionType: HotspotInteractionType;
  triggerNodeId: string | null;
  /** 第04阶段标准别名 */
  storyNodeId?: string | null;
  hologramPanel?: 'diting' | 'probe' | null;
  /** 显示隐藏条件（不满足时热点不显示，例如分支选择隐藏/显现） */
  visibilityCondition?: StoryCondition | null;
  visibilityConditions?: StoryCondition[];
  /** 可交互解锁条件（不满足时显示为条件不足态并拒绝触发） */
  unlockCondition: StoryCondition | null;
  interactionCondition?: StoryCondition | null;
  conditions?: StoryCondition[];
  exploredFlag: string;
  priority?: number;
  isPriorityTarget?: boolean;
  focusCameraPreset?: CameraPreset;
  focusShotId?: string;
  unlockArchiveId?: string;
  /** 第06阶段档案条目入口别名 */
  archiveEntryId?: string | null;
  unlockClueId?: string | null;
  unlockClueIds?: string[];
  setFlags?: Record<string, string | number | boolean>;
  interactionResult?: HotspotInteractionResult;
  observationDetail?: HotspotObservationDetail;
  isSceneTest?: boolean;
  isInteractionTest?: boolean;
}

export interface EvaluatedHotspot {
  hotspot: HotspotData;
  visible: boolean;
  enabled: boolean;
  conditionMet: boolean;
  explored: boolean;
  discovered: boolean;
  completed: boolean;
  triggeredOnce: boolean;
  hovered: boolean;
  semanticType: HotspotInteractionType;
  visualState: HotspotVisualState;
  isPriorityTarget: boolean;
  priority: number;
  effectiveTitle: string;
  screenPosition: { x: number; y: number };
  disabledReason?: string;
}

export interface CameraFirstPersonState {
  active: boolean;
  eyePosition: Vector3Tuple;
  yawDeg: number;
  pitchDeg: number;
  maxYawDeg: number;
  maxPitchDeg: number;
  allowLookControl: boolean;
}
