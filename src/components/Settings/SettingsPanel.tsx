import { useEffect, useState } from 'react';
import { ArrowLeft, Maximize2, Minimize2, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { GameEngine } from '../../game/core/GameEngine';
import type { GameStateSnapshot } from '../../game/core/GameState';
import type { DisplayMode, GraphicsQuality } from '../../game/storage/StorageTypes';
import { tryLockLandscapeOrientation } from '../../hooks/useTouchLandscapeShell';
import { StatusIndicator } from '../Hologram/StatusIndicator';

interface SettingsPanelProps {
  engine: GameEngine;
  state: GameStateSnapshot;
}

export function SettingsPanel({ engine, state }: SettingsPanelProps) {
  const { settings, audio } = state;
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
        tryLockLandscapeOrientation();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      setFullscreenNote('当前嵌入预览容器限制了全屏权限，在独立浏览器窗口中将完整生效。');
    }
  };

  const channelVolumeItems: Array<{
    volumeKey: 'bgmVolume' | 'ambientVolume' | 'sfxVolume' | 'voiceVolume' | 'uiVolume';
    enabledKey: 'bgmEnabled' | 'ambientEnabled' | 'sfxEnabled' | 'voiceEnabled' | 'uiEnabled';
    label: string;
    hint: string;
  }> = [
    { volumeKey: 'bgmVolume', enabledKey: 'bgmEnabled', label: '背景音乐 (BGM)', hint: '主菜单与章节主题旋律' },
    { volumeKey: 'ambientVolume', enabledKey: 'ambientEnabled', label: '环境音效 (Ambient)', hint: '江底水声、方舟舱室与风声循环' },
    { volumeKey: 'sfxVolume', enabledKey: 'sfxEnabled', label: '交互与剧情音效 (SFX)', hint: '镜头转场、线索发现与设备交互' },
    { volumeKey: 'voiceVolume', enabledKey: 'voiceEnabled', label: '人物语音 (Voice)', hint: '7 名角色独立语音接口（未配音时静默降级）' },
    { volumeKey: 'uiVolume', enabledKey: 'uiEnabled', label: '界面反馈音 (UI)', hint: '主菜单、存档与系统面板操作确认' },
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

  const audioStatusKind = audio.autoplayBlocked ? 'warning' : settings.muted ? 'warning' : 'normal';
  const audioStatusLabel = audio.autoplayBlocked
    ? '浏览器限制自动播放 · 等待用户交互激活'
    : settings.muted
      ? '主静音已开启'
      : audio.userUnlocked
        ? '5 通道音频内核已解锁'
        : '5 通道音频内核待机';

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
              void engine.audioManager.playUiCue('SFX_UI_CONFIRM');
              setSavedToast(true);
              window.setTimeout(() => setSavedToast(false), 1600);
            }}
            className="ark-btn ark-btn-secondary whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            恢复默认
          </button>
          <button
            type="button"
            onClick={() => {
              void engine.audioManager.playUiCue('SFX_UI_BACK');
              engine.navigateTo('main-menu');
            }}
            className="ark-btn ark-btn-secondary whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            主菜单
          </button>
        </div>
      </div>

      <div className="mt-6 space-y-5">
        {/* 5 通道音频控制与主静音 */}
        <section className="ark-panel p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold" style={{ color: 'var(--ark-text-primary)' }}>
                音频总控与 5 通道混音
              </h2>
              <div className="mt-1.5">
                <StatusIndicator status={audioStatusKind} label={audioStatusLabel} compact />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {audio.autoplayBlocked && (
                <button
                  type="button"
                  onClick={() => void engine.unlockAudio()}
                  className="ark-btn ark-btn-primary min-h-[34px] px-3 py-1 text-xs whitespace-nowrap shrink-0"
                >
                  <Volume2 className="h-3.5 w-3.5" style={{ color: 'var(--ark-accent-ice)' }} />
                  点击激活浏览器音频输出
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const nextMuted = !settings.muted;
                  applySetting({ muted: nextMuted });
                  if (!nextMuted) {
                    void engine.audioManager.playUiCue('SFX_UI_CONFIRM');
                  }
                }}
                className={`ark-btn min-h-[34px] px-3 py-1 text-xs whitespace-nowrap shrink-0 ${
                  settings.muted ? 'ark-btn-primary' : 'ark-btn-secondary'
                }`}
              >
                {settings.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                {settings.muted ? '已静音 · 点击恢复' : '主静音开关'}
              </button>
            </div>
          </div>

          <div className="mt-4 space-y-4">
            {/* 主音量 */}
            <label className="block pb-3" style={{ borderBottom: '1px solid var(--ark-border-hairline)' }}>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium" style={{ color: 'var(--ark-text-primary)' }}>
                  主音量 (Master)
                </span>
                <span className="font-mono-tabular" style={{ color: 'var(--ark-accent-ice)' }}>
                  {settings.muted ? '已静音' : `${Math.round(settings.masterVolume * 100)}%`}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.masterVolume}
                onChange={(e) => applySetting({ masterVolume: Number(e.target.value) })}
                className="mt-2 w-full accent-sky-400"
              />
            </label>

            {/* 5 独立音频通道 */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {channelVolumeItems.map((item) => {
                const enabled = settings[item.enabledKey];
                return (
                  <div
                    key={item.volumeKey}
                    className="p-3"
                    style={{
                      backgroundColor: 'rgba(6, 11, 20, 0.52)',
                      border: '1px solid var(--ark-border-hairline)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <label className="inline-flex cursor-pointer items-center gap-2" style={{ color: 'var(--ark-text-primary)' }}>
                        <input
                          type="checkbox"
                          checked={enabled}
                          onChange={(e) => {
                            applySetting({ [item.enabledKey]: e.target.checked });
                            if (e.target.checked) {
                              void engine.audioManager.playUiCue('SFX_UI_CONFIRM');
                            }
                          }}
                          className="h-3.5 w-3.5 accent-sky-400"
                        />
                        <span>{item.label}</span>
                      </label>
                      <span
                        className="font-mono-tabular"
                        style={{ color: enabled ? 'var(--ark-accent-ice)' : 'var(--ark-text-muted)' }}
                      >
                        {enabled ? `${Math.round(settings[item.volumeKey] * 100)}%` : '已关闭'}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px]" style={{ color: 'var(--ark-text-muted)' }}>
                      {item.hint}
                    </p>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      disabled={!enabled}
                      value={settings[item.volumeKey]}
                      onChange={(e) => applySetting({ [item.volumeKey]: Number(e.target.value) })}
                      className="mt-2 w-full accent-sky-400 disabled:opacity-45"
                    />
                  </div>
                );
              })}
            </div>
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
                画面渲染品质等级
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {qualityOptions.map((opt) => {
                  const active = settings.graphicsQuality === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => applySetting({ graphicsQuality: opt.value })}
                      className={`ark-btn min-h-[36px] px-3 py-1 text-xs whitespace-nowrap shrink-0 ${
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
                      className={`ark-btn min-h-[36px] px-3 py-1 text-xs whitespace-nowrap shrink-0 ${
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
              className="ark-btn ark-btn-secondary self-start whitespace-nowrap shrink-0 sm:self-auto"
            >
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              {isFullscreen ? '退出全屏' : '进入全屏'}
            </button>
          </div>
        </section>

        {/* 文本节奏与交互设置 */}
        <section className="ark-panel p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold" style={{ color: 'var(--ark-text-primary)' }}>
              文本节奏与交互设置
            </h2>
            <StatusIndicator status="normal" label="逐字演出与自动播放已启用" compact />
          </div>

          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="block">
                <div className="flex items-center justify-between text-xs">
                  <span style={{ color: 'var(--ark-text-secondary)' }}>文字逐字显示速度</span>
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

              <label className="block">
                <div className="flex items-center justify-between text-xs">
                  <span style={{ color: 'var(--ark-text-secondary)' }}>自动播放停顿间隔</span>
                  <span className="font-mono-tabular" style={{ color: 'var(--ark-accent-ice)' }}>
                    {(settings.autoPlayDelayMs / 1000).toFixed(1)} 秒
                  </span>
                </div>
                <input
                  type="range"
                  min={600}
                  max={8000}
                  step={200}
                  value={settings.autoPlayDelayMs}
                  onChange={(e) => applySetting({ autoPlayDelayMs: Number(e.target.value) })}
                  className="mt-2 w-full accent-sky-400"
                />
              </label>
            </div>

            <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:flex-wrap sm:gap-6">
              <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs" style={{ color: 'var(--ark-text-primary)' }}>
                <input
                  type="checkbox"
                  checked={settings.autoPlayDefault}
                  onChange={(e) => applySetting({ autoPlayDefault: e.target.checked })}
                  className="h-4 w-4 accent-sky-400"
                />
                进入章节时默认开启自动播放
              </label>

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
