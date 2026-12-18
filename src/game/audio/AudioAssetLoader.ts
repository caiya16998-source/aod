import type { AudioAssetLoadStatus, AudioTrackData } from './AudioTypes';

export interface LoadedAudioAsset {
  audioId: string;
  src: string;
  status: AudioAssetLoadStatus;
  buffer: AudioBuffer | null;
  durationSec: number;
  errorMessage?: string;
  loadedAt: number;
  lastUsedAt: number;
}

export type AudioAssetFetchFn = (
  track: AudioTrackData,
  audioContext: AudioContext | null,
) => Promise<{
  ok: boolean;
  missing?: boolean;
  buffer?: AudioBuffer | null;
  durationSec?: number;
  error?: string;
}>;

/**
 * 音频资源按需加载、分级预加载与防重缓存管理器（第07阶段）：
 * 1. 分级预加载（boot / chapter / scene / on_demand），绝不在启动时盲目全量拉取。
 * 2. 并发请求防重：同一 src 在途仅保留一个网络请求。
 * 3. 缺失资源安全标记（missingAssets）：资源不存在时静默降级并阻断无限重试。
 * 4. 引用计数 + 空闲释放：仅清理零引用的旧缓存，不误删正在播放的 BGM / 环境音。
 */
export class AudioAssetLoader {
  private cache = new Map<string, LoadedAudioAsset>();
  private inFlightBySrc = new Map<string, Promise<LoadedAudioAsset>>();
  private missingAssets = new Map<string, LoadedAudioAsset>();
  private activeRefs = new Map<string, number>();
  private customLoader: AudioAssetFetchFn | null = null;

  private totalRequests = 0;
  private networkFetches = 0;
  private cacheHits = 0;
  private dedupedInFlightHits = 0;
  private loadedCount = 0;
  private missingCount = 0;
  private failedCount = 0;

  public setCustomLoader(loader: AudioAssetFetchFn | null): void {
    this.customLoader = loader;
  }

  public hasCustomLoader(): boolean {
    return this.customLoader !== null;
  }

  public getCached(audioId: string): LoadedAudioAsset | undefined {
    return this.cache.get(audioId) ?? this.missingAssets.get(audioId);
  }

  public isMarkedMissing(audioId: string): boolean {
    return this.missingAssets.has(audioId);
  }

  public acquireRef(audioId: string): void {
    if (!audioId) return;
    this.activeRefs.set(audioId, (this.activeRefs.get(audioId) ?? 0) + 1);
    const cached = this.cache.get(audioId);
    if (cached) {
      cached.lastUsedAt = Date.now();
    }
  }

  public releaseRef(audioId: string): void {
    if (!audioId) return;
    const prev = this.activeRefs.get(audioId) ?? 0;
    if (prev <= 1) {
      this.activeRefs.delete(audioId);
    } else {
      this.activeRefs.set(audioId, prev - 1);
    }
  }

  public getRefCount(audioId: string): number {
    return this.activeRefs.get(audioId) ?? 0;
  }

  public invalidateAsset(audioId: string): void {
    if (!audioId) return;
    const existing = this.cache.get(audioId) ?? this.missingAssets.get(audioId);
    if (existing) {
      this.inFlightBySrc.delete(existing.src);
    }
    this.cache.delete(audioId);
    this.missingAssets.delete(audioId);
  }

  public async loadTrack(
    track: AudioTrackData,
    audioContext: AudioContext | null,
    manifestAvailable?: boolean,
  ): Promise<LoadedAudioAsset> {
    this.totalRequests += 1;
    const src = track.src ?? track.assetPath;

    // 1. 已加载缓存直接命中
    const cached = this.cache.get(track.audioId);
    if (cached && cached.src === src && cached.status === 'loaded') {
      cached.lastUsedAt = Date.now();
      this.cacheHits += 1;
      return cached;
    }

    // 2. 已明确缺失的资源不反复发起无效请求
    const knownMissing = this.missingAssets.get(track.audioId);
    if (knownMissing && knownMissing.src === src) {
      knownMissing.lastUsedAt = Date.now();
      this.cacheHits += 1;
      return knownMissing;
    }

    // 3. 若未配置自定义加载器且资源清单已显式标明 status === 'missing'，直接静默登记为缺失
    if (!this.customLoader && manifestAvailable === false) {
      const missingRecord: LoadedAudioAsset = {
        audioId: track.audioId,
        src,
        status: 'missing',
        buffer: null,
        durationSec: track.duration ?? 0,
        errorMessage: '资源清单当前为待制作占位（status: missing），已静默降级',
        loadedAt: Date.now(),
        lastUsedAt: Date.now(),
      };
      this.missingAssets.set(track.audioId, missingRecord);
      this.missingCount += 1;
      return missingRecord;
    }

    // 4. 并发在途请求合并去重
    const inFlight = this.inFlightBySrc.get(src);
    if (inFlight) {
      this.dedupedInFlightHits += 1;
      const shared = await inFlight;
      if (shared.status === 'loaded' && !this.cache.has(track.audioId)) {
        this.cache.set(track.audioId, { ...shared, audioId: track.audioId });
      } else if (shared.status === 'missing' && !this.missingAssets.has(track.audioId)) {
        this.missingAssets.set(track.audioId, { ...shared, audioId: track.audioId });
      }
      return this.getCached(track.audioId) ?? shared;
    }

    this.networkFetches += 1;
    const promise = this.fetchAndDecode(track, src, audioContext)
      .then((res) => {
        if (res.ok) {
          const loaded: LoadedAudioAsset = {
            audioId: track.audioId,
            src,
            status: 'loaded',
            buffer: res.buffer ?? null,
            durationSec: res.buffer?.duration ?? res.durationSec ?? track.duration ?? 0,
            loadedAt: Date.now(),
            lastUsedAt: Date.now(),
          };
          this.loadedCount += 1;
          this.cache.set(track.audioId, loaded);
          return loaded;
        }

        const isMissing = Boolean(res.missing);
        const failed: LoadedAudioAsset = {
          audioId: track.audioId,
          src,
          status: isMissing ? 'missing' : 'error',
          buffer: null,
          durationSec: 0,
          errorMessage: res.error ?? `音频资源加载失败：${src}`,
          loadedAt: Date.now(),
          lastUsedAt: Date.now(),
        };
        if (isMissing) {
          this.missingCount += 1;
          this.missingAssets.set(track.audioId, failed);
        } else {
          this.failedCount += 1;
        }
        return failed;
      })
      .catch((err) => {
        this.failedCount += 1;
        const failed: LoadedAudioAsset = {
          audioId: track.audioId,
          src,
          status: 'error',
          buffer: null,
          durationSec: 0,
          errorMessage: err instanceof Error ? err.message : '未知音频解码异常',
          loadedAt: Date.now(),
          lastUsedAt: Date.now(),
        };
        return failed;
      })
      .finally(() => {
        this.inFlightBySrc.delete(src);
      });

    this.inFlightBySrc.set(src, promise);
    return promise;
  }

