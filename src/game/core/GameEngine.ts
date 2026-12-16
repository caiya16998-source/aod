import type { ScreenRouteId } from '../../app/routes/screenRoutes';
import { PART1_ARCHIVES } from '../../data/archives';
import { PART1_AUDIO_TRACKS } from '../../data/audio';
import { PART1_CHAPTERS } from '../../data/chapters';
import { ENGINE_TEST_ENTRY_NODE_ID } from '../../data/chapters/chapter01/engineTest';
import { PART1_CHARACTERS } from '../../data/characters';
import {
  CHARACTER_TEST_STORY_NODES,
  CHARACTER_TEST_SUITES,
  type CharacterTestId,
} from '../../data/characters/characterTest';
import { ENGINE_TEST_NODES, PART1_STORY_NODES } from '../../data/dialogues';
import { PART1_HOTSPOTS } from '../../data/hotspots';
import { PART1_RESOURCE_MANIFEST } from '../../data/resources/manifest';
import { PART1_SCENES, PART1_SHOTS } from '../../data/scenes';
import {
  SCENE_TEST_HOTSPOTS,
  SCENE_TEST_SCENES,
  SCENE_TEST_SHOTS,
  SCENE_TEST_STORY_NODES,
  type SceneTestId,
} from '../../data/scenes/sceneTest';
import { ArchiveManager } from '../archive/ArchiveManager';
import type { ArchiveCategory } from '../archive/ArchiveTypes';
import { AudioManager } from '../audio/AudioManager';
import { CharacterManager } from '../character/CharacterManager';
import type {
  CharacterPresentationCommand,
  CharacterPresentationResult,
} from '../character/CharacterTypes';
import { CameraManager, type ShotCompletionResult } from '../scene/CameraManager';
import { HotspotManager, type HotspotTriggerResult } from '../scene/HotspotManager';
import { SceneManager } from '../scene/SceneManager';
import type { HotspotData, Vector3Tuple } from '../scene/SceneTypes';
import { TransitionManager } from '../scene/TransitionManager';
import { SaveManager } from '../storage/SaveManager';
import { SettingsManager } from '../storage/SettingsManager';
import type { GameSettings, SaveData, StoryRuntimeStatus } from '../storage/StorageTypes';
import { ChapterManager, type ChapterProgressStatus } from '../story/ChapterManager';
import { ChoiceManager, type ConditionContext } from '../story/ChoiceManager';
import { DialogueManager, resolveNodeType } from '../story/DialogueManager';
import { StoryEngine, type StoryAdvanceOutcome } from '../story/StoryEngine';
import { EventBus } from './EventBus';
import { GAME_CONFIG } from './GameConfig';
import { GameState, type GameStateSnapshot, type SubsystemStatus } from './GameState';
import { ResourceManager } from './ResourceManager';

/**
 * 《末日方舟》核心游戏引擎总控（单例协调器）。
 * 严格遵循模块化边界：各子系统通过明确接口与 EventBus 通信，互不越权访问内部状态。
 */
export class GameEngine {
  public readonly eventBus: EventBus;
  public readonly state: GameState;
  public readonly resourceManager: ResourceManager;
  public readonly settingsManager: SettingsManager;
  public readonly saveManager: SaveManager;
  public readonly chapterManager: ChapterManager;
  public readonly dialogueManager: DialogueManager;
  public readonly choiceManager: ChoiceManager;
  public readonly storyEngine: StoryEngine;
  public readonly cameraManager: CameraManager;
  public readonly transitionManager: TransitionManager;
  public readonly hotspotManager: HotspotManager;
  public readonly sceneManager: SceneManager;
  public readonly characterManager: CharacterManager;
  public readonly audioManager: AudioManager;
  public readonly archiveManager: ArchiveManager;

  private initialized = false;
  private initPromise: Promise<void> | null = null;
  private unsubscribers: Array<() => void> = [];
  private playTimeInterval: ReturnType<typeof setInterval> | null = null;
  private autoSavedCheckpointNodes = new Set<string>();

  // 第04/05阶段：场景、镜头与人物异步演出等待锁（令牌集合，防止已跳过旧任务的 finally 误解锁新任务）
  private nextLockTokenId = 1;
  private pendingSceneWaitTokens = new Set<number>();
  private pendingShotWaitTokens = new Set<number>();
  private pendingCharacterWaitTokens = new Set<number>();
  private lastSyncedPortraitVersion = -1;

  constructor() {
    this.eventBus = new EventBus();
    this.state = new GameState();
    this.resourceManager = new ResourceManager(this.eventBus);
    this.settingsManager = new SettingsManager(this.eventBus);
    this.saveManager = new SaveManager(this.eventBus);

    this.chapterManager = new ChapterManager();
    this.dialogueManager = new DialogueManager(this.eventBus);
    this.choiceManager = new ChoiceManager();
    this.storyEngine = new StoryEngine(
      this.eventBus,
      this.chapterManager,
      this.dialogueManager,
      this.choiceManager,
    );

    this.cameraManager = new CameraManager(GAME_CONFIG.targetAspectRatio, this.eventBus);
    this.transitionManager = new TransitionManager(this.eventBus);
    this.hotspotManager = new HotspotManager(this.eventBus);
    this.sceneManager = new SceneManager(
      this.eventBus,
      this.resourceManager,
      this.cameraManager,
      this.transitionManager,
    );

    this.characterManager = new CharacterManager(undefined, this.eventBus);
    this.audioManager = new AudioManager(this.eventBus, this.resourceManager);
    this.archiveManager = new ArchiveManager(this.eventBus);
  }

  public async initialize(): Promise<void> {
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = this.performInitialize();
    return this.initPromise;
  }

