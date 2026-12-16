import type { EventBus } from '../core/EventBus';
import type { ExpressionId } from '../character/CharacterTypes';
import type { ChapterManager } from './ChapterManager';
import type { ChoiceManager, ConditionContext } from './ChoiceManager';
import { resolveNodeType, type DialogueManager } from './DialogueManager';
import type {
  ChoiceOption,
  DialogueNode,
  EvaluatedChoice,
  StoryAction,
  StoryValidationReport,
} from './StoryTypes';

export interface StoryAdvanceOutcome {
  status: 'revealed' | 'advanced' | 'waiting_choice' | 'chapter_end' | 'error' | 'blocked';
  node: DialogueNode | null;
  errorMessage?: string;
}

export interface NodeEnterOptions {
  restored?: boolean;
  immediateText?: boolean;
  source?: 'manual' | 'auto' | 'choice' | 'system';
  context?: ConditionContext;
  /** 读档且已由存档恢复舞台人物时，跳过节点默认 CHARACTER_SHOW 以防覆盖已恢复的姿态/缩放/表情 */
  skipInitialPortraitDispatch?: boolean;
}

/**
 * 数据驱动剧情引擎：
 * 1. 严格分离“剧情逻辑”与“3D渲染/UI表现”，仅通过 EventBus 分发标准剧情事件。
 * 2. 支持六类节点（narration / dialogue / choice / event / sceneTransition / chapterEnd）。
 * 3. 内置引用完整性校验、防重复事件执行（存档恢复安全）、防连点防重与无效节点降级。
 */
export class StoryEngine {
  private nodes = new Map<string, DialogueNode>();
  private duplicateNodeIds: string[] = [];
  private executedEventNodeIds = new Set<string>();
  private currentEvaluatedChoices: EvaluatedChoice[] = [];
  private lastError: string | null = null;
  private lastAdvanceTimestamp = 0;
  private advanceCooldownMs = 110;
  private pendingFlags: Record<string, string | number | boolean> = {};

  private eventBus: EventBus;
  private chapterManager: ChapterManager;
  private dialogueManager: DialogueManager;
  private choiceManager: ChoiceManager;

  constructor(
    eventBus: EventBus,
    chapterManager: ChapterManager,
    dialogueManager: DialogueManager,
    choiceManager: ChoiceManager,
  ) {
    this.eventBus = eventBus;
    this.chapterManager = chapterManager;
    this.dialogueManager = dialogueManager;
    this.choiceManager = choiceManager;
  }

  public registerNodes(nodes: DialogueNode[]): void {
    for (const node of nodes) {
      if (this.nodes.has(node.nodeId)) {
        if (!this.duplicateNodeIds.includes(node.nodeId)) {
          this.duplicateNodeIds.push(node.nodeId);
        }
      }
      this.nodes.set(node.nodeId, node);
    }
  }

  public getNode(nodeId: string): DialogueNode | undefined {
    return this.nodes.get(nodeId);
  }

  public getNodeCount(): number {
    return this.nodes.size;
  }

  public getLastError(): string | null {
    return this.lastError;
  }

  public clearError(): void {
    this.lastError = null;
  }

  public getCurrentEvaluatedChoices(): EvaluatedChoice[] {
    return [...this.currentEvaluatedChoices];
  }

  public getExecutedEventNodeIds(): string[] {
    return Array.from(this.executedEventNodeIds);
  }

  public restoreExecutedEventNodeIds(ids: string[]): void {
    this.executedEventNodeIds = new Set(ids);
  }

  public consumePendingFlags(): Record<string, string | number | boolean> {
    const out = { ...this.pendingFlags };
    this.pendingFlags = {};
    return out;
  }