  public async preloadTracks(
    tracks: AudioTrackData[],
    audioContext: AudioContext | null,
    isAvailable?: (track: AudioTrackData) => boolean,
  ): Promise<LoadedAudioAsset[]> {
    const unique = new Map<string, AudioTrackData>();
    for (const track of tracks) {
      if (!unique.has(track.audioId)) {
        unique.set(track.audioId, track);
      }
    }
    return Promise.all(
      Array.from(unique.values()).map((track) =>
        this.loadTrack(track, audioContext, isAvailable ? isAvailable(track) : undefined),
      ),
    );
  }

  public pruneUnusedCache(maxIdleEntries = 20): number {
    const unused: LoadedAudioAsset[] = [];
    for (const [audioId, asset] of this.cache.entries()) {
      if ((this.activeRefs.get(audioId) ?? 0) === 0) {
        unused.push(asset);
      }
    }
    if (unused.length <= maxIdleEntries) return 0;

    unused.sort((a, b) => a.lastUsedAt - b.lastUsedAt);
    const toRemove = unused.slice(0, unused.length - maxIdleEntries);
    for (const item of toRemove) {
      this.cache.delete(item.audioId);
    }
    return toRemove.length;
  }

  public clearUnusedCache(): number {
    return this.pruneUnusedCache(0);
  }

  public dispose(): void {
    this.cache.clear();
    this.inFlightBySrc.clear();
    this.missingAssets.clear();
    this.activeRefs.clear();
  }

  public resetStats(): void {
    this.totalRequests = 0;
    this.networkFetches = 0;
    this.cacheHits = 0;
    this.dedupedInFlightHits = 0;
    this.loadedCount = 0;
    this.missingCount = 0;
    this.failedCount = 0;
  }

  public getStats() {
    let activeRefCount = 0;
    for (const count of this.activeRefs.values()) {
      activeRefCount += count;
    }
    return {
      totalRequests: this.totalRequests,
      networkFetches: this.networkFetches,
      cacheHits: this.cacheHits,
      dedupedInFlightHits: this.dedupedInFlightHits,
      loadedCount: this.loadedCount,
      missingCount: this.missingCount,
      failedCount: this.failedCount,
      cachedAssetCount: this.cache.size,
      activeRefCount,
      missingAssetIds: Array.from(this.missingAssets.keys()),
    };
  }

  private async fetchAndDecode(
    track: AudioTrackData,
    src: string,
    audioContext: AudioContext | null,
  ): Promise<{
    ok: boolean;
    missing?: boolean;
    buffer?: AudioBuffer | null;
    durationSec?: number;
    error?: string;
  }> {
    if (this.customLoader) {
      return this.customLoader(track, audioContext);
    }

    if (!src || typeof fetch === 'undefined') {
      return {
        ok: false,
        missing: true,
        error: `当前无可用网络加载环境或路径为空：${src}`,
      };
    }

    try {
      const response = await fetch(src, { priority: 'low' } as RequestInit);
      if (response.status === 404 || response.status === 410) {
        return {
          ok: false,
          missing: true,
          error: `音频文件尚未部署（HTTP ${response.status}）：${src}`,
        };
      }
      if (!response.ok) {
        return {
          ok: false,
          missing: false,
          error: `音频请求失败（HTTP ${response.status}）：${src}`,
        };
      }

      const contentType = response.headers.get('content-type') ?? '';
      if (contentType.includes('text/html')) {
        // Vite SPA dev server 对缺失的静态资源会回退返回 index.html，必须识别为 missing
        return {
          ok: false,
          missing: true,
          error: `音频静态资源缺失（SPA fallback）：${src}`,
        };
      }

      const arrayBuffer = await response.arrayBuffer();
      if (audioContext && typeof audioContext.decodeAudioData === 'function') {
        const decoded = await audioContext.decodeAudioData(arrayBuffer);
        return {
          ok: true,
          buffer: decoded,
          durationSec: decoded.duration,
        };
      }

      return {
        ok: true,
        buffer: null,
        durationSec: track.duration ?? 0,
      };
    } catch (err) {
      return {
        ok: false,
        missing: true,
        error: err instanceof Error ? err.message : `音频拉取异常：${src}`,
      };
    }
  }
}