  private async performInitialize(): Promise<void> {
    // 1. 注册统一数据资产、九章清单、正式剧情节点以及独立隔离的 ENGINE_TEST / SCENE_TEST 套件
    this.resourceManager.registerMany(PART1_RESOURCE_MANIFEST);
    this.chapterManager.registerChapters(PART1_CHAPTERS);
    this.characterManager.registerCharacters(PART1_CHARACTERS);
    this.sceneManager.registerScenes(PART1_SCENES);
    this.sceneManager.registerScenes(SCENE_TEST_SCENES);
    this.cameraManager.registerShots(PART1_SHOTS);
    this.cameraManager.registerShots(SCENE_TEST_SHOTS);
    this.hotspotManager.registerHotspots(PART1_HOTSPOTS);
    this.hotspotManager.registerHotspots(SCENE_TEST_HOTSPOTS);
    this.storyEngine.registerNodes(PART1_STORY_NODES);
    this.storyEngine.registerNodes(ENGINE_TEST_NODES);
    this.storyEngine.registerNodes(SCENE_TEST_STORY_NODES);
    this.storyEngine.registerNodes(CHARACTER_TEST_STORY_NODES);
    this.audioManager.registerTracks(PART1_AUDIO_TRACKS);
    this.archiveManager.registerEntries(PART1_ARCHIVES);

    // 校验所有已注册剧情节点图引用完整性
    const validCharacterIds = new Set(PART1_CHARACTERS.map((c) => c.characterId));
    const validationReport = this.storyEngine.validateGraph(validCharacterIds);

    // 2. 加载持久化设置与存档引擎
    const loadedSettings = this.settingsManager.load();
    this.applySettingsSideEffects(loadedSettings);
    const storageBackend = await this.saveManager.initialize();

    // 3. 绑定核心跨模块事件与逐字演出同步（集中注册，杜绝重复监听）
    this.dialogueManager.setAutoAdvanceHandler(() => {
      this.advanceDialogue('auto');
    });
    this.bindCoreEvents();

    // 4. 预加载第一章入口状态（启动停留在主菜单时不启动后台逐字计时器）
    await this.enterChapter('CH_01', false, true);

    // 5. 生成真实系统初始化报告
    const webgl = this.sceneManager.getCapability();
    const resSummary = this.resourceManager.getSummary();
    const lifecycle = this.sceneManager.getLifecycleStats();
    const subsystems: SubsystemStatus[] = [
      {
        id: 'story',
        name: '剧情与对话演出系统',
        ready: this.chapterManager.getCount() === GAME_CONFIG.totalChapters && validationReport.valid,
        detail: `已注册 ${this.chapterManager.getCount()}/9 章 · ${this.storyEngine.getNodeCount()} 个节点 · 图校验${validationReport.valid ? '通过' : '异常'}`,
      },
      {
        id: 'scene',
        name: '3D 场景与电影化镜头系统',
        ready: true,
        detail: `${this.sceneManager.listScenes().length} 个场景（含 5 组独立 SCENE_TEST）· ${PART1_SHOTS.length + SCENE_TEST_SHOTS.length} 个分镜 · 单一 Renderer`,
      },
      {
        id: 'character',
        name: '2D 人物立绘与电影化演出系统',
        ready: this.characterManager.getCount() === 7,
        detail: `已注册 ${this.characterManager.getCount()} 名独立人物（18 类演出动作 · 7 组 CHARACTER_TEST · 陆恒/陆默分离）`,
      },
      {
        id: 'hotspot',
        name: '场景热点探索系统',
        ready: this.hotspotManager.getCount() > 0,
        detail: `已注册 ${this.hotspotManager.getCount()} 处热点（悬停/点击/条件/防重）`,
      },
      {
        id: 'resource',
        name: '统一资源注册系统',
        ready: resSummary.total > 0,
        detail: `清单 ${resSummary.total} 项 · 待制作占位 ${resSummary.missing} 项（安全降级生效）`,
      },
      {
        id: 'audio',
        name: '多通道音频系统',
        ready: this.audioManager.getCount() > 0,
        detail: `已登记 ${this.audioManager.getCount()} 条 BGM/环境音/音效轨道`,
      },
      {
        id: 'archive',
        name: '档案记录系统',
        ready: this.archiveManager.getCount() > 0,
        detail: `已登记 ${this.archiveManager.getCount()} 条人物/科技/探索档案`,
      },
      {
        id: 'storage',
        name: '存档与设置系统',
        ready: true,
        detail: `${storageBackend === 'indexeddb' ? 'IndexedDB 已就绪' : '内存回退模式'} · Schema v${GAME_CONFIG.saveSchemaVersion}`,
      },
    ];

    this.initialized = true;
    this.state.update({
      initialized: true,
      settings: loadedSettings,
      unlockedArchives: this.archiveManager.getUnlockedIds(),
      storyValidationReport: validationReport,
      subsystems,
      diagnostics: {
        webglSupported: webgl.supported,
        isSoftwareGl: webgl.isSoftwareGl,
        gpuRenderer: webgl.rendererLabel,
        storageBackend,
        activeSceneId: this.sceneManager.getCurrentScene()?.sceneId ?? null,
        activeShotId: this.cameraManager.getCurrentShot()?.shotId ?? null,
        rendererCreationCount: lifecycle.rendererCreationCount,
        cachedSceneCount: lifecycle.cachedSceneIds.length,
        disposedSceneCount: lifecycle.disposedSceneCount,
        resourceSummary: resSummary,
        portraitCacheStats: this.characterManager.getAssetCacheStats(),
      },
    });

    this.startPlayTimeClock();
    this.eventBus.emit('engine:initialized', {
      timestamp: Date.now(),
      subsystemsReady: subsystems.filter((s) => s.ready).length,
    });
  }

  public getSnapshot(): GameStateSnapshot {
    return this.state.getSnapshot();
  }

  public subscribe(listener: (snapshot: GameStateSnapshot) => void): () => void {
    return this.state.subscribe(listener);
  }

  public navigateTo(screen: ScreenRouteId): void {
    const prevScreen = this.state.getSnapshot().activeScreen;
    if (prevScreen === 'gameplay' && screen !== 'gameplay') {
      this.skipPresentation();
      if (screen === 'main-menu' || screen === 'chapter-select') {
        this.dialogueManager.resetPlaybackForExit();
      } else {
        this.dialogueManager.pauseAutoPlay('已切换至功能界面');
        this.dialogueManager.pauseTyping();
      }
    } else if (prevScreen !== 'gameplay' && screen === 'gameplay') {
      this.dialogueManager.resumeTyping();
    }
    this.state.update({ activeScreen: screen });
  }

  public openArchive(category: 'all' | ArchiveCategory = 'all'): void {
    this.dialogueManager.pauseAutoPlay('已打开档案系统');
    this.dialogueManager.pauseTyping();
    this.state.update({
      archiveFilterCategory: category,
      activeScreen: 'archive',
    });
  }

  public toggleHotspotHints(): void {
    const current = this.state.getSnapshot().settings.showHotspotHints;
    this.updateSettings({ showHotspotHints: !current });
  }

  public clearRequestedHologramPanel(): void {
    if (this.state.getSnapshot().requestedHologramPanel !== null) {
      this.state.update({ requestedHologramPanel: null });
    }
  }

  public getChapterProgressStatus(chapterId: string): ChapterProgressStatus {
    const snap = this.state.getSnapshot();
    return this.chapterManager.getProgressStatus(
      chapterId,
      snap.currentChapterId,
      new Set(snap.visitedChapters),
      new Set(snap.completedChapters),
      snap.flags,
    );
  }

  public mountViewport(container: HTMLElement): boolean {
    const ok = this.sceneManager.mount(container);
    this.syncHotspotPresentation();
    this.syncLifecycleDiagnostics();
    return ok;
  }

  public unmountViewport(): void {
    this.sceneManager.unmount();
    this.syncLifecycleDiagnostics();
  }

  public async enterChapter(chapterId: string, switchToGameplay = true, immediateText = false): Promise<void> {
    const chapter = this.chapterManager.getChapter(chapterId);
    if (!chapter) return;

    this.skipPresentation();
    this.dialogueManager.resetPlaybackForExit();
    const sceneToken = this.beginPresentationLock('scene');
    try {
      await this.sceneManager.loadScene(chapter.firstSceneId, 'fade_black');
    } finally {
      this.endPresentationLock('scene', sceneToken);
    }

    this.characterManager.clearStage();
    // 第六章《陆默》严格保持陆默第一人称视角，防护陆默自身立绘误覆盖主观镜头
    this.characterManager.setFirstPersonPovGuard(
      chapter.povMode === 'first_person',
      chapter.povCharacterId,
    );
    const entryNode = this.storyEngine.enterChapter(chapterId, this.buildConditionContext(), {
      immediateText,
    });

    const activeShotId = entryNode?.shotId ?? this.cameraManager.getCurrentShot()?.shotId ?? '';
    const scene = this.sceneManager.getCurrentScene();
    if (scene?.musicId) {
      void this.audioManager.play(scene.musicId);
    }

    const snap = this.state.getSnapshot();
    const pendingFlags = this.storyEngine.consumePendingFlags();
    const nextVisited =
      switchToGameplay && !snap.visitedChapters.includes(chapter.chapterId)
        ? [...snap.visitedChapters, chapter.chapterId]
        : snap.visitedChapters;

    this.syncRuntimeState({
      currentChapterId: chapter.chapterId,
      currentSceneId: chapter.firstSceneId,
      currentShotId: activeShotId,
      visitedChapters: nextVisited,
      flags: { ...snap.flags, ...pendingFlags },
      isEngineTestMode: false,
      isSceneTestMode: false,
      activeSceneTestId: null,
      isCharacterTestMode: false,
      activeCharacterTestId: null,
      storyError: this.storyEngine.getLastError(),
      sceneError: this.sceneManager.getLastError(),
      characterError: null,
      activeScreen: switchToGameplay ? 'gameplay' : snap.activeScreen,
    });
  }

