import { memo, useEffect, useMemo, useRef, useState } from 'react';
import type { GameEngine } from '../../game/core/GameEngine';
import type {
  ActivePortraitState,
  CharacterEasing,
  CharacterSilhouetteKind,
  ResponsivePortraitLayout,
} from '../../game/character/CharacterTypes';
import { computeResponsivePortraitLayout } from '../../game/character/PortraitManager';

interface CharacterPortraitLayerProps {
  engine: GameEngine;
  portraits: ActivePortraitState[];
  reducedMotion?: boolean;
}

const EASING_CSS: Record<CharacterEasing, string> = {
  linear: 'linear',
  easeOut: 'cubic-bezier(0.16, 1, 0.3, 1)',
  easeInOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
  easeIn: 'cubic-bezier(0.4, 0, 1, 1)',
};

const EXPRESSION_LABELS: Record<string, string> = {
  neutral: '平静',
  calm: '沉静',
  happy: '欣喜',
  smile: '微笑',
  gentle: '温和',
  sad: '低落',
  melancholy: '怅然',
  angry: '怒意',
  surprised: '愕然',
  worried: '忧虑',
  confused: '困惑',
  serious: '严肃',
  focused: '专注',
  thoughtful: '沉思',
  tired: '疲惫',
  fear: '戒备',
  curious: '好奇',
  excited: '振奋',
};

function PortraitSilhouetteSvg({
  kind,
  accentColor,
}: {
  kind: CharacterSilhouetteKind;
  accentColor: string;
}) {
  if (kind === 'saurian') {
    // 旺旺（CH_WANGWANG）：独立非人类白垩纪恐龙人剪影占位
    return (
      <svg
        viewBox="0 0 180 180"
        className="h-28 w-36 sm:h-36 sm:w-44"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M42 162 C44 128 54 102 68 88 C62 72 64 52 78 40 C92 28 118 30 138 40 C148 45 154 54 146 62 C136 70 120 68 108 72 C122 86 132 114 136 162 Z"
          fill="rgba(16, 26, 38, 0.85)"
          stroke={accentColor}
          strokeWidth="1.5"
          strokeOpacity="0.72"
        />
        <path
          d="M62 46 L52 38 M72 38 L66 28 M86 32 L84 22"
          stroke={accentColor}
          strokeWidth="1.4"
          strokeOpacity="0.65"
        />
        <circle cx="116" cy="48" r="3" fill={accentColor} fillOpacity="0.9" />
        <line
          x1="24"
          y1="162"
          x2="156"
          y2="162"
          stroke={accentColor}
          strokeWidth="1"
          strokeOpacity="0.35"
        />
      </svg>
    );
  }

  if (kind === 'child') {
    // 陆羽（CH_LUYU）：儿童比例轮廓占位
    return (
      <svg
        viewBox="0 0 140 180"
        className="h-24 w-20 sm:h-32 sm:w-28"
        fill="none"
        aria-hidden="true"
      >
        <circle
          cx="70"
          cy="66"
          r="20"
          fill="rgba(16, 26, 38, 0.85)"
          stroke={accentColor}
          strokeWidth="1.4"
          strokeOpacity="0.72"
        />
        <path
          d="M38 164 C40 124 48 102 70 102 C92 102 100 124 102 164 Z"
          fill="rgba(16, 26, 38, 0.85)"
          stroke={accentColor}
          strokeWidth="1.4"
          strokeOpacity="0.72"
        />
        <line
          x1="22"
          y1="164"
          x2="118"
          y2="164"
          stroke={accentColor}
          strokeWidth="1"
          strokeOpacity="0.35"
        />
      </svg>
    );
  }

  if (kind === 'adult_female') {
    // 沈慧 / 念舟：柔和肩线成人女性剪影占位
    return (
      <svg
        viewBox="0 0 140 180"
        className="h-28 w-24 sm:h-36 sm:w-32"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M52 54 C52 38 60 28 70 28 C80 28 88 38 88 54 C90 66 86 78 82 84 L58 84 C54 78 50 66 52 54 Z"
          fill="rgba(16, 26, 38, 0.85)"
          stroke={accentColor}
          strokeWidth="1.4"
          strokeOpacity="0.72"
        />
        <path
          d="M34 166 C38 118 48 96 70 96 C92 96 102 118 106 166 Z"
          fill="rgba(16, 26, 38, 0.85)"
          stroke={accentColor}
          strokeWidth="1.4"
          strokeOpacity="0.72"
        />
        <line
          x1="20"
          y1="166"
          x2="120"
          y2="166"
          stroke={accentColor}
          strokeWidth="1"
          strokeOpacity="0.35"
        />
      </svg>
    );
  }

  if (kind === 'youth') {
    // 陆浩：少年轮廓占位
    return (
      <svg
        viewBox="0 0 140 180"
        className="h-28 w-24 sm:h-36 sm:w-32"
        fill="none"
        aria-hidden="true"
      >
        <circle
          cx="70"
          cy="52"
          r="19"
          fill="rgba(16, 26, 38, 0.85)"
          stroke={accentColor}
          strokeWidth="1.4"
          strokeOpacity="0.72"
        />
        <path
          d="M34 166 C38 114 48 92 70 92 C92 92 102 114 106 166 Z"
          fill="rgba(16, 26, 38, 0.85)"
          stroke={accentColor}
          strokeWidth="1.4"
          strokeOpacity="0.72"
        />
        <line
          x1="20"
          y1="166"
          x2="120"
          y2="166"
          stroke={accentColor}
          strokeWidth="1"
          strokeOpacity="0.35"
        />
      </svg>
    );
  }

  // adult_male（陆恒 / 陆默独立占位轮廓）
  return (
    <svg
      viewBox="0 0 140 180"
      className="h-28 w-24 sm:h-36 sm:w-32"
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="70"
        cy="48"
        r="20"
        fill="rgba(16, 26, 38, 0.85)"
        stroke={accentColor}
        strokeWidth="1.4"
        strokeOpacity="0.72"
      />
      <path
        d="M26 166 C30 110 44 88 70 88 C96 88 110 110 114 166 Z"
        fill="rgba(16, 26, 38, 0.85)"
        stroke={accentColor}
        strokeWidth="1.4"
        strokeOpacity="0.72"
      />
      <line
        x1="16"
        y1="166"
        x2="124"
        y2="166"
        stroke={accentColor}
        strokeWidth="1"
        strokeOpacity="0.35"
      />
    </svg>
  );
}

