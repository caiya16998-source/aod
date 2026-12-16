import type { EventBus } from '../core/EventBus';
import type {
  DialogueHistoryEntry,
  DialogueNode,
  DialoguePlaybackState,
  StoryNodeType,
} from './StoryTypes';

export interface DialogueTickSnapshot {
  node: DialogueNode | null;
  visibleText: string;
  visibleLength: number;
  totalLength: number;
  playbackState: DialoguePlaybackState;
  autoPlayEnabled: boolean;
  autoPlayPaused: boolean;
  autoPlayPauseReason: string | null;
}

type DialogueUpdateListener = (snapshot: DialogueTickSnapshot) => void;
type AutoAdvanceCallback = () => void;

const PUNCTUATION_PAUSE_CHARS = new Set(['。', '！', '？', '；', '…', '—', '.', '!', '?']);

export function resolveNodeType(node: DialogueNode): StoryNodeType {
  if (node.nodeType) return node.nodeType;
  if (node.choices.length > 0 || node.kind === 'choice') return 'choice';
  if (node.speakerId === null || node.kind === 'narration') return 'narration';
  return 'dialogue';
}

/**
 * 对话逐字演出与自动播放控制器：
 * 1. 逐字显示计时器与自动播放等待计时器完全独立，互斥运行，零泄漏。
 * 2. 支持 idle / typing / completed / paused 四态明确切换。
 * 3. 采用 Array.from(text) 安全切分 Unicode 中文与标点，绝不出现乱码、跳字或重复字符。
 */
export class DialogueManager {
  private eventBus: EventBus | null;
  private currentNode: DialogueNode | null = null;
  private currentChars: string[] = [];
  private visibleLength = 0;
  private playbackState: DialoguePlaybackState = 'idle';

  private textSpeedCharsPerSec = 36;
  private autoPlayDelayMs = 2600;
  private autoPlayEnabled = false;
  private autoPlayPaused = false;
  private autoPlayPauseReason: string | null = null;
  private waitingForSceneTransition = false;

  private typingTimer: ReturnType<typeof setTimeout> | null = null;
  private autoPlayTimer: ReturnType<typeof setTimeout> | null = null;
  private onAutoAdvance: AutoAdvanceCallback | null = null;
  private listeners = new Set<DialogueUpdateListener>();

  private history: DialogueHistoryEntry[] = [];
  private sequenceCounter = 0;
  private maxHistoryEntries = 300;

  constructor(eventBus?: EventBus) {
    this.eventBus = eventBus ?? null;
  }

  public setAutoAdvanceHandler(handler: AutoAdvanceCallback | null): void {
    this.onAutoAdvance = handler;
  }