  /**
   * 启动独立隔离的 ENGINE_TEST 剧情引擎测试脚本（不污染正式章节解锁状态）。
   */
  public async startEngineTest(immediateText = false): Promise<void> {
    this.skipPresentation();
    this.dialogueManager.resetPlaybackForExit();
    const sceneToken = this.beginPresentationLock('scene');
    try {
      await this.sceneManager.loadScene('SC_HOSPITAL_01', 'fade_black');
    } finally {
      this.endPresentationLock('scene', sceneToken);
    }

    this.characterManager.clearStage();
    const entryNode = this.storyEngine.jumpToNode(ENGINE_TEST_ENTRY_NODE_ID, {
      restored: false,
      immediateText,
      source: 'system',
      context: this.buildConditionContext(),
    });

    const snap = this.state.getSnapshot();
    const pendingFlags = this.storyEngine.consumePendingFlags();
    this.syncRuntimeState({
      activeScreen: 'gameplay',
      currentChapterId: 'CH_01',
      currentSceneId: entryNode?.sceneId ?? 'SC_HOSPITAL_01',
      currentShotId: entryNode?.shotId ?? snap.currentShotId,
      flags: { ...snap.flags, ...pendingFlags },
      isEngineTestMode: true,
      isSceneTestMode: false,
      activeSceneTestId: null,
      isCharacterTestMode: false,
      activeCharacterTestId: null,
      storyError: this.storyEngine.getLastError(),
      characterError: null,
    });
  }

  public async exitEngineTest(): Promise<void> {
    await this.enterChapter('CH_01', true, false);
  }

  /**
   * 进入第04阶段独立 SCENE_TEST 测试场景（SCENE_TEST_01 ~ SCENE_TEST_05），绝不污染正式九章解锁进度。
   */
  public async enterSceneTest(sceneTestId: SceneTestId = 'SCENE_TEST_01', immediateText = true): Promise<void> {
    const targetScene = this.sceneManager.getScene(sceneTestId);
    if (!targetScene || !targetScene.isSceneTest) return;

    this.skipPresentation();
    this.dialogueManager.resetPlaybackForExit();
    this.characterManager.clearStage();
    this.hotspotManager.resetTestHotspots();

    // 测试模式确保热点提示开启以便直观测试热点交互
    if (!this.state.getSnapshot().settings.showHotspotHints) {
      this.updateSettings({ showHotspotHints: true });
    }

    const snapBefore = this.state.getSnapshot();
    const cleanedFlags = { ...snapBefore.flags };
    delete cleanedFlags.scene_test_gate_open;
    this.state.update({ flags: cleanedFlags });

    const sceneToken = this.beginPresentationLock('scene');
    try {
      await this.sceneManager.loadScene(sceneTestId, targetScene.transition ?? 'fade_black');
    } finally {
      this.endPresentationLock('scene', sceneToken);
    }

    if (targetScene.entryNodeId) {
      this.storyEngine.jumpToNode(targetScene.entryNodeId, {
        restored: false,
        immediateText,
        source: 'system',
        context: this.buildConditionContext(),
      });
    }

    const snap = this.state.getSnapshot();
    const pendingFlags = this.storyEngine.consumePendingFlags();
    this.syncRuntimeState({
      activeScreen: 'gameplay',
      currentChapterId: 'CH_01',
      currentSceneId: targetScene.sceneId,
      currentShotId: this.cameraManager.getCurrentShot()?.shotId ?? targetScene.defaultShotId ?? '',
      flags: { ...snap.flags, ...pendingFlags },
      isEngineTestMode: false,
      isSceneTestMode: true,
      activeSceneTestId: sceneTestId,
      isCharacterTestMode: false,
      activeCharacterTestId: null,
      storyError: this.storyEngine.getLastError(),
      sceneError: this.sceneManager.getLastError(),
      characterError: null,
    });
  }

  public async exitSceneTest(): Promise<void> {
    const activeTestId = this.state.getSnapshot().activeSceneTestId;
    if (activeTestId) {
      this.sceneManager.unloadScene(activeTestId);
    }
    this.hotspotManager.resetTestHotspots();
    await this.enterChapter('CH_01', true, false);
  }

  /**
   * 进入第05阶段独立 CHARACTER_TEST 测试套件（CHARACTER_TEST_01 ~ 07），与正式九章/ENGINE_TEST/SCENE_TEST 完全隔离。
   */
  public async enterCharacterTest(
    testId: CharacterTestId = 'CHARACTER_TEST_01',
    immediateText = true,
  ): Promise<void> {
    const suite = CHARACTER_TEST_SUITES[testId];
    if (!suite) return;

    this.skipPresentation();
    this.dialogueManager.resetPlaybackForExit();
    this.characterManager.clearStage();
    this.characterManager.setFirstPersonPovGuard(
      testId === 'CHARACTER_TEST_06',
      testId === 'CHARACTER_TEST_06' ? 'CH_LUMO' : null,
    );

    const sceneToken = this.beginPresentationLock('scene');
    try {
      await this.sceneManager.loadScene(suite.sceneId, 'fade_black');
    } finally {
      this.endPresentationLock('scene', sceneToken);
    }

    this.storyEngine.jumpToNode(suite.entryNodeId, {
      restored: false,
      immediateText,
      source: 'system',
      context: this.buildConditionContext(),
    });

    const snap = this.state.getSnapshot();
    const pendingFlags = this.storyEngine.consumePendingFlags();
    this.syncRuntimeState({
      activeScreen: 'gameplay',
      currentChapterId: 'CH_01',
      currentSceneId: suite.sceneId,
      currentShotId: this.cameraManager.getCurrentShot()?.shotId ?? snap.currentShotId,
      flags: { ...snap.flags, ...pendingFlags },
      isEngineTestMode: false,
      isSceneTestMode: false,
      activeSceneTestId: null,
      isCharacterTestMode: true,
      activeCharacterTestId: testId,
      storyError: this.storyEngine.getLastError(),
      sceneError: this.sceneManager.getLastError(),
      characterError: null,
    });
  }

  public async exitCharacterTest(): Promise<void> {
    this.characterManager.skipActivePresentations(true);
    this.characterManager.clearStage();
    this.characterManager.setFirstPersonPovGuard(false, null);
    this.characterManager.clearUnusedAssetCache();
    await this.enterChapter('CH_01', true, false);
  }

  /**
   * 统一电影化人物演出执行入口（支持 18 类动作、等待完成与可选协同镜头）。
   */
  public async runCharacterPresentation(
    cmd: CharacterPresentationCommand,
  ): Promise<CharacterPresentationResult> {
    if (cmd.linkedShotId) {
      void this.playShot(cmd.linkedShotId);
    }

    const shouldWait = Boolean(cmd.waitForCompletion);
    const charToken = shouldWait ? this.beginPresentationLock('character') : null;
    try {
      const result = await this.characterManager.executePresentation(cmd);
      this.syncPortraitsSnapshot(result.errorMessage ?? null);
      this.syncLifecycleDiagnostics();
      return result;
    } finally {
      if (charToken !== null) {
        this.endPresentationLock('character', charToken);
      }
    }
  }

  /**
   * 供 SCENE_TEST_01 验证卸载并重新进入当前场景（验证资源释放与重加载稳定性）。
   */
  public async unloadAndReloadCurrentScene(): Promise<boolean> {
    const sceneId = this.state.getSnapshot().currentSceneId;
    if (!sceneId) return false;
    this.sceneManager.unloadScene(sceneId);
    this.syncLifecycleDiagnostics();
    const reloaded = await this.sceneManager.loadScene(sceneId, 'fade_black');
    this.syncRuntimeState({
      currentSceneId: reloaded?.sceneId ?? sceneId,
      sceneError: this.sceneManager.getLastError(),
    });
    return Boolean(reloaded);
  }

