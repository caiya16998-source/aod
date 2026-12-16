import type { EventBus } from '../core/EventBus';
import type { DialogueNode, PortraitSlotPosition } from '../story/StoryTypes';
import type {
  ActivePortraitState,
  CharacterData,
  CharacterExpression,
  CharacterPresentationCommand,
  CharacterPresentationResult,
  CustomPortraitCoords,
  PortraitAssetCacheStats,
  PortraitAssetEntry,
} from './CharacterTypes';
import { PortraitAssetLoader, type PortraitImageFetchFn } from './PortraitAssetLoader';
import { PortraitManager } from './PortraitManager';

/**
 * 人物与演出总控管理器（第05阶段）：
 * 1. 维护七位独立人物定义与立绘资源清单（陆恒 CH_LUHENG 与陆默 CH_LUMO 严格分离）。
 * 2. 协调 PortraitManager（舞台状态、表情/姿态回退、18 类电影化演出）与 PortraitAssetLoader（按需加载、缓存、预加载）。
 * 3. 与 StoryEngine / EventBus 解耦，仅通过清晰 API 与事件通信。
 */
export class CharacterManager {
  private characters = new Map<string, CharacterData>();
  private assetLoader: PortraitAssetLoader;
  private portraitManager: PortraitManager;

  constructor(portraitManager?: PortraitManager, eventBus?: EventBus) {
    this.assetLoader = portraitManager?.getAssetLoader() ?? new PortraitAssetLoader();
    this.portraitManager = portraitManager ?? new PortraitManager(this.assetLoader, eventBus);
  }

  public setEventBus(eventBus: EventBus): void {
    this.portraitManager.setEventBus(eventBus);
  }

  public getPortraitManager(): PortraitManager {
    return this.portraitManager;
  }

  public getAssetLoader(): PortraitAssetLoader {
    return this.assetLoader;
  }

  public setCustomImageLoader(loader: PortraitImageFetchFn | null): void {
    this.assetLoader.setCustomLoader(loader);
  }

  public registerCharacters(list: CharacterData[]): void {
    for (const character of list) {
      this.characters.set(character.characterId, character);
    }
  }

  /**
   * 运行时更新或补充单个角色的资源清单条目（供测试场景或后续美术资产热替换使用）。
   */
  public registerPortraitAssetEntry(characterId: string, entry: PortraitAssetEntry): boolean {
    const character = this.characters.get(characterId);
    if (!character || entry.characterId !== characterId) return false;

    const idx = character.portraitManifest.findIndex(
      (item) =>
        item.assetId === entry.assetId ||
        (entry.assetType !== 'avatar' &&
          entry.assetType !== 'thumbnail' &&
          item.assetType !== 'avatar' &&
          item.assetType !== 'thumbnail' &&
          item.expressionId === entry.expressionId &&
          item.poseId === entry.poseId),
    );
    if (idx >= 0) {
      const prevEntry = character.portraitManifest[idx];
      this.assetLoader.invalidateAsset(prevEntry.assetId);
      if (prevEntry.src !== entry.src) {
        this.assetLoader.invalidateBySrc(prevEntry.src);
      }
      character.portraitManifest[idx] = { ...entry };
    } else {
      character.portraitManifest.push({ ...entry });
    }
    this.assetLoader.invalidateAsset(entry.assetId);

    if (
      entry.assetType !== 'avatar' &&
      entry.assetType !== 'thumbnail' &&
      !character.availableExpressions.includes(entry.expressionId)
    ) {
      character.availableExpressions.push(entry.expressionId);
    }
    if (
      entry.assetType !== 'avatar' &&
      entry.assetType !== 'thumbnail' &&
      !character.availablePoses.includes(entry.poseId)
    ) {
      character.availablePoses.push(entry.poseId);
    }
    return true;
  }

  public getCharacter(characterId: string): CharacterData | undefined {
    return this.characters.get(characterId);
  }

  public listCharacters(): CharacterData[] {
    return Array.from(this.characters.values());
  }

  public getCount(): number {
    return this.characters.size;
  }

  public subscribeStage(listener: (portraits: ActivePortraitState[]) => void): () => void {
    return this.portraitManager.subscribe(listener);
  }

  public setReducedMotion(enabled: boolean): void {
    this.portraitManager.setReducedMotion(enabled);
  }

  public setFirstPersonPovGuard(active: boolean, protagonistCharacterId: string | null = 'CH_LUMO'): void {
    this.portraitManager.setFirstPersonPovGuard(active, protagonistCharacterId);
  }

  public showOnStage(
    characterId: string,
    options?: {
      expression?: CharacterExpression;
      poseId?: string;
      position?: PortraitSlotPosition;
      customCoords?: CustomPortraitCoords;
      clothingId?: string;
      speaking?: boolean;
      scale?: number;
      layer?: number;
      opacity?: number;
      allowDuringFirstPersonPov?: boolean;
    },
  ): ActivePortraitState | null {
    const character = this.characters.get(characterId);
    if (!character) return null;
    return this.portraitManager.show(character, options);
  }