  /**
   * 校验全部已注册剧情节点的引用完整性（禁止重复ID、断链nextNodeId/choice跳转与未知角色ID）。
   */
  public validateGraph(validCharacterIds?: Set<string>): StoryValidationReport {
    const brokenNextLinks: StoryValidationReport['brokenNextLinks'] = [];
    const brokenChoiceLinks: StoryValidationReport['brokenChoiceLinks'] = [];
    const unknownSpeakerIds: StoryValidationReport['unknownSpeakerIds'] = [];

    for (const node of this.nodes.values()) {
      if (node.nextNodeId && !this.nodes.has(node.nextNodeId)) {
        brokenNextLinks.push({ nodeId: node.nodeId, missingTargetId: node.nextNodeId });
      }
      for (const choice of node.choices) {
        if (!choice.nextNodeId || !this.nodes.has(choice.nextNodeId)) {
          brokenChoiceLinks.push({
            nodeId: node.nodeId,
            choiceId: choice.choiceId,
            missingTargetId: choice.nextNodeId || '(empty)',
          });
        }
      }
      if (validCharacterIds && node.speakerId && !validCharacterIds.has(node.speakerId)) {
        unknownSpeakerIds.push({ nodeId: node.nodeId, speakerId: node.speakerId });
      }
    }

    const valid =
      this.duplicateNodeIds.length === 0 &&
      brokenNextLinks.length === 0 &&
      brokenChoiceLinks.length === 0 &&
      unknownSpeakerIds.length === 0;

    return {
      valid,
      totalNodes: this.nodes.size,
      duplicateNodeIds: [...this.duplicateNodeIds],
      brokenNextLinks,
      brokenChoiceLinks,
      unknownSpeakerIds,
    };
  }

  public enterChapter(chapterId: string, context?: ConditionContext, options?: { immediateText?: boolean }): DialogueNode | null {
    const chapter = this.chapterManager.getChapter(chapterId);
    if (!chapter) {
      this.lastError = `未找到章节注册信息：${chapterId}`;
      return null;
    }

    this.lastError = null;
    this.choiceManager.clearLocks();
    this.eventBus.emit('chapter:entered', { chapterId: chapter.chapterId });

    const firstNodeId = chapter.storyNodes[0];
    if (!firstNodeId) {
      this.currentEvaluatedChoices = [];
      this.dialogueManager.loadNode(null);
      this.eventBus.emit('dialogue:updated', { node: null });
      return null;
    }

    return this.jumpToNode(firstNodeId, {
      restored: false,
      immediateText: options?.immediateText,
      source: 'system',
      context,
    });
  }

  public jumpToNode(nodeId: string, options?: NodeEnterOptions): DialogueNode | null {
    const previousNode = this.dialogueManager.getCurrentNode();
    const target = this.nodes.get(nodeId);

    if (!target) {
      this.lastError = `无效剧情节点：${nodeId}（目标节点未注册或存在断链）`;
      this.dialogueManager.pauseAutoPlay('节点异常已暂停');
      return null;
    }

    this.lastError = null;
    const restored = Boolean(options?.restored);

    if (previousNode && previousNode.nodeId !== target.nodeId) {
      this.choiceManager.unlockNodeSelections(previousNode.nodeId);
      if (previousNode.resetExpressionOnExit && previousNode.speakerId) {
        this.eventBus.emit('CHARACTER_EXPRESSION', {
          characterId: previousNode.speakerId,
          expression: 'neutral',
        });
      }
      this.eventBus.emit('STORY_NODE_EXIT', {
        nodeId: previousNode.nodeId,
        chapterId: previousNode.chapterId,
        nextNodeId: target.nodeId,
      });
    }

    const nodeType = resolveNodeType(target);
    const chapter = this.chapterManager.getChapter(target.chapterId);

    this.eventBus.emit('STORY_NODE_ENTER', {
      nodeId: target.nodeId,
      chapterId: target.chapterId,
      nodeType,
      restored,
    });

    // 评估当前节点选项
    if (target.choices.length > 0 && options?.context) {
      this.currentEvaluatedChoices = this.choiceManager.evaluateChoices(target.choices, options.context);
    } else if (target.choices.length > 0) {
      this.currentEvaluatedChoices = target.choices.map((option) => ({ option, available: true }));
    } else {
      this.currentEvaluatedChoices = [];
    }

    // 仅在非恢复且首次执行时触发一次性动作与解锁，杜绝读档重复执行事件
    const alreadyExecuted = this.executedEventNodeIds.has(target.nodeId);
    const skipPortrait = Boolean(options?.skipInitialPortraitDispatch);
    if (!restored && !alreadyExecuted) {
      this.executedEventNodeIds.add(target.nodeId);
      this.dispatchNodePresentationAndActions(target, true, skipPortrait);
    } else {
      // 读档恢复仅同步必要的场景/镜头显示，不重复触发一次性副作用事件
      this.dispatchNodePresentationAndActions(target, false, skipPortrait);
    }

    this.dialogueManager.loadNode(target, {
      chapterNumber: chapter?.chapterNumber ?? 1,
      immediate: Boolean(options?.immediateText || restored),
      skipHistory: restored,
    });

    this.eventBus.emit('dialogue:updated', { node: target });

    if (this.currentEvaluatedChoices.length > 0) {
      this.eventBus.emit('CHOICE_PRESENTED', {
        nodeId: target.nodeId,
        choices: this.currentEvaluatedChoices,
      });
    }

    if (nodeType === 'chapterEnd' && !restored) {
      this.eventBus.emit('CHAPTER_COMPLETE', {
        chapterId: target.chapterId,
        nodeId: target.nodeId,
      });
    }

    return target;
  }