  public toggleHotspotEnabledForTest(hotspotId: string): boolean {
    const wasDisabled = this.hotspotManager.isDisabled(hotspotId);
    if (wasDisabled) {
      this.hotspotManager.enableHotspots([hotspotId]);
    } else {
      this.hotspotManager.disableHotspots([hotspotId]);
    }
    this.syncHotspotPresentation();
    return !wasDisabled;
  }

  public async recoverFromStoryError(): Promise<void> {
    this.storyEngine.clearError();
    const snap = this.state.getSnapshot();
    if (snap.isEngineTestMode) {
      await this.startEngineTest(false);
    } else if (snap.isSceneTestMode && snap.activeSceneTestId) {
      await this.enterSceneTest(snap.activeSceneTestId as SceneTestId, true);
    } else if (snap.isCharacterTestMode && snap.activeCharacterTestId) {
      await this.enterCharacterTest(snap.activeCharacterTestId as CharacterTestId, true);
    } else {
      await this.enterChapter(snap.currentChapterId || 'CH_01', true, false);
    }
  }

  public advanceDialogue(
    source: 'manual' | 'auto' = 'manual',
    options?: { bypassCooldown?: boolean; immediateText?: boolean },
  ): StoryAdvanceOutcome {
    // 场景转场或镜头异步等待期间实施输入保护，防止剧情与镜头状态冲突
    if (this.isPresentationBusy()) {
      return { status: 'blocked', node: this.dialogueManager.getCurrentNode() };
    }

    const outcome = this.storyEngine.advance(this.buildConditionContext(), {
      source,
      bypassCooldown: options?.bypassCooldown,
      immediateText: options?.immediateText,
    });

    const snap = this.state.getSnapshot();
    const pendingFlags = this.storyEngine.consumePendingFlags();
    this.syncRuntimeState({
      flags: { ...snap.flags, ...pendingFlags },
      storyError: outcome.status === 'error' ? outcome.errorMessage ?? this.storyEngine.getLastError() : null,
    });
    return outcome;
  }

  public revealDialogueImmediately(): boolean {
    if (this.isPresentationBusy()) return false;
    const revealed = this.dialogueManager.revealAll();
    if (revealed) {
      this.syncRuntimeState();
    }
    return revealed;
  }

  public selectChoice(choiceId: string, options?: { immediateText?: boolean }): boolean {
    if (this.isPresentationBusy()) return false;

    const snap = this.state.getSnapshot();
    const result = this.storyEngine.selectChoice(choiceId, this.buildConditionContext(), options);
    if (!result) return false;

    const pendingFlags = this.storyEngine.consumePendingFlags();
    const updatedFlags = { ...snap.flags, ...pendingFlags };

    this.syncRuntimeState({
      flags: updatedFlags,
      choiceHistory: this.choiceManager.getHistory(),
      storyError: result.errorMessage ?? this.storyEngine.getLastError(),
    });
    return Boolean(result.nextNode);
  }

  public applyShot(shotId: string, immediate = false): void {
    void this.playShot(shotId, { immediate });
  }

  public async playShot(
    shotId: string,
    options?: { immediate?: boolean; instantCut?: boolean; waitForCompletion?: boolean },
  ): Promise<ShotCompletionResult> {
    const shot = this.cameraManager.getShot(shotId);
    if (!shot) {
      this.state.update({ sceneError: `镜头切换失败：未找到镜头 ID "${shotId}"` });
      return { shotId, sceneId: this.state.getSnapshot().currentSceneId, interrupted: true };
    }

    this.state.update({ sceneError: null, currentShotId: shot.shotId });
    this.eventBus.emit('shot:changed', { shot });

    if (options?.waitForCompletion) {
      const shotToken = this.beginPresentationLock('shot');
      try {
        const result = await this.cameraManager.playShot(shotId, {
          immediate: options.immediate,
          instantCut: options.instantCut,
        });
        this.syncRuntimeState({ currentShotId: shot.shotId });
        return result;
      } finally {
        this.endPresentationLock('shot', shotToken);
      }
    }

    const result = await this.cameraManager.playShot(shotId, {
      immediate: options?.immediate,
      instantCut: options?.instantCut,
    });
    this.syncRuntimeState({ currentShotId: shot.shotId });
    return result;
  }

  /**
   * 仅跳过当前镜头演出（不影响正在进行中的人物演出）。
   */
  public skipCameraShot(): void {
    this.cameraManager.skipCurrentShot();
    this.pendingShotWaitTokens.clear();
    this.syncPresentationLockState();
  }

  /**
   * 仅跳过当前可跳过的人物演出（不影响正在进行中的镜头演出）。
   */
  public skipCharacterPresentation(forceAll = false): void {
    this.characterManager.skipActivePresentations(forceAll);
    if (forceAll || !this.characterManager.isPresenting()) {
      this.pendingCharacterWaitTokens.clear();
    }
    this.syncPortraitsSnapshot();
    this.syncPresentationLockState();
  }

  /**
   * 玩家跳过当前转场、镜头或人物演出：安全结束动画、精确落位、清空定时器并解除等待锁。
   */
  public skipPresentation(): void {
    this.transitionManager.skip();
    this.cameraManager.skipCurrentShot();
    this.characterManager.skipActivePresentations(false);
    this.pendingSceneWaitTokens.clear();
    this.pendingShotWaitTokens.clear();
    if (!this.characterManager.isPresenting()) {
      this.pendingCharacterWaitTokens.clear();
    }
    this.syncPortraitsSnapshot();
    this.syncPresentationLockState();
  }

  // 第一人称主观相机控制接口（第六章《陆默》与 SCENE_TEST_04）
  public adjustFirstPersonLook(deltaYawDeg: number, deltaPitchDeg: number): void {
    const fp = this.cameraManager.adjustFirstPersonLook(deltaYawDeg, deltaPitchDeg);
    this.state.update({ firstPersonCamera: fp });
    this.syncHotspotPresentation();
  }

  public setFirstPersonOrientation(yawDeg: number, pitchDeg: number): void {
    const fp = this.cameraManager.setFirstPersonOrientation(yawDeg, pitchDeg);
    this.state.update({ firstPersonCamera: fp });
    this.syncHotspotPresentation();
  }

  public setFirstPersonPosition(position: Vector3Tuple, immediate = false): void {
    const fp = this.cameraManager.setFirstPersonPosition(position, immediate);
    this.state.update({ firstPersonCamera: fp });
    this.syncHotspotPresentation();
  }

  // 热点悬停与点击触发（严格区分 Hover 与 Click）
  public setHoveredHotspot(hotspotId: string | null): void {
    this.hotspotManager.setHoveredHotspot(hotspotId);
  }

  public handleViewportPointerMove(clientX: number, clientY: number): void {
    if (!this.state.getSnapshot().settings.showHotspotHints || this.isPresentationBusy()) {
      return;
    }
    const hitId = this.sceneManager.raycastHotspotAtClientPoint(clientX, clientY, 'hover');
    if (hitId !== null || this.hotspotManager.getHoveredHotspotId() !== null) {
      this.hotspotManager.setHoveredHotspot(hitId);
    }
  }

  public handleViewportPointerClick(clientX: number, clientY: number): HotspotTriggerResult | null {
    if (!this.state.getSnapshot().settings.showHotspotHints || this.isPresentationBusy()) {
      return null;
    }
    const hitId = this.sceneManager.raycastHotspotAtClientPoint(clientX, clientY, 'click');
    if (!hitId) return null;
    return this.triggerHotspot(hitId);
  }