interface PortraitSlotCardProps {
  slot: ActivePortraitState;
  layout: ResponsivePortraitLayout;
  reducedMotion: boolean;
  manifestSummary: string;
}

const PortraitSlotCard = memo(function PortraitSlotCard({
  slot,
  layout,
  reducedMotion,
  manifestSummary,
}: PortraitSlotCardProps) {
  const xPercent = useMemo(() => {
    if (slot.position === 'custom' && slot.customCoords) {
      return Math.max(8, Math.min(92, slot.customCoords.xPercent));
    }
    if (slot.position === 'left') return layout.slotPercents.left;
    if (slot.position === 'right') return layout.slotPercents.right;
    return layout.slotPercents.center;
  }, [layout.slotPercents, slot.customCoords, slot.position]);

  const yOffsetPx = slot.customCoords?.yOffsetPx ?? 0;

  // 退场/入场轻微水平或垂直位移（纯 compositor transform，不触发 layout 重排）
  let motionOffsetX = 0;
  let motionOffsetY = 0;
  if (!reducedMotion && slot.motionState === 'exiting') {
    if (slot.exitDirection === 'left') motionOffsetX = -68;
    else if (slot.exitDirection === 'right') motionOffsetX = 68;
    else motionOffsetY = 10;
  }

  const maxStageHeightPx = Math.max(220, Math.floor(layout.viewportHeight * 0.95));
  const preferredHeightPx = Math.round(layout.maxCardWidthPx * 1.5 * layout.stageScale);
  const baseCardHeightPx = Math.min(maxStageHeightPx, preferredHeightPx);
  const cardWidthPx = Math.round((baseCardHeightPx / 1.5) * slot.frameWidthRatio);
  const effectiveScale = Math.max(0.55, Math.min(1.45, slot.scale));

  const filterCss =
    slot.brightness === 'highlighted'
      ? 'brightness(1.06)'
      : slot.brightness === 'dimmed'
        ? 'brightness(0.62) saturate(0.82)'
        : 'brightness(0.94)';

  const transitionMs = reducedMotion ? 0 : Math.max(0, slot.transitionDurationMs);
  const easingCss = EASING_CSS[slot.transitionEasing] ?? EASING_CSS.easeOut;

  const [failedImgSrc, setFailedImgSrc] = useState<string | null>(null);
  const rawImgSrc =
    slot.resolvedSrc ?? (slot.loadStatus === 'loading' ? slot.previousValidSrc : null);
  const displayImgSrc = rawImgSrc && rawImgSrc !== failedImgSrc ? rawImgSrc : null;
  const shouldBreathe =
    !reducedMotion &&
    slot.breathingEnabled &&
    slot.motionState === 'idle' &&
    slot.visible &&
    slot.opacity > 0.2;

  const expressionLabel = EXPRESSION_LABELS[slot.resolvedExpression] ?? slot.resolvedExpression;

  return (
    <div
      data-character-id={slot.characterId}
      data-position={slot.position}
      data-expression={slot.resolvedExpression}
      data-pose={slot.poseId}
      data-motion={slot.motionState}
      data-brightness={slot.brightness}
      className="pointer-events-none absolute bottom-0 origin-bottom"
      style={{
        left: `${xPercent}%`,
        width: `${cardWidthPx}px`,
        zIndex: slot.layer,
        opacity: slot.opacity,
        filter: filterCss,
        transform: `translate3d(calc(-50% + ${motionOffsetX}px), ${yOffsetPx + motionOffsetY}px, 0) scale(${effectiveScale})`,
        transition:
          transitionMs > 0
            ? `left ${transitionMs}ms ${easingCss}, transform ${transitionMs}ms ${easingCss}, opacity ${transitionMs}ms ${easingCss}, filter 200ms ${EASING_CSS.easeOut}`
            : 'none',
      }}
    >
      <div className={shouldBreathe ? 'ark-portrait-breathe' : undefined}>
        {displayImgSrc ? (
          <div className="relative flex flex-col items-center">
            <img
              key={`${slot.characterId}-${slot.expressionNonce}`}
              src={displayImgSrc}
              alt={`${slot.name}（${expressionLabel}）`}
              referrerPolicy="no-referrer"
              draggable={false}
              onError={() => setFailedImgSrc(displayImgSrc)}
              style={{ height: `${baseCardHeightPx}px` }}
              className="ark-portrait-expression-fade block w-full object-contain object-bottom select-none"
            />
            {slot.speaking && (
              <div
                className="absolute bottom-0 left-1/2 h-[2px] w-20 -translate-x-1/2"
                style={{ backgroundColor: slot.accentColor }}
                aria-hidden="true"
              />
            )}
          </div>
        ) : (
          /* 明确标注的硬科幻立绘占位框（绝不冒充正式美术资源；无药丸标签） */
          <div
            className="flex flex-col justify-between p-2.5 sm:p-3.5"
            style={{
              backgroundColor: slot.speaking
                ? 'rgba(14, 22, 34, 0.9)'
                : 'rgba(10, 15, 24, 0.8)',
              border: `1px solid ${slot.speaking ? slot.accentColor : 'var(--ark-border-hairline)'}`,
              boxShadow: slot.speaking ? 'var(--ark-glow-holo)' : 'var(--ark-shadow-subtle)',
            }}
          >
            {/* 顶行：角色 ID 与槽位标识 */}
            <div
              className="flex items-center justify-between gap-2 pb-1.5 text-[10px] font-mono-tabular"
              style={{
                borderBottom: '1px solid var(--ark-border-hairline)',
                color: 'var(--ark-text-muted)',
              }}
            >
              <span className="truncate">{slot.characterId}</span>
              <span className="uppercase">
                {slot.position === 'custom' && slot.customCoords
                  ? `${Math.round(slot.customCoords.xPercent)}%`
                  : slot.position}
                ·L{slot.layer}
              </span>
            </div>

            {/* 中央：按角色体型与物种区分的剪影占位 */}
            <div
              key={`${slot.characterId}-${slot.expressionNonce}`}
              className="ark-portrait-expression-fade relative my-2 flex flex-col items-center justify-center px-2 py-2.5 text-center sm:my-2.5 sm:py-3"
              style={{
                backgroundColor: 'rgba(6, 10, 17, 0.86)',
                border: '1px dashed var(--ark-border-hairline)',
              }}
            >
              <PortraitSilhouetteSvg kind={slot.silhouetteKind} accentColor={slot.accentColor} />
              <span
                className="mt-1.5 text-sm font-semibold tracking-wide sm:text-base"
                style={{ color: 'var(--ark-text-primary)' }}
              >
                {slot.name}
              </span>
              {slot.ageStageLabel && (
                <span
                  className="mt-0.5 text-[10px] font-mono-tabular"
                  style={{ color: 'var(--ark-text-secondary)' }}
                >
                  {slot.ageStageLabel}
                </span>
              )}
              <span
                className="mt-1 text-[11px] font-mono-tabular"
                style={{ color: slot.accentColor }}
              >
                {expressionLabel} ({slot.resolvedExpression})
              </span>
              <span
                className="mt-0.5 truncate max-w-full text-[10px] font-mono-tabular"
                style={{ color: 'var(--ark-text-muted)' }}
              >
                姿态：{slot.poseId}
              </span>
            </div>

            {/* 底行：占位/容错回退清晰文本状态（不使用药丸容器） */}
            <div className="flex flex-col gap-0.5 text-[10px] font-mono-tabular">
              <div className="flex items-center justify-between gap-2">
                <span
                  style={{
                    color:
                      slot.loadStatus === 'error'
                        ? 'var(--ark-status-warning)'
                        : slot.fallbackApplied
                          ? 'var(--ark-status-warning)'
                          : 'var(--ark-text-secondary)',
                  }}
                >
                  {slot.loadStatus === 'error'
                    ? '立绘加载失败 · 占位降级'
                    : slot.fallbackApplied
                      ? '表情已安全回退'
                      : '立绘占位 · 可替换正式图'}
                </span>
                <span style={{ color: 'var(--ark-text-muted)' }}>{manifestSummary}</span>
              </div>
              {slot.fallbackReason && (
                <span className="truncate" style={{ color: 'var(--ark-text-muted)' }}>
                  {slot.fallbackReason}
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
});

/**
 * 2D 人物立绘舞台层（第05阶段）：
 * - 严格位于 3D 场景（z-0）之上、热点（z-15）与对话框（z-20）之下（z-10），绝不侵入 Three.js 场景或重建 WebGLRenderer。
 * - 支持单人与 3+ 多人物同屏、left/center/right/custom 坐标、缩放、层级、透明度、讲话高亮与暗化、多分辨率响应式安全区。
 * - 严格保持陆恒（CH_LUHENG）与陆默（CH_LUMO）独立实例，支持陆羽五岁/十岁分期形态与旺旺非人类宽画幅立绘。
 */
export const CharacterPortraitLayer = memo(function CharacterPortraitLayer({
  engine,
  portraits,
  reducedMotion = false,
}: CharacterPortraitLayerProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 720,
  });

  useEffect(() => {
    const el = stageRef.current;
    if (!el) {
      return;
    }

    const updateSize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) {
        setViewportSize((prev) =>
          Math.round(prev.width) === Math.round(w) &&
          Math.round(prev.height) === Math.round(h)
            ? prev
            : { width: w, height: h },
        );
      }
    };

    updateSize();
    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateSize) : null;
    observer?.observe(el);
    window.addEventListener('resize', updateSize);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, []);

  const layout = useMemo(
    () => computeResponsivePortraitLayout(viewportSize.width, viewportSize.height),
    [viewportSize.width, viewportSize.height],
  );

  const visiblePortraits = useMemo(
    () => portraits.filter((item) => item.visible || item.motionState === 'exiting'),
    [portraits],
  );

  return (
    <div
      ref={stageRef}
      className="pointer-events-none absolute inset-x-0 top-12 z-10 overflow-hidden"
      style={{ bottom: `${layout.bottomClearancePx}px` }}
      aria-label="人物立绘演出层"
    >
      {visiblePortraits.map((slot) => {
        const char = engine.characterManager.getCharacter(slot.characterId);
        const manifestSummary = char
          ? `${char.availableExpressions.length}表/${char.availablePoses.length}态`
          : '占位';
        return (
          <PortraitSlotCard
            key={slot.characterId}
            slot={slot}
            layout={layout}
            reducedMotion={reducedMotion}
            manifestSummary={manifestSummary}
          />
        );
      })}
    </div>
  );
});
