import type { ScreenRouteId } from '../../app/routes/screenRoutes';
import { PART1_ARCHIVES } from '../../data/archives';
import { PART1_AUDIO_TRACKS } from '../../data/audio';
import { PART1_CHAPTERS } from '../../data/chapters';
import { PART1_CHARACTERS } from '../../data/characters';
import type { CharacterTestId } from '../../data/characters/characterTest';
import { PART1_CLUES } from '../../data/clues';
import { loadAllChaptersNodes, loadChapterNodes } from '../../data/dialogues/chapterLoaders';
import { PART1_HOTSPOTS } from '../../data/hotspots';
import type { InteractionTestId } from '../../data/interaction/interactionTest';
import type { SystemTestId } from '../../data/system/systemTest';
import { PART1_RESOURCE_MANIFEST } from '../../data/resources/manifest';
import { PART1_SCENES, PART1_SHOTS } from '../../data/scenes';
import type { SceneTestId } from '../../data/scenes/sceneTest';
import {
  loadCharacterTestSuite,
  loadEngineTestSuite,
  loadInteractionTestSuite,
  loadSceneTestSuite,
  loadSystemTestSuite,
  type TestSuiteKind,
} from './TestSuitesLoader';
import { ArchiveManager } from '../archive/ArchiveManager';
import type { ArchiveCategory, ArchiveUnlockSource } from '../archive/ArchiveTypes';
import { AudioManager } from '../audio/AudioManager';
import { CharacterManager } from '../character/CharacterManager';
import type {
  CharacterPresentationCommand,
  CharacterPresentationResult,
} from '../character/CharacterTypes';
import { ClueManager } from '../exploration/ClueManager';
import type { ClueDiscoverySource } from '../exploration/ClueTypes';
import { CameraManager, type ShotCompletionResult } from '../scene/CameraManager';
import { HotspotManager, type HotspotTriggerResult } from '../scene/HotspotManager';
import { SceneManager } from '../scene/SceneManager';
import type { HotspotData, SceneData, Vector3Tuple } from '../scene/SceneTypes';
import { TransitionManager } from '../scene/TransitionManager';
import { SaveManager } from '../storage/SaveManager';
import { SettingsManager } from '../storage/SettingsManager';
import type { AutoSaveStatus, GameSettings, SaveData, StoryRuntimeStatus } from '../storage/StorageTypes';
import { ChapterManager, type ChapterProgressStatus } from '../story/ChapterManager';
import { ChoiceManager, type ConditionContext } from '../story/ChoiceManager';
import { DialogueManager, resolveNodeType } from '../story/DialogueManager';
import { StoryEngine, type StoryAdvanceOutcome } from '../story/StoryEngine';
import type { ChapterData } from '../story/StoryTypes';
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
  public readonly clueManager: ClueManager;

  private initialized = false;
  private initPromise: Promise<void> | null = null;
  private unsubscribers: Array<() => void> = [];
  private browserLifecycleCleanup: Array<() => void> = [];
  private playTimeInterval: ReturnType<typeof setInterval> | null = null;
  private internalPlayTimeSeconds = 0;
  private autoSavedCheckpointNodes = new Set<string>();
  private feedbackSequence = 1;

  // 第07阶段：自动存档防抖、去重、并发世代隔离及恢复静默控制
  private autoSaveTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingAutoSaveReason: string | null = null;
  private lastAutoSaveDigest: string | null = null;
  private loadGeneration = 0;
  private isRestoringFromSave = false;

  // 第04/05阶段：场景、镜头与人物异步演出等待锁（令牌集合，防止已跳过旧任务的 finally 误解锁新任务）
  private nextLockTokenId = 1;
  private pendingSceneWaitTokens = new Set<number>();
  private pendingShotWaitTokens = new Set<number>();
  private pendingCharacterWaitTokens = new Set<number>();
  private lastSyncedPortraitVersion = -1;

  // 按需章节与测试套件动态载入缓存（首屏零重剧情脚本阻塞）
  private loadedChapters = new Set<string>();
  private chapterLoadPromises = new Map<string, Promise<void>>();
  private loadedTestSuites = new Set<TestSuiteKind>();
  private testSuiteLoadPromises = new Map<TestSuiteKind, Promise<void>>();
  private engineTestEntryNodeId: string | null = null;
  private characterTestSuitesCache: Record<string, { sceneId: string; entryNodeId: string }> | null = null;
  private interactionTestSuitesCache: Record<string, { sceneId: string; entryNodeId: string; shotId: string }> | null = null;
  private systemTestSuitesCache: Record<string, { sceneId: string; entryNodeId: string; shotId: string }> | null = null;

  // 逐字渲染非高频字段变更追踪，避免每字符克隆 GameState 与历史数组
  private lastSyncedDialogueNodeId: string | null = null;
  private lastSyncedPlaybackState = 'idle';
  private lastSyncedAutoPlay = false;
  private lastSyncedAutoPlayPaused = false;
  private lastSyncedAutoPlayReason: string | null = null;
  private lastSyncedHistoryLen = -1;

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
    this.clueManager = new ClueManager(this.eventBus);
  }

  public async initialize(): Promise<void> {
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = this.performInitialize();
    return this.initPromise;
  }

  private async performInitialize(): Promise<void> {
    // 1. 注册轻量级元数据清单、九章索引、人物与场景骨架（正式九章剧情正文与 5 组独立测试套件改为按需异步加载）
    this.resourceManager.registerMany(PART1_RESOURCE_MANIFEST);
    this.chapterManager.registerChapters(PART1_CHAPTERS);
    this.characterManager.registerCharacters(PART1_CHARACTERS);
    this.sceneManager.registerScenes(PART1_SCENES);
    this.cameraManager.registerShots(PART1_SHOTS);
    this.hotspotManager.registerHotspots(PART1_HOTSPOTS);
    this.clueManager.registerClues(PART1_CLUES);
    this.audioManager.registerTracks(PART1_AUDIO_TRACKS);
    this.archiveManager.registerEntries(PART1_ARCHIVES);

    // 2. 加载持久化设置、初始化 5 通道音频管理器与 IndexedDB 存档引擎（首屏不预先下载数 MB 音频）
    const loadedSettings = this.settingsManager.load();
    this.audioManager.initialize();
    this.applySettingsSideEffects(loadedSettings);
    const storageBackend = await this.saveManager.initialize();

    // 3. 绑定核心跨模块事件、浏览器可见性/离开事件与逐字演出同步
    this.dialogueManager.setAutoAdvanceHandler(() => {
      this.advanceDialogue('auto');
    });
    this.bindCoreEvents();
    this.bindBrowserLifecycle();

    // 4. 登记主菜单待解锁 BGM（仅当玩家点击交互解锁后再按需拉取音源）
    this.audioManager.queuePendingBgm('BGM_MAIN_MENU');

    // 5. 生成真实系统初始化报告
    const webgl = this.sceneManager.getCapability();
    const resSummary = this.resourceManager.getSummary();
    const lifecycle = this.sceneManager.getLifecycleStats();
    const subsystems: SubsystemStatus[] = [
      {
        id: 'story',
        name: '剧情与对话演出系统',
        ready: this.chapterManager.getCount() === GAME_CONFIG.totalChapters,
        detail: `已注册 ${this.chapterManager.getCount()}/9 章 · 按章按需动态载入（首屏零冗余剧本解码）`,
      },
      {
        id: 'scene',
        name: '高清场景与电影化镜头系统',
        ready: true,
        detail: `${this.sceneManager.listScenes().length} 个正式高清场景 · ${PART1_SHOTS.length} 个分镜（测试套件按需载入）`,
      },
      {
        id: 'character',
        name: '2D 人物立绘与电影化演出系统',
        ready: this.characterManager.getCount() === 7,
        detail: `已注册 ${this.characterManager.getCount()} 名独立人物（18 类演出动作 · 陆恒/陆默分离）`,
      },
      {
        id: 'hotspot',
        name: '场景热点与探索发现系统',
        ready: this.hotspotManager.getCount() > 0 && this.clueManager.getCount() > 0,
        detail: `已注册 ${this.hotspotManager.getCount()} 处热点 · ${this.clueManager.getCount()} 条线索（6类交互/7种状态/观察面板）`,
      },
      {
        id: 'resource',
        name: '统一资源注册系统',
        ready: resSummary.total > 0,
        detail: `清单 ${resSummary.total} 项 · 已载入 ${resSummary.loaded} 项 · 音频预留 ${resSummary.missing} 项`,
      },
      {
        id: 'audio',
        name: '5 通道电影化音频系统',
        ready: this.audioManager.getCount() > 0,
        detail: `已登记 ${this.audioManager.getCount()} 条轨道（BGM / 环境音 / SFX / 语音接口 / UI）`,
      },
      {
        id: 'archive',
        name: '剧情档案与线索记录系统',
        ready: this.archiveManager.getCount() > 0,
        detail: `已登记 ${this.archiveManager.getCount()} 条人物/科技/探索/文明/历史/线索档案`,
      },
      {
        id: 'storage',
        name: '高可靠存档与设置系统',
        ready: true,
        detail: `${storageBackend === 'indexeddb' ? 'IndexedDB 串行队列已就绪' : '内存回退模式'} · Schema v${GAME_CONFIG.saveSchemaVersion}`,
      },
    ];

    this.initialized = true;
    this.state.update({
      initialized: true,
      settings: loadedSettings,
      audio: this.audioManager.getSnapshot(),
      triggeredOneTimeHotspots: this.hotspotManager.getTriggeredOnceIds(),
      completedHotspots: this.hotspotManager.getCompletedIds(),
      discoveredClues: this.clueManager.exportRecords(),
      unreadClueCount: this.clueManager.getUnreadCount(),
      unlockedArchives: this.archiveManager.getUnlockedIds(),
      readArchives: this.archiveManager.getReadIds(),
      unreadArchiveCount: this.archiveManager.getUnreadCount(),
      storyValidationReport: null,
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
    this.audioManager.stopVoice(true);
    if (prevScreen === 'gameplay' && screen !== 'gameplay') {
      this.closeObservation('scene_change');
      this.clearExplorationFeedback();
      this.skipPresentation();
      if (screen === 'main-menu' || screen === 'chapter-select') {
        this.dialogueManager.resetPlaybackForExit();
      } else {
        this.dialogueManager.pauseAutoPlay('已切换至功能界面');
        this.dialogueManager.pauseTyping();
      }
      if (screen === 'main-menu') {
        this.audioManager.stopAmbient(450);
        void this.audioManager.playBgm('BGM_MAIN_MENU');
      }
    } else if (prevScreen !== 'gameplay' && screen === 'gameplay') {
      if (!this.dialogueManager.getCurrentNode()) {
        void this.enterChapter(this.state.getSnapshot().currentChapterId || 'CH_01', true);
        return;
      }
      this.dialogueManager.resumeTyping();
      this.syncSceneAudio(this.sceneManager.getCurrentScene(), true);
    }
    this.state.update({
      activeScreen: screen,
      playTimeSeconds: this.internalPlayTimeSeconds,
    });
  }

  public async unlockAudio(): Promise<boolean> {
    const ok = await this.audioManager.unlockByUserGesture();
    this.state.update({ audio: this.audioManager.getSnapshot() });
    return ok;
  }

  public toggleAudioMuted(): void {
    const next = !this.state.getSnapshot().settings.muted;
    this.updateSettings({ muted: next });
  }

  public openArchive(category: 'all' | ArchiveCategory = 'all', selectedArchiveId: string | null = null): void {
    this.closeObservation('engine');
    this.dialogueManager.pauseAutoPlay('已打开档案系统');
    this.dialogueManager.pauseTyping();
    if (selectedArchiveId && this.archiveManager.isUnlocked(selectedArchiveId)) {
      this.archiveManager.markAsRead(selectedArchiveId);
    }
    this.state.update({
      archiveFilterCategory: category,
      selectedArchiveId,
      readArchives: this.archiveManager.getReadIds(),
      unreadArchiveCount: this.archiveManager.getUnreadCount(),
      activeScreen: 'archive',
    });
  }

  public openArchiveEntry(archiveId: string): void {
    this.openArchive('all', archiveId);
  }

  public selectArchive(archiveId: string | null): void {
    if (archiveId && this.archiveManager.isUnlocked(archiveId)) {
      this.archiveManager.markAsRead(archiveId);
    }
    this.state.update({
      selectedArchiveId: archiveId,
      readArchives: this.archiveManager.getReadIds(),
      unreadArchiveCount: this.archiveManager.getUnreadCount(),
    });
  }

  public markArchiveRead(archiveId: string): boolean {
    const changed = this.archiveManager.markAsRead(archiveId);
    if (changed) {
      this.state.update({
        readArchives: this.archiveManager.getReadIds(),
        unreadArchiveCount: this.archiveManager.getUnreadCount(),
      });
    }
    return changed;
  }

  public markClueRead(clueId: string): boolean {
    const changed = this.clueManager.markRead(clueId);
    if (changed) {
      this.state.update({
        discoveredClues: this.clueManager.exportRecords(),
        unreadClueCount: this.clueManager.getUnreadCount(),
      });
    }
    return changed;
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

  public getNextChapter(fromChapterId?: string): ChapterData | null {
    const targetId = fromChapterId ?? this.state.getSnapshot().currentChapterId;
    const current = this.chapterManager.getChapter(targetId);
    if (!current) return null;
    const chapters = this.chapterManager.listChapters();
    return chapters.find((ch) => ch.chapterNumber === current.chapterNumber + 1) ?? null;
  }

  public canAdvanceToNextChapter(): boolean {
    if (this.isAnyTestMode()) return false;
    const snap = this.state.getSnapshot();
    const next = this.getNextChapter(snap.currentChapterId);
    if (!next) return false;
    return this.chapterManager.isUnlocked(next.chapterId, new Set(snap.completedChapters), snap.flags);
  }

  public async advanceToNextChapter(): Promise<boolean> {
    if (this.isAnyTestMode()) return false;
    const snap = this.state.getSnapshot();
    const next = this.getNextChapter(snap.currentChapterId);
    if (!next) return false;
    const unlocked = this.chapterManager.isUnlocked(next.chapterId, new Set(snap.completedChapters), snap.flags);
    if (!unlocked) return false;
    void this.audioManager.playUiCue('SFX_UI_CONFIRM');
    await this.enterChapter(next.chapterId, true);
    return true;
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

  public async ensureChapterLoaded(chapterId: string): Promise<void> {
    if (this.loadedChapters.has(chapterId)) return;
    const inflight = this.chapterLoadPromises.get(chapterId);
    if (inflight) return inflight;

    const promise = loadChapterNodes(chapterId)
      .then((nodes) => {
        if (nodes.length > 0) {
          this.storyEngine.registerNodes(nodes);
        }
        this.loadedChapters.add(chapterId);
      })
      .finally(() => {
        this.chapterLoadPromises.delete(chapterId);
      });

    this.chapterLoadPromises.set(chapterId, promise);
    return promise;
  }

  public async ensureTestSuiteLoaded(kind: TestSuiteKind): Promise<void> {
    if (this.loadedTestSuites.has(kind)) return;
    const inflight = this.testSuiteLoadPromises.get(kind);
    if (inflight) return inflight;

    const promise = (async () => {
      if (kind === 'engine') {
        const mod = await loadEngineTestSuite();
        this.storyEngine.registerNodes(mod.ENGINE_TEST_NODES);
        this.engineTestEntryNodeId = mod.ENGINE_TEST_ENTRY_NODE_ID;
      } else if (kind === 'scene') {
        const mod = await loadSceneTestSuite();
        this.sceneManager.registerScenes(mod.SCENE_TEST_SCENES);
        this.cameraManager.registerShots(mod.SCENE_TEST_SHOTS);
        this.hotspotManager.registerHotspots(mod.SCENE_TEST_HOTSPOTS);
        this.storyEngine.registerNodes(mod.SCENE_TEST_STORY_NODES);
      } else if (kind === 'character') {
        const mod = await loadCharacterTestSuite();
        this.storyEngine.registerNodes(mod.CHARACTER_TEST_STORY_NODES);
        this.characterTestSuitesCache = mod.CHARACTER_TEST_SUITES;
      } else if (kind === 'interaction') {
        const mod = await loadInteractionTestSuite();
        this.sceneManager.registerScenes(mod.INTERACTION_TEST_SCENES);
        this.cameraManager.registerShots(mod.INTERACTION_TEST_SHOTS);
        this.hotspotManager.registerHotspots(mod.INTERACTION_TEST_HOTSPOTS);
        this.clueManager.registerClues(mod.INTERACTION_TEST_CLUES);
        this.archiveManager.registerEntries(mod.INTERACTION_TEST_ARCHIVES);
        this.storyEngine.registerNodes(mod.INTERACTION_TEST_STORY_NODES);
        this.interactionTestSuitesCache = mod.INTERACTION_TEST_SUITES;
      } else if (kind === 'system') {
        const mod = await loadSystemTestSuite();
        this.sceneManager.registerScenes(mod.SYSTEM_TEST_SCENES);
        this.cameraManager.registerShots(mod.SYSTEM_TEST_SHOTS);
        this.audioManager.registerTracks(mod.SYSTEM_TEST_AUDIO_TRACKS);
        this.storyEngine.registerNodes(mod.SYSTEM_TEST_STORY_NODES);
        this.systemTestSuitesCache = mod.SYSTEM_TEST_SUITES;
      }
      this.loadedTestSuites.add(kind);
    })().finally(() => {
      this.testSuiteLoadPromises.delete(kind);
    });

    this.testSuiteLoadPromises.set(kind, promise);
    return promise;
  }

  public async enterChapter(
    chapterId: string,
    switchToGameplay = true,
    immediateText = false,
    options?: { skipAutoSave?: boolean },
  ): Promise<void> {
    const chapter = this.chapterManager.getChapter(chapterId);
    if (!chapter) return;

    await Promise.all([
      this.ensureChapterLoaded(chapterId),
      switchToGameplay
        ? import('../../components/GameViewport/GameplayStage').catch(() => undefined)
        : Promise.resolve(),
    ]);

    this.cancelScheduledAutoSave();
    const expectedGeneration = (this.loadGeneration += 1);
    this.closeObservation('scene_change');
    this.clearExplorationFeedback();
    this.skipPresentation();
    this.dialogueManager.resetPlaybackForExit();
    this.characterManager.clearStage();
    this.characterManager.pruneUnusedAssetCache(12);
    this.audioManager.pruneUnusedAssets(4);

    const sceneToken = this.beginPresentationLock('scene');
    try {
      await this.sceneManager.loadScene(chapter.firstSceneId, 'fade_black');
    } finally {
      this.endPresentationLock('scene', sceneToken);
    }

    // 第六章《陆默》严格保持陆默第一人称视角，防护陆默自身立绘误覆盖主观镜头
    this.characterManager.setFirstPersonPovGuard(
      chapter.povMode === 'first_person',
      chapter.povCharacterId,
    );
    const entryNode = this.storyEngine.enterChapter(chapterId, this.buildConditionContext(), {
      immediateText,
    });
    if (switchToGameplay && this.settingsManager.getSettings().autoPlayDefault) {
      this.dialogueManager.setAutoPlay(true);
    }

    const activeShotId = entryNode?.shotId ?? this.cameraManager.getCurrentShot()?.shotId ?? '';
    const scene = this.sceneManager.getCurrentScene();
    if (switchToGameplay) {
      globalThis.setTimeout(() => {
        if (this.loadGeneration !== expectedGeneration) return;
        if (this.state.getSnapshot().activeScreen !== 'gameplay') return;
        void this.audioManager.preloadTier('chapter', chapterId);
        this.syncSceneAudio(scene, true);
      }, 120);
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
      isInteractionTestMode: false,
      activeInteractionTestId: null,
      isSystemTestMode: false,
      activeSystemTestId: null,
      storyError: this.storyEngine.getLastError(),
      sceneError: this.sceneManager.getLastError(),
      characterError: null,
      activeScreen: switchToGameplay ? 'gameplay' : snap.activeScreen,
    });

    if (this.initialized && switchToGameplay && !options?.skipAutoSave && chapter.chapterNumber > 1) {
      this.scheduleAutoSave(`进入第${chapter.chapterNumber}章`);
    }
  }

  /**
   * 启动独立隔离的 ENGINE_TEST 剧情引擎测试脚本（不污染正式章节解锁状态）。
   */
  public async startEngineTest(immediateText = false): Promise<void> {
    await this.ensureTestSuiteLoaded('engine');
    const entryNodeId = this.engineTestEntryNodeId ?? 'NODE_ENGINE_TEST_01';

    this.cancelScheduledAutoSave();
    this.closeObservation('scene_change');
    this.clearExplorationFeedback();
    this.skipPresentation();
    this.dialogueManager.resetPlaybackForExit();
    const sceneToken = this.beginPresentationLock('scene');
    try {
      await this.sceneManager.loadScene('SC_HOSPITAL_01', 'fade_black');
    } finally {
      this.endPresentationLock('scene', sceneToken);
    }

    this.characterManager.clearStage();
    const entryNode = this.storyEngine.jumpToNode(entryNodeId, {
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
      isInteractionTestMode: false,
      activeInteractionTestId: null,
      isSystemTestMode: false,
      activeSystemTestId: null,
      storyError: this.storyEngine.getLastError(),
      characterError: null,
    });
  }

  public async exitEngineTest(): Promise<void> {
    await this.enterChapter('CH_01', true, false, { skipAutoSave: true });
  }

  /**
   * 进入第04阶段独立 SCENE_TEST 测试场景（SCENE_TEST_01 ~ SCENE_TEST_05），绝不污染正式九章解锁进度。
   */
  public async enterSceneTest(sceneTestId: SceneTestId = 'SCENE_TEST_01', immediateText = true): Promise<void> {
    await this.ensureTestSuiteLoaded('scene');
    const targetScene = this.sceneManager.getScene(sceneTestId);
    if (!targetScene || !targetScene.isSceneTest) return;

    this.cancelScheduledAutoSave();
    this.closeObservation('scene_change');
    this.clearExplorationFeedback();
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
      isInteractionTestMode: false,
      activeInteractionTestId: null,
      isSystemTestMode: false,
      activeSystemTestId: null,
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
    await this.enterChapter('CH_01', true, false, { skipAutoSave: true });
  }

  /**
   * 进入第05阶段独立 CHARACTER_TEST 测试套件（CHARACTER_TEST_01 ~ 07），与正式九章/ENGINE_TEST/SCENE_TEST 完全隔离。
   */
  public async enterCharacterTest(
    testId: CharacterTestId = 'CHARACTER_TEST_01',
    immediateText = true,
  ): Promise<void> {
    await this.ensureTestSuiteLoaded('character');
    const suite = this.characterTestSuitesCache?.[testId];
    if (!suite) return;

    this.cancelScheduledAutoSave();
    this.closeObservation('scene_change');
    this.clearExplorationFeedback();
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
      isInteractionTestMode: false,
      activeInteractionTestId: null,
      isSystemTestMode: false,
      activeSystemTestId: null,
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
    await this.enterChapter('CH_01', true, false, { skipAutoSave: true });
  }

  /**
   * 进入第06阶段独立 INTERACTION_TEST 测试套件（INTERACTION_TEST_01 ~ INTERACTION_TEST_08），绝不污染正式九章进度。
   */
  public async enterInteractionTest(
    testId: InteractionTestId = 'INTERACTION_TEST_01',
    immediateText = true,
  ): Promise<void> {
    await this.ensureTestSuiteLoaded('interaction');
    const suite = this.interactionTestSuitesCache?.[testId];
    if (!suite) return;

    this.cancelScheduledAutoSave();
    this.closeObservation('scene_change');
    this.clearExplorationFeedback();
    this.skipPresentation();
    this.dialogueManager.resetPlaybackForExit();
    this.characterManager.clearStage();
    this.characterManager.setFirstPersonPovGuard(false, null);
    this.hotspotManager.resetInteractionTestHotspots();
    this.clueManager.resetInteractionTestClues();
    this.archiveManager.resetInteractionTestArchives();

    if (!this.state.getSnapshot().settings.showHotspotHints) {
      this.updateSettings({ showHotspotHints: true });
    }

    const snapBefore = this.state.getSnapshot();
    const cleanedFlags = this.stripInteractionTestFlags(snapBefore.flags);
    this.state.update({ flags: cleanedFlags });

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
      currentShotId: this.cameraManager.getCurrentShot()?.shotId ?? suite.shotId,
      flags: { ...snap.flags, ...pendingFlags },
      isEngineTestMode: false,
      isSceneTestMode: false,
      activeSceneTestId: null,
      isCharacterTestMode: false,
      activeCharacterTestId: null,
      isInteractionTestMode: true,
      activeInteractionTestId: testId,
      isSystemTestMode: false,
      activeSystemTestId: null,
      storyError: this.storyEngine.getLastError(),
      sceneError: this.sceneManager.getLastError(),
      characterError: null,
    });
  }

  public async exitInteractionTest(): Promise<void> {
    this.closeObservation('engine');
    this.clearExplorationFeedback();
    const snap = this.state.getSnapshot();
    const activeSceneId = snap.currentSceneId;
    if (activeSceneId.startsWith('INTERACTION_TEST_SCENE_')) {
      this.sceneManager.unloadScene(activeSceneId);
    }
    this.hotspotManager.resetInteractionTestHotspots();
    this.clueManager.resetInteractionTestClues();
    this.archiveManager.resetInteractionTestArchives();
    const cleanedFlags = this.stripInteractionTestFlags(snap.flags);
    this.state.update({ flags: cleanedFlags });
    await this.enterChapter('CH_01', true, false, { skipAutoSave: true });
  }

  /**
   * 进入第07阶段独立 SYSTEM_TEST 存档与音频测试套件（SYSTEM_TEST_01 ~ 12），绝不污染正式九章进度与存档槽位。
   */
  public async enterSystemTest(
    testId: SystemTestId = 'SYSTEM_TEST_01',
    immediateText = true,
  ): Promise<void> {
    await this.ensureTestSuiteLoaded('system');
    const suite = this.systemTestSuitesCache?.[testId];
    if (!suite) return;

    this.cancelScheduledAutoSave();
    this.closeObservation('scene_change');
    this.clearExplorationFeedback();
    this.skipPresentation();
    this.dialogueManager.resetPlaybackForExit();
    this.characterManager.clearStage();
    this.characterManager.setFirstPersonPovGuard(false, null);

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
      currentShotId: this.cameraManager.getCurrentShot()?.shotId ?? suite.shotId,
      flags: { ...snap.flags, ...pendingFlags },
      isEngineTestMode: false,
      isSceneTestMode: false,
      activeSceneTestId: null,
      isCharacterTestMode: false,
      activeCharacterTestId: null,
      isInteractionTestMode: false,
      activeInteractionTestId: null,
      isSystemTestMode: true,
      activeSystemTestId: testId,
      storyError: this.storyEngine.getLastError(),
      sceneError: this.sceneManager.getLastError(),
      characterError: null,
    });
  }

  public async exitSystemTest(): Promise<void> {
    const snap = this.state.getSnapshot();
    if (snap.currentSceneId.startsWith('SYSTEM_TEST_SCENE_')) {
      this.sceneManager.unloadScene(snap.currentSceneId);
    }
    this.audioManager.stopChannel('sfx', 0);
    this.audioManager.stopVoice(false);
    await this.enterChapter('CH_01', true, false, { skipAutoSave: true });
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
    } else if (snap.isInteractionTestMode && snap.activeInteractionTestId) {
      await this.enterInteractionTest(snap.activeInteractionTestId as InteractionTestId, true);
    } else if (snap.isSystemTestMode && snap.activeSystemTestId) {
      await this.enterSystemTest(snap.activeSystemTestId as SystemTestId, true);
    } else {
      await this.enterChapter(snap.currentChapterId || 'CH_01', true, false, { skipAutoSave: true });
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
    const nextFlags = { ...snap.flags, ...pendingFlags };
    this.state.update({ flags: nextFlags });
    this.archiveManager.evaluateConditionalUnlocks(this.buildConditionContext(), 'dialogue');

    this.syncRuntimeState({
      flags: nextFlags,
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

    void this.audioManager.playUiCue('SFX_UI_CONFIRM');

    const pendingFlags = this.storyEngine.consumePendingFlags();
    const updatedFlags = { ...snap.flags, ...pendingFlags };
    this.state.update({
      flags: updatedFlags,
      choiceHistory: this.choiceManager.getHistory(),
    });

    this.archiveManager.evaluateConditionalUnlocks(this.buildConditionContext(), 'choice');

    this.syncRuntimeState({
      flags: updatedFlags,
      choiceHistory: this.choiceManager.getHistory(),
      storyError: result.errorMessage ?? this.storyEngine.getLastError(),
    });

    if (result.nextNode && !this.isAnyTestMode()) {
      this.scheduleAutoSave(`关键选择 · ${result.option.text.slice(0, 12)}`);
    }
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
   * 玩家跳过当前转场、镜头、人物演出或可中断语音：安全结束动画、精确落位、清空定时器并解除等待锁。
   */
  public skipPresentation(): void {
    this.transitionManager.skip();
    this.cameraManager.skipCurrentShot();
    this.characterManager.skipActivePresentations(false);
    this.audioManager.stopVoice(true);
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
   * 第04/06阶段统一热点点击触发接口：
   * 支持 6 类交互语义（inspect/dialogue/investigate/interact/archive/trigger）、
   * 条件校验、一次性防重、观察面板、线索发现、档案解锁与剧情节点联动。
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
      if (
        result.hotspot &&
        (result.reason === 'condition_unmet' ||
          result.reason === 'disabled' ||
          result.reason === 'already_triggered_once')
      ) {
        const message =
          result.reason === 'already_triggered_once'
            ? '该一次性交互目标已完成，结果已记录。'
            : result.reason === 'condition_unmet'
              ? '前置剧情或线索条件尚未满足，暂无法交互。'
              : '当前对象暂不可交互。';
        this.pushExplorationFeedback({
          kind: 'locked',
          title: this.hotspotManager.resolveTitle(result.hotspot),
          message,
          hotspotId,
        });
      }
      this.syncHotspotPresentation();
      return result;
    }

    const hotspot = result.hotspot;
    const semantic = result.semanticType ?? this.hotspotManager.resolveSemanticType(hotspot);
    void this.audioManager.playSfx('SFX_HOTSPOT_TRIGGER');
    const snap = this.state.getSnapshot();
    const mergedFlags: Record<string, string | number | boolean> = {
      ...snap.flags,
      [hotspot.exploredFlag]: true,
      ...(hotspot.setFlags ?? {}),
      ...(hotspot.interactionResult?.setFlags ?? {}),
    };
    this.state.update({ flags: mergedFlags });

    // 1. 收集线索（若配置了关联线索，按首次发现幂等写入）
    const clueIdsToDiscover = Array.from(
      new Set([
        ...(hotspot.unlockClueId ? [hotspot.unlockClueId] : []),
        ...(hotspot.unlockClueIds ?? []),
        ...(hotspot.interactionResult?.discoverClueIds ?? []),
      ]),
    );
    const newlyDiscoveredClueIds: string[] = [];
    const clueUnlockedArchiveIds: string[] = [];
    for (const clueId of clueIdsToDiscover) {
      const outcome = this.applyClueDiscovery(clueId, 'hotspot', hotspot.hotspotId);
      if (outcome.discoveredNew) {
        newlyDiscoveredClueIds.push(clueId);
      }
      clueUnlockedArchiveIds.push(...outcome.newlyUnlockedArchives);
    }

    // 2. 解锁档案（热点直接配置 + interactionResult）
    const archiveIdsToUnlock = Array.from(
      new Set([
        ...(hotspot.unlockArchiveId ? [hotspot.unlockArchiveId] : []),
        ...(hotspot.archiveEntryId ? [hotspot.archiveEntryId] : []),
        ...(hotspot.interactionResult?.unlockArchiveIds ?? []),
        ...(hotspot.interactionResult?.archiveEntryId ? [hotspot.interactionResult.archiveEntryId] : []),
      ]),
    );
    const newlyUnlockedArchiveIds = [...clueUnlockedArchiveIds];
    for (const archiveId of archiveIdsToUnlock) {
      if (this.archiveManager.unlock(archiveId, 'hotspot')) {
        newlyUnlockedArchiveIds.push(archiveId);
      }
    }

    // 3. 依据新旗标与新线索自动评估条件型档案解锁
    const conditionalArchives = this.archiveManager.evaluateConditionalUnlocks(
      this.buildConditionContext(),
      'hotspot',
    );
    newlyUnlockedArchiveIds.push(...conditionalArchives);

    // 4. 镜头推进（非 inspect 模式直接调度；inspect 模式交由 openObservation 协调记录回退镜头）
    const focusShotId = hotspot.interactionResult?.focusShotId ?? hotspot.focusShotId;
    if (semantic !== 'inspect') {
      if (focusShotId) {
        void this.playShot(focusShotId);
      } else if (hotspot.focusCameraPreset) {
        this.cameraManager.applyPreset(hotspot.focusCameraPreset, false);
      }
    }

    // 5. 全息面板联动
    let requestedHolo = snap.requestedHologramPanel;
    const targetHolo = hotspot.interactionResult?.hologramPanel ?? hotspot.hologramPanel;
    if (semantic === 'open_hologram' || (semantic === 'interact' && targetHolo)) {
      requestedHolo = targetHolo ?? 'diting';
    }

    this.state.update({
      exploredHotspots: this.hotspotManager.getExploredIds(),
      triggeredOneTimeHotspots: this.hotspotManager.getTriggeredOnceIds(),
      completedHotspots: this.hotspotManager.getCompletedIds(),
      discoveredClues: this.clueManager.exportRecords(),
      unreadClueCount: this.clueManager.getUnreadCount(),
      unlockedArchives: this.archiveManager.getUnlockedIds(),
      readArchives: this.archiveManager.getReadIds(),
      unreadArchiveCount: this.archiveManager.getUnreadCount(),
      flags: mergedFlags,
      requestedHologramPanel: requestedHolo,
    });

    // 6. 执行各交互类型主反馈（6 类交互语义完整覆盖）
    const targetNodeId =
      hotspot.interactionResult?.storyNodeId ?? hotspot.storyNodeId ?? hotspot.triggerNodeId;
    const primaryArchiveId =
      hotspot.interactionResult?.archiveEntryId ??
      hotspot.archiveEntryId ??
      hotspot.unlockArchiveId ??
      newlyUnlockedArchiveIds[0];
    const primaryClueId = newlyDiscoveredClueIds[0] ?? clueIdsToDiscover[0];
    const primaryClue = primaryClueId ? this.clueManager.getClue(primaryClueId) : undefined;

    if (semantic === 'inspect') {
      this.openObservation(hotspot, Boolean(result.newlyExplored));
      if (newlyDiscoveredClueIds.length > 0 || newlyUnlockedArchiveIds.length > 0) {
        this.pushExplorationFeedback({
          kind: newlyDiscoveredClueIds.length > 0 ? 'clue' : 'archive',
          title: this.hotspotManager.resolveTitle(hotspot),
          message:
            hotspot.interactionResult?.feedbackText ??
            primaryClue?.discoveryText ??
            '已记录场景观察详情与关联探索档案。',
          hotspotId: hotspot.hotspotId,
          archiveId: primaryArchiveId,
          clueId: primaryClueId,
        });
      }
    } else if (semantic === 'investigate') {
      const feedbackMsg =
        newlyDiscoveredClueIds.length > 0
          ? primaryClue?.discoveryText ?? hotspot.interactionResult?.feedbackText ?? hotspot.description
          : clueIdsToDiscover.length > 0 && primaryClue
            ? `线索「${primaryClue.title}」已在探索记录中。`
            : hotspot.interactionResult?.feedbackText ?? hotspot.description;
      this.pushExplorationFeedback({
        kind: clueIdsToDiscover.length > 0 ? 'clue' : 'inspect',
        title: this.hotspotManager.resolveTitle(hotspot),
        message: feedbackMsg,
        hotspotId: hotspot.hotspotId,
        archiveId: primaryArchiveId,
        clueId: primaryClueId,
      });
    } else if (semantic === 'dialogue' || semantic === 'trigger_dialogue' || semantic === 'trigger') {
      if (targetNodeId) {
        this.storyEngine.jumpToNode(targetNodeId, {
          restored: false,
          immediateText: false,
          source: 'manual',
          context: this.buildConditionContext(),
        });
        const pendingFlags = this.storyEngine.consumePendingFlags();
        const postFlags = { ...this.state.getSnapshot().flags, ...pendingFlags };
        this.state.update({ flags: postFlags });
        this.archiveManager.evaluateConditionalUnlocks(this.buildConditionContext(), 'story');
      } else {
        this.pushExplorationFeedback({
          kind: 'dialogue',
          title: this.hotspotManager.resolveTitle(hotspot),
          message: hotspot.interactionResult?.feedbackText ?? hotspot.description,
          hotspotId: hotspot.hotspotId,
        });
      }
    } else if (semantic === 'archive' || semantic === 'unlock_archive') {
      if (semantic === 'archive' && primaryArchiveId) {
        this.openArchiveEntry(primaryArchiveId);
      } else {
        this.pushExplorationFeedback({
          kind: 'archive',
          title: this.hotspotManager.resolveTitle(hotspot),
          message:
            hotspot.interactionResult?.feedbackText ??
            (primaryArchiveId
              ? `已解锁并记录剧情档案 ${primaryArchiveId}。`
              : hotspot.description),
          hotspotId: hotspot.hotspotId,
          archiveId: primaryArchiveId,
          clueId: primaryClueId,
        });
      }
    } else if (semantic === 'interact' || semantic === 'open_hologram' || semantic === 'focus_camera') {
      if (hotspot.observationDetail && !targetHolo) {
        this.openObservation(hotspot, Boolean(result.newlyExplored));
      } else if (!targetHolo) {
        this.pushExplorationFeedback({
          kind: 'interact',
          title: this.hotspotManager.resolveTitle(hotspot),
          message: hotspot.interactionResult?.feedbackText ?? hotspot.description,
          hotspotId: hotspot.hotspotId,
          archiveId: primaryArchiveId,
          clueId: primaryClueId,
        });
      } else if (newlyDiscoveredClueIds.length > 0 || hotspot.interactionResult?.feedbackText) {
        this.pushExplorationFeedback({
          kind: newlyDiscoveredClueIds.length > 0 ? 'clue' : 'interact',
          title: this.hotspotManager.resolveTitle(hotspot),
          message:
            hotspot.interactionResult?.feedbackText ??
            primaryClue?.discoveryText ??
            hotspot.description,
          hotspotId: hotspot.hotspotId,
          archiveId: primaryArchiveId,
          clueId: primaryClueId,
        });
      }
    }

    this.syncRuntimeState();
    if (this.hotspotManager.isOneTime(hotspot) && result.newlyExplored && !this.isAnyTestMode()) {
      this.scheduleAutoSave(`完成场景探索 · ${this.hotspotManager.resolveTitle(hotspot)}`);
    }
    return result;
  }

  public openObservation(hotspot: HotspotData, discoveredNow = false): void {
    const snap = this.state.getSnapshot();
    const currentShotId = this.cameraManager.getCurrentShot()?.shotId ?? snap.currentShotId ?? null;
    const previousShotId =
      snap.activeObservation.open && snap.activeObservation.previousShotId
        ? snap.activeObservation.previousShotId
        : currentShotId;

    const focusShotId = hotspot.observationDetail?.focusShotId ?? hotspot.focusShotId;
    if (focusShotId && focusShotId !== currentShotId) {
      void this.playShot(focusShotId);
    }

    if (this.dialogueManager.isAutoPlay()) {
      this.dialogueManager.pauseAutoPlay('正在观察场景物体');
    }

    const objectName = hotspot.observationDetail?.objectName ?? this.hotspotManager.resolveTitle(hotspot);
    this.state.update({
      activeObservation: {
        open: true,
        hotspot,
        sceneId: hotspot.sceneId,
        discoveredNow,
        previousShotId,
      },
    });
    this.eventBus.emit('OBSERVATION_OPENED', {
      hotspotId: hotspot.hotspotId,
      objectName,
      sceneId: hotspot.sceneId,
    });
  }

  public closeObservation(
    reason: 'close_button' | 'esc' | 'scene_change' | 'skip' | 'engine' = 'close_button',
  ): void {
    const snap = this.state.getSnapshot();
    const obs = snap.activeObservation;
    if (!obs.open) return;

    const hotspotId = obs.hotspot?.hotspotId ?? null;
    const prevShotId = obs.previousShotId;

    this.state.update({
      activeObservation: {
        open: false,
        hotspot: null,
        sceneId: '',
        discoveredNow: false,
        previousShotId: null,
      },
    });

    if (reason !== 'scene_change') {
      if (this.cameraManager.isAnimating()) {
        this.cameraManager.skipCurrentShot();
      }
      if (prevShotId && prevShotId !== this.state.getSnapshot().currentShotId) {
        const shot = this.cameraManager.getShot(prevShotId);
        if (shot && shot.sceneId === this.state.getSnapshot().currentSceneId) {
          void this.playShot(prevShotId, {
            immediate: reason === 'skip' || reason === 'engine',
          });
        }
      }
    }

    this.eventBus.emit('OBSERVATION_CLOSED', { hotspotId, reason });
    this.syncHotspotPresentation();
  }

  public clearExplorationFeedback(): void {
    if (this.state.getSnapshot().explorationFeedback !== null) {
      this.state.update({ explorationFeedback: null });
    }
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

  public async createAutoSave(reason = '自动存档', options?: { bypassDedup?: boolean }): Promise<SaveData> {
    const epochToken = this.saveManager.nextAutoSaveEpoch();
    const digest = this.computeCurrentSaveDigest();
    if (!options?.bypassDedup && this.lastAutoSaveDigest === digest) {
      const existing = await this.saveManager.readSave('SAVE_AUTO');
      if (existing) {
        this.updateAutoSaveStatus('saved', reason, existing.saveTimestamp, null);
        return existing;
      }
    }

    this.updateAutoSaveStatus('saving', reason, this.state.getSnapshot().lastAutoSaveAt, null);
    try {
      const saved = await this.writeCurrentStateToSlot('auto', 0, reason, epochToken);
      this.lastAutoSaveDigest = digest;
      this.updateAutoSaveStatus('saved', reason, saved.saveTimestamp, null);
      return saved;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '自动存档写入失败';
      this.updateAutoSaveStatus('error', reason, this.state.getSnapshot().lastAutoSaveAt, msg);
      throw err;
    }
  }

  public scheduleAutoSave(reason: string, options?: { immediate?: boolean }): void {
    if (!this.initialized || this.isAnyTestMode()) return;
    const snap = this.state.getSnapshot();
    // 禁止在逐字播放中间写盘，待整句结束后由 DIALOGUE_COMPLETE 或延迟队列稳妥写入
    if (snap.dialoguePlaybackState === 'typing' && !options?.immediate) {
      this.pendingAutoSaveReason = reason;
      return;
    }

    if (this.autoSaveTimer !== null) {
      globalThis.clearTimeout(this.autoSaveTimer);
      this.autoSaveTimer = null;
    }

    this.pendingAutoSaveReason = reason;
    this.updateAutoSaveStatus('scheduled', reason, snap.lastAutoSaveAt, null);

    if (options?.immediate) {
      const generationAtSchedule = this.loadGeneration;
      this.pendingAutoSaveReason = null;
      void this.executeScheduledAutoSave(reason, generationAtSchedule);
      return;
    }

    const generationAtSchedule = this.loadGeneration;
    this.autoSaveTimer = globalThis.setTimeout(() => {
      this.autoSaveTimer = null;
      const queuedReason = this.pendingAutoSaveReason ?? reason;
      this.pendingAutoSaveReason = null;
      void this.executeScheduledAutoSave(queuedReason, generationAtSchedule);
    }, 320);
  }

  public cancelScheduledAutoSave(): void {
    if (this.autoSaveTimer !== null) {
      globalThis.clearTimeout(this.autoSaveTimer);
      this.autoSaveTimer = null;
    }
    this.pendingAutoSaveReason = null;
    const snap = this.state.getSnapshot();
    if (snap.autoSaveStatus === 'scheduled') {
      this.updateAutoSaveStatus('idle', snap.lastAutoSaveReason, snap.lastAutoSaveAt, snap.lastAutoSaveError);
    }
  }

  public async flushScheduledAutoSave(): Promise<void> {
    if (this.autoSaveTimer !== null) {
      globalThis.clearTimeout(this.autoSaveTimer);
      this.autoSaveTimer = null;
      const reason = this.pendingAutoSaveReason ?? '页面退出自动保存';
      this.pendingAutoSaveReason = null;
      await this.executeScheduledAutoSave(reason, this.loadGeneration);
    }
    await this.saveManager.flushPendingWrites();
  }

  public async createManualSave(slotIndex: number, customLabel?: string): Promise<SaveData> {
    const epochToken = this.saveManager.nextSlotEpoch(`SAVE_MANUAL_${slotIndex}`);
    return this.writeCurrentStateToSlot('manual', slotIndex, customLabel ?? `手动存档槽位 0${slotIndex}`, epochToken);
  }

  public async listSaves(): Promise<SaveData[]> {
    return this.saveManager.listSaves();
  }

  public async deleteSave(saveId: string): Promise<void> {
    await this.saveManager.deleteSave(saveId);
  }

  public async loadSave(saveId: string): Promise<boolean> {
    try {
      this.cancelScheduledAutoSave();
      const loadGen = ++this.loadGeneration;
      const save = await this.saveManager.readSave(saveId);
      if (loadGen !== this.loadGeneration) {
        return false;
      }
      if (!save) {
        this.state.update({ saveError: `读取存档失败：未找到槽位 ${saveId}` });
        return false;
      }

      if (save.chapterId) {
        await this.ensureChapterLoaded(save.chapterId);
      }
      if (save.currentNodeId && !this.storyEngine.getNode(save.currentNodeId)) {
        if (save.currentNodeId.includes('ENGINE_TEST')) {
          await this.ensureTestSuiteLoaded('engine');
        } else if (save.currentNodeId.includes('SCENE_TEST')) {
          await this.ensureTestSuiteLoaded('scene');
        } else if (save.currentNodeId.includes('CHARACTER_TEST')) {
          await this.ensureTestSuiteLoaded('character');
        } else if (save.currentNodeId.includes('INTERACTION_TEST')) {
          await this.ensureTestSuiteLoaded('interaction');
        } else if (save.currentNodeId.includes('SYSTEM_TEST')) {
          await this.ensureTestSuiteLoaded('system');
        } else {
          const allNodes = await loadAllChaptersNodes();
          this.storyEngine.registerNodes(allNodes);
        }
      }
      if (loadGen !== this.loadGeneration) {
        return false;
      }

      if (save.currentNodeId && !this.storyEngine.getNode(save.currentNodeId)) {
        const msg = `读取存档失败：存档节点 ${save.currentNodeId} 已失效或未注册`;
        this.state.update({ saveError: msg, storyError: msg });
        return false;
      }

      this.characterManager.pruneUnusedAssetCache(12);
      this.audioManager.pruneUnusedAssets(4);
      this.isRestoringFromSave = true;
      try {
        this.closeObservation('scene_change');
        this.clearExplorationFeedback();
        this.skipPresentation();
        this.audioManager.stopVoice(false);
        this.audioManager.stopChannel('sfx', 0);
        this.dialogueManager.resetPlaybackForExit();
        this.hotspotManager.restoreState({
          exploredIds: save.exploredHotspots,
          triggeredOnceIds: save.triggeredOneTimeHotspots ?? [],
          completedIds: save.completedHotspots ?? [],
        });
        this.choiceManager.restoreHistory(save.choiceHistory);
        this.clueManager.restoreState(save.discoveredClues ?? [], save.readClues ?? []);
        this.archiveManager.restoreState(
          save.unlockedArchives,
          save.archiveUnlockRecords ?? [],
          save.readArchives ?? [],
        );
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
          discoveredClues: new Set(this.clueManager.getDiscoveredIds()),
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

        // 读档后仅根据恢复的章节与场景同步长时音轨（BGM + 环境音），绝不回放历史语音或覆盖本地音量设置
        this.syncSceneAudio(this.sceneManager.getCurrentScene(), true);

        this.syncRuntimeState({
          activeScreen: 'gameplay',
          currentChapterId: save.chapterId,
          currentSceneId: save.sceneId,
          currentShotId: save.currentShotId,
          visitedChapters: save.visitedChapters ?? [save.chapterId],
          completedChapters: save.completedChapters ?? [],
          exploredHotspots: this.hotspotManager.getExploredIds(),
          triggeredOneTimeHotspots: this.hotspotManager.getTriggeredOnceIds(),
          completedHotspots: this.hotspotManager.getCompletedIds(),
          choiceHistory: save.choiceHistory,
          discoveredClues: this.clueManager.exportRecords(),
          unreadClueCount: this.clueManager.getUnreadCount(),
          unlockedArchives: this.archiveManager.getUnlockedIds(),
          readArchives: this.archiveManager.getReadIds(),
          unreadArchiveCount: this.archiveManager.getUnreadCount(),
          flags: save.flags,
          playTimeSeconds: save.playTime,
          ...(this.syncInternalPlayTime(save.playTime)),
          isEngineTestMode: Boolean(targetNode?.isEngineTest),
          isSceneTestMode: Boolean(targetNode?.isSceneTest),
          activeSceneTestId: targetNode?.isSceneTest ? save.sceneId : null,
          isCharacterTestMode: Boolean(targetNode?.isCharacterTest),
          activeCharacterTestId: null,
          isInteractionTestMode: Boolean(targetNode?.isInteractionTest),
          activeInteractionTestId: null,
          isSystemTestMode: Boolean(targetNode?.isSystemTest),
          activeSystemTestId: null,
          saveError: null,
          storyError: this.storyEngine.getLastError(),
          characterError: null,
        });
        this.lastAutoSaveDigest = this.computeCurrentSaveDigest();
        return true;
      } finally {
        this.isRestoringFromSave = false;
      }
    } catch (err) {
      this.isRestoringFromSave = false;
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
    this.cancelScheduledAutoSave();
    if (this.playTimeInterval !== null) {
      globalThis.clearInterval(this.playTimeInterval);
      this.playTimeInterval = null;
    }
    for (const cleanup of this.browserLifecycleCleanup) {
      cleanup();
    }
    this.browserLifecycleCleanup = [];
    this.skipPresentation();
    this.dialogueManager.dispose();
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers = [];
    this.characterManager.dispose();
    this.sceneManager.dispose();
    this.transitionManager.dispose();
    this.audioManager.dispose();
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
      unlockedArchives: new Set(this.archiveManager.getUnlockedIds()),
      discoveredClues: new Set(this.clueManager.getDiscoveredIds()),
      choiceHistory: snap.choiceHistory,
      completedChapters: new Set(snap.completedChapters),
    };
  }

  private syncHotspotPresentation(): void {
    const ctx = this.buildConditionContext();
    const sceneId = this.sceneManager.getCurrentScene()?.sceneId ?? this.state.getSnapshot().currentSceneId;
    const rawHotspots = this.hotspotManager.listByScene(sceneId, ctx);
    this.sceneManager.syncHotspotColliders(rawHotspots);
    const projected = this.sceneManager.projectHotspotsToScreen(rawHotspots);
    const evaluated = this.hotspotManager.evaluateByScene(sceneId, ctx, projected);
    this.state.update({
      evaluatedHotspots: evaluated,
      hoveredHotspotId: this.hotspotManager.getHoveredHotspotId(),
    });
  }

  private applyClueDiscovery(
    clueId: string,
    source: ClueDiscoverySource,
    sourceHotspotId?: string | null,
  ): { discoveredNew: boolean; newlyUnlockedArchives: string[] } {
    const res = this.clueManager.discoverClue(
      clueId,
      source,
      sourceHotspotId,
      this.buildConditionContext(),
    );
    const newlyUnlockedArchives: string[] = [];
    if (res.discovered) {
      for (const archiveId of res.unlockedArchiveIds) {
        if (this.archiveManager.unlock(archiveId, 'clue')) {
          newlyUnlockedArchives.push(archiveId);
        }
      }
      const conditional = this.archiveManager.evaluateConditionalUnlocks(
        this.buildConditionContext(),
        'clue',
      );
      newlyUnlockedArchives.push(...conditional);
    }
    return {
      discoveredNew: res.discovered,
      newlyUnlockedArchives,
    };
  }

  private pushExplorationFeedback(params: {
    kind: 'inspect' | 'clue' | 'archive' | 'dialogue' | 'interact' | 'locked';
    title: string;
    message: string;
    hotspotId?: string;
    archiveId?: string;
    clueId?: string;
  }): void {
    this.state.update({
      explorationFeedback: {
        id: this.feedbackSequence++,
        kind: params.kind,
        title: params.title,
        message: params.message,
        archiveId: params.archiveId,
        clueId: params.clueId,
        timestamp: Date.now(),
      },
    });
    this.eventBus.emit('EXPLORATION_FEEDBACK', params);
  }

  private stripInteractionTestFlags(
    flags: Record<string, string | number | boolean>,
  ): Record<string, string | number | boolean> {
    const next: Record<string, string | number | boolean> = {};
    for (const [key, val] of Object.entries(flags)) {
      if (key.startsWith('it0') || key.startsWith('it_')) continue;
      next[key] = val;
    }
    return next;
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
      this.audioManager.subscribe((audio) => {
        this.state.update({ audio });
      }),

      // 逐字显示状态隔离同步：仅在节点、播放状态、自动播放开关变更时更新全局 GameState；逐字符更新由 DialogueBox 局部订阅承接
      this.dialogueManager.subscribe((tick) => {
        const nodeId = tick.node?.nodeId ?? null;
        const nodeChanged = nodeId !== this.lastSyncedDialogueNodeId;
        const stateChanged =
          nodeChanged ||
          tick.playbackState !== this.lastSyncedPlaybackState ||
          tick.autoPlayEnabled !== this.lastSyncedAutoPlay ||
          tick.autoPlayPaused !== this.lastSyncedAutoPlayPaused ||
          tick.autoPlayPauseReason !== this.lastSyncedAutoPlayReason;

        if (!stateChanged) {
          return;
        }

        this.lastSyncedDialogueNodeId = nodeId;
        this.lastSyncedPlaybackState = tick.playbackState;
        this.lastSyncedAutoPlay = tick.autoPlayEnabled;
        this.lastSyncedAutoPlayPaused = tick.autoPlayPaused;
        this.lastSyncedAutoPlayReason = tick.autoPlayPauseReason;

        const patch: Partial<GameStateSnapshot> = {
          currentNode: tick.node,
          dialogueVisibleText: tick.visibleText,
          dialogueVisibleLength: tick.visibleLength,
          dialoguePlaybackState: tick.playbackState,
          dialogueAutoPlay: tick.autoPlayEnabled,
          dialogueAutoPlayPaused: tick.autoPlayPaused,
          dialogueAutoPlayPauseReason: tick.autoPlayPauseReason,
        };

        const history = this.dialogueManager.getHistory();
        if (nodeChanged || history.length !== this.lastSyncedHistoryLen) {
          this.lastSyncedHistoryLen = history.length;
          patch.dialogueHistory = history;
        }
        if (nodeChanged) {
          patch.evaluatedChoices = this.storyEngine.getCurrentEvaluatedChoices();
        }

        this.state.update(patch);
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
          const upcomingSceneIds = Array.from(
            new Set(upcoming.map((n) => n.sceneId).filter((id): id is string => Boolean(id))),
          );
          if (upcomingSceneIds.length > 0) {
            this.sceneManager.preloadScenesForIds(upcomingSceneIds);
          }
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
        this.closeObservation('scene_change');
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
          const scene = this.sceneManager.getScene(sceneId);
          void this.audioManager.preloadTier('scene', sceneId);
          if (!this.isRestoringFromSave && this.state.getSnapshot().activeScreen === 'gameplay') {
            this.syncSceneAudio(scene ?? null, true);
          }
        } else if (errorMessage) {
          this.state.update({ sceneError: errorMessage });
        }
        this.syncHotspotPresentation();
        this.syncLifecycleDiagnostics();
      }),

      this.eventBus.on('TRANSITION_STARTED', ({ type }) => {
        if (type !== 'cut' && !this.isRestoringFromSave && this.state.getSnapshot().activeScreen === 'gameplay') {
          void this.audioManager.playSfx('SFX_SCENE_TRANSITION');
        }
      }),

      this.eventBus.on('SHOT_STARTED', ({ shotId }) => {
        this.state.update({
          currentShotId: shotId,
          isCameraAnimating: true,
          firstPersonCamera: this.cameraManager.getFirstPersonState(),
        });
        if (!this.isRestoringFromSave) {
          const shot = this.cameraManager.getShot(shotId);
          if (shot?.audioEvents && shot.audioEvents.length > 0) {
            for (const evt of shot.audioEvents) {
              if (evt.action === 'play' || evt.action === 'fade_in') {
                void this.audioManager.play(evt.audioId, {
                  fadeInMs: evt.action === 'fade_in' ? 750 : undefined,
                });
              } else {
                this.audioManager.stopAudioById(evt.audioId, evt.action === 'fade_out' ? 500 : 0);
              }
            }
          }
        }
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

      this.eventBus.on('HOTSPOT_SHOW', ({ hotspotIds }) => {
        for (const id of hotspotIds) {
          this.hotspotManager.setHotspotVisible(id, true);
        }
        this.syncHotspotPresentation();
      }),

      this.eventBus.on('HOTSPOT_HIDE', ({ hotspotIds }) => {
        for (const id of hotspotIds) {
          this.hotspotManager.setHotspotVisible(id, false);
        }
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

      this.eventBus.on('AUDIO_PLAY', ({ audioId, fadeInMs, temporaryOverride, volume }) => {
        void this.audioManager.play(audioId, { fadeInMs, temporaryOverride, volume });
      }),

      this.eventBus.on('AUDIO_STOP', ({ channel, audioId, fadeOutMs }) => {
        if (audioId) {
          this.audioManager.stopAudioById(audioId, fadeOutMs);
        } else {
          this.audioManager.stopChannel(channel, fadeOutMs);
        }
      }),

      this.eventBus.on('AUDIO_VOICE_PLAY', (req) => {
        void this.audioManager.playVoice(req);
      }),

      this.eventBus.on('AUDIO_VOICE_STOP', ({ onlyIfInterruptible }) => {
        this.audioManager.stopVoice(onlyIfInterruptible !== false);
      }),

      this.eventBus.on('CLUE_DISCOVERED', ({ clueId }) => {
        if (this.isRestoringFromSave) return;
        void this.audioManager.playSfx('SFX_CLUE_DISCOVER');
        if (!clueId.startsWith('INTERACTION_TEST_') && !this.isAnyTestMode()) {
          this.scheduleAutoSave('发现探索线索');
        }
      }),

      this.eventBus.on('CLUE_DISCOVER_REQUEST', ({ clueId, source }) => {
        const outcome = this.applyClueDiscovery(clueId, source ?? 'story', null);
        const clue = this.clueManager.getClue(clueId);
        this.state.update({
          discoveredClues: this.clueManager.exportRecords(),
          unreadClueCount: this.clueManager.getUnreadCount(),
          unlockedArchives: this.archiveManager.getUnlockedIds(),
          readArchives: this.archiveManager.getReadIds(),
          unreadArchiveCount: this.archiveManager.getUnreadCount(),
        });
        if (outcome.discoveredNew && clue) {
          this.pushExplorationFeedback({
            kind: 'clue',
            title: clue.title,
            message: clue.discoveryText,
            clueId: clue.clueId,
            archiveId: outcome.newlyUnlockedArchives[0] ?? clue.relatedArchiveIds[0],
          });
        }
        this.syncHotspotPresentation();
      }),

      this.eventBus.on('ARCHIVE_UNLOCK', ({ archiveId, source }) => {
        const unlockedNow = this.archiveManager.unlock(archiveId, source as ArchiveUnlockSource);
        this.state.update({
          unlockedArchives: this.archiveManager.getUnlockedIds(),
          readArchives: this.archiveManager.getReadIds(),
          unreadArchiveCount: this.archiveManager.getUnreadCount(),
        });
        this.syncHotspotPresentation();
        if (unlockedNow && !this.isRestoringFromSave && source !== 'default') {
          void this.audioManager.playSfx('SFX_ARCHIVE_UNLOCK');
          if (!archiveId.startsWith('INTERACTION_TEST_') && !this.isAnyTestMode()) {
            this.scheduleAutoSave(`解锁档案 · ${archiveId}`);
          }
        }
      }),

      this.eventBus.on('CHAPTER_COMPLETE', ({ chapterId, nodeId }) => {
        const node = this.storyEngine.getNode(nodeId);
        // ENGINE_TEST / SCENE_TEST / CHARACTER_TEST / INTERACTION_TEST / SYSTEM_TEST 严禁污染正式原著九章解锁进度
        if (
          node?.isEngineTest ||
          node?.isSceneTest ||
          node?.isCharacterTest ||
          node?.isInteractionTest ||
          node?.isSystemTest ||
          this.isAnyTestMode()
        ) {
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
        this.archiveManager.evaluateConditionalUnlocks(this.buildConditionContext(), 'chapter');
        this.state.update({
          unlockedArchives: this.archiveManager.getUnlockedIds(),
          readArchives: this.archiveManager.getReadIds(),
          unreadArchiveCount: this.archiveManager.getUnreadCount(),
        });
        const nextChapter = this.getNextChapter(chapterId);
        if (nextChapter) {
          void this.ensureChapterLoaded(nextChapter.chapterId);
        }
        this.scheduleAutoSave(`完成章节 ${chapterId}`, { immediate: true });
      }),

      // 自动存档检查点仅在整句完整展示后（DIALOGUE_COMPLETE）触发，绝不在逐字显示过程中写入
      this.eventBus.on('DIALOGUE_COMPLETE', ({ nodeId }) => {
        const node = this.storyEngine.getNode(nodeId);
        if (
          !node ||
          node.isEngineTest ||
          node.isSceneTest ||
          node.isCharacterTest ||
          node.isInteractionTest ||
          node.isSystemTest ||
          this.isAnyTestMode()
        ) {
          return;
        }
        const hasAutoSave =
          Boolean(node.autoSaveCheckpoint) || Boolean(node.actions?.some((a) => a.type === 'autosave'));
        if (hasAutoSave && !this.autoSavedCheckpointNodes.has(nodeId)) {
          this.autoSavedCheckpointNodes.add(nodeId);
          this.scheduleAutoSave(`剧情节点检查点 · ${nodeId}`, { immediate: true });
        } else if (this.pendingAutoSaveReason && this.autoSaveTimer === null) {
          const reason = this.pendingAutoSaveReason;
          this.pendingAutoSaveReason = null;
          this.scheduleAutoSave(reason);
        }
      }),

      // 兼容第01/02阶段遗留事件
      this.eventBus.on('archive:unlocked', ({ archiveId }) => {
        this.archiveManager.unlock(archiveId, 'story');
        this.state.update({
          unlockedArchives: this.archiveManager.getUnlockedIds(),
          readArchives: this.archiveManager.getReadIds(),
          unreadArchiveCount: this.archiveManager.getUnreadCount(),
        });
        this.syncHotspotPresentation();
      }),

      this.eventBus.on('resource:statusChanged', () => {
        this.syncLifecycleDiagnostics();
      }),
    );
  }

  private bindBrowserLifecycle(): void {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    for (const cleanup of this.browserLifecycleCleanup) {
      cleanup();
    }
    this.browserLifecycleCleanup = [];

    const onVisibilityChange = () => {
      const hidden = document.visibilityState === 'hidden';
      void this.audioManager.handleVisibilityChange(hidden);
      if (hidden && this.pendingAutoSaveReason && !this.isAnyTestMode()) {
        void this.flushScheduledAutoSave().catch(() => undefined);
      }
    };
    const onPageHide = () => {
      if (!this.isAnyTestMode()) {
        void this.flushScheduledAutoSave().catch(() => undefined);
      }
    };
    const onFirstGestureUnlock = () => {
      if (!this.audioManager.getSnapshot().userUnlocked || this.audioManager.getSnapshot().autoplayBlocked) {
        void this.unlockAudio();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pointerdown', onFirstGestureUnlock, { passive: true });
    window.addEventListener('keydown', onFirstGestureUnlock, { passive: true });

    this.browserLifecycleCleanup.push(
      () => document.removeEventListener('visibilitychange', onVisibilityChange),
      () => window.removeEventListener('pagehide', onPageHide),
      () => window.removeEventListener('pointerdown', onFirstGestureUnlock),
      () => window.removeEventListener('keydown', onFirstGestureUnlock),
    );
  }

  private syncSceneAudio(scene: SceneData | null, isGameplayActive: boolean): void {
    if (!scene || !isGameplayActive) return;
    if (scene.musicId) {
      void this.audioManager.playBgm(scene.musicId);
    }
    if (scene.ambientAudioId) {
      void this.audioManager.playAmbient(scene.ambientAudioId);
    } else {
      this.audioManager.stopAmbient(500);
    }
  }

  private isAnyTestMode(): boolean {
    const snap = this.state.getSnapshot();
    return Boolean(
      snap.isEngineTestMode ||
        snap.isSceneTestMode ||
        snap.isCharacterTestMode ||
        snap.isInteractionTestMode ||
        snap.isSystemTestMode,
    );
  }

  private computeCurrentSaveDigest(): string {
    const snap = this.state.getSnapshot();
    return JSON.stringify({
      chapterId: snap.currentChapterId,
      sceneId: snap.currentSceneId,
      nodeId: snap.currentNode?.nodeId ?? '',
      shotId: snap.currentShotId,
      explored: this.hotspotManager.getExploredIds(),
      once: this.hotspotManager.getTriggeredOnceIds(),
      clues: this.clueManager.getDiscoveredIds(),
      archives: this.archiveManager.getUnlockedIds(),
      choices: snap.choiceHistory.map((c) => `${c.nodeId}:${c.choiceId}`),
      flags: snap.flags,
    });
  }

  private async executeScheduledAutoSave(reason: string, expectedGeneration: number): Promise<void> {
    if (expectedGeneration !== this.loadGeneration || this.isAnyTestMode()) {
      return;
    }
    try {
      await this.createAutoSave(reason);
    } catch (err) {
      console.warn('[GameEngine] auto-save failed:', err);
    }
  }

  private updateAutoSaveStatus(
    status: AutoSaveStatus,
    reason: string | null,
    at: number | null,
    error: string | null,
  ): void {
    this.state.update({
      autoSaveStatus: status,
      lastAutoSaveReason: reason,
      lastAutoSaveAt: at,
      lastAutoSaveError: error,
      saveQueuePending: this.saveManager.getDiagnostics().pendingWriteCount,
    });
    this.eventBus.emit('autosave:statusChanged', { status, reason, at, error });
  }

  private applySettingsSideEffects(settings: GameSettings): void {
    this.audioManager.applySettings({
      masterVolume: settings.masterVolume,
      bgmVolume: settings.bgmVolume,
      ambientVolume: settings.ambientVolume,
      sfxVolume: settings.sfxVolume,
      voiceVolume: settings.voiceVolume,
      uiVolume: settings.uiVolume,
      muted: settings.muted,
      bgmEnabled: settings.bgmEnabled,
      ambientEnabled: settings.ambientEnabled,
      sfxEnabled: settings.sfxEnabled,
      voiceEnabled: settings.voiceEnabled,
      uiEnabled: settings.uiEnabled,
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
    epochToken?: number,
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
      exploredHotspots: this.hotspotManager.getExploredIds(),
      triggeredOneTimeHotspots: this.hotspotManager.getTriggeredOnceIds(),
      completedHotspots: this.hotspotManager.getCompletedIds(),
      choiceHistory: [...snap.choiceHistory],
      discoveredClues: this.clueManager.exportRecords(),
      readClues: this.clueManager.getReadIds(),
      unlockedArchives: this.archiveManager.getUnlockedIds(),
      readArchives: this.archiveManager.getReadIds(),
      archiveUnlockRecords: this.archiveManager.exportUnlockRecords(),
      dialogueHistory: this.dialogueManager.getHistory(),
      flags: { ...snap.flags },
      playTime: this.internalPlayTimeSeconds,
      saveTimestamp: Date.now(),
    };

    this.state.update({
      saveQueuePending: this.saveManager.getDiagnostics().pendingWriteCount + 1,
    });

    try {
      const written = await this.saveManager.writeSave(save, { epochToken });
      this.state.update({
        saveError: null,
        saveQueuePending: this.saveManager.getDiagnostics().pendingWriteCount,
      });
      return written;
    } catch (err) {
      const detail = err instanceof Error ? err.message : '未知存储错误';
      this.state.update({
        saveError: `保存存档失败：${detail}`,
        saveQueuePending: this.saveManager.getDiagnostics().pendingWriteCount,
      });
      throw err;
    }
  }

  private syncRuntimeState(extra?: Partial<GameStateSnapshot>): void {
    const snap = this.state.getSnapshot();
    const dSnap = this.dialogueManager.getSnapshot();
    const lifecycle = this.sceneManager.getLifecycleStats();
    const activeSceneId = extra?.currentSceneId ?? lifecycle.activeSceneId ?? snap.currentSceneId;
    const mergedFlags = extra?.flags ?? snap.flags;
    const evalCtx: ConditionContext = {
      flags: mergedFlags,
      exploredHotspots: new Set(extra?.exploredHotspots ?? this.hotspotManager.getExploredIds()),
      unlockedArchives: new Set(this.archiveManager.getUnlockedIds()),
      discoveredClues: new Set(this.clueManager.getDiscoveredIds()),
      choiceHistory: extra?.choiceHistory ?? snap.choiceHistory,
      completedChapters: new Set(extra?.completedChapters ?? snap.completedChapters),
    };

    const rawHotspots = this.hotspotManager.listByScene(activeSceneId, evalCtx);
    this.sceneManager.syncHotspotColliders(rawHotspots);
    const projected = this.sceneManager.projectHotspotsToScreen(rawHotspots);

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
      exploredHotspots: this.hotspotManager.getExploredIds(),
      triggeredOneTimeHotspots: this.hotspotManager.getTriggeredOnceIds(),
      completedHotspots: this.hotspotManager.getCompletedIds(),
      discoveredClues: this.clueManager.exportRecords(),
      unreadClueCount: this.clueManager.getUnreadCount(),
      unlockedArchives: this.archiveManager.getUnlockedIds(),
      readArchives: this.archiveManager.getReadIds(),
      unreadArchiveCount: this.archiveManager.getUnreadCount(),
      evaluatedHotspots: this.hotspotManager.evaluateByScene(activeSceneId, evalCtx, projected),
      hoveredHotspotId: this.hotspotManager.getHoveredHotspotId(),
      firstPersonCamera: this.cameraManager.getFirstPersonState(),
      isCameraAnimating: this.cameraManager.isAnimating(),
      playTimeSeconds: this.internalPlayTimeSeconds,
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

  private syncInternalPlayTime(seconds: number): Record<string, never> {
    this.internalPlayTimeSeconds = Math.max(0, seconds);
    return {};
  }

  private startPlayTimeClock(): void {
    if (this.playTimeInterval !== null || typeof window === 'undefined') return;
    this.playTimeInterval = globalThis.setInterval(() => {
      if (this.state.getSnapshot().activeScreen === 'gameplay') {
        this.internalPlayTimeSeconds += 1;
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