  /**
   * 第04阶段统一热点点击触发接口：
   * 支持条件校验、一次性防重、解锁档案、触发剧情节点、打开全息面板与切换焦点镜头。
   */
  public triggerHotspot(
    hotspotId: string,
    options?: { bypassCooldown?: boolean },
  ): HotspotTriggerResult {
    if (this.isPresentationBusy()) {
      return { triggered: false, reason: 'disabled' };
    }

    const result = this.hotspotManager.triggerHotspot(hotspotId, this.buildConditionContext(), options);
    if (!result.triggered || !result.hotspot) {
      this.syncHotspotPresentation();
      return result;
    }

    const hotspot = result.hotspot;
    const snap = this.state.getSnapshot();
    const mergedFlags: Record<string, string | number | boolean> = {
      ...snap.flags,
      [hotspot.exploredFlag]: true,
      ...(hotspot.setFlags ?? {}),
    };

    if (hotspot.unlockArchiveId) {
      this.archiveManager.unlock(hotspot.unlockArchiveId, 'hotspot');
    }
    if (hotspot.focusShotId) {
      void this.playShot(hotspot.focusShotId);
    } else if (hotspot.focusCameraPreset) {
      this.cameraManager.applyPreset(hotspot.focusCameraPreset, false);
    }

    let requestedHolo = snap.requestedHologramPanel;
    if (hotspot.interactionType === 'open_hologram') {
      requestedHolo = hotspot.hologramPanel ?? 'diting';
    }

    this.state.update({
      exploredHotspots: this.hotspotManager.getExploredIds(),
      unlockedArchives: this.archiveManager.getUnlockedIds(),
      flags: mergedFlags,
      requestedHologramPanel: requestedHolo,
    });

    const targetNodeId = hotspot.storyNodeId ?? hotspot.triggerNodeId;
    if (hotspot.interactionType === 'trigger_dialogue' && targetNodeId) {
      this.storyEngine.jumpToNode(targetNodeId, {
        restored: false,
        immediateText: false,
        source: 'manual',
        context: this.buildConditionContext(),
      });
      const pendingFlags = this.storyEngine.consumePendingFlags();
      this.state.update({ flags: { ...this.state.getSnapshot().flags, ...pendingFlags } });
    }

    this.syncRuntimeState();
    return result;
  }

  /**
   * 兼容第01–03阶段热点接口，内部委托至 triggerHotspot。
   */
  public inspectHotspot(hotspotId: string): HotspotData | null {
    const res = this.triggerHotspot(hotspotId, { bypassCooldown: true });
    return res.hotspot ?? null;
  }

  public toggleAutoPlay(): void {
    const next = !this.dialogueManager.isAutoPlay();
    this.dialogueManager.setAutoPlay(next);
    this.syncRuntimeState();
  }

  public pauseAutoPlay(reason = '玩家已暂停'): void {
    this.dialogueManager.pauseAutoPlay(reason);
    this.syncRuntimeState();
  }

  public resumeAutoPlay(): void {
    this.dialogueManager.resumeAutoPlay();
    this.syncRuntimeState();
  }

  public updateSettings(partial: Partial<GameSettings>): GameSettings {
    const updated = this.settingsManager.update(partial);
    this.applySettingsSideEffects(updated);
    this.state.update({ settings: updated });
    return updated;
  }

  public resetSettings(): GameSettings {
    const reset = this.settingsManager.reset();
    this.applySettingsSideEffects(reset);
    this.state.update({ settings: reset });
    return reset;
  }

  public async createAutoSave(): Promise<SaveData> {
    return this.writeCurrentStateToSlot('auto', 0, '自动存档');
  }

  public async createManualSave(slotIndex: number, customLabel?: string): Promise<SaveData> {
    return this.writeCurrentStateToSlot('manual', slotIndex, customLabel ?? `手动存档槽位 0${slotIndex}`);
  }

  public async listSaves(): Promise<SaveData[]> {
    return this.saveManager.listSaves();
  }

  public async deleteSave(saveId: string): Promise<void> {
    await this.saveManager.deleteSave(saveId);
  }

  public async loadSave(saveId: string): Promise<boolean> {
    try {
      const save = await this.saveManager.readSave(saveId);
      if (!save) {
        this.state.update({ saveError: `读取存档失败：未找到槽位 ${saveId}` });
        return false;
      }

      if (save.currentNodeId && !this.storyEngine.getNode(save.currentNodeId)) {
        const msg = `读取存档失败：存档节点 ${save.currentNodeId} 已失效或未注册`;
        this.state.update({ saveError: msg, storyError: msg });
        return false;
      }

      this.skipPresentation();
      this.dialogueManager.resetPlaybackForExit();
      this.hotspotManager.restoreExplored(save.exploredHotspots);
      this.choiceManager.restoreHistory(save.choiceHistory);
      this.archiveManager.restoreUnlocked(save.unlockedArchives);
      this.storyEngine.restoreExecutedEventNodeIds(save.executedEventNodeIds ?? []);
      this.dialogueManager.restoreHistory(save.dialogueHistory ?? []);

      // 读档必须严格恢复章节对应的第一人称 POV 防护（例如第六章《陆默》）
      const chapter = this.chapterManager.getChapter(save.chapterId);
      this.characterManager.setFirstPersonPovGuard(
        chapter?.povMode === 'first_person',
        chapter?.povCharacterId ?? null,
      );

      const hasSavedPortraits = Boolean(save.activePortraits && save.activePortraits.length > 0);
      if (hasSavedPortraits && save.activePortraits) {
        this.characterManager.restoreStage(save.activePortraits);
      } else {
        this.characterManager.clearStage();
      }

      const sceneToken = this.beginPresentationLock('scene');
      try {
        await this.sceneManager.loadScene(save.sceneId, 'fade_black', { skipInitialShot: true });
      } finally {
        this.endPresentationLock('scene', sceneToken);
      }

      if (save.currentShotId) {
        await this.cameraManager.playShot(save.currentShotId, { immediate: true });
      }

      const restoredCtx: ConditionContext = {
        flags: save.flags,
        exploredHotspots: new Set(save.exploredHotspots),
        unlockedArchives: new Set(this.archiveManager.getUnlockedIds()),
        choiceHistory: save.choiceHistory,
        completedChapters: new Set(save.completedChapters ?? []),
      };

      const targetNode = save.currentNodeId
        ? this.storyEngine.jumpToNode(save.currentNodeId, {
            restored: true,
            immediateText: true,
            source: 'system',
            context: restoredCtx,
            skipInitialPortraitDispatch: hasSavedPortraits,
          })
        : null;

      this.syncRuntimeState({
        activeScreen: 'gameplay',
        currentChapterId: save.chapterId,
        currentSceneId: save.sceneId,
        currentShotId: save.currentShotId,
        visitedChapters: save.visitedChapters ?? [save.chapterId],
        completedChapters: save.completedChapters ?? [],
        exploredHotspots: save.exploredHotspots,
        choiceHistory: save.choiceHistory,
        unlockedArchives: this.archiveManager.getUnlockedIds(),
        flags: save.flags,
        playTimeSeconds: save.playTime,
        isEngineTestMode: Boolean(targetNode?.isEngineTest),
        isSceneTestMode: Boolean(targetNode?.isSceneTest),
        activeSceneTestId: targetNode?.isSceneTest ? save.sceneId : null,
        isCharacterTestMode: Boolean(targetNode?.isCharacterTest),
        activeCharacterTestId: null,
        saveError: null,
        storyError: this.storyEngine.getLastError(),
        characterError: null,
      });
      return true;
    } catch (err) {
      const detail = err instanceof Error ? err.message : '未知存储错误';
      this.state.update({ saveError: `读取存档发生异常：${detail}` });
      return false;
    }
  }

  public async exportSavesJson(): Promise<string> {
    return this.saveManager.exportBackupJson();
  }

  public async importSavesJson(rawJson: string): Promise<number> {
    return this.saveManager.importBackupJson(rawJson);
  }

  public dispose(): void {
    if (this.playTimeInterval !== null) {
      globalThis.clearInterval(this.playTimeInterval);
      this.playTimeInterval = null;
    }
    this.skipPresentation();
    this.dialogueManager.dispose();
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers = [];
    this.characterManager.dispose();
    this.sceneManager.dispose();
    this.transitionManager.dispose();
    this.eventBus.clear();
  }

