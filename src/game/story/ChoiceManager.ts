import type { ChoiceOption, EvaluatedChoice, StoryCondition } from './StoryTypes';
import type { ChoiceRecord } from '../storage/StorageTypes';

export interface ConditionContext {
  flags: Record<string, string | number | boolean>;
  exploredHotspots: Set<string>;
  unlockedArchives: Set<string>;
  discoveredClues?: Set<string>;
  completedChapters?: Set<string>;
  choiceHistory: ChoiceRecord[];
}

export class ChoiceManager {
  private history: ChoiceRecord[] = [];
  private lockedChoiceKeys = new Set<string>();

  /**
   * 评估全部选项条件：
   * 默认隐藏不满足条件的选项；当 hideWhenUnavailable === false 时返回不可选状态以供 UI 置灰展示。
   */
  public evaluateChoices(choices: ChoiceOption[], ctx: ConditionContext): EvaluatedChoice[] {
    const result: EvaluatedChoice[] = [];
    for (const option of choices) {
      const available =
        !option.conditions || option.conditions.length === 0
          ? true
          : option.conditions.every((cond) => this.evaluateCondition(cond, ctx));

      if (!available && option.hideWhenUnavailable !== false) {
        continue;
      }

      result.push({
        option,
        available,
        lockedReason: available ? undefined : option.disabledDisplayText ?? '未满足前置条件',
      });
    }
    return result;
  }

  public getAvailableChoices(choices: ChoiceOption[], ctx: ConditionContext): ChoiceOption[] {
    return this.evaluateChoices(choices, ctx)
      .filter((entry) => entry.available)
      .map((entry) => entry.option);
  }

  public tryLockSelection(nodeId: string, choiceId: string): boolean {
    const key = `${nodeId}::${choiceId}`;
    if (this.lockedChoiceKeys.has(key)) {
      return false;
    }
    this.lockedChoiceKeys.add(key);
    return true;
  }

  public unlockNodeSelections(nodeId: string): void {
    const prefix = `${nodeId}::`;
    for (const key of Array.from(this.lockedChoiceKeys)) {
      if (key.startsWith(prefix)) {
        this.lockedChoiceKeys.delete(key);
      }
    }
  }

  public clearLocks(): void {
    this.lockedChoiceKeys.clear();
  }

  public recordChoice(nodeId: string, option: ChoiceOption, chapterId?: string): ChoiceRecord | null {
    if (option.recordChoice === false) {
      return null;
    }
    const record: ChoiceRecord = {
      chapterId,
      nodeId,
      choiceId: option.choiceId,
      choiceText: option.text,
      resultFlags: option.setFlags ? { ...option.setFlags } : undefined,
      timestamp: Date.now(),
    };
    this.history.push(record);
    return record;
  }

  public getHistory(): ChoiceRecord[] {
    return this.history.map((item) => ({ ...item }));
  }

  public restoreHistory(records: ChoiceRecord[]): void {
    this.history = records.map((item) => ({ ...item }));
    this.lockedChoiceKeys.clear();
  }

  public evaluateCondition(condition: StoryCondition, ctx: ConditionContext): boolean {
    switch (condition.type) {
      case 'hotspot_explored':
        return ctx.exploredHotspots.has(condition.key);
      case 'archive_unlocked':
        return ctx.unlockedArchives.has(condition.key);
      case 'clue_discovered':
        return Boolean(ctx.discoveredClues?.has(condition.key));
      case 'choice_made':
        return ctx.choiceHistory.some((entry) => entry.choiceId === condition.key);
      case 'flag': {
        const current = ctx.flags[condition.key];
        const op = condition.operator ?? 'eq';
        if (op === 'has') return current !== undefined && current !== false;
        if (op === 'not_has') return current === undefined || current === false;
        if (op === 'neq') return current !== condition.value;
        if (op === 'gte') {
          return typeof current === 'number' && typeof condition.value === 'number' && current >= condition.value;
        }
        if (op === 'lte') {
          return typeof current === 'number' && typeof condition.value === 'number' && current <= condition.value;
        }
        return current === (condition.value ?? true);
      }
      case 'chapter_completed':
        return Boolean(
          ctx.completedChapters?.has(condition.key) || ctx.flags[`chapter_completed_${condition.key}`],
        );
      default:
        return true;
    }
  }
}
