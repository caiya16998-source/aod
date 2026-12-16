import type { PortraitSlotPosition } from '../story/StoryTypes';

/**
 * 第05阶段统一人物表情类型：
 * 覆盖 12 类通用叙事表情，同时兼容第01–04阶段既有表情 ID，确保旧剧情节点零破坏。
 */
export type CharacterExpression =
  | 'neutral'
  | 'happy'
  | 'sad'
  | 'angry'
  | 'surprised'
  | 'worried'
  | 'confused'
  | 'serious'
  | 'thoughtful'
  | 'tired'
  | 'fear'
  | 'smile'
  // 兼容第01–04阶段已有表情键
  | 'calm'
  | 'gentle'
  | 'curious'
  | 'excited'
  | 'melancholy'
  | 'focused';

/** 兼容第01–04阶段导出别名 */
export type ExpressionId = CharacterExpression;

export type PortraitAssetType =
  | 'default'
  | 'expression'
  | 'pose'
  | 'special'
  | 'avatar'
  | 'thumbnail'
  | 'layer';

export type PortraitImageFormat = 'webp' | 'png' | 'jpg' | 'svg';

export type CharacterAssetStatus = 'placeholder' | 'partial' | 'ready';

export type CharacterSilhouetteKind =
  | 'adult_male'
  | 'adult_female'
  | 'youth'
  | 'child'
  | 'saurian';

export type CharacterBrightnessState = 'highlighted' | 'normal' | 'dimmed';

export type CharacterMotionState = 'idle' | 'entering' | 'exiting' | 'moving' | 'fading';

export type CharacterEnterDirection = 'left' | 'right' | 'center' | 'fade';

export type CharacterExitDirection = 'left' | 'right' | 'fade';

export type CharacterEasing = 'linear' | 'easeOut' | 'easeInOut' | 'easeIn';

export type CharacterPresentationActionType =
  | 'show'
  | 'hide'
  | 'enter_left'
  | 'enter_right'
  | 'enter_center'
  | 'exit_left'
  | 'exit_right'
  | 'move_to'
  | 'change_expression'
  | 'change_pose'
  | 'focus'
  | 'dim'
  | 'restore'
  | 'fade_in'
  | 'fade_out'
  | 'set_scale'
  | 'set_layer'
  | 'clear_all';

export interface CustomPortraitCoords {
  /** 相对 16:9 舞台宽度的水平百分比（8 ~ 92） */
  xPercent: number;
  /** 可选垂直偏移像素（负值向上，正值向下） */
  yOffsetPx?: number;
}

export interface PortraitAssetEntry {
  assetId: string;
  characterId: string;
  expressionId: CharacterExpression;
  poseId: string;
  assetType: PortraitAssetType;
  src: string;
  format: PortraitImageFormat;
  width: number;
  height: number;
  hasAlpha: boolean;
  fallbackAssetId: string | null;
  /** 特殊阶段/年龄或剧情变体标识（如陆羽 age_5 / age_10） */
  stageVariant?: string;
  placeholderNote?: string;
}

export interface CharacterAnimationConfig {
  enterDurationMs: number;
  exitDurationMs: number;
  expressionFadeMs: number;
  moveDurationMs?: number;
  breathingEnabled: boolean;
}

export interface CharacterMetadata {
  silhouetteKind: CharacterSilhouetteKind;
  accentColor: string;
  ageStage?: string;
  speciesOrForm?: string;
  defaultAnchorY?: number;
  /** 宽幅/异形比例系数（如旺旺白垩纪恐龙人需要独立画幅比例） */
  frameWidthRatio?: number;
  isFirstPersonProtagonistInChapters?: string[];
  narrativeNotes?: string;
}