  /**
   * 统一交互推进接口：
   * - 逐字播放中：首次调用立即显示整句，不跳转下一节点。
   * - 显示完成后：再次调用并校验冷却锁，推进至 nextNodeId。
   */
  public advance(
    context?: ConditionContext,
    options?: { source?: 'manual' | 'auto'; bypassCooldown?: boolean; immediateText?: boolean },
  ): StoryAdvanceOutcome {
    const current = this.dialogueManager.getCurrentNode();
    if (!current) {
      return { status: 'blocked', node: null };
    }

    // 1. 正在逐字显示 → 首次点击立即展示完整台词
    if (this.dialogueManager.getPlaybackState() === 'typing') {
      this.dialogueManager.revealAll();
      return { status: 'revealed', node: current };
    }

    // 2. 防快速连点跳过多句
    const now = Date.now();
    if (!options?.bypassCooldown && options?.source !== 'auto' && now - this.lastAdvanceTimestamp < this.advanceCooldownMs) {
      return { status: 'blocked', node: current };
    }
    this.lastAdvanceTimestamp = now;

    // 3. 选择节点或章节结束节点不直接线性推进
    const nodeType = resolveNodeType(current);
    if (this.currentEvaluatedChoices.length > 0 || nodeType === 'choice') {
      return { status: 'waiting_choice', node: current };
    }
    if (nodeType === 'chapterEnd' || !current.nextNodeId) {
      return { status: 'chapter_end', node: current };
    }

    // 4. 校验下一节点存在性（避免无效节点导致卡死）
    if (!this.nodes.has(current.nextNodeId)) {
      this.lastError = `剧情推进失败：节点 ${current.nodeId} 指向不存在的下一节点 ${current.nextNodeId}`;
      this.dialogueManager.pauseAutoPlay('遇到无效节点');
      return { status: 'error', node: current, errorMessage: this.lastError };
    }

    const fromId = current.nodeId;
    const toId = current.nextNodeId;
    this.eventBus.emit('AUDIO_VOICE_STOP', { onlyIfInterruptible: true });
    this.eventBus.emit('DIALOGUE_ADVANCE', {
      fromNodeId: fromId,
      toNodeId: toId,
      source: options?.source ?? 'manual',
    });

    const next = this.jumpToNode(toId, {
      restored: false,
      immediateText: options?.immediateText,
      source: options?.source ?? 'manual',
      context,
    });
    return { status: next ? 'advanced' : 'error', node: next, errorMessage: this.lastError ?? undefined };
  }

