import type { EventBus } from '../core/EventBus';
import type { ResourceManager } from '../core/ResourceManager';
import { AudioAssetLoader, type AudioAssetFetchFn } from './AudioAssetLoader';
import {
  resolveAudioCategory,
  type AudioChannel,
  type AudioChannelSettings,
  type AudioChannelVolumes,
  type AudioPreloadPolicy,
  type AudioRuntimeSnapshot,
  type AudioTrackData,
  type BgmPlaybackState,
  type VoiceCueRequest,
  type VoicePlaybackState,
} from './AudioTypes';

interface ActiveBufferHandle {
  audioId: string;
  channel: AudioChannel;
  source: AudioBufferSourceNode | null;
  gainNode: GainNode | null;
  startedAt: number;
  priority: number;
  timer: ReturnType<typeof setTimeout> | null;
}

const MAX_CONCURRENT_SFX = 6;
const MAX_CONCURRENT_UI = 3;

export interface ActiveAudioSnapshot extends AudioRuntimeSnapshot {}

/**
 * 统一电影化 5 通道音频管理器（第07阶段完整升级版）：
 * - 单一 AudioContext + 主总线 + 五大独立通道（bgm / ambient / sfx / voice / ui）。
 * - 支持 BGM 平滑淡入/淡出/交叉切换与临时覆盖恢复；同曲目连续不重启、绝不重叠双音。
 * - 支持环境音场景级切换与自动退出清理。
 * - 支持 SFX/UI 并发限制、高频去重冷却与节制触发。
 * - 完整预留七名角色独立语音接口（CH_LUHENG 与 CH_LUMO 严格隔离），未配音时静默降级不阻塞剧情。
 * - 支持浏览器自动播放受限提示、手势解锁与前后台切换保护。
 */
export class AudioManager {
  private tracks = new Map<string, AudioTrackData>();
  private eventBus: EventBus;
  private resourceManager: ResourceManager;
  public readonly assetLoader = new AudioAssetLoader();

  private audioContext: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private channelGains: Record<AudioChannel, GainNode | null> = {
    bgm: null,
    ambient: null,
    sfx: null,
    voice: null,
    ui: null,
  };

  private initialized = false;
  private userUnlocked = false;
  private autoplayBlocked = false;
  private simulateAutoplayBlockForTest = false;

  private muted = false;
  private volumes: AudioChannelVolumes = {
    master: 0.8,
    bgm: 0.55,
    ambient: 0.35,
    sfx: 0.65,
    voice: 0.85,
    ui: 0.45,
    story: 0.65,
  };
  private channelEnabled: Record<AudioChannel, boolean> = {
    bgm: true,
    ambient: true,
    sfx: true,
    voice: true,
    ui: true,
  };

  private bgmState: BgmPlaybackState = 'stopped';
  private currentBgmId: string | null = null;
  private previousBgmId: string | null = null;
  private bgmPausedPositionSec = 0;
  private bgmStartedOffsetSec = 0;
  private bgmActiveHandle: ActiveBufferHandle | null = null;
  private bgmFadeTimer: ReturnType<typeof setTimeout> | null = null;
  private bgmRequestSeq = 0;

  private currentAmbientId: string | null = null;
  private ambientActiveHandle: ActiveBufferHandle | null = null;
  private ambientFadeTimer: ReturnType<typeof setTimeout> | null = null;
  private ambientRequestSeq = 0;

  private pendingBlockedBgmId: string | null = null;
  private pendingBlockedAmbientId: string | null = null;

  private activeSfxHandles = new Set<ActiveBufferHandle>();
  private activeUiHandles = new Set<ActiveBufferHandle>();
  private lastCueTriggeredAt = new Map<string, number>();

  private activeVoiceHandle: ActiveBufferHandle | null = null;
  private voiceState: VoicePlaybackState = {
    active: false,
    voiceId: null,
    characterId: null,
    audioId: null,
    nodeId: null,
    interruptible: true,
    status: 'idle',
  };

  private listeners = new Set<(snapshot: AudioRuntimeSnapshot) => void>();

  constructor(eventBus: EventBus, resourceManager: ResourceManager) {
    this.eventBus = eventBus;
    this.resourceManager = resourceManager;
  }

  public initialize(): void {
    if (this.initialized) return;
    this.initialized = true;
    this.ensureAudioGraph();
    this.syncChannelGainsImmediate();
    this.notify();
  }

  public setCustomLoader(loader: AudioAssetFetchFn | null): void {
    this.assetLoader.setCustomLoader(loader);
  }

  /**
   * 仅用于 SYSTEM_TEST 验证自动播放限制与用户手势解锁流程。
   */
  public setSimulatedAutoplayBlockedForTest(blocked: boolean): void {
    this.simulateAutoplayBlockForTest = blocked;
    if (blocked) {
      this.userUnlocked = false;
    }
    this.notify();
  }

  public registerTracks(list: AudioTrackData[]): void {
    for (const track of list) {
      this.tracks.set(track.audioId, { ...track });
    }
  }

  public listTracks(): AudioTrackData[] {
    return Array.from(this.tracks.values());
  }

  public getTrack(audioId: string): AudioTrackData | undefined {
    return this.tracks.get(audioId);
  }

  public getCount(): number {
    return this.tracks.size;
  }

