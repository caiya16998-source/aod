import type { EventBus } from '../core/EventBus';
import type { ResourceManager } from '../core/ResourceManager';
import type { AudioChannelVolumes, AudioTrackData } from './AudioTypes';

export interface ActiveAudioSnapshot {
  currentBgmId: string | null;
  currentAmbientId: string | null;
  volumes: AudioChannelVolumes;
  muted: boolean;
}

/**
 * 音频管理系统骨架：
 * 统一管理背景音乐、环境音、交互音效与剧情音效；素材缺失时静默降级不报错。
 */
export class AudioManager {
  private tracks = new Map<string, AudioTrackData>();
  private eventBus: EventBus;
  private resourceManager: ResourceManager;
  private currentBgmId: string | null = null;
  private currentAmbientId: string | null = null;
  private muted = false;
  private volumes: AudioChannelVolumes = {
    master: 0.8,
    bgm: 0.7,
    ambient: 0.65,
    sfx: 0.85,
    story: 0.9,
  };

  constructor(eventBus: EventBus, resourceManager: ResourceManager) {
    this.eventBus = eventBus;
    this.resourceManager = resourceManager;
  }

  public registerTracks(list: AudioTrackData[]): void {
    for (const track of list) {
      this.tracks.set(track.audioId, track);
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
    this.volumes = { ...this.volumes, ...partial };
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public async play(audioId: string): Promise<boolean> {
    const track = this.tracks.get(audioId);
    if (!track) return false;

    if (track.audioType === 'bgm') {
      this.currentBgmId = track.audioId;
    } else if (track.audioType === 'ambient') {
      this.currentAmbientId = track.audioId;
    }

    const resource = await this.resourceManager.requestLoad(track.resourceId);
    this.eventBus.emit('audio:cue', { audioId: track.audioId, action: 'play' });
    return resource.available;
  }

  public stopChannel(type: 'bgm' | 'ambient'): void {
    if (type === 'bgm' && this.currentBgmId) {
      this.eventBus.emit('audio:cue', { audioId: this.currentBgmId, action: 'stop' });
      this.currentBgmId = null;
    }
    if (type === 'ambient' && this.currentAmbientId) {
      this.eventBus.emit('audio:cue', { audioId: this.currentAmbientId, action: 'stop' });
      this.currentAmbientId = null;
    }
  }

  public getSnapshot(): ActiveAudioSnapshot {
    return {
      currentBgmId: this.currentBgmId,
      currentAmbientId: this.currentAmbientId,
      volumes: { ...this.volumes },
      muted: this.muted,
    };
  }
}