  public changeExpression(
    characterId: string,
    expression: CharacterExpression,
    durationMs?: number,
  ): ActivePortraitState | null {
    const character = this.characters.get(characterId);
    if (!character) return null;
    return this.portraitManager.setExpression(character, expression, durationMs);
  }

  public changePose(
    characterId: string,
    poseId: string,
    durationMs?: number,
  ): ActivePortraitState | null {
    const character = this.characters.get(characterId);
    if (!character) return null;
    return this.portraitManager.setPose(character, poseId, durationMs);
  }

  public moveCharacter(
    characterId: string,
    position: PortraitSlotPosition,
    customCoords?: CustomPortraitCoords,
    durationMs?: number,
  ): ActivePortraitState | null {
    return this.portraitManager.moveCharacter(characterId, position, customCoords, durationMs);
  }

  public focusSpeaker(characterId: string | null, dimOthers = true): void {
    this.portraitManager.setSpeaker(characterId, dimOthers);
  }

  public dimCharacter(characterId: string, opacity?: number): void {
    this.portraitManager.dimCharacter(characterId, opacity);
  }

  public restoreCharacter(characterId?: string): void {
    this.portraitManager.restoreCharacter(characterId);
  }

  public setCharacterScale(characterId: string, scale: number, durationMs?: number): ActivePortraitState | null {
    return this.portraitManager.setScale(characterId, scale, durationMs);
  }

  public setCharacterLayer(characterId: string, layer: number): ActivePortraitState | null {
    return this.portraitManager.setLayer(characterId, layer);
  }

  public hideFromStage(characterId: string): void {
    this.portraitManager.hide(characterId);
  }

  public clearStage(): void {
    this.portraitManager.clearAll();
  }

  public restoreStage(slots: ActivePortraitState[]): void {
    this.portraitManager.restoreSlots(slots, this.characters);
  }

  public getStageVersion(): number {
    return this.portraitManager.getStageVersion();
  }

  public executePresentation(cmd: CharacterPresentationCommand): Promise<CharacterPresentationResult> {
    return this.portraitManager.executePresentation(this.characters, cmd);
  }

  public skipActivePresentations(forceAll = false): number {
    return this.portraitManager.skipActivePresentations(forceAll);
  }

  public isPresenting(): boolean {
    return this.portraitManager.isPresenting();
  }

  public getActivePortraits(): ActivePortraitState[] {
    return this.portraitManager.listActive();
  }

  public getPortraitSlot(characterId: string): ActivePortraitState | undefined {
    return this.portraitManager.getSlot(characterId);
  }

  /**
   * 按剧情节点前瞻预加载即将登场的角色立绘（仅预加载指定节点所需条目，绝不一次性加载全库）。
   */
  public async preloadForNodes(nodes: DialogueNode[]): Promise<number> {
    const entries: PortraitAssetEntry[] = [];
    for (const node of nodes) {
      if (node.speakerId) {
        const ch = this.characters.get(node.speakerId);
        if (ch) {
          const exp = (node.expression || ch.defaultExpression) as CharacterExpression;
          const pose = node.poseId ?? ch.defaultPose;
          const match =
            ch.portraitManifest.find(
              (m) => m.expressionId === exp && m.poseId === pose && m.assetType !== 'avatar',
            ) ?? ch.portraitManifest.find((m) => m.assetType === 'default');
          if (match) entries.push(match);
        }
      }
      if (node.actions) {
        for (const action of node.actions) {
          if ('characterId' in action && typeof action.characterId === 'string') {
            const ch = this.characters.get(action.characterId);
            if (ch) {
              const exp =
                ('expression' in action && action.expression ? action.expression : ch.defaultExpression) as CharacterExpression;
              const pose = ('poseId' in action && action.poseId ? action.poseId : ch.defaultPose) as string;
              const match =
                ch.portraitManifest.find(
                  (m) => m.expressionId === exp && m.poseId === pose && m.assetType !== 'avatar',
                ) ?? ch.portraitManifest.find((m) => m.assetType === 'default');
              if (match) entries.push(match);
            }
          }
        }
      }
    }
    if (entries.length === 0) return 0;
    const loaded = await this.assetLoader.preloadAssets(entries);
    return loaded.length;
  }

  public getAssetCacheStats(): PortraitAssetCacheStats {
    return this.assetLoader.getStats();
  }

  public pruneUnusedAssetCache(maxIdleEntries = 24): number {
    return this.assetLoader.pruneUnusedCache(maxIdleEntries);
  }

  public clearUnusedAssetCache(): number {
    return this.assetLoader.clearUnusedCache();
  }

  public dispose(): void {
    this.portraitManager.dispose();
  }
}