  public setVolumes(partial: Partial<AudioChannelVolumes>): void {
    const clamp = (val: unknown, fallback: number): number => {
      if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
      return Math.min(1, Math.max(0, val));
    };
    const nextStory = partial.story ?? partial.sfx;
    this.volumes = {
      master: clamp(partial.master, this.volumes.master),
      bgm: clamp(partial.bgm, this.volumes.bgm),
      ambient: clamp(partial.ambient, this.volumes.ambient),
      sfx: clamp(partial.sfx ?? partial.story, this.volumes.sfx),
      voice: clamp(partial.voice, this.volumes.voice),
      ui: clamp(partial.ui, this.volumes.ui),
      story: clamp(nextStory, this.volumes.story),
    };
    this.syncChannelGainsImmediate();
    this.notify();
  }

  public setMuted(muted: boolean): void {
    this.muted = Boolean(muted);
    this.syncChannelGainsImmediate();
    this.notify();
  }

  public setChannelEnabled(channel: AudioChannel, enabled: boolean): void {
    this.channelEnabled[channel] = Boolean(enabled);
    if (!enabled) {
      if (channel === 'sfx') this.stopTransientPool(this.activeSfxHandles);
      if (channel === 'ui') this.stopTransientPool(this.activeUiHandles);
      if (channel === 'voice') this.stopVoice(false);
    }
    this.syncChannelGainsImmediate();
    this.notify();
  }

  public applySettings(settings: AudioChannelSettings): void {
    this.muted = Boolean(settings.muted);
    this.channelEnabled = {
      bgm: Boolean(settings.bgmEnabled),
      ambient: Boolean(settings.ambientEnabled),
      sfx: Boolean(settings.sfxEnabled),
      voice: Boolean(settings.voiceEnabled),
      ui: Boolean(settings.uiEnabled),
    };
    this.volumes = {
      master: Math.min(1, Math.max(0, settings.masterVolume)),
      bgm: Math.min(1, Math.max(0, settings.bgmVolume)),
      ambient: Math.min(1, Math.max(0, settings.ambientVolume)),
      sfx: Math.min(1, Math.max(0, settings.sfxVolume)),
      voice: Math.min(1, Math.max(0, settings.voiceVolume)),
      ui: Math.min(1, Math.max(0, settings.uiVolume)),
      story: Math.min(1, Math.max(0, settings.sfxVolume)),
    };
    if (!this.channelEnabled.sfx) this.stopTransientPool(this.activeSfxHandles);
    if (!this.channelEnabled.ui) this.stopTransientPool(this.activeUiHandles);
    if (!this.channelEnabled.voice) this.stopVoice(false);
    this.syncChannelGainsImmediate();
    this.notify();
  }

  /**
   * 按分级预加载策略（boot / chapter / scene）预加载对应音频资源，绝不在初始化时一次性拉取全库。
   */
  public async preloadTier(policy: AudioPreloadPolicy, scopeId?: string): Promise<number> {
    this.initialize();
    const candidates = Array.from(this.tracks.values()).filter((track) => {
      if ((track.preload ?? 'on_demand') !== policy) return false;
      // 首次用户交互解锁前跳过数 MB 的 BGM/环境音流预下载，确保首屏网络零拥塞
      const cat = resolveAudioCategory(track);
      if (!this.userUnlocked && !this.assetLoader.hasCustomLoader() && (cat === 'bgm' || cat === 'ambient')) {
        return false;
      }
      if (!scopeId) return true;
      if (policy === 'chapter') return track.chapterId === scopeId;
      if (policy === 'scene') return track.sceneId === scopeId;
      return true;
    });
    if (candidates.length === 0) return 0;

    await this.assetLoader.preloadTracks(candidates, this.audioContext, (track) =>
      this.isManifestResourceAvailable(track.resourceId),
    );
    this.notify();
    return candidates.length;
  }

  /**
   * 统一播放入口（向下兼容第01–06阶段）：自动识别 bgm / ambient / sfx / ui / voice 通道。
   */
  public async play(
    audioId: string,
    options?: {
      fadeInMs?: number;
      crossfadeOutMs?: number;
      temporaryOverride?: boolean;
      volume?: number;
    },
  ): Promise<boolean> {
    const track = this.tracks.get(audioId);
    if (!track) return false;

    const category = resolveAudioCategory(track);
    switch (category) {
      case 'bgm':
        return this.playBgm(audioId, options);
      case 'ambient':
        return this.playAmbient(audioId, options);
      case 'ui':
        return this.playUiCue(audioId, options);
      case 'voice':
        return this.playVoice({
          voiceId: audioId,
          characterId: track.characterId ?? 'UNKNOWN',
          audioId,
          interruptible: true,
          volume: options?.volume,
        });
      case 'sfx':
      default:
        return this.playSfx(audioId, options);
    }
  }

  /**
   * 登记待解锁 BGM（例如主菜单默认配乐），在用户首次交互解锁音频前不发起 4MB+ 网络下载。
   */
  public queuePendingBgm(audioId: string): boolean {
    const track = this.tracks.get(audioId);
    if (!track || resolveAudioCategory(track) !== 'bgm') return false;
    this.currentBgmId = audioId;
    this.pendingBlockedBgmId = audioId;
    this.bgmState = 'blocked';
    this.autoplayBlocked = true;
    this.notify();
    return true;
  }

