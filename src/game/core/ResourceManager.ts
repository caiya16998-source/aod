import type { ResourceCategory, ResourceDescriptor, ResourceLoadStatus, ResourceSummary } from '../../types';
import type { EventBus } from './EventBus';

export interface ResourcePlaceholderResult {
  resourceId: string;
  available: boolean;
  status: ResourceLoadStatus;
  placeholderLabel: string;
  placeholderAccent: string;
  expectedPath: string;
}

/**
 * 统一资源注册与加载管理器。
 * 职责：
 * 1. 按统一资源 ID 注册全部素材清单，禁止在业务代码中硬编码零散路径。
 * 2. 跟踪加载状态与缺失状态，素材缺失时返回统一占位信息，绝不阻断启动。
 */
export class ResourceManager {
  private registry = new Map<string, ResourceDescriptor>();
  private eventBus: EventBus;

  constructor(eventBus: EventBus) {
    this.eventBus = eventBus;
  }

  public registerMany(descriptors: ResourceDescriptor[]): void {
    for (const item of descriptors) {
      this.registry.set(item.resourceId, { ...item });
    }
  }

  public register(descriptor: ResourceDescriptor): void {
    this.registry.set(descriptor.resourceId, { ...descriptor });
  }

  public get(resourceId: string): ResourceDescriptor | undefined {
    return this.registry.get(resourceId);
  }

  public listAll(): ResourceDescriptor[] {
    return Array.from(this.registry.values());
  }

  public listByCategory(category: ResourceCategory): ResourceDescriptor[] {
    return this.listAll().filter((item) => item.category === category);
  }

  public listMissing(): ResourceDescriptor[] {
    return this.listAll().filter((item) => item.status === 'missing' || item.status === 'error');
  }

  public getSummary(): ResourceSummary {
    const items = this.listAll();
    return items.reduce<ResourceSummary>(
      (acc, item) => {
        acc.total += 1;
        if (item.status === 'loaded') acc.loaded += 1;
        else if (item.status === 'missing') acc.missing += 1;
        else if (item.status === 'error') acc.error += 1;
        else acc.unloaded += 1;
        return acc;
      },
      { total: 0, loaded: 0, missing: 0, error: 0, unloaded: 0 },
    );
  }

  /**
   * 统一占位解析接口：当正式素材尚未制作或加载失败时返回可渲染占位元数据。
   */
  public resolveOrPlaceholder(resourceId: string): ResourcePlaceholderResult {
    const entry = this.registry.get(resourceId);
    if (!entry) {
      return {
        resourceId,
        available: false,
        status: 'missing',
        placeholderLabel: `未注册资源占位 · ${resourceId}`,
        placeholderAccent: '#38bdf8',
        expectedPath: 'unregistered',
      };
    }

    return {
      resourceId: entry.resourceId,
      available: entry.status === 'loaded',
      status: entry.status,
      placeholderLabel: entry.placeholderLabel,
      placeholderAccent: entry.placeholderAccent ?? '#38bdf8',
      expectedPath: entry.expectedPath,
    };
  }

  /**
   * 按需加载接口占位（第01阶段标记缺失资源为 missing 并安全降级，第02+阶段接入 GLTF/Texture/Audio 实载）。
   */
  public async requestLoad(resourceId: string): Promise<ResourcePlaceholderResult> {
    const entry = this.registry.get(resourceId);
    if (!entry) {
      return this.resolveOrPlaceholder(resourceId);
    }

    if (entry.status === 'missing' || entry.status === 'loaded') {
      return this.resolveOrPlaceholder(resourceId);
    }

    entry.status = 'missing';
    this.eventBus.emit('resource:statusChanged', { descriptor: { ...entry } });
    return this.resolveOrPlaceholder(resourceId);
  }
}
