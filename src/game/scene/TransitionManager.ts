import type { EventBus } from '../core/EventBus';
import type { TransitionType } from './SceneTypes';

export interface TransitionState {
  active: boolean;
  type: TransitionType;
  phase: 'idle' | 'out' | 'in';
  opacity: number;
  progress: number;
}

/**
 * 场景与镜头转场管理器：
 * 支持淡入、淡出、黑场切换、平滑叠化、全息消散与水幕过渡。
 * 内置防重入保护、跳过演出安全终止（零残留定时器）及标准 EventBus 完成反馈事件。
 */
export class TransitionManager {
  private eventBus: EventBus | null;
  private state: TransitionState = {
    active: false,
    type: 'cut',
    phase: 'idle',
    opacity: 0,
    progress: 0,
  };
  private activeTimer: ReturnType<typeof setTimeout> | null = null;
  private midpointTimer: ReturnType<typeof setTimeout> | null = null;
  private activeResolve: (() => void) | null = null;
  private listeners = new Set<(state: TransitionState) => void>();

  constructor(eventBus?: EventBus) {
    this.eventBus = eventBus ?? null;
  }

  public getState(): TransitionState {
    return { ...this.state };
  }

  public isTransitioning(): boolean {
    return this.state.active;
  }

  public subscribe(listener: (state: TransitionState) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * 播放转场效果；支持传入 onMidpoint 回调在黑场/遮罩最浓处执行场景替换。
   */
  public play(
    type: TransitionType,
    durationMs = 360,
    onMidpoint?: () => void | Promise<void>,
  ): Promise<void> {
    // 若已有进行中的转场，先安全结束它避免冲突与泄漏
    if (this.state.active) {
      this.skip();
    }

    if (type === 'cut' || durationMs <= 0) {
      const maybePromise = onMidpoint?.();
      this.state = { active: false, type: 'cut', phase: 'idle', opacity: 0, progress: 1 };
      this.emit();
      this.eventBus?.emit('TRANSITION_COMPLETED', { type: 'cut', skipped: false });
      return Promise.resolve(maybePromise).then(() => undefined);
    }

    this.eventBus?.emit('TRANSITION_STARTED', { type, durationMs });

    const half = Math.max(40, Math.round(durationMs / 2));
    const startOpacity = type === 'fade_in' ? 1 : 0.92;
    this.state = {
      active: true,
      type,
      phase: type === 'fade_in' ? 'in' : 'out',
      opacity: startOpacity,
      progress: 0.25,
    };
    this.emit();

    return new Promise<void>((resolve) => {
      this.activeResolve = resolve;

      this.midpointTimer = globalThis.setTimeout(() => {
        this.midpointTimer = null;
        const finishPhase = () => {
          if (!this.state.active) return;
          this.state = {
            active: true,
            type,
            phase: type === 'fade_out' ? 'out' : 'in',
            opacity: type === 'fade_out' ? 0.96 : 0,
            progress: 0.75,
          };
          this.emit();

          this.activeTimer = globalThis.setTimeout(() => {
            this.activeTimer = null;
            this.state = {
              active: false,
              type,
              phase: 'idle',
              opacity: 0,
              progress: 1,
            };
            this.emit();
            const done = this.activeResolve;
            this.activeResolve = null;
            this.eventBus?.emit('TRANSITION_COMPLETED', { type, skipped: false });
            done?.();
          }, half);
        };

        if (onMidpoint) {
          void Promise.resolve(onMidpoint()).finally(finishPhase);
        } else {
          finishPhase();
        }
      }, half);
    });
  }

  /**
   * 玩家跳过演出或退出场景时安全终止转场并清理全部定时器。
   */
  public skip(): void {
    const prevType = this.state.type;
    const wasActive = this.state.active;
    this.clearTimers();
    this.state = {
      active: false,
      type: prevType,
      phase: 'idle',
      opacity: 0,
      progress: 1,
    };
    this.emit();
    const done = this.activeResolve;
    this.activeResolve = null;
    if (wasActive) {
      this.eventBus?.emit('TRANSITION_COMPLETED', { type: prevType, skipped: true });
    }
    done?.();
  }

  public dispose(): void {
    this.clearTimers();
    const done = this.activeResolve;
    this.activeResolve = null;
    done?.();
    this.listeners.clear();
  }

  private clearTimers(): void {
    if (this.midpointTimer !== null) {
      globalThis.clearTimeout(this.midpointTimer);
      this.midpointTimer = null;
    }
    if (this.activeTimer !== null) {
      globalThis.clearTimeout(this.activeTimer);
      this.activeTimer = null;
    }
  }

  private emit(): void {
    const snapshot = { ...this.state };
    for (const listener of Array.from(this.listeners)) {
      listener(snapshot);
    }
  }
}