  public async playBgm(
    audioId: string,
    options?: {
      fadeInMs?: number;
      crossfadeOutMs?: number;
      temporaryOverride?: boolean;
    },
  ): Promise<boolean> {
    this.initialize();
    const track = this.tracks.get(audioId);
    if (!track || resolveAudioCategory(track) !== 'bgm') return false;

    const currentTrack = this.currentBgmId ? this.tracks.get(this.currentBgmId) : undefined;
    const requestedSource = this.resolveTrackSource(track);
    const currentSource = this.resolveTrackSource(currentTrack);
    const isSameLogicalOrSameSource =
      this.currentBgmId === audioId ||
      (Boolean(requestedSource) && requestedSource === currentSource);

    // 同一首 BGM 或同一音源文件（如第 1–3 章 / 4–6 章 / 7–9 章连续演绎）且已经在播放/淡入/加载中：保持连续，绝不停止或重启
    if (
      isSameLogicalOrSameSource &&
      (this.bgmState === 'playing' || this.bgmState === 'fading_in' || this.bgmState === 'loading')
    ) {
      this.pendingBlockedBgmId = null;
      if (this.currentBgmId !== audioId) {
        const prevTrackId = this.currentBgmId;
        this.currentBgmId = audioId;
        if (this.bgmState !== 'loading') {
          this.assetLoader.acquireRef(audioId);
          if (prevTrackId) {
            this.assetLoader.releaseRef(prevTrackId);
          }
        }
        if (this.bgmActiveHandle) {
          this.bgmActiveHandle.audioId = audioId;
          if (this.audioContext && this.bgmActiveHandle.gainNode && this.bgmState === 'playing') {
            const now = this.audioContext.currentTime;
            const targetVol = Math.min(1, Math.max(0, track.volume));
            this.bgmActiveHandle.gainNode.gain.cancelScheduledValues(now);
            this.bgmActiveHandle.gainNode.gain.setValueAtTime(
              this.bgmActiveHandle.gainNode.gain.value,
              now,
            );
            this.bgmActiveHandle.gainNode.gain.linearRampToValueAtTime(targetVol, now + 0.6);
          }
        }
        this.notify();
      }
      return true;
    }

    // 取消任何过时淡入淡出计时器
    this.clearBgmFadeTimer();
    const requestSeq = ++this.bgmRequestSeq;

    if (options?.temporaryOverride && this.currentBgmId && this.currentBgmId !== audioId) {
      this.previousBgmId = this.currentBgmId;
    } else if (!options?.temporaryOverride) {
      this.previousBgmId = null;
    }

    const oldHandle = this.bgmActiveHandle;
    const oldTrackId = this.currentBgmId;
    const fadeOutMs = options?.crossfadeOutMs ?? track.fadeOut ?? 800;

    if (oldHandle && oldTrackId && oldTrackId !== audioId) {
      this.fadeOutAndStopHandle(oldHandle, fadeOutMs);
      this.assetLoader.releaseRef(oldTrackId);
      this.bgmActiveHandle = null;
    }

    this.currentBgmId = audioId;
    this.bgmPausedPositionSec = 0;
    this.bgmStartedOffsetSec = 0;

    if (this.isAutoplayBlockedNow()) {
      this.autoplayBlocked = true;
      this.pendingBlockedBgmId = audioId;
      this.bgmState = 'blocked';
      this.notify();
      return false;
    }

    this.bgmState = 'loading';
    this.notify();

    const loaded = await this.assetLoader.loadTrack(
      track,
      this.audioContext,
      this.isManifestResourceAvailable(track.resourceId),
    );
    const activeTrack = this.currentBgmId ? this.tracks.get(this.currentBgmId) : undefined;
    if (
      requestSeq !== this.bgmRequestSeq ||
      !activeTrack ||
      this.resolveTrackSource(activeTrack) !== requestedSource
    ) {
      return false;
    }

    this.assetLoader.acquireRef(activeTrack.audioId);
    this.eventBus.emit('audio:cue', {
      audioId: activeTrack.audioId,
      action: (options?.fadeInMs ?? activeTrack.fadeIn) > 0 ? 'fade_in' : 'play',
    });

    if (loaded.status === 'error') {
      this.bgmState = 'error';
      this.notify();
      return false;
    }

    // 启动音频缓冲区或无头/缺失静默降级状态
    this.startLoopHandleForTrack(
      'bgm',
      activeTrack,
      loaded.buffer,
      options?.fadeInMs ?? activeTrack.fadeIn,
    );
    this.notify();
    return loaded.status === 'loaded';
  }

  public pauseBgm(): void {
    if (this.bgmState !== 'playing' && this.bgmState !== 'fading_in') return;
    this.clearBgmFadeTimer();
    if (this.bgmActiveHandle && this.audioContext) {
      this.bgmPausedPositionSec += Math.max(
        0,
        this.audioContext.currentTime - this.bgmActiveHandle.startedAt,
      );
      this.stopHandleImmediate(this.bgmActiveHandle);
      this.bgmActiveHandle = null;
    }
    this.bgmState = 'paused';
    this.notify();
  }

