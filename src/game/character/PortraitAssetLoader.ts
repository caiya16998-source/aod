import type {
  PortraitAssetCacheStats,
  PortraitAssetEntry,
  PortraitLoadStatus,
} from './CharacterTypes';

export interface LoadedPortraitAsset {
  assetId: string;
  src: string;
  status: PortraitLoadStatus;
  width: number;
  height: number;
  errorMessage?: string;
  loadedAt: number;
  lastUsedAt: number;
}

export type PortraitImageFetchFn = (
  entry: PortraitAssetEntry,
) => Promise<{ ok: boolean; width?: number; height?: number; error?: string }>;

/**
 * 人物立绘图片按需加载与引用计数缓存管理器（第05阶段）：
 * 1. 按需加载：不在进入游戏时一次性拉取全角色全表情，只按出场节点与预加载窗口加载。
 * 2. 防重复请求：同一 src 并发请求共享同一个 in-flight Promise，已加载资源直接命中缓存。
 * 3. 安全生命周期：维护引用计数，退场时仅释放无人引用的缓存；图片失败自动安全降级为占位状态且绝不阻断剧情。
 */
export class PortraitAssetLoader {
  private cache = new Map<string, LoadedPortraitAsset>();
  private inFlightBySrc = new Map<string, Promise<LoadedPortraitAsset>>();
  private activeRefs = new Map<string, number>();
  private customLoader: PortraitImageFetchFn | null = null;

  private totalRequests = 0;
  private networkFetches = 0;
  private cacheHits = 0;
  private dedupedInFlightHits = 0;
  private loadedCount = 0;
  private failedCount = 0;

  public setCustomLoader(loader: PortraitImageFetchFn | null): void {
    this.customLoader = loader;
  }

  public getCached(assetId: string): LoadedPortraitAsset | undefined {
    return this.cache.get(assetId);
  }

  public acquireRef(assetId: string): void {
    if (!assetId) return;
    this.activeRefs.set(assetId, (this.activeRefs.get(assetId) ?? 0) + 1);
    const cached = this.cache.get(assetId);
    if (cached) {
      cached.lastUsedAt = Date.now();
    }
  }

  public releaseRef(assetId: string): void {
    if (!assetId) return;
    const prev = this.activeRefs.get(assetId) ?? 0;
    if (prev <= 1) {
      this.activeRefs.delete(assetId);
    } else {
      this.activeRefs.set(assetId, prev - 1);
    }
  }

  public getRefCount(assetId: string): number {
    return this.activeRefs.get(assetId) ?? 0;
  }

  public invalidateAsset(assetId: string): void {
    if (!assetId) return;
    const cached = this.cache.get(assetId);
    if (cached) {
      this.inFlightBySrc.delete(cached.src);
      this.cache.delete(assetId);
    }
  }

  public invalidateBySrc(src: string): void {
    if (!src) return;
    this.inFlightBySrc.delete(src);
    for (const [assetId, record] of this.cache.entries()) {
      if (record.src === src) {
        this.cache.delete(assetId);
      }
    }
  }

  /**
   * 按需加载单项人物立绘资源：
   * - 已缓存且 src 未变化时直接返回（cacheHits++）；若热替换修改了 src 则自动失效旧缓存重新加载。
   * - 加载失败不写入永久成功缓存，下次请求可重新尝试加载。
   * - 正在加载同一 src 直接复用 in-flight Promise（dedupedInFlightHits++）。
   * - 占位路径（placeholder:// 或无真实文件）与加载失败均安全降级为 placeholder/error，不抛异常。
   */
  public async loadAsset(entry: PortraitAssetEntry): Promise<LoadedPortraitAsset> {
    this.totalRequests += 1;

    const existing = this.cache.get(entry.assetId);
    if (existing) {
      if (existing.src === entry.src && (existing.status === 'loaded' || existing.status === 'placeholder')) {
        existing.lastUsedAt = Date.now();
        this.cacheHits += 1;
        return existing;
      }
      // 若资源已热替换（src 变化）或上次为失败记录，清除旧缓存以允许重新加载
      this.cache.delete(entry.assetId);
    }

    // 显式占位资源直接登记，避免对未制作正式美术资产发起无效 404 网络请求
    if (!entry.src || entry.src.startsWith('placeholder://')) {
      const placeholderRecord: LoadedPortraitAsset = {
        assetId: entry.assetId,
        src: entry.src,
        status: 'placeholder',
        width: entry.width,
        height: entry.height,
        loadedAt: Date.now(),
        lastUsedAt: Date.now(),
      };
      this.cache.set(entry.assetId, placeholderRecord);
      return placeholderRecord;
    }

    const inFlight = this.inFlightBySrc.get(entry.src);
    if (inFlight) {
      this.dedupedInFlightHits += 1;
      const result = await inFlight;
      if (!this.cache.has(entry.assetId)) {
        this.cache.set(entry.assetId, { ...result, assetId: entry.assetId });
      }
      return this.cache.get(entry.assetId)!;
    }

    this.networkFetches += 1;
    const loadPromise = this.fetchImageInternal(entry)
      .then((res) => {
        const record: LoadedPortraitAsset = {
          assetId: entry.assetId,
          src: entry.src,
          status: res.ok ? 'loaded' : 'error',
          width: res.width ?? entry.width,
          height: res.height ?? entry.height,
          errorMessage: res.ok ? undefined : (res.error ?? `立绘加载失败：${entry.src}`),
          loadedAt: Date.now(),
          lastUsedAt: Date.now(),
        };
        if (res.ok) {
          this.loadedCount += 1;
        } else {
          this.failedCount += 1;
        }
        this.cache.set(entry.assetId, record);
        return record;
      })
      .catch((err) => {
        this.failedCount += 1;
        const record: LoadedPortraitAsset = {
          assetId: entry.assetId,
          src: entry.src,
          status: 'error',
          width: entry.width,
          height: entry.height,
          errorMessage: err instanceof Error ? err.message : '未知图片加载错误',
          loadedAt: Date.now(),
          lastUsedAt: Date.now(),
        };
        this.cache.set(entry.assetId, record);
        return record;
      })
      .finally(() => {
        this.inFlightBySrc.delete(entry.src);
      });

    this.inFlightBySrc.set(entry.src, loadPromise);
    return loadPromise;
  }