  public selectChoice(
    choiceId: string,
    ctx: ConditionContext,
    options?: { immediateText?: boolean },
  ): { option: ChoiceOption; nextNode: DialogueNode | null; errorMessage?: string } | null {
    const current = this.dialogueManager.getCurrentNode();
    if (!current) return null;

    const evaluated = this.choiceManager.evaluateChoices(current.choices, ctx);
    const matched = evaluated.find((item) => item.option.choiceId === choiceId && item.available);
    if (!matched) return null;

    // 防止快速重复点击同一选项
    if (!this.choiceManager.tryLockSelection(current.nodeId, choiceId)) {
      return null;
    }

    const chosen = matched.option;
    if (!chosen.nextNodeId || !this.nodes.has(chosen.nextNodeId)) {
      this.lastError = `选择跳转失败：选项 ${chosen.choiceId} 指向无效节点 ${chosen.nextNodeId || '(空)'}`;
      this.choiceManager.unlockNodeSelections(current.nodeId);
      return { option: chosen, nextNode: null, errorMessage: this.lastError };
    }

    this.choiceManager.recordChoice(current.nodeId, chosen, current.chapterId);

    if (chosen.setFlags) {
      Object.assign(this.pendingFlags, chosen.setFlags);
    }

    this.eventBus.emit('choice:selected', { nodeId: current.nodeId, choiceId: chosen.choiceId });
    this.eventBus.emit('CHOICE_SELECTED', {
      nodeId: current.nodeId,
      choiceId: chosen.choiceId,
      nextNodeId: chosen.nextNodeId,
    });

    if (chosen.unlockArchiveIds) {
      for (const archiveId of chosen.unlockArchiveIds) {
        this.eventBus.emit('archive:unlocked', { archiveId });
        this.eventBus.emit('ARCHIVE_UNLOCK', { archiveId, source: 'choice' });
      }
    }

    if (chosen.discoverClueIds) {
      for (const clueId of chosen.discoverClueIds) {
        this.eventBus.emit('CLUE_DISCOVER_REQUEST', { clueId, source: 'choice' });
      }
    }

    if (chosen.actions) {
      this.executeActions(chosen.actions);
    }

    this.eventBus.emit('AUDIO_VOICE_STOP', { onlyIfInterruptible: true });
    this.eventBus.emit('DIALOGUE_ADVANCE', {
      fromNodeId: current.nodeId,
      toNodeId: chosen.nextNodeId,
      source: 'choice',
    });

    const mergedCtx: ConditionContext = {
      ...ctx,
      flags: { ...ctx.flags, ...this.pendingFlags },
      choiceHistory: this.choiceManager.getHistory(),
      unlockedArchives: new Set([...ctx.unlockedArchives, ...(chosen.unlockArchiveIds ?? [])]),
      discoveredClues: new Set([
        ...(ctx.discoveredClues ?? []),
        ...(chosen.discoverClueIds ?? []),
      ]),
    };

    const nextNode = this.jumpToNode(chosen.nextNodeId, {
      restored: false,
      immediateText: options?.immediateText,
      source: 'choice',
      context: mergedCtx,
    });

    return { option: chosen, nextNode };
  }