  public async resumeBgm(): Promise<boolean> {
    if (this.bgmState !== 'paused' || !this.currentBgmId) return false;
    const track = this.tracks.get(this.currentBgmId);
    if (!track) return false;

    if (this.isAutoplayBlockedNow()) {
      this.autoplayBlocked = true;
      this.pendingBlockedBgmId = track.audioId;
      this.bgmState = 'blocked';
      this.notify();
      return false;
    }

    const loaded = await this.assetLoader.loadTrack(
      track,
      this.audioContext,
      this.isManifestResourceAvailable(track.resourceId),
    );
    if (!this.currentBgmId || this.currentBgmId !== track.audioId) return false;

    const offset =
      loaded.durationSec > 0 ? this.bgmPausedPositionSec % loaded.durationSec : 0;
    this.bgmStartedOffsetSec = offset;
    this.startLoopHandleForTrack('bgm', track, loaded.buffer, 260, offset);
    this.notify();
    return loaded.status === 'loaded';
  }

  public stopBgm(fadeOutMs = 600): void {
    this.bgmRequestSeq += 1;
    this.clearBgmFadeTimer();
    this.pendingBlockedBgmId = null;

    if (!this.currentBgmId && !this.bgmActiveHandle) {
      this.bgmState = 'stopped';
      this.notify();
      return;
    }

    const stoppingId = this.currentBgmId;
    if (stoppingId) {
      this.eventBus.emit('audio:cue', {
        audioId: stoppingId,
        action: fadeOutMs > 0 ? 'fade_out' : 'stop',
      });
      this.assetLoader.releaseRef(stoppingId);
    }

    if (this.bgmActiveHandle && fadeOutMs > 0 && this.audioContext) {
      this.bgmState = 'fading_out';
      const handle = this.bgmActiveHandle;
      this.bgmActiveHandle = null;
      this.fadeOutAndStopHandle(handle, fadeOutMs);
      this.bgmFadeTimer = globalThis.setTimeout(() => {
        this.bgmFadeTimer = null;
        if (this.bgmState === 'fading_out') {
          this.bgmState = 'stopped';
          this.currentBgmId = null;
          this.notify();
        }
      }, fadeOutMs);
    } else {
      if (this.bgmActiveHandle) {
        this.stopHandleImmediate(this.bgmActiveHandle);
        this.bgmActiveHandle = null;
      }
      this.bgmState = 'stopped';
      this.currentBgmId = null;
    }
    this.notify();
  }

  public async restorePreviousBgm(fadeInMs = 900): Promise<boolean> {
    if (!this.previousBgmId) return false;
    const prev = this.previousBgmId;
    this.previousBgmId = null;
    return this.playBgm(prev, { fadeInMs });
  }

  public async playAmbient(
    audioId: string,
    options?: { fadeInMs?: number; crossfadeOutMs?: number },
  ): Promise<boolean> {
    this.initialize();
    const track = this.tracks.get(audioId);
    if (!track || resolveAudioCategory(track) !== 'ambient') return false;

    if (this.currentAmbientId === audioId && this.ambientActiveHandle) {
      this.pendingBlockedAmbientId = null;
      return true;
    }

    this.clearAmbientFadeTimer();
    const requestSeq = ++this.ambientRequestSeq;

    const oldHandle = this.ambientActiveHandle;
    const oldId = this.currentAmbientId;
    if (oldHandle && oldId && oldId !== audioId) {
      this.fadeOutAndStopHandle(oldHandle, options?.crossfadeOutMs ?? track.fadeOut ?? 700);
      this.assetLoader.releaseRef(oldId);
      this.ambientActiveHandle = null;
    }

    this.currentAmbientId = audioId;

    if (this.isAutoplayBlockedNow()) {
      this.autoplayBlocked = true;
      this.pendingBlockedAmbientId = audioId;
      this.notify();
      return false;
    }

    const loaded = await this.assetLoader.loadTrack(
      track,
      this.audioContext,
      this.isManifestResourceAvailable(track.resourceId),
    );
    if (requestSeq !== this.ambientRequestSeq || this.currentAmbientId !== audioId) {
      return false;
    }

    this.assetLoader.acquireRef(audioId);
    this.eventBus.emit('audio:cue', {
      audioId: track.audioId,
      action: (options?.fadeInMs ?? track.fadeIn) > 0 ? 'fade_in' : 'play',
    });

    this.startLoopHandleForTrack(
      'ambient',
      track,
      loaded.buffer,
      options?.fadeInMs ?? track.fadeIn,
    );
    this.notify();
    return loaded.status === 'loaded';
  }

  public stopAmbient(fadeOutMs = 500): void {
    this.ambientRequestSeq += 1;
    this.clearAmbientFadeTimer();
    this.pendingBlockedAmbientId = null;

    if (this.currentAmbientId) {
      this.eventBus.emit('audio:cue', {
        audioId: this.currentAmbientId,
        action: fadeOutMs > 0 ? 'fade_out' : 'stop',
      });
      this.assetLoader.releaseRef(this.currentAmbientId);
    }

    if (this.ambientActiveHandle) {
      if (fadeOutMs > 0 && this.audioContext) {
        this.fadeOutAndStopHandle(this.ambientActiveHandle, fadeOutMs);
      } else {
        this.stopHandleImmediate(this.ambientActiveHandle);
      }
      this.ambientActiveHandle = null;
    }
    this.currentAmbientId = null;
    this.notify();
  }

