import type { ScreenRouteId } from '../../app/routes/screenRoutes';
import type { ArchiveCategory } from '../archive/ArchiveTypes';
import type { ChoiceRecord, GameSettings } from '../storage/StorageTypes';
import type { ActivePortraitState, PortraitAssetCacheStats } from '../character/CharacterTypes';
import type {
  CameraFirstPersonState,
  EvaluatedHotspot,
  TransitionType,
} from '../scene/SceneTypes';
import type {
  DialogueHistoryEntry,
  DialogueNode,
  DialoguePlaybackState,
  EvaluatedChoice,
  StoryValidationReport,
} from '../story/StoryTypes';
import type { ResourceSummary } from '../../types';
import { DEFAULT_GAME_SETTINGS } from './GameConfig';

export interface SubsystemStatus {
  id: string;
  name: string;
  ready: boolean;
  detail: string;
}

export interface RuntimeDiagnostics {
  webglSupported: boolean;
  isSoftwareGl: boolean;
  gpuRenderer: string;
  storageBackend: 'indexeddb' | 'memory-fallback';
  activeSceneId: string | null;
  activeShotId: string | null;
  rendererCreationCount: number;
  cachedSceneCount: number;
  disposedSceneCount: number;
  resourceSummary: ResourceSummary;
  portraitCacheStats: PortraitAssetCacheStats;
}

export interface GameStateSnapshot {
  initialized: boolean;
  activeScreen: ScreenRouteId;
  archiveFilterCategory: 'all' | ArchiveCategory;
  currentChapterId: string;
  currentSceneId: string;
  currentShotId: string;
  visitedChapters: string[];
  completedChapters: string[];
  currentNode: DialogueNode | null;
  dialogueVisibleText: string;
  dialogueVisibleLength: number;
  dialoguePlaybackState: DialoguePlaybackState;
  dialogueAutoPlay: boolean;
  dialogueAutoPlayPaused: boolean;
  dialogueAutoPlayPauseReason: string | null;
  evaluatedChoices: EvaluatedChoice[];
  dialogueHistory: DialogueHistoryEntry[];
  activePortraits: ActivePortraitState[];
  exploredHotspots: string[];
  hoveredHotspotId: string | null;
  evaluatedHotspots: EvaluatedHotspot[];
  choiceHistory: ChoiceRecord[];
  unlockedArchives: string[];
  flags: Record<string, string | number | boolean>;
  playTimeSeconds: number;
  storyError: string | null;
  saveError: string | null;
  sceneError: string | null;
  characterError: string | null;
  isEngineTestMode: boolean;
  isSceneTestMode: boolean;
  activeSceneTestId: string | null;
  isCharacterTestMode: boolean;
  activeCharacterTestId: string | null;
  isTransitioning: boolean;
  transitionOpacity: number;
  transitionType: TransitionType;
  isCameraAnimating: boolean;
  isCharacterPresenting: boolean;
  isPresentationLocked: boolean;
  presentationLockReason: string | null;
  firstPersonCamera: CameraFirstPersonState;
  requestedHologramPanel: 'diting' | 'probe' | null;
  storyValidationReport: StoryValidationReport | null;
  settings: GameSettings;
  subsystems: SubsystemStatus[];
  diagnostics: RuntimeDiagnostics;
}

type StateListener = (snapshot: GameStateSnapshot) => void;

export class GameState {
  private snapshot: GameStateSnapshot;
  private listeners = new Set<StateListener>();

  constructor() {
    this.snapshot = {
      initialized: false,
      activeScreen: 'main-menu',
      archiveFilterCategory: 'all',
      currentChapterId: 'CH_01',
      currentSceneId: 'SC_HOSPITAL_01',
      currentShotId: 'SHOT_CH01_001',
      visitedChapters: [],
      completedChapters: [],
      currentNode: null,
      dialogueVisibleText: '',
      dialogueVisibleLength: 0,
      dialoguePlaybackState: 'idle',
      dialogueAutoPlay: false,
      dialogueAutoPlayPaused: false,
      dialogueAutoPlayPauseReason: null,
      evaluatedChoices: [],
      dialogueHistory: [],
      activePortraits: [],
      exploredHotspots: [],
      hoveredHotspotId: null,
      evaluatedHotspots: [],
      choiceHistory: [],
      unlockedArchives: [],
      flags: {},
      playTimeSeconds: 0,
      storyError: null,
      saveError: null,
      sceneError: null,
      characterError: null,
      isEngineTestMode: false,
      isSceneTestMode: false,
      activeSceneTestId: null,
      isCharacterTestMode: false,
      activeCharacterTestId: null,
      isTransitioning: false,
      transitionOpacity: 0,
      transitionType: 'cut',
      isCameraAnimating: false,
      isCharacterPresenting: false,
      isPresentationLocked: false,
      presentationLockReason: null,
      firstPersonCamera: {
        active: false,
        eyePosition: { x: 0, y: 1.68, z: 0 },
        yawDeg: 0,
        pitchDeg: 0,
        maxYawDeg: 170,
        maxPitchDeg: 65,
        allowLookControl: true,
      },
      requestedHologramPanel: null,
      storyValidationReport: null,
      settings: { ...DEFAULT_GAME_SETTINGS },
      subsystems: [],
      diagnostics: {
        webglSupported: false,
        isSoftwareGl: true,
        gpuRenderer: 'uninitialized',
        storageBackend: 'memory-fallback',
        activeSceneId: null,
        activeShotId: null,
        rendererCreationCount: 0,
        cachedSceneCount: 0,
        disposedSceneCount: 0,
        resourceSummary: { total: 0, loaded: 0, missing: 0, error: 0, unloaded: 0 },
        portraitCacheStats: {
          totalRequests: 0,
          networkFetches: 0,
          cacheHits: 0,
          dedupedInFlightHits: 0,
          loadedCount: 0,
          failedCount: 0,
          cachedAssetCount: 0,
          activeRefCount: 0,
        },
      },
    };
  }

  public getSnapshot(): GameStateSnapshot {
    return this.snapshot;
  }

  public update(partial: Partial<GameStateSnapshot>): void {
    this.snapshot = {
      ...this.snapshot,
      ...partial,
    };
    this.notify();
  }

  public subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    for (const listener of Array.from(this.listeners)) {
      listener(this.snapshot);
    }
  }
}