  private dispatchNodePresentationAndActions(
    node: DialogueNode,
    runOneShotSideEffects: boolean,
    skipInitialPortraitDispatch = false,
  ): void {
    const nodeType = resolveNodeType(node);

    // 场景与镜头指令（支持第04阶段异步完成等待标记）
    if (nodeType === 'sceneTransition') {
      this.eventBus.emit('SCENE_REQUEST', {
        sceneId: node.sceneId,
        transition: 'fade_black',
        waitForCompletion: node.waitForScene !== false,
      });
    }
    if (node.shotId) {
      this.eventBus.emit('SHOT_REQUEST', {
        shotId: node.shotId,
        waitForCompletion: Boolean(node.waitForShot),
      });
    }

    // 人物立绘与表情联动（严格基于 speakerId，绝不用姓名模糊匹配，也不根据台词猜测情绪）
    if (!skipInitialPortraitDispatch && node.speakerId && node.portraitPosition !== 'offscreen') {
      const explicitExpr = node.expression ? (node.expression as ExpressionId) : undefined;
      this.eventBus.emit('CHARACTER_SHOW', {
        characterId: node.speakerId,
        expression: explicitExpr,
        poseId: node.poseId,
        position: node.portraitPosition,
        customCoords: node.customPortraitCoords,
        speaking: node.highlightSpeaker !== false,
        dimOthers: node.highlightSpeaker !== false,
        waitForCompletion: Boolean(node.waitForCharacter),
      });
    }

    if (!runOneShotSideEffects) {
      return;
    }

    // 档案解锁事件
    for (const archiveId of node.unlockArchiveIds) {
      this.eventBus.emit('archive:unlocked', { archiveId });
      this.eventBus.emit('ARCHIVE_UNLOCK', { archiveId, source: 'story' });
    }

    // 线索发现事件
    if (node.discoverClueIds && node.discoverClueIds.length > 0) {
      for (const clueId of node.discoverClueIds) {
        this.eventBus.emit('CLUE_DISCOVER_REQUEST', { clueId, source: 'dialogue' });
      }
    }

    // 音频事件（精准传递通道、渐入/渐出时间与临时覆盖，绝不硬编码覆盖非 BGM 轨道）
    if (node.audioEvents) {
      for (const evt of node.audioEvents) {
        if (evt.action === 'play' || evt.action === 'fade_in') {
          this.eventBus.emit('AUDIO_PLAY', {
            audioId: evt.audioId,
            channel: evt.channel,
            fadeInMs: evt.action === 'fade_in' ? (evt.fadeMs ?? 800) : evt.fadeMs,
            temporaryOverride: evt.temporaryOverride,
            volume: evt.volume,
          });
        } else {
          this.eventBus.emit('AUDIO_STOP', {
            channel: evt.channel ?? 'bgm',
            audioId: evt.audioId,
            fadeOutMs: evt.action === 'fade_out' ? (evt.fadeMs ?? 600) : (evt.fadeMs ?? 0),
          });
        }
      }
    }

    if (node.audioCueIds && node.audioCueIds.length > 0) {
      for (const cueId of node.audioCueIds) {
        this.eventBus.emit('AUDIO_PLAY', { audioId: cueId });
      }
    }

    // 可选人物语音预留（仅在首次推进时触发，读档恢复绝不回放历史语音）
    if (node.voice) {
      this.eventBus.emit('AUDIO_VOICE_PLAY', {
        voiceId: node.voice.voiceId,
        characterId: node.voice.characterId,
        audioId: node.voice.audioId,
        nodeId: node.nodeId,
        subtitleText: node.voice.subtitleText,
        interruptible: node.voice.interruptible ?? true,
      });
    }

    // 节点自定义动作列表
    if (node.actions && node.actions.length > 0) {
      this.executeActions(node.actions);
    }
  }