  private isPresentationBusy(): boolean {
    return (
      this.pendingSceneWaitTokens.size > 0 ||
      this.pendingShotWaitTokens.size > 0 ||
      this.pendingCharacterWaitTokens.size > 0 ||
      this.transitionManager.isTransitioning()
    );
  }

  private beginPresentationLock(kind: 'scene' | 'shot' | 'character'): number {
    const token = this.nextLockTokenId++;
    if (kind === 'scene') {
      this.pendingSceneWaitTokens.add(token);
    } else if (kind === 'shot') {
      this.pendingShotWaitTokens.add(token);
    } else {
      this.pendingCharacterWaitTokens.add(token);
    }
    this.dialogueManager.setSceneTransitionPending(true);
    this.syncPresentationLockState();
    return token;
  }

  private endPresentationLock(kind: 'scene' | 'shot' | 'character', token: number): void {
    if (kind === 'scene') {
      this.pendingSceneWaitTokens.delete(token);
    } else if (kind === 'shot') {
      this.pendingShotWaitTokens.delete(token);
    } else {
      this.pendingCharacterWaitTokens.delete(token);
    }
    if (
      this.pendingSceneWaitTokens.size === 0 &&
      this.pendingShotWaitTokens.size === 0 &&
      this.pendingCharacterWaitTokens.size === 0 &&
      !this.transitionManager.isTransitioning()
    ) {
      this.dialogueManager.setSceneTransitionPending(false);
    }
    this.syncPresentationLockState();
  }

  private syncPresentationLockState(): void {
    const locked = this.isPresentationBusy();
    this.dialogueManager.setSceneTransitionPending(locked);
    const reason =
      this.pendingSceneWaitTokens.size > 0
        ? '场景切换加载中'
        : this.pendingShotWaitTokens.size > 0
          ? '电影化镜头演出中'
          : this.pendingCharacterWaitTokens.size > 0
            ? '人物演出过渡中'
            : this.transitionManager.isTransitioning()
              ? '画面转场过渡中'
              : null;
    this.state.update({
      isPresentationLocked: locked,
      presentationLockReason: reason,
      isCameraAnimating: this.cameraManager.isAnimating(),
      isCharacterPresenting: this.characterManager.isPresenting(),
    });
  }

  private syncPortraitsSnapshot(characterError?: string | null): void {
    const version = this.characterManager.getStageVersion();
    const patch: Partial<GameStateSnapshot> = {
      isCharacterPresenting: this.characterManager.isPresenting(),
    };
    if (version !== this.lastSyncedPortraitVersion) {
      this.lastSyncedPortraitVersion = version;
      patch.activePortraits = this.characterManager.getActivePortraits();
    }
    if (characterError !== undefined) {
      patch.characterError = characterError;
    }
    this.state.update(patch);
  }

  private buildConditionContext(): ConditionContext {
    const snap = this.state.getSnapshot();
    return {
      flags: snap.flags,
      exploredHotspots: new Set(snap.exploredHotspots),
      unlockedArchives: new Set(snap.unlockedArchives),
      choiceHistory: snap.choiceHistory,
      completedChapters: new Set(snap.completedChapters),
    };
  }

  private syncHotspotPresentation(): void {
    const sceneId = this.sceneManager.getCurrentScene()?.sceneId ?? this.state.getSnapshot().currentSceneId;
    const rawHotspots = this.hotspotManager.listByScene(sceneId);
    this.sceneManager.syncHotspotColliders(rawHotspots);
    const projected = this.sceneManager.projectHotspotsToScreen(rawHotspots);
    const evaluated = this.hotspotManager.evaluateByScene(sceneId, this.buildConditionContext(), projected);
    this.state.update({
      evaluatedHotspots: evaluated,
      hoveredHotspotId: this.hotspotManager.getHoveredHotspotId(),
    });
  }

  private syncLifecycleDiagnostics(): void {
    const snap = this.state.getSnapshot();
    const lifecycle = this.sceneManager.getLifecycleStats();
    this.state.update({
      diagnostics: {
        ...snap.diagnostics,
        activeSceneId: lifecycle.activeSceneId ?? snap.diagnostics.activeSceneId,
        activeShotId: this.cameraManager.getCurrentShot()?.shotId ?? snap.diagnostics.activeShotId,
        rendererCreationCount: lifecycle.rendererCreationCount,
        cachedSceneCount: lifecycle.cachedSceneIds.length,
        disposedSceneCount: lifecycle.disposedSceneCount,
        resourceSummary: this.resourceManager.getSummary(),
        portraitCacheStats: this.characterManager.getAssetCacheStats(),
      },
    });
  }