  /**
   * 预加载下一段剧情所需的人物资源（仅预加载指定条目，绝不一次性加载全库）。
   */
  public async preloadAssets(entries: PortraitAssetEntry[]): Promise<LoadedPortraitAsset[]> {
    const unique = new Map<string, PortraitAssetEntry>();
    for (const item of entries) {
      if (!unique.has(item.assetId)) {
        unique.set(item.assetId, item);
      }
    }
    return Promise.all(Array.from(unique.values()).map((entry) => this.loadAsset(entry)));
  }

  /**
   * 清理未被任何在场角色引用的空闲缓存；仍在演出使用中的资源绝不误删。
   */
  public pruneUnusedCache(maxIdleEntries = 24): number {
    const unused: LoadedPortraitAsset[] = [];
    for (const [assetId, record] of this.cache.entries()) {
      if ((this.activeRefs.get(assetId) ?? 0) === 0) {
        unused.push(record);
      }
    }
    if (unused.length <= maxIdleEntries) return 0;

    unused.sort((a, b) => a.lastUsedAt - b.lastUsedAt);
    const toRemove = unused.slice(0, unused.length - maxIdleEntries);
    for (const item of toRemove) {
      this.cache.delete(item.assetId);
    }
    return toRemove.length;
  }

  /**
   * 显式清理所有零引用缓存（例如退出测试场景或离开游戏视口时调用）。
   */
  public clearUnusedCache(): number {
    return this.pruneUnusedCache(0);
  }

  public clearAll(): void {
    this.cache.clear();
    this.inFlightBySrc.clear();
    this.activeRefs.clear();
  }

  public resetStats(): void {
    this.totalRequests = 0;
    this.networkFetches = 0;
    this.cacheHits = 0;
    this.dedupedInFlightHits = 0;
    this.loadedCount = 0;
    this.failedCount = 0;
  }

  public getStats(): PortraitAssetCacheStats {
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
      failedCount: this.failedCount,
      cachedAssetCount: this.cache.size,
      activeRefCount,
    };
  }

  private async fetchImageInternal(
    entry: PortraitAssetEntry,
  ): Promise<{ ok: boolean; width?: number; height?: number; error?: string }> {
    if (this.customLoader) {
      return this.customLoader(entry);
    }

    // 浏览器环境采用原生 Image 预加载；无头 Node 环境安全识别 data:image/svg+xml 与不可达路径
    if (typeof Image === 'undefined') {
      if (entry.src.startsWith('data:image/')) {
        return { ok: true, width: entry.width, height: entry.height };
      }
      return { ok: false, error: `无浏览器图像解码环境，已安全降级占位：${entry.src}` };
    }

    return new Promise((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      img.onload = () => {
        const finalize = () => {
          resolve({
            ok: true,
            width: img.naturalWidth || entry.width,
            height: img.naturalHeight || entry.height,
          });
        };
        if (typeof img.decode === 'function') {
          void img.decode().then(finalize, finalize);
        } else {
          finalize();
        }
      };
      img.onerror = () => {
        resolve({ ok: false, error: `立绘资源加载失败（404 或解码异常）：${entry.src}` });
      };
      img.src = entry.src;
    });
  }
}
