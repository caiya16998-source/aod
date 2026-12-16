import { useEffect, useState } from 'react';
import { ArrowLeft, Maximize2, Minimize2, RotateCcw } from 'lucide-react';
import type { GameEngine } from '../../game/core/GameEngine';
import type { GameStateSnapshot } from '../../game/core/GameState';
import type { DisplayMode, GraphicsQuality } from '../../game/storage/StorageTypes';
import { StatusIndicator } from '../Hologram';

interface SettingsPanelProps {
  engine: GameEngine;
  state: GameStateSnapshot;
}

export function SettingsPanel({ engine, state }: SettingsPanelProps) {
  const { settings } = state;
  const [isFullscreen, setIsFullscreen] = useState(
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false,
  );
  const [fullscreenNote, setFullscreenNote] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, []);

  const applySetting = (partial: Parameters<GameEngine['updateSettings']>[0]) => {
    engine.updateSettings(partial);
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 1600);
  };

  const handleToggleFullscreen = async () => {
    setFullscreenNote(null);
    if (typeof document === 'undefined' || !document.documentElement.requestFullscreen) {
      setFullscreenNote('当前浏览器环境不支持全屏 API。');
      return;
    }
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      setFullscreenNote('当前嵌入预览容器限制了全屏权限，在独立浏览器窗口中将完整生效。');
    }
  };

  const volumeItems: Array<{ key: 'masterVolume' | 'bgmVolume' | 'ambientVolume' | 'sfxVolume'; label: string }> = [
    { key: 'masterVolume', label: '主音量' },
    { key: 'bgmVolume', label: '背景音乐 (BGM)' },
    { key: 'ambientVolume', label: '环境音效 (Ambient)' },
    { key: 'sfxVolume', label: '交互与剧情音效 (SFX)' },
  ];

  const qualityOptions: Array<{ value: GraphicsQuality; label: string }> = [
    { value: 'low', label: '低（移动省电）' },
    { value: 'medium', label: '中（均衡）' },
    { value: 'high', label: '高（电影级）' },
  ];

  const displayOptions: Array<{ value: DisplayMode; label: string }> = [
    { value: 'cinematic_16_9', label: '16:9 电影画幅' },
    { value: 'responsive_fill', label: '自适应铺满视口' },
  ];

  return (
    <div className="ark-fade-in mx-auto w-full max-w-[960px] px-4 py-7 sm:px-6 lg:px-8">
      <div
        className="flex flex-col justify-between gap-4 pb-5 sm:flex-row sm:items-end"
        style={{ borderBottom: '1px solid var(--ark-border-hairline)' }}
      >
        <div>
          <div className="flex items-center gap-3 text-xs font-mono-tabular">
            <span style={{ color: 'var(--ark-accent-ice)' }}>SettingsManager · localStorage 实时持久化</span>
            {savedToast && <StatusIndicator status="normal" label="已保存" compact />}
          </div>
          <h1 className="mt-1.5 font-semibold" style={{ fontSize: 'var(--ark-text-h1)', color: 'var(--ark-text-primary)' }}>
            游戏设置
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              engine.resetSettings();
              setSavedToast(true);
              window.setTimeout(() => setSavedToast(false), 1600);
            }}
            className="ark-btn ark-btn-secondary"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            恢复默认
          </button>
          <button
            type="button"
            onClick={() => engine.navigateTo('main-menu')}
            className="ark-btn ark-btn-secondary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            主菜单
          </button>
        </div>
      </div>

      <div className="mt-6 space-y-5">
        {/* 音频音量 */}
        <section className="ark-panel p-5 sm:p-6">
          <h2 className="text-sm font-semibold" style={{ color: 'var(--ark-text-primary)' }}>
            音频通道音量
          </h2>
          <div className="mt-4 space-y-4">
            {volumeItems.map((item) => (
              <label key={item.key} className="block">
                <div className="flex items-center justify-between text-xs">
                  <span style={{ color: 'var(--ark-text-secondary)' }}>{item.label}</span>
                  <span className="font-mono-tabular" style={{ color: 'var(--ark-accent-ice)' }}>
                    {Math.round(settings[item.key] * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings[item.key]}
                  onChange={(e) => applySetting({ [item.key]: Number(e.target.value) })}
                  className="mt-2 w-full accent-sky-400"
                />
              </label>
            ))}
          </div>
        </section>

        {/* 画面、全屏与比例 */}
        <section className="ark-panel p-5 sm:p-6">
          <h2 className="text-sm font-semibold" style={{ color: 'var(--ark-text-primary)' }}>
            画面品质与显示模式
          </h2>

          <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <span className="block text-xs" style={{ color: 'var(--ark-text-secondary)' }}>
                3D 渲染画质等级
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {qualityOptions.map((opt) => {
                  const active = settings.graphicsQuality === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => applySetting({ graphicsQuality: opt.value })}
                      className={`ark-btn min-h-[36px] px-3 py-1 text-xs ${
                        active ? 'ark-btn-primary' : 'ark-btn-secondary'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-xs" style={{ color: 'var(--ark-text-secondary)' }}>
                画面显示比例
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {displayOptions.map((opt) => {
                  const active = settings.displayMode === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => applySetting({ displayMode: opt.value })}
                      className={`ark-btn min-h-[36px] px-3 py-1 text-xs ${
                        active ? 'ark-btn-primary' : 'ark-btn-secondary'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div
            className="mt-5 flex flex-col justify-between gap-3 pt-4 sm:flex-row sm:items-center"
            style={{ borderTop: '1px solid var(--ark-border-hairline)' }}
          >
            <div>
              <div className="text-xs font-medium" style={{ color: 'var(--ark-text-primary)' }}>
                全屏显示模式
              </div>
              <p className="mt-0.5 text-[11px]" style={{ color: 'var(--ark-text-muted)' }}>
                {fullscreenNote ?? '切换沉浸式全屏视口，获得完整 16:9 影院观感。'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleToggleFullscreen()}
              className="ark-btn ark-btn-secondary self-start sm:self-auto"
            >
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              {isFullscreen ? '退出全屏' : '进入全屏'}
            </button>
          </div>
        </section>

        {/* 文本与交互预留项 */}
        <section className="ark-panel p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold" style={{ color: 'var(--ark-text-primary)' }}>
              文本与交互设置
            </h2>
            <StatusIndicator status="warning" label="逐字演出将在后续阶段启用" compact />
          </div>

          <div className="mt-4 space-y-4">
            <label className="block">
              <div className="flex items-center justify-between text-xs">
                <span style={{ color: 'var(--ark-text-secondary)' }}>文字显示速度（预留参数）</span>
                <span className="font-mono-tabular" style={{ color: 'var(--ark-accent-ice)' }}>
                  {settings.textSpeed} 字/秒
                </span>
              </div>
              <input
                type="range"
                min={16}
                max={80}
                step={4}
                value={settings.textSpeed}
                onChange={(e) => applySetting({ textSpeed: Number(e.target.value) })}
                className="mt-2 w-full accent-sky-400"
              />
            </label>

            <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:gap-6">
              <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs" style={{ color: 'var(--ark-text-primary)' }}>
                <input
                  type="checkbox"
                  checked={settings.showHotspotHints}
                  onChange={(e) => applySetting({ showHotspotHints: e.target.checked })}
                  className="h-4 w-4 accent-sky-400"
                />
                显示场景探索热点标记
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs" style={{ color: 'var(--ark-text-primary)' }}>
                <input
                  type="checkbox"
                  checked={settings.reducedMotion}
                  onChange={(e) => applySetting({ reducedMotion: e.target.checked })}
                  className="h-4 w-4 accent-sky-400"
                />
                减弱镜头动态位移（舒适模式）
              </label>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