  private bindCoreEvents(): void {
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers = [];

    this.unsubscribers.push(
      // 逐字显示与自动播放实时同步（不触碰 Three.js 视口生命周期）
      this.dialogueManager.subscribe((tick) => {
        this.state.update({
          currentNode: tick.node,
          dialogueVisibleText: tick.visibleText,
          dialogueVisibleLength: tick.visibleLength,
          dialoguePlaybackState: tick.playbackState,
          dialogueAutoPlay: tick.autoPlayEnabled,
          dialogueAutoPlayPaused: tick.autoPlayPaused,
          dialogueAutoPlayPauseReason: tick.autoPlayPauseReason,
          dialogueHistory: this.dialogueManager.getHistory(),
          evaluatedChoices: this.storyEngine.getCurrentEvaluatedChoices(),
        });
      }),

      // 转场视觉与输入保护同步
      this.transitionManager.subscribe((tr) => {
        this.state.update({
          isTransitioning: tr.active,
          transitionOpacity: tr.opacity,
          transitionType: tr.type,
        });
        this.syncPresentationLockState();
      }),

      // 第05阶段：立绘舞台异步加载与演出状态变更同步（绝不触碰 Three.js 渲染器）
      this.characterManager.subscribeStage((portraits) => {
        this.lastSyncedPortraitVersion = this.characterManager.getStageVersion();
        this.state.update({
          activePortraits: portraits,
          isCharacterPresenting: this.characterManager.isPresenting(),
        });
      }),

      // 第03/04/05阶段统一标准剧情、场景镜头与人物演出事件监听
      this.eventBus.on('STORY_NODE_ENTER', ({ nodeId }) => {
        // 按需前瞻预加载后续 1–2 个剧情节点的人物立绘资源
        const current = this.storyEngine.getNode(nodeId);
        if (!current) return;
        const upcoming = [];
        if (current.nextNodeId) {
          const next1 = this.storyEngine.getNode(current.nextNodeId);
          if (next1) {
            upcoming.push(next1);
            if (next1.nextNodeId) {
              const next2 = this.storyEngine.getNode(next1.nextNodeId);
              if (next2) upcoming.push(next2);
            }
          }
        }
        if (upcoming.length > 0) {
          void this.characterManager.preloadForNodes(upcoming).then(() => {
            this.syncLifecycleDiagnostics();
          });
        }
      }),

      this.eventBus.on('DIALOGUE_START', ({ speakerId }) => {
        if (speakerId === null) {
          // 旁白期间保留在场人物原状态，仅取消单独讲话高亮，绝不随意突出某人
          this.characterManager.focusSpeaker(null);
        }
      }),

      this.eventBus.on('CHARACTER_SHOW', (payload) => {
        const action =
          payload.enterDirection === 'left'
            ? 'enter_left'
            : payload.enterDirection === 'right'
              ? 'enter_right'
              : payload.enterDirection === 'center'
                ? 'enter_center'
                : payload.enterDirection === 'fade'
                  ? 'fade_in'
                  : 'show';
        void this.runCharacterPresentation({
          action,
          characterId: payload.characterId,
          expression: payload.expression,
          poseId: payload.poseId,
          clothingId: payload.clothingId,
          position: payload.position,
          customCoords: payload.customCoords,
          scale: payload.scale,
          layer: payload.layer,
          opacity: payload.opacity,
          highlightSpeaker: payload.speaking,
          dimOthers: payload.dimOthers,
          durationMs: payload.durationMs,
          delayMs: payload.delayMs,
          easing: payload.easing,
          waitForCompletion: payload.waitForCompletion,
          skippable: payload.skippable,
          linkedShotId: payload.linkedShotId,
          allowDuringFirstPersonPov: payload.allowDuringFirstPersonPov,
        });
      }),

      this.eventBus.on('CHARACTER_HIDE', (payload) => {
        const action =
          payload.exitDirection === 'left'
            ? 'exit_left'
            : payload.exitDirection === 'right'
              ? 'exit_right'
              : payload.exitDirection === 'fade'
                ? 'fade_out'
                : 'hide';
        void this.runCharacterPresentation({
          action,
          characterId: payload.characterId,
          durationMs: payload.durationMs,
          delayMs: payload.delayMs,
          waitForCompletion: payload.waitForCompletion,
          skippable: payload.skippable,
        });
      }),

      this.eventBus.on('CHARACTER_EXPRESSION', (payload) => {
        void this.runCharacterPresentation({
          action: 'change_expression',
          characterId: payload.characterId,
          expression: payload.expression,
          durationMs: payload.durationMs,
          waitForCompletion: payload.waitForCompletion,
        });
      }),

      this.eventBus.on('CHARACTER_POSE', (payload) => {
        void this.runCharacterPresentation({
          action: 'change_pose',
          characterId: payload.characterId,
          poseId: payload.poseId,
          durationMs: payload.durationMs,
          waitForCompletion: payload.waitForCompletion,
        });
      }),

      this.eventBus.on('CHARACTER_MOVE', (payload) => {
        void this.runCharacterPresentation({
          action: 'move_to',
          characterId: payload.characterId,
          position: payload.position,
          customCoords: payload.customCoords,
          durationMs: payload.durationMs,
          easing: payload.easing,
          waitForCompletion: payload.waitForCompletion,
        });
      }),

      this.eventBus.on('CHARACTER_FOCUS', (payload) => {
        void this.runCharacterPresentation({
          action: 'focus',
          characterId: payload.characterId,
          dimOthers: payload.dimOthers,
          durationMs: payload.durationMs,
        });
      }),

      this.eventBus.on('CHARACTER_DIM', (payload) => {
        void this.runCharacterPresentation({
          action: 'dim',
          characterId: payload.characterId,
          opacity: payload.opacity,
          durationMs: payload.durationMs,
        });
      }),

      this.eventBus.on('CHARACTER_RESTORE', (payload) => {
        void this.runCharacterPresentation({
          action: 'restore',
          characterId: payload.characterId,
          durationMs: payload.durationMs,
        });
      }),

      this.eventBus.on('CHARACTER_SCALE', (payload) => {
        void this.runCharacterPresentation({
          action: 'set_scale',
          characterId: payload.characterId,
          scale: payload.scale,
          durationMs: payload.durationMs,
          waitForCompletion: payload.waitForCompletion,
        });
      }),

      this.eventBus.on('CHARACTER_LAYER', (payload) => {
        void this.runCharacterPresentation({
          action: 'set_layer',
          characterId: payload.characterId,
          layer: payload.layer,
        });
      }),

      this.eventBus.on('CHARACTER_CLEAR_ALL', (payload) => {
        void this.runCharacterPresentation({
          action: 'clear_all',
          durationMs: payload.fadeOut ? (payload.durationMs ?? 240) : 0,
          waitForCompletion: payload.waitForCompletion,
        });
      }),

      this.eventBus.on('CHARACTER_PRESENTATION_COMPLETE', () => {
        this.syncPortraitsSnapshot();
        this.syncPresentationLockState();
      }),

      this.eventBus.on('SCENE_REQUEST', ({ sceneId, transition, waitForCompletion }) => {
        const shouldWait = waitForCompletion !== false;
        const sceneToken = shouldWait ? this.beginPresentationLock('scene') : null;
        void this.sceneManager
          .loadScene(sceneId, transition, { skipInitialShot: true })
          .then((loaded) => {
            if (loaded) {
              this.state.update({
                currentSceneId: loaded.sceneId,
                sceneError: null,
              });
            } else {
              this.state.update({ sceneError: this.sceneManager.getLastError() });
            }
          })
          .finally(() => {
            if (sceneToken !== null) {
              this.endPresentationLock('scene', sceneToken);
            }
            this.syncHotspotPresentation();
            this.syncLifecycleDiagnostics();
          });
      }),

      this.eventBus.on('SHOT_REQUEST', ({ shotId, waitForCompletion, instantCut }) => {
        const shot = this.cameraManager.getShot(shotId);
        if (!shot) {
          this.state.update({ sceneError: `镜头指令降级：未找到镜头 "${shotId}"` });
          return;
        }
        this.eventBus.emit('shot:changed', { shot });
        this.state.update({ currentShotId: shot.shotId, sceneError: null });

        if (waitForCompletion) {
          const shotToken = this.beginPresentationLock('shot');
          void this.cameraManager
            .playShot(shotId, { instantCut })
            .finally(() => {
              this.endPresentationLock('shot', shotToken);
              this.syncHotspotPresentation();
            });
        } else {
          void this.cameraManager.playShot(shotId, { instantCut });
        }
      }),

      this.eventBus.on('SCENE_LOADED', ({ sceneId, success, errorMessage }) => {
        if (success) {
          this.state.update({ currentSceneId: sceneId, sceneError: null });
        } else if (errorMessage) {
          this.state.update({ sceneError: errorMessage });
        }
        this.syncHotspotPresentation();
        this.syncLifecycleDiagnostics();
      }),

      this.eventBus.on('SHOT_STARTED', ({ shotId }) => {
        this.state.update({
          currentShotId: shotId,
          isCameraAnimating: true,
          firstPersonCamera: this.cameraManager.getFirstPersonState(),
        });
      }),

      this.eventBus.on('SHOT_COMPLETED', () => {
        this.state.update({
          isCameraAnimating: this.cameraManager.isAnimating(),
          firstPersonCamera: this.cameraManager.getFirstPersonState(),
        });
        this.syncHotspotPresentation();
        this.syncLifecycleDiagnostics();
      }),

      this.eventBus.on('HOTSPOT_HOVER', ({ hotspotId }) => {
        this.state.update({ hoveredHotspotId: hotspotId });
        this.syncHotspotPresentation();
      }),

      this.eventBus.on('HOTSPOT_ENABLE', ({ hotspotIds }) => {
        this.hotspotManager.enableHotspots(hotspotIds);
        this.syncHotspotPresentation();
      }),

      this.eventBus.on('HOTSPOT_DISABLE', ({ hotspotIds }) => {
        this.hotspotManager.disableHotspots(hotspotIds);
        this.syncHotspotPresentation();
      }),

      this.eventBus.on('AUDIO_PLAY', ({ audioId }) => {
        void this.audioManager.play(audioId);
      }),

      this.eventBus.on('AUDIO_STOP', ({ channel }) => {
        this.audioManager.stopChannel(channel);
      }),

      this.eventBus.on('ARCHIVE_UNLOCK', ({ archiveId, source }) => {
        this.archiveManager.unlock(archiveId, source);
        this.state.update({ unlockedArchives: this.archiveManager.getUnlockedIds() });
      }),

      this.eventBus.on('CHAPTER_COMPLETE', ({ chapterId, nodeId }) => {
        const node = this.storyEngine.getNode(nodeId);
        // ENGINE_TEST / SCENE_TEST / CHARACTER_TEST 严禁污染正式原著九章解锁进度
        if (node?.isEngineTest || node?.isSceneTest || node?.isCharacterTest) {
          return;
        }
        const snap = this.state.getSnapshot();
        const completed = snap.completedChapters.includes(chapterId)
          ? snap.completedChapters
          : [...snap.completedChapters, chapterId];
        this.state.update({
          completedChapters: completed,
          flags: { ...snap.flags, [`chapter_completed_${chapterId}`]: true },
        });
      }),

      // 自动存档检查点仅在整句完整展示后（DIALOGUE_COMPLETE）触发，绝不在逐字显示过程中写入
      this.eventBus.on('DIALOGUE_COMPLETE', ({ nodeId }) => {
        const node = this.storyEngine.getNode(nodeId);
        if (!node || node.isEngineTest || node.isSceneTest || node.isCharacterTest) return;
        const hasAutoSave =
          Boolean(node.autoSaveCheckpoint) || Boolean(node.actions?.some((a) => a.type === 'autosave'));
        if (hasAutoSave && !this.autoSavedCheckpointNodes.has(nodeId)) {
          this.autoSavedCheckpointNodes.add(nodeId);
          void this.createAutoSave().catch((err) => {
            console.warn('[GameEngine] auto-save checkpoint failed:', err);
          });
        }
      }),

      // 兼容第01/02阶段遗留事件
      this.eventBus.on('archive:unlocked', ({ archiveId }) => {
        this.archiveManager.unlock(archiveId, 'story');
        this.state.update({ unlockedArchives: this.archiveManager.getUnlockedIds() });
      }),

      this.eventBus.on('resource:statusChanged', () => {
        this.syncLifecycleDiagnostics();
      }),
    );
  }