  public async playSfx(audioId: string, options?: { volume?: number }): Promise<boolean> {
    return this.playTransientCue('sfx', audioId, this.activeSfxHandles, MAX_CONCURRENT_SFX, options?.volume);
  }

  public async playUiCue(audioId: string, options?: { volume?: number }): Promise<boolean> {
    return this.playTransientCue('ui', audioId, this.activeUiHandles, MAX_CONCURRENT_UI, options?.volume);
  }

  /**
   * 人物语音接口（第07阶段独立声线隔离实现）：
   * - 严禁陆恒（CH_LUHENG）与陆默（CH_LUMO）或其他角色复用声线或混用标识。
   * - 缺失正式配音资源时返回 false 并保持 missing_degraded 状态，绝不阻塞剧情。
   */
  public async playVoice(request: VoiceCueRequest): Promise<boolean> {
    this.initialize();
    this.stopVoice(false);

    if (!this.channelEnabled.voice || this.muted || this.volumes.master <= 0 || this.volumes.voice <= 0) {
      this.voiceState = {
        active: false,
        voiceId: request.voiceId,
        characterId: request.characterId,
        audioId: request.audioId ?? null,
        nodeId: request.nodeId ?? null,
        interruptible: request.interruptible !== false,
        status: 'idle',
      };
      this.notify();
      return false;
    }

    if (this.isAutoplayBlockedNow()) {
      this.autoplayBlocked = true;
      this.voiceState = {
        active: false,
        voiceId: request.voiceId,
        characterId: request.characterId,
        audioId: request.audioId ?? null,
        nodeId: request.nodeId ?? null,
        interruptible: request.interruptible !== false,
        status: 'blocked',
      };
      this.notify();
      return false;
    }

    const mappedAudioId = request.audioId ?? request.voiceId;
    const track = this.tracks.get(mappedAudioId);

    // 严格角色身份隔离防线：若音轨登记了 characterId，必须与请求角色完全一致
    if (track?.characterId && track.characterId !== request.characterId) {
      console.warn(
        `[AudioManager] 拒绝语音播放：音轨 ${mappedAudioId} 归属 ${track.characterId}，不可用于 ${request.characterId}`,
      );
      this.voiceState = {
        active: false,
        voiceId: request.voiceId,
        characterId: request.characterId,
        audioId: mappedAudioId,
        nodeId: request.nodeId ?? null,
        interruptible: request.interruptible !== false,
        status: 'missing_degraded',
      };
      this.notify();
      return false;
    }

    if (!track) {
      this.voiceState = {
        active: false,
        voiceId: request.voiceId,
        characterId: request.characterId,
        audioId: mappedAudioId,
        nodeId: request.nodeId ?? null,
        interruptible: request.interruptible !== false,
        status: 'missing_degraded',
      };
      this.notify();
      return false;
    }

    const loaded = await this.assetLoader.loadTrack(
      track,
      this.audioContext,
      this.isManifestResourceAvailable(track.resourceId),
    );
    if (loaded.status !== 'loaded') {
      this.voiceState = {
        active: false,
        voiceId: request.voiceId,
        characterId: request.characterId,
        audioId: mappedAudioId,
        nodeId: request.nodeId ?? null,
        interruptible: request.interruptible !== false,
        status: 'missing_degraded',
      };
      this.notify();
      return false;
    }

    this.eventBus.emit('audio:cue', { audioId: track.audioId, action: 'play' });
    this.startVoiceHandle(request, track, loaded.buffer, request.volume);
    this.notify();
    return true;
  }

  public stopVoice(onlyIfInterruptible = true): void {
    if (!this.voiceState.active && !this.activeVoiceHandle && this.voiceState.status === 'idle') {
      return;
    }
    if (onlyIfInterruptible && !this.voiceState.interruptible) {
      return;
    }
    if (this.activeVoiceHandle) {
      this.stopHandleImmediate(this.activeVoiceHandle);
      this.activeVoiceHandle = null;
    }
    this.voiceState = {
      active: false,
      voiceId: null,
      characterId: null,
      audioId: null,
      nodeId: null,
      interruptible: true,
      status: 'idle',
    };
    this.notify();
  }

  public stopChannel(channel: AudioChannel | 'all', fadeOutMs = 400): void {
    if (channel === 'bgm' || channel === 'all') {
      this.stopBgm(fadeOutMs);
    }
    if (channel === 'ambient' || channel === 'all') {
      this.stopAmbient(fadeOutMs);
    }
    if (channel === 'sfx' || channel === 'all') {
      this.stopTransientPool(this.activeSfxHandles);
    }
    if (channel === 'ui' || channel === 'all') {
      this.stopTransientPool(this.activeUiHandles);
    }
    if (channel === 'voice' || channel === 'all') {
      this.stopVoice(false);
    }
    this.notify();
  }

  public stopAudioById(audioId: string, fadeOutMs = 400): void {
    const track = this.tracks.get(audioId);
    if (!track) return;
    const category = resolveAudioCategory(track);
    if (category === 'bgm' && this.currentBgmId === audioId) {
      this.stopBgm(fadeOutMs);
    } else if (category === 'ambient' && this.currentAmbientId === audioId) {
      this.stopAmbient(fadeOutMs);
    } else if (category === 'voice' && this.voiceState.audioId === audioId) {
      this.stopVoice(false);
    } else if (category === 'sfx') {
      for (const h of Array.from(this.activeSfxHandles)) {
        if (h.audioId === audioId) {
          this.stopHandleImmediate(h);
          this.activeSfxHandles.delete(h);
        }
      }
    } else if (category === 'ui') {
      for (const h of Array.from(this.activeUiHandles)) {
        if (h.audioId === audioId) {
          this.stopHandleImmediate(h);
          this.activeUiHandles.delete(h);
        }
      }
    }
    this.notify();
  }