  public subscribe(listener: DialogueUpdateListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public configure(options: { textSpeed?: number; autoPlayDelayMs?: number }): void {
    if (typeof options.textSpeed === 'number' && options.textSpeed > 0) {
      this.textSpeedCharsPerSec = Math.max(8, Math.min(120, options.textSpeed));
    }
    if (typeof options.autoPlayDelayMs === 'number' && options.autoPlayDelayMs >= 300) {
      this.autoPlayDelayMs = Math.max(300, Math.min(15000, options.autoPlayDelayMs));
    }
  }

  public loadNode(
    node: DialogueNode | null,
    options?: { chapterNumber?: number; immediate?: boolean; skipHistory?: boolean },
  ): void {
    this.clearAllTimers();
    this.currentNode = node;

    if (!node) {
      this.currentChars = [];
      this.visibleLength = 0;
      this.playbackState = 'idle';
      this.emitUpdate();
      return;
    }

    this.currentChars = Array.from(node.text);
    const nodeType = resolveNodeType(node);

    // 遇到选择或需确认节点 / 章节结束时自动暂停自动播放
    if (nodeType === 'choice' || node.choices.length > 0) {
      this.autoPlayPaused = true;
      this.autoPlayPauseReason = '等待玩家选择';
    } else if (node.requiresConfirmation) {
      this.autoPlayPaused = true;
      this.autoPlayPauseReason = '等待玩家确认事件';
    } else if (nodeType === 'chapterEnd') {
      this.autoPlayPaused = true;
      this.autoPlayPauseReason = '章节结束';
    } else if (this.autoPlayEnabled && this.autoPlayPauseReason) {
      // 从选择/确认恢复至普通对话时允许自动播放继续
      this.autoPlayPaused = false;
      this.autoPlayPauseReason = null;
    }

    if (!options?.skipHistory) {
      this.appendHistory(node, options?.chapterNumber ?? 1);
    }

    this.eventBus?.emit('DIALOGUE_START', {
      nodeId: node.nodeId,
      chapterId: node.chapterId,
      speakerId: node.speakerId,
      textLength: this.currentChars.length,
    });

    if (options?.immediate || this.currentChars.length === 0) {
      this.visibleLength = this.currentChars.length;
      this.playbackState = 'completed';
      this.eventBus?.emit('DIALOGUE_COMPLETE', {
        nodeId: node.nodeId,
        chapterId: node.chapterId,
        skipped: false,
      });
      this.emitUpdate();
      this.scheduleAutoPlayIfEligible();
      return;
    }

    this.visibleLength = 0;
    this.playbackState = 'typing';
    this.emitUpdate();
    this.scheduleNextCharacter(12);
  }

  /**
   * 第一次点击对话区（处于 typing 时）调用：立即显示完整句子，不跳向下一句。
   */
  public revealAll(): boolean {
    if (!this.currentNode || this.playbackState !== 'typing') {
      return false;
    }
    this.clearTypingTimer();
    this.visibleLength = this.currentChars.length;
    this.playbackState = 'completed';
    this.eventBus?.emit('DIALOGUE_COMPLETE', {
      nodeId: this.currentNode.nodeId,
      chapterId: this.currentNode.chapterId,
      skipped: true,
    });
    this.emitUpdate();
    this.scheduleAutoPlayIfEligible();
    return true;
  }

  public pauseTyping(): void {
    if (this.playbackState === 'typing') {
      this.clearTypingTimer();
      this.playbackState = 'paused';
      this.emitUpdate();
    }
  }

  public resumeTyping(): void {
    if (this.playbackState === 'paused' && this.currentNode) {
      this.playbackState = 'typing';
      this.emitUpdate();
      this.scheduleNextCharacter(20);
    }
  }

  public setAutoPlay(enabled: boolean): void {
    this.autoPlayEnabled = enabled;
    if (!enabled) {
      this.clearAutoPlayTimer();
      this.autoPlayPaused = false;
      this.autoPlayPauseReason = null;
    } else {
      this.autoPlayPaused = false;
      this.autoPlayPauseReason = null;
      this.scheduleAutoPlayIfEligible();
    }
    this.emitUpdate();
  }

  public pauseAutoPlay(reason = '玩家已暂停'): void {
    if (!this.autoPlayEnabled) return;
    this.clearAutoPlayTimer();
    this.autoPlayPaused = true;
    this.autoPlayPauseReason = reason;
    this.emitUpdate();
  }

  public resumeAutoPlay(): void {
    if (!this.autoPlayEnabled) return;
    this.autoPlayPaused = false;
    this.autoPlayPauseReason = null;
    this.emitUpdate();
    this.scheduleAutoPlayIfEligible();
  }

  public setSceneTransitionPending(pending: boolean): void {
    this.waitingForSceneTransition = pending;
    if (pending) {
      this.clearAutoPlayTimer();
    } else {
      this.scheduleAutoPlayIfEligible();
    }
  }

  public resetPlaybackForExit(): void {
    this.clearAllTimers();
    this.autoPlayEnabled = false;
    this.autoPlayPaused = false;
    this.autoPlayPauseReason = null;
    this.waitingForSceneTransition = false;
    if (this.playbackState === 'typing') {
      this.playbackState = 'paused';
    }
    this.emitUpdate();
  }

  public getSnapshot(): DialogueTickSnapshot {
    return {
      node: this.currentNode,
      visibleText: this.getVisibleText(),
      visibleLength: this.visibleLength,
      totalLength: this.currentChars.length,
      playbackState: this.playbackState,
      autoPlayEnabled: this.autoPlayEnabled,
      autoPlayPaused: this.autoPlayPaused,
      autoPlayPauseReason: this.autoPlayPauseReason,
    };
  }

  public getCurrentNode(): DialogueNode | null {
    return this.currentNode;
  }

  public getVisibleLength(): number {
    return this.visibleLength;
  }

  public getVisibleText(): string {
    if (this.visibleLength <= 0) return '';
    if (this.visibleLength >= this.currentChars.length) {
      return this.currentNode?.text ?? '';
    }
    return this.currentChars.slice(0, this.visibleLength).join('');
  }

  public getPlaybackState(): DialoguePlaybackState {
    return this.playbackState;
  }

  public isTextComplete(): boolean {
    if (!this.currentNode) return true;
    return this.playbackState === 'completed' || this.visibleLength >= this.currentChars.length;
  }

  public isAutoPlay(): boolean {
    return this.autoPlayEnabled;
  }

  public isAutoPlayPaused(): boolean {
    return this.autoPlayPaused;
  }

  public getAutoPlayPauseReason(): string | null {
    return this.autoPlayPauseReason;
  }

  public getHistory(): DialogueHistoryEntry[] {
    return this.history.map((item) => ({ ...item }));
  }

  public restoreHistory(entries: DialogueHistoryEntry[]): void {
    this.history = entries.map((item) => ({ ...item }));
    const maxSeq = this.history.reduce((acc, item) => Math.max(acc, item.sequence ?? 0), 0);
    this.sequenceCounter = maxSeq;
  }

  public clearHistory(): void {
    this.history = [];
    this.sequenceCounter = 0;
  }

  public dispose(): void {
    this.clearAllTimers();
    this.listeners.clear();
    this.onAutoAdvance = null;
  }

  private scheduleNextCharacter(delayMs: number): void {
    this.clearTypingTimer();
    this.typingTimer = globalThis.setTimeout(() => {
      this.typingTimer = null;
      if (this.playbackState !== 'typing' || !this.currentNode) {
        return;
      }

      this.visibleLength += 1;
      const justRevealed = this.currentChars[this.visibleLength - 1] ?? '';

      if (this.visibleLength >= this.currentChars.length) {
        this.visibleLength = this.currentChars.length;
        this.playbackState = 'completed';
        this.eventBus?.emit('DIALOGUE_COMPLETE', {
          nodeId: this.currentNode.nodeId,
          chapterId: this.currentNode.chapterId,
          skipped: false,
        });
        this.emitUpdate();
        this.scheduleAutoPlayIfEligible();
        return;
      }

      this.emitUpdate();
      const baseMs = Math.max(12, Math.round(1000 / this.textSpeedCharsPerSec));
      const nextDelay = PUNCTUATION_PAUSE_CHARS.has(justRevealed)
        ? Math.min(180, Math.round(baseMs * 2.4))
        : baseMs;
      this.scheduleNextCharacter(nextDelay);
    }, delayMs);
  }

  private scheduleAutoPlayIfEligible(): void {
    this.clearAutoPlayTimer();
    if (!this.autoPlayEnabled || this.autoPlayPaused || this.waitingForSceneTransition) {
      return;
    }
    if (this.playbackState !== 'completed' || !this.currentNode) {
      return;
    }
    const nodeType = resolveNodeType(this.currentNode);
    if (
      nodeType === 'choice' ||
      nodeType === 'chapterEnd' ||
      this.currentNode.choices.length > 0 ||
      this.currentNode.requiresConfirmation ||
      !this.currentNode.nextNodeId
    ) {
      return;
    }

    this.autoPlayTimer = globalThis.setTimeout(() => {
      this.autoPlayTimer = null;
      if (
        this.autoPlayEnabled &&
        !this.autoPlayPaused &&
        !this.waitingForSceneTransition &&
        this.playbackState === 'completed'
      ) {
        this.onAutoAdvance?.();
      }
    }, this.autoPlayDelayMs);
  }

  private clearTypingTimer(): void {
    if (this.typingTimer !== null) {
      globalThis.clearTimeout(this.typingTimer);
      this.typingTimer = null;
    }
  }

  private clearAutoPlayTimer(): void {
    if (this.autoPlayTimer !== null) {
      globalThis.clearTimeout(this.autoPlayTimer);
      this.autoPlayTimer = null;
    }
  }

  private clearAllTimers(): void {
    this.clearTypingTimer();
    this.clearAutoPlayTimer();
  }

  private appendHistory(node: DialogueNode, chapterNumber: number): void {
    const last = this.history[this.history.length - 1];
    if (last && last.nodeId === node.nodeId && last.text === node.text) {
      return;
    }
    this.sequenceCounter += 1;
    this.history.push({
      sequence: this.sequenceCounter,
      chapterNumber,
      nodeId: node.nodeId,
      nodeType: resolveNodeType(node),
      chapterId: node.chapterId,
      sceneId: node.sceneId,
      speakerId: node.speakerId,
      speakerName: node.speakerName,
      text: node.text,
      timestamp: Date.now(),
    });
    if (this.history.length > this.maxHistoryEntries) {
      this.history.shift();
    }
  }

  private emitUpdate(): void {
    const snap = this.getSnapshot();
    for (const listener of Array.from(this.listeners)) {
      listener(snap);
    }
  }
}