  private applySettingsSideEffects(settings: GameSettings): void {
    this.audioManager.setVolumes({
      master: settings.masterVolume,
      bgm: settings.bgmVolume,
      ambient: settings.ambientVolume,
      sfx: settings.sfxVolume,
    });
    this.sceneManager.setRenderOptions({
      quality: settings.graphicsQuality,
      reducedMotion: settings.reducedMotion,
    });
    this.characterManager.setReducedMotion(settings.reducedMotion);
    this.dialogueManager.configure({
      textSpeed: settings.textSpeed,
      autoPlayDelayMs: settings.autoPlayDelayMs,
    });
  }

  private resolveStoryRuntimeStatus(): StoryRuntimeStatus {
    const current = this.dialogueManager.getCurrentNode();
    if (!current) return 'active';
    const nodeType = resolveNodeType(current);
    if (nodeType === 'chapterEnd') return 'chapter_end';
    if (nodeType === 'choice' || this.storyEngine.getCurrentEvaluatedChoices().length > 0) {
      return 'waiting_choice';
    }
    return 'active';
  }

  private async writeCurrentStateToSlot(
    slotType: 'auto' | 'manual',
    slotIndex: number,
    label: string,
  ): Promise<SaveData> {
    const snap = this.state.getSnapshot();
    const chapter = this.chapterManager.getChapter(snap.currentChapterId);
    const save: SaveData = {
      saveId: slotType === 'auto' ? 'SAVE_AUTO' : `SAVE_MANUAL_${slotIndex}`,
      schemaVersion: GAME_CONFIG.saveSchemaVersion,
      gameVersion: GAME_CONFIG.gameVersion,
      slotType,
      slotIndex,
      label: chapter ? `${label} · ${chapter.title}` : label,
      chapterId: snap.currentChapterId,
      sceneId: snap.currentSceneId,
      currentNodeId: snap.currentNode?.nodeId ?? '',
      currentShotId: snap.currentShotId,
      storyRuntimeStatus: this.resolveStoryRuntimeStatus(),
      activePortraits: this.characterManager.getActivePortraits(),
      executedEventNodeIds: this.storyEngine.getExecutedEventNodeIds(),
      visitedChapters: [...snap.visitedChapters],
      completedChapters: [...snap.completedChapters],
      exploredHotspots: [...snap.exploredHotspots],
      choiceHistory: [...snap.choiceHistory],
      unlockedArchives: [...snap.unlockedArchives],
      dialogueHistory: this.dialogueManager.getHistory(),
      flags: { ...snap.flags },
      playTime: snap.playTimeSeconds,
      saveTimestamp: Date.now(),
    };

    try {
      const written = await this.saveManager.writeSave(save);
      this.state.update({ saveError: null });
      return written;
    } catch (err) {
      const detail = err instanceof Error ? err.message : '未知存储错误';
      this.state.update({ saveError: `保存存档失败：${detail}` });
      throw err;
    }
  }

  private syncRuntimeState(extra?: Partial<GameStateSnapshot>): void {
    const snap = this.state.getSnapshot();
    const dSnap = this.dialogueManager.getSnapshot();
    const lifecycle = this.sceneManager.getLifecycleStats();
    const activeSceneId = extra?.currentSceneId ?? lifecycle.activeSceneId ?? snap.currentSceneId;
    const rawHotspots = this.hotspotManager.listByScene(activeSceneId);
    this.sceneManager.syncHotspotColliders(rawHotspots);
    const projected = this.sceneManager.projectHotspotsToScreen(rawHotspots);

    const mergedFlags = extra?.flags ?? snap.flags;
    const evalCtx: ConditionContext = {
      flags: mergedFlags,
      exploredHotspots: new Set(extra?.exploredHotspots ?? snap.exploredHotspots),
      unlockedArchives: new Set(this.archiveManager.getUnlockedIds()),
      choiceHistory: extra?.choiceHistory ?? snap.choiceHistory,
      completedChapters: new Set(extra?.completedChapters ?? snap.completedChapters),
    };

    const portraitVersion = this.characterManager.getStageVersion();
    const portraitsChanged = portraitVersion !== this.lastSyncedPortraitVersion;
    if (portraitsChanged) {
      this.lastSyncedPortraitVersion = portraitVersion;
    }

    this.state.update({
      currentNode: dSnap.node,
      dialogueVisibleText: dSnap.visibleText,
      dialogueVisibleLength: dSnap.visibleLength,
      dialoguePlaybackState: dSnap.playbackState,
      dialogueAutoPlay: dSnap.autoPlayEnabled,
      dialogueAutoPlayPaused: dSnap.autoPlayPaused,
      dialogueAutoPlayPauseReason: dSnap.autoPlayPauseReason,
      evaluatedChoices: this.storyEngine.getCurrentEvaluatedChoices(),
      dialogueHistory: this.dialogueManager.getHistory(),
      ...(portraitsChanged ? { activePortraits: this.characterManager.getActivePortraits() } : {}),
      unlockedArchives: this.archiveManager.getUnlockedIds(),
      evaluatedHotspots: this.hotspotManager.evaluateByScene(activeSceneId, evalCtx, projected),
      hoveredHotspotId: this.hotspotManager.getHoveredHotspotId(),
      firstPersonCamera: this.cameraManager.getFirstPersonState(),
      isCameraAnimating: this.cameraManager.isAnimating(),
      diagnostics: {
        ...snap.diagnostics,
        activeSceneId: lifecycle.activeSceneId ?? snap.diagnostics.activeSceneId,
        activeShotId: this.cameraManager.getCurrentShot()?.shotId ?? snap.diagnostics.activeShotId,
        rendererCreationCount: lifecycle.rendererCreationCount,
        cachedSceneCount: lifecycle.cachedSceneIds.length,
        disposedSceneCount: lifecycle.disposedSceneCount,
        resourceSummary: this.resourceManager.getSummary(),
        portraitCacheStats: this.characterManager.getAssetCacheStats(),
      },
      ...extra,
    });
  }

  private startPlayTimeClock(): void {
    if (this.playTimeInterval !== null || typeof window === 'undefined') return;
    this.playTimeInterval = globalThis.setInterval(() => {
      const snap = this.state.getSnapshot();
      if (snap.activeScreen === 'gameplay') {
        this.state.update({ playTimeSeconds: snap.playTimeSeconds + 1 });
      }
    }, 1000);
  }
}

let sharedEngineInstance: GameEngine | null = null;

export function getGameEngine(): GameEngine {
  if (!sharedEngineInstance) {
    sharedEngineInstance = new GameEngine();
  }
  return sharedEngineInstance;
}