  /**
   * 浏览器首次用户手势解锁音频输出：
   * 解锁后仅恢复最新待播放 BGM 与环境音，绝不回放积压的历史瞬态音效或语音。
   */
  public async unlockByUserGesture(): Promise<boolean> {
    this.initialize();
    this.simulateAutoplayBlockForTest = false;
    this.userUnlocked = true;

    if (this.audioContext && this.audioContext.state === 'suspended') {
      try {
        await this.audioContext.resume();
      } catch {
        // 个别嵌入容器或未激活上下文下继续保留状态供下一次交互重试
      }
    }

    const blockedBgm = this.pendingBlockedBgmId;
    const blockedAmbient = this.pendingBlockedAmbientId;
    this.autoplayBlocked = false;

    if (blockedBgm) {
      // 延迟 160ms 启动待解锁 BGM：若玩家点击的是“开始游戏/继续游戏”，click 会先切入章节音乐，避免白白下载 4.2MB 主菜单 BGM
      globalThis.setTimeout(() => {
        if (this.pendingBlockedBgmId === blockedBgm && this.currentBgmId === blockedBgm && this.bgmState === 'blocked') {
          this.pendingBlockedBgmId = null;
          void this.playBgm(blockedBgm);
        }
      }, 160);
    }
    if (blockedAmbient) {
      this.pendingBlockedAmbientId = null;
      await this.playAmbient(blockedAmbient);
    }
    if (this.voiceState.status === 'blocked') {
      this.stopVoice(false);
    }
    this.notify();
    return !this.autoplayBlocked;
  }

  /**
   * 页面切后台/最小化/恢复前台处理：
   * 后台挂起 AudioContext；切回前台时平滑恢复上下文而不重启当前 BGM。
   */
  public async handleVisibilityChange(hidden: boolean): Promise<void> {
    if (!this.initialized) return;
    if (hidden) {
      if (this.audioContext && this.audioContext.state === 'running') {
        try {
          await this.audioContext.suspend();
        } catch {
          // ignore
        }
      }
      this.notify();
      return;
    }

    if (this.userUnlocked && this.audioContext && this.audioContext.state === 'suspended') {
      try {
        await this.audioContext.resume();
      } catch {
        // ignore
      }
    }
    this.notify();
  }

  public pruneUnusedAssets(maxIdleEntries = 20): number {
    const pruned = this.assetLoader.pruneUnusedCache(maxIdleEntries);
    this.notify();
    return pruned;
  }

  public getSnapshot(): ActiveAudioSnapshot {
    return {
      initialized: this.initialized,
      contextState: this.audioContext ? this.audioContext.state : 'headless',
      autoplayBlocked: this.autoplayBlocked,
      userUnlocked: this.userUnlocked,
      bgmState: this.bgmState,
      currentBgmId: this.currentBgmId,
      previousBgmId: this.previousBgmId,
      currentAmbientId: this.currentAmbientId,
      pendingBlockedBgmId: this.pendingBlockedBgmId,
      pendingBlockedAmbientId: this.pendingBlockedAmbientId,
      activeSfxIds: Array.from(this.activeSfxHandles).map((h) => h.audioId),
      voiceState: { ...this.voiceState },
      volumes: { ...this.volumes },
      channelEnabled: { ...this.channelEnabled },
      muted: this.muted,
      cacheStats: this.assetLoader.getStats(),
    };
  }