export interface CharacterData {
  characterId: string;
  name: string;
  alias?: string;
  /** 第05阶段统一角色描述（与 roleSummary 同步保留） */
  description: string;
  roleSummary: string;
  /** 统一角色立绘/表情/姿态/头像资源清单 */
  portraitManifest: PortraitAssetEntry[];
  /** 兼容第01–04阶段映射表 */
  portraitAssets: Record<string, string>;
  expressionAssets: Partial<Record<CharacterExpression, string>>;
  defaultExpression: CharacterExpression;
  defaultPose: string;
  defaultPosition: PortraitSlotPosition;
  defaultScale: number;
  availableExpressions: CharacterExpression[];
  availablePoses: string[];
  assetStatus: CharacterAssetStatus;
  metadata: CharacterMetadata;
  clothingId: string;
  position: PortraitSlotPosition;
  animationConfig: CharacterAnimationConfig;
  /** 原著身份边界说明（严禁混淆陆恒与陆默） */
  canonIdentityNote: string;
}

export type PortraitLoadStatus = 'idle' | 'loading' | 'loaded' | 'error' | 'placeholder';

export interface ActivePortraitState {
  characterId: string;
  name: string;
  clothingId: string;
  poseId: string;
  /** 剧情请求的原始表情 */
  expression: CharacterExpression;
  /** 经可用性校验与回退后的实际生效表情 */
  resolvedExpression: CharacterExpression;
  position: PortraitSlotPosition;
  customCoords?: CustomPortraitCoords;
  scale: number;
  layer: number;
  opacity: number;
  brightness: CharacterBrightnessState;
  visible: boolean;
  speaking: boolean;
  /** 兼容第01–04阶段资源 ID 字段 */
  assetResourceId: string;
  /** 第05阶段清单解析结果 */
  resolvedAssetId: string;
  resolvedSrc: string | null;
  /** 切换表情/加载图片期间保留上一张有效图片，防止闪烁与残影 */
  previousValidSrc: string | null;
  loadStatus: PortraitLoadStatus;
  isPlaceholder: boolean;
  fallbackApplied: boolean;
  fallbackReason?: string;
  motionState: CharacterMotionState;
  enterDirection?: CharacterEnterDirection;
  exitDirection?: CharacterExitDirection;
  transitionDurationMs: number;
  transitionEasing: CharacterEasing;
  /** 表情变化序号，仅触发立绘局部淡入淡出，绝不重置位置或缩放 */
  expressionNonce: number;
  silhouetteKind: CharacterSilhouetteKind;
  accentColor: string;
  ageStageLabel?: string;
  frameWidthRatio: number;
  breathingEnabled: boolean;
}

export interface CharacterPresentationCommand {
  action: CharacterPresentationActionType;
  characterId?: string;
  expression?: CharacterExpression;
  poseId?: string;
  clothingId?: string;
  position?: PortraitSlotPosition;
  customCoords?: CustomPortraitCoords;
  scale?: number;
  layer?: number;
  opacity?: number;
  dimOthers?: boolean;
  highlightSpeaker?: boolean;
  durationMs?: number;
  easing?: CharacterEasing;
  delayMs?: number;
  waitForCompletion?: boolean;
  skippable?: boolean;
  interruptible?: boolean;
  /** 人物演出可选协同镜头 ID */
  linkedShotId?: string;
  /** 显式允许在第一人称视口下显示（默认保护第六章陆默主观视角不被自身立绘遮挡） */
  allowDuringFirstPersonPov?: boolean;
}

export interface CharacterPresentationResult {
  action: CharacterPresentationActionType;
  characterId: string | null;
  completed: boolean;
  interrupted: boolean;
  skippedByPovGuard?: boolean;
  errorMessage?: string;
}

export interface PortraitAssetCacheStats {
  totalRequests: number;
  networkFetches: number;
  cacheHits: number;
  dedupedInFlightHits: number;
  loadedCount: number;
  failedCount: number;
  cachedAssetCount: number;
  activeRefCount: number;
}

export interface ResponsivePortraitLayout {
  viewportWidth: number;
  viewportHeight: number;
  breakpoint: 'mobile' | 'tablet' | 'desktop_hd' | 'desktop_fhd';
  stageScale: number;
  maxCardWidthPx: number;
  bottomClearancePx: number;
  slotPercents: {
    left: number;
    center: number;
    right: number;
  };
}
