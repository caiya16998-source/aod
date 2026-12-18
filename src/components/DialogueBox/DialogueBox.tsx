import { memo, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ChevronRight,
  History,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Square,
} from 'lucide-react';
import type { GameEngine } from '../../game/core/GameEngine';
import type { GameStateSnapshot } from '../../game/core/GameState';
import { resolveNodeType } from '../../game/story/DialogueManager';
import type { DialogueNode, DialoguePlaybackState } from '../../game/story/StoryTypes';

interface DialogueBoxProps {
  engine: GameEngine;
  state: GameStateSnapshot;
  isCompactLandscape?: boolean;
  onOpenLog: () => void;
  onFinalChapterEndAction?: () => void;
}

const DialogueTypewriterText = memo(function DialogueTypewriterText({
  engine,
  node,
  playbackState,
  initialText,
}: {
  engine: GameEngine;
  node: DialogueNode | null;
  playbackState: DialoguePlaybackState;
  initialText: string;
}) {
  const [visibleText, setVisibleText] = useState(initialText);

  useEffect(() => {
    setVisibleText(engine.dialogueManager.getSnapshot().visibleText);
    return engine.dialogueManager.subscribe((tick) => {
      setVisibleText(tick.visibleText);
    });
  }, [engine, node?.nodeId]);

  if (!node) {
    return <>当前章节已注册入口，正式剧情文本与逐字演出将在后续阶段接入。</>;
  }

  return (
    <>
      <span>{visibleText}</span>
      {playbackState === 'typing' && (
        <span
          aria-hidden="true"
          className="ml-0.5 inline-block h-[14px] w-[2px] align-middle"
          style={{ backgroundColor: 'var(--ark-accent-ice)' }}
        />
      )}
    </>
  );
});

/**
 * 电影化对话框与演出控制区（第03阶段）：
 * - 逐字播放（typing / completed / paused / idle）
 * - 首次点击对话区立即显示完整台词，再次点击推进下一句
 * - 独立自动播放开关与暂停/恢复控制
 * - 条件选择项（支持隐藏与置灰展示）
 * - 剧情异常与独立 ENGINE_TEST 状态提示
 */