  private executeActions(actions: StoryAction[]): void {
    for (const action of actions) {
      switch (action.type) {
        case 'character_show':
          this.eventBus.emit('CHARACTER_SHOW', {
            characterId: action.characterId,
            expression: action.expression,
            poseId: action.poseId,
            position: action.position,
            customCoords: action.customCoords,
            clothingId: action.clothingId,
            scale: action.scale,
            layer: action.layer,
            opacity: action.opacity,
            speaking: action.highlightSpeaker,
            enterDirection: action.enterDirection,
            durationMs: action.durationMs,
            delayMs: action.delayMs,
            easing: action.easing,
            waitForCompletion: action.waitForCompletion,
            linkedShotId: action.linkedShotId,
          });
          break;
        case 'character_hide':
          this.eventBus.emit('CHARACTER_HIDE', {
            characterId: action.characterId,
            exitDirection: action.exitDirection,
            durationMs: action.durationMs,
            delayMs: action.delayMs,
            waitForCompletion: action.waitForCompletion,
          });
          break;
        case 'character_expression':
          this.eventBus.emit('CHARACTER_EXPRESSION', {
            characterId: action.characterId,
            expression: action.expression,
            durationMs: action.durationMs,
            waitForCompletion: action.waitForCompletion,
          });
          break;
        case 'character_pose':
          this.eventBus.emit('CHARACTER_POSE', {
            characterId: action.characterId,
            poseId: action.poseId,
            durationMs: action.durationMs,
            waitForCompletion: action.waitForCompletion,
          });
          break;
        case 'character_move':
          this.eventBus.emit('CHARACTER_MOVE', {
            characterId: action.characterId,
            position: action.position,
            customCoords: action.customCoords,
            durationMs: action.durationMs,
            easing: action.easing,
            waitForCompletion: action.waitForCompletion,
          });
          break;
        case 'character_focus':
          this.eventBus.emit('CHARACTER_FOCUS', {
            characterId: action.characterId,
            dimOthers: action.dimOthers,
            durationMs: action.durationMs,
          });
          break;
        case 'character_dim':
          this.eventBus.emit('CHARACTER_DIM', {
            characterId: action.characterId,
            opacity: action.opacity,
            durationMs: action.durationMs,
          });
          break;
        case 'character_restore':
          this.eventBus.emit('CHARACTER_RESTORE', {
            characterId: action.characterId,
            durationMs: action.durationMs,
          });
          break;
        case 'character_scale':
          this.eventBus.emit('CHARACTER_SCALE', {
            characterId: action.characterId,
            scale: action.scale,
            durationMs: action.durationMs,
            waitForCompletion: action.waitForCompletion,
          });
          break;
        case 'character_layer':
          this.eventBus.emit('CHARACTER_LAYER', {
            characterId: action.characterId,
            layer: action.layer,
          });
          break;
        case 'character_clear_all':
          this.eventBus.emit('CHARACTER_CLEAR_ALL', {
            fadeOut: action.fadeOut,
            durationMs: action.durationMs,
            waitForCompletion: action.waitForCompletion,
          });
          break;
        case 'scene_request':
          this.eventBus.emit('SCENE_REQUEST', {
            sceneId: action.sceneId,
            transition: action.transition ?? 'fade_black',
            waitForCompletion: action.waitForCompletion !== false,
          });
          break;
        case 'shot_request':
          this.eventBus.emit('SHOT_REQUEST', {
            shotId: action.shotId,
            waitForCompletion: Boolean(action.waitForCompletion),
            instantCut: action.instantCut,
          });
          break;
        case 'hotspot_enable':
          this.eventBus.emit('HOTSPOT_ENABLE', { hotspotIds: action.hotspotIds });
          break;
        case 'hotspot_disable':
          this.eventBus.emit('HOTSPOT_DISABLE', { hotspotIds: action.hotspotIds });
          break;
        case 'hotspot_show':
          this.eventBus.emit('HOTSPOT_SHOW', { hotspotIds: action.hotspotIds });
          break;
        case 'hotspot_hide':
          this.eventBus.emit('HOTSPOT_HIDE', { hotspotIds: action.hotspotIds });
          break;
        case 'audio_play':
          this.eventBus.emit('AUDIO_PLAY', {
            audioId: action.audioId,
            channel: action.channel,
            fadeInMs: action.fadeInMs,
            temporaryOverride: action.temporaryOverride,
          });
          break;
        case 'audio_stop':
          this.eventBus.emit('AUDIO_STOP', {
            channel: action.channel,
            audioId: action.audioId,
            fadeOutMs: action.fadeOutMs,
          });
          break;
        case 'archive_unlock':
          this.eventBus.emit('archive:unlocked', { archiveId: action.archiveId });
          this.eventBus.emit('ARCHIVE_UNLOCK', { archiveId: action.archiveId, source: 'story' });
          break;
        case 'clue_discover':
          this.eventBus.emit('CLUE_DISCOVER_REQUEST', { clueId: action.clueId, source: 'story' });
          break;
        case 'set_flag':
          this.pendingFlags[action.key] = action.value;
          break;
        case 'pause_autoplay':
          this.dialogueManager.pauseAutoPlay(action.reason ?? '剧情事件暂停');
          break;
        case 'autosave':
          // 由 GameEngine 监听 STORY_NODE_ENTER / autoSaveCheckpoint 统一执行，避免在引擎内部直接调用存储层
          break;
      }
    }
  }
}