  public subscribe(listener: (snapshot: AudioRuntimeSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public dispose(): void {
    this.clearBgmFadeTimer();
    this.clearAmbientFadeTimer();
    this.stopTransientPool(this.activeSfxHandles);
    this.stopTransientPool(this.activeUiHandles);
    this.stopVoice(false);

    if (this.bgmActiveHandle) {
      this.stopHandleImmediate(this.bgmActiveHandle);
      this.bgmActiveHandle = null;
    }
    if (this.ambientActiveHandle) {
      this.stopHandleImmediate(this.ambientActiveHandle);
      this.ambientActiveHandle = null;
    }

    this.currentBgmId = null;
    this.previousBgmId = null;
    this.currentAmbientId = null;
    this.pendingBlockedBgmId = null;
    this.pendingBlockedAmbientId = null;
    this.bgmState = 'stopped';
    this.initialized = false;
    this.autoplayBlocked = false;
    this.userUnlocked = false;

    if (this.audioContext && this.audioContext.state !== 'closed') {
      void this.audioContext.close().catch(() => undefined);
    }
    this.audioContext = null;
    this.masterGain = null;
    this.channelGains = { bgm: null, ambient: null, sfx: null, voice: null, ui: null };
    this.assetLoader.dispose();
    this.listeners.clear();
  }

  private async playTransientCue(
    channel: 'sfx' | 'ui',
    audioId: string,
    pool: Set<ActiveBufferHandle>,
    maxConcurrent: number,
    volumeOverride?: number,
  ): Promise<boolean> {
    this.initialize();
    const track = this.tracks.get(audioId);
    if (!track) return false;
    if (!this.channelEnabled[channel] || this.muted || this.volumes.master <= 0 || this.volumes[channel] <= 0) {
      return false;
    }
    if (this.isAutoplayBlockedNow()) {
      // 瞬态 SFX 与 UI 不在未解锁队列中堆积，直接静默忽略
      return false;
    }

    const now = Date.now();
    const dedupeMs = track.dedupeMs ?? 100;
    const lastPlayed = this.lastCueTriggeredAt.get(audioId) ?? 0;
    if (now - lastPlayed < dedupeMs) {
      return false;
    }
    this.lastCueTriggeredAt.set(audioId, now);

    // 同 ID 并发上限保护
    const sameTrackCount = Array.from(pool).filter((h) => h.audioId === audioId).length;
    const perTrackCap = track.maxConcurrent ?? maxConcurrent;
    if (sameTrackCount >= perTrackCap) {
      const oldestSame = Array.from(pool).find((h) => h.audioId === audioId);
      if (oldestSame) {
        this.stopHandleImmediate(oldestSame);
        pool.delete(oldestSame);
      }
    }

    // 通道总并发保护（高优先级抢占低优先级最旧音效）
    const priority = track.priority ?? 5;
    if (pool.size >= maxConcurrent) {
      const candidates = Array.from(pool).sort((a, b) => a.priority - b.priority || a.startedAt - b.startedAt);
      const victim = candidates[0];
      if (victim && victim.priority <= priority) {
        this.stopHandleImmediate(victim);
        pool.delete(victim);
      } else {
        return false;
      }
    }

    const loaded = await this.assetLoader.loadTrack(
      track,
      this.audioContext,
      this.isManifestResourceAvailable(track.resourceId),
    );
    this.eventBus.emit('audio:cue', { audioId: track.audioId, action: 'play' });

    const durationMs = Math.max(80, Math.round((loaded.durationSec || track.duration || 0.25) * 1000));
    const handle: ActiveBufferHandle = {
      audioId: track.audioId,
      channel,
      source: null,
      gainNode: null,
      startedAt: this.audioContext ? this.audioContext.currentTime : Date.now() / 1000,
      priority,
      timer: null,
    };

    if (this.audioContext && loaded.buffer && this.channelGains[channel]) {
      const source = this.audioContext.createBufferSource();
      source.buffer = loaded.buffer;
      const gain = this.audioContext.createGain();
      gain.gain.value = Math.min(1, Math.max(0, volumeOverride ?? track.volume));
      source.connect(gain);
      gain.connect(this.channelGains[channel]!);
      handle.source = source;
      handle.gainNode = gain;
      source.onended = () => {
        pool.delete(handle);
        this.notify();
      };
      source.start(0);
    } else {
      handle.timer = globalThis.setTimeout(() => {
        pool.delete(handle);
        this.notify();
      }, durationMs);
    }

    pool.add(handle);
    this.notify();
    return loaded.status === 'loaded';
  }

  private startLoopHandleForTrack(
    channel: 'bgm' | 'ambient',
    track: AudioTrackData,
    buffer: AudioBuffer | null,
    fadeInMs: number,
    offsetSec = 0,
  ): void {
    const handle: ActiveBufferHandle = {
      audioId: track.audioId,
      channel,
      source: null,
      gainNode: null,
      startedAt: this.audioContext ? this.audioContext.currentTime : Date.now() / 1000,
      priority: 10,
      timer: null,
    };

    if (this.audioContext && buffer && this.channelGains[channel]) {
      const source = this.audioContext.createBufferSource();
      source.buffer = buffer;
      source.loop = track.loop !== false;
      const gain = this.audioContext.createGain();
      const targetVol = Math.min(1, Math.max(0, track.volume));

      if (fadeInMs > 0) {
        gain.gain.setValueAtTime(0.0001, this.audioContext.currentTime);
        gain.gain.linearRampToValueAtTime(
          targetVol,
          this.audioContext.currentTime + fadeInMs / 1000,
        );
      } else {
        gain.gain.setValueAtTime(targetVol, this.audioContext.currentTime);
      }

      source.connect(gain);
      gain.connect(this.channelGains[channel]!);
      handle.source = source;
      handle.gainNode = gain;
      source.start(0, offsetSec);
    }

    if (channel === 'bgm') {
      this.bgmActiveHandle = handle;
      if (fadeInMs > 0) {
        this.bgmState = 'fading_in';
        this.bgmFadeTimer = globalThis.setTimeout(() => {
          this.bgmFadeTimer = null;
          if (this.bgmActiveHandle === handle && this.bgmState === 'fading_in') {
            this.bgmState = 'playing';
            this.notify();
          }
        }, fadeInMs);
      } else {
        this.bgmState = 'playing';
      }
    } else {
      this.ambientActiveHandle = handle;
    }
  }

  private startVoiceHandle(
    request: VoiceCueRequest,
    track: AudioTrackData,
    buffer: AudioBuffer | null,
    volumeOverride?: number,
  ): void {
    const durationMs = Math.max(120, Math.round((buffer?.duration ?? track.duration ?? 1.2) * 1000));
    const handle: ActiveBufferHandle = {
      audioId: track.audioId,
      channel: 'voice',
      source: null,
      gainNode: null,
      startedAt: this.audioContext ? this.audioContext.currentTime : Date.now() / 1000,
      priority: 9,
      timer: null,
    };

    if (this.audioContext && buffer && this.channelGains.voice) {
      const source = this.audioContext.createBufferSource();
      source.buffer = buffer;
      const gain = this.audioContext.createGain();
      gain.gain.value = Math.min(1, Math.max(0, volumeOverride ?? track.volume));
      source.connect(gain);
      gain.connect(this.channelGains.voice);
      handle.source = source;
      handle.gainNode = gain;
      source.onended = () => {
        if (this.activeVoiceHandle === handle) {
          this.activeVoiceHandle = null;
          this.voiceState = { ...this.voiceState, active: false, status: 'idle' };
          this.notify();
        }
      };
      source.start(0);
    } else {
      handle.timer = globalThis.setTimeout(() => {
        if (this.activeVoiceHandle === handle) {
          this.activeVoiceHandle = null;
          this.voiceState = { ...this.voiceState, active: false, status: 'idle' };
          this.notify();
        }
      }, durationMs);
    }

    this.activeVoiceHandle = handle;
    this.voiceState = {
      active: true,
      voiceId: request.voiceId,
      characterId: request.characterId,
      audioId: track.audioId,
      nodeId: request.nodeId ?? null,
      interruptible: request.interruptible !== false,
      status: 'playing',
    };
  }

  private fadeOutAndStopHandle(handle: ActiveBufferHandle, fadeOutMs: number): void {
    if (this.audioContext && handle.gainNode && fadeOutMs > 0) {
      const now = this.audioContext.currentTime;
      const targetEnd = now + fadeOutMs / 1000;
      handle.gainNode.gain.cancelScheduledValues(now);
      handle.gainNode.gain.setValueAtTime(handle.gainNode.gain.value, now);
      handle.gainNode.gain.linearRampToValueAtTime(0.0001, targetEnd);
      handle.timer = globalThis.setTimeout(() => {
        this.stopHandleImmediate(handle);
      }, fadeOutMs + 20);
      return;
    }
    this.stopHandleImmediate(handle);
  }

  private stopHandleImmediate(handle: ActiveBufferHandle): void {
    if (handle.timer !== null) {
      globalThis.clearTimeout(handle.timer);
      handle.timer = null;
    }
    if (handle.source) {
      try {
        handle.source.onended = null;
        handle.source.stop();
        handle.source.disconnect();
      } catch {
        // 已经停止的节点安全忽略
      }
      handle.source = null;
    }
    if (handle.gainNode) {
      try {
        handle.gainNode.disconnect();
      } catch {
        // ignore
      }
      handle.gainNode = null;
    }
  }

  private stopTransientPool(pool: Set<ActiveBufferHandle>): void {
    for (const handle of Array.from(pool)) {
      this.stopHandleImmediate(handle);
    }
    pool.clear();
  }

  private clearBgmFadeTimer(): void {
    if (this.bgmFadeTimer !== null) {
      globalThis.clearTimeout(this.bgmFadeTimer);
      this.bgmFadeTimer = null;
    }
  }

  private clearAmbientFadeTimer(): void {
    if (this.ambientFadeTimer !== null) {
      globalThis.clearTimeout(this.ambientFadeTimer);
      this.ambientFadeTimer = null;
    }
  }

  private ensureAudioGraph(): void {
    if (this.audioContext || typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.connect(ctx.destination);

      const channels: AudioChannel[] = ['bgm', 'ambient', 'sfx', 'voice', 'ui'];
      for (const ch of channels) {
        const gain = ctx.createGain();
        gain.connect(master);
        this.channelGains[ch] = gain;
      }

      this.audioContext = ctx;
      this.masterGain = master;
    } catch {
      this.audioContext = null;
    }
  }

  private syncChannelGainsImmediate(): void {
    if (!this.audioContext || !this.masterGain) return;
    const now = this.audioContext.currentTime;
    const effectiveMaster = this.muted ? 0 : this.volumes.master;
    this.masterGain.gain.setValueAtTime(effectiveMaster, now);

    const channels: AudioChannel[] = ['bgm', 'ambient', 'sfx', 'voice', 'ui'];
    for (const ch of channels) {
      const node = this.channelGains[ch];
      if (!node) continue;
      const val = this.channelEnabled[ch] ? this.volumes[ch] : 0;
      node.gain.setValueAtTime(val, now);
    }
  }

  private isAutoplayBlockedNow(): boolean {
    if (this.simulateAutoplayBlockForTest && !this.userUnlocked) return true;
    if (this.audioContext && this.audioContext.state === 'suspended' && !this.userUnlocked) {
      return true;
    }
    return false;
  }

  private isManifestResourceAvailable(resourceId: string): boolean {
    const desc = this.resourceManager.get(resourceId);
    if (!desc) return false;
    return desc.status === 'loaded';
  }

  private resolveTrackSource(track?: AudioTrackData): string {
    if (!track) return '';
    return (track.src || track.assetPath || '').trim();
  }

  private notify(): void {
    const snap = this.getSnapshot();
    this.eventBus.emit('audio:stateChanged', { audio: snap });
    for (const listener of Array.from(this.listeners)) {
      listener(snap);
    }
  }
}