export const DialogueBox = memo(function DialogueBox({
  engine,
  state,
  isCompactLandscape = false,
  onOpenLog,
  onFinalChapterEndAction,
}: DialogueBoxProps) {
  const node = state.currentNode;
  const nodeType = node ? resolveNodeType(node) : 'narration';
  const isNarration = !node || node.speakerId === null || nodeType === 'narration' || nodeType === 'event';
  const isTyping = state.dialoguePlaybackState === 'typing';
  const evaluatedChoices = state.evaluatedChoices;
  const hasChoices = evaluatedChoices.length > 0;
  const isLocked = state.isPresentationLocked;
  const isAnyTestMode = Boolean(
    state.isEngineTestMode ||
      state.isSceneTestMode ||
      state.isCharacterTestMode ||
      state.isInteractionTestMode ||
      state.isSystemTestMode,
  );
  const canAdvance = Boolean(
    !isLocked && node && (isTyping || (node.nextNodeId && !hasChoices && nodeType !== 'chapterEnd')),
  );
  const isChapterEndReady = Boolean(!isLocked && !isTyping && node && nodeType === 'chapterEnd' && !isAnyTestMode);
  const nextChapter = isChapterEndReady ? engine.getNextChapter(state.currentChapterId) : null;
  const isFinalPartEndReady = Boolean(isChapterEndReady && !nextChapter);
  const canContinueChapter = Boolean(
    isChapterEndReady && (!nextChapter || engine.canAdvanceToNextChapter()),
  );

  const triggerFinalChapterAction = () => {
    if (onFinalChapterEndAction) {
      onFinalChapterEndAction();
    } else {
      engine.navigateTo('chapter-select');
    }
  };

  const handlePrimaryClick = () => {
    if (!node || isLocked) return;
    if (isFinalPartEndReady) {
      triggerFinalChapterAction();
      return;
    }
    if (isTyping || canAdvance) {
      engine.advanceDialogue('manual');
    }
  };

  const handlePrimaryButtonClick = () => {
    if (isChapterEndReady) {
      if (nextChapter && canContinueChapter) {
        void engine.advanceToNextChapter();
      } else if (!nextChapter) {
        triggerFinalChapterAction();
      }
      return;
    }
    handlePrimaryClick();
  };

  const advanceLabel = isLocked
    ? (state.presentationLockReason ?? '演出中')
    : isTyping
      ? '显示全文'
      : hasChoices
        ? '请选择'
        : nodeType === 'chapterEnd'
          ? isAnyTestMode
            ? '本节已结束'
            : nextChapter
              ? `进入第${nextChapter.chapterNumber}章：《${nextChapter.title}》`
              : '点击画面 · 迈向群星终幕'
          : node?.nextNodeId
            ? '下一句'
            : '节点末尾';

  return (
    <div
      className={`pointer-events-none absolute inset-x-0 z-20 ${
        isCompactLandscape ? 'bottom-[44px] px-2.5' : 'bottom-[56px] px-3 sm:bottom-[60px] sm:px-6'
      }`}
    >
      <div className={`pointer-events-auto mx-auto flex w-full max-w-[1040px] flex-col ${isCompactLandscape ? 'gap-1.5' : 'gap-2'}`}>
        {/* 独立 ENGINE_TEST 标识条 */}
        {state.isEngineTestMode && (
          <div
            className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-[11px] font-mono-tabular"
            style={{
              backgroundColor: 'rgba(10, 18, 30, 0.92)',
              border: '1px solid var(--ark-border-accent)',
              color: 'var(--ark-text-secondary)',
            }}
          >
            <span>
              <strong style={{ color: 'var(--ark-accent-ice)' }}>ENGINE_TEST</strong> · 独立剧情引擎测试脚本（不影响原著九章解锁进度）
            </span>
            <button
              type="button"
              onClick={() => void engine.exitEngineTest()}
              className="ark-btn ark-btn-ghost min-h-[24px] px-2 py-0.5 text-[11px]"
            >
              退出测试并返回第一章
            </button>
          </div>
        )}

        {/* 剧情节点异常降级提示（不崩毁界面，支持一键恢复） */}
        {state.storyError && (
          <div
            className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 text-xs"
            style={{
              backgroundColor: 'rgba(42, 16, 20, 0.92)',
              border: '1px solid var(--ark-danger)',
              color: 'var(--ark-text-primary)',
            }}
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--ark-danger)' }} />
              <span>{state.storyError}</span>
            </div>
            <button
              type="button"
              onClick={() => void engine.recoverFromStoryError()}
              className="ark-btn ark-btn-secondary min-h-[26px] px-2.5 py-0.5 text-[11px]"
            >
              <RotateCcw className="h-3 w-3" />
              <span>恢复安全节点</span>
            </button>
          </div>
        )}

        {/* 玩家选项区域（支持可用与条件未满足置灰两态） */}
        {hasChoices && (
          <div className="flex flex-wrap justify-center gap-2">
            {evaluatedChoices.map(({ option, available, lockedReason }) => (
              <button
                key={option.choiceId}
                type="button"
                disabled={!available}
                onClick={() => {
                  if (available) {
                    engine.selectChoice(option.choiceId);
                  }
                }}
                className={`ark-btn text-xs sm:text-sm ${
                  available ? 'ark-btn-primary' : 'ark-btn-secondary opacity-55'
                }`}
                title={available ? option.canonImpactNote : lockedReason}
              >
                {!available && <Lock className="h-3 w-3 shrink-0" style={{ color: 'var(--ark-text-muted)' }} />}
                <span>{option.text}</span>
                {!available && lockedReason && (
                  <span className="text-[11px] font-mono-tabular" style={{ color: 'var(--ark-text-muted)' }}>
                    ({lockedReason})
                  </span>
                )}
                {available && <ChevronRight className="h-3.5 w-3.5" style={{ color: 'var(--ark-accent-ice)' }} />}
              </button>
            ))}
          </div>
        )}

        {/* 主对话面板 */}
        <div
          className={`ark-panel ${isCompactLandscape ? 'px-3.5 py-2' : 'px-4 py-3.5 sm:px-6 sm:py-4'}`}
          style={{
            backgroundColor: isNarration ? 'rgba(8, 12, 20, 0.88)' : 'var(--ark-panel-bg)',
            borderColor: isNarration ? 'var(--ark-border-hairline)' : 'var(--ark-border-strong)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              {isNarration ? (
                <span className="text-xs font-mono-tabular tracking-widest" style={{ color: 'var(--ark-text-muted)' }}>
                  {nodeType === 'sceneTransition'
                    ? '场景切换 · TRANSITION'
                    : nodeType === 'chapterEnd'
                      ? '章节节点 · CHAPTER END'
                      : nodeType === 'event'
                        ? `${node?.speakerName ?? '事件'} · EVENT`
                        : '旁白 · NARRATION'}
                </span>
              ) : (
                <>
                  <span className="text-sm font-semibold tracking-wide" style={{ color: 'var(--ark-accent-ice)' }}>
                    {node?.speakerName}
                  </span>
                  {node?.speakerId && (
                    <span className="text-[11px] font-mono-tabular" style={{ color: 'var(--ark-text-muted)' }}>
                      {node.speakerId}
                    </span>
                  )}
                </>
              )}
              {state.dialogueAutoPlay && (
                <span className="text-[11px] font-mono-tabular" style={{ color: 'var(--ark-accent-ice)' }}>
                  {state.dialogueAutoPlayPaused
                    ? `· 自动已暂停（${state.dialogueAutoPlayPauseReason ?? '暂停中'}）`
                    : '· 自动播放中'}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
              {/* 自动播放开关 + 暂停/恢复 */}
              {!state.dialogueAutoPlay ? (
                <button
                  type="button"
                  onClick={() => engine.toggleAutoPlay()}
                  className={`ark-btn ark-btn-ghost px-2 py-0.5 text-[11px] ${
                    isCompactLandscape ? 'min-h-[26px]' : 'min-h-[30px]'
                  }`}
                  title="开启自动播放"
                >
                  <Play className="h-3 w-3" />
                  <span>自动</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      state.dialogueAutoPlayPaused
                        ? engine.resumeAutoPlay()
                        : engine.pauseAutoPlay('玩家手动暂停')
                    }
                    className={`ark-btn ark-btn-secondary px-2 py-0.5 text-[11px] ${
                      isCompactLandscape ? 'min-h-[26px]' : 'min-h-[30px]'
                    }`}
                    title={state.dialogueAutoPlayPaused ? '恢复自动播放' : '暂停自动播放'}
                  >
                    {state.dialogueAutoPlayPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
                    <span>{state.dialogueAutoPlayPaused ? '继续自动' : '暂停自动'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => engine.toggleAutoPlay()}
                    className={`ark-btn ark-btn-ghost px-2 py-0.5 text-[11px] ${
                      isCompactLandscape ? 'min-h-[26px]' : 'min-h-[30px]'
                    }`}
                    title="停止自动播放"
                  >
                    <Square className="h-2.5 w-2.5" />
                    <span>停</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={onOpenLog}
                className={`ark-btn ark-btn-ghost px-2 py-0.5 text-[11px] ${
                  isCompactLandscape ? 'min-h-[26px]' : 'min-h-[30px]'
                }`}
              >
                <History className="h-3 w-3" />
                <span>回看</span>
              </button>

              <button
                type="button"
                onClick={handlePrimaryButtonClick}
                disabled={!canAdvance && !canContinueChapter}
                className={`ark-btn ark-btn-primary px-3 py-0.5 text-xs ${
                  isCompactLandscape ? 'min-h-[26px]' : 'min-h-[30px]'
                }`}
              >
                <span>{advanceLabel}</span>
                {(canAdvance || canContinueChapter) && (
                  <ChevronRight className="h-3.5 w-3.5" style={{ color: 'var(--ark-accent-ice)' }} />
                )}
              </button>
            </div>
          </div>

          {/* 点击对话区正文：首次点击补全当前句，再次点击进入下一句（终章节点进入终幕全景） */}
          <div
            role="button"
            tabIndex={canAdvance || isFinalPartEndReady ? 0 : -1}
            onClick={(e) => {
              e.stopPropagation();
              handlePrimaryClick();
            }}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && (canAdvance || isFinalPartEndReady)) {
                e.preventDefault();
                handlePrimaryClick();
              }
            }}
            aria-label={
              isTyping
                ? '点击立即显示完整台词'
                : isFinalPartEndReady
                  ? '点击进入第一部终幕画面'
                  : '点击推进下一句对话'
            }
            className={`overflow-y-auto select-none ${
              isCompactLandscape
                ? 'mt-1.5 min-h-[34px] max-h-[60px] text-[13px] leading-snug'
                : 'mt-2.5 min-h-[48px] max-h-[96px] text-sm leading-relaxed sm:text-[15px]'
            } ${isNarration ? 'text-center' : 'text-left'} ${
              canAdvance || isFinalPartEndReady ? 'cursor-pointer' : 'cursor-default'
            }`}
            style={{ color: 'var(--ark-text-primary)' }}
          >
            <DialogueTypewriterText
              engine={engine}
              node={node}
              playbackState={state.dialoguePlaybackState}
              initialText={state.dialogueVisibleText}
            />
          </div>
        </div>
      </div>
    </div>
  );
});
