import { useMemo, useState } from 'react';
import { GAME_CONFIG } from '../../game/core/GameConfig';
import type { GameEngine } from '../../game/core/GameEngine';
import type { GameStateSnapshot } from '../../game/core/GameState';
import { HoloModal } from './HoloModal';
import { StatusIndicator } from './StatusIndicator';

interface DitingInfoPanelProps {
  open: boolean;
  engine: GameEngine;
  state: GameStateSnapshot;
  onClose: () => void;
}

type DitingTab = 'subsystems' | 'resources' | 'runtime';

const TABS: Array<{ id: DitingTab; label: string }> = [
  { id: 'subsystems', label: '核心系统' },
  { id: 'resources', label: '资源注册' },
  { id: 'runtime', label: '当前场景' },
];

/**
 * 谛听信息面板（可复用全息组件）：
 * 展示方舟系统初始化信息、资源清单降级状态与当前运行参数。
 */
export function DitingInfoPanel({ open, engine, state, onClose }: DitingInfoPanelProps) {
  const [activeTab, setActiveTab] = useState<DitingTab>('subsystems');

  const resources = useMemo(() => engine.resourceManager.listAll(), [engine, open]);
  const currentScene = engine.sceneManager.getScene(state.currentSceneId);
  const readyCount = state.subsystems.filter((item) => item.ready).length;

  return (
    <HoloModal
      open={open}
      title="谛听 · 方舟信息终端"
      subtitle={`DITING INTERFACE · ${GAME_CONFIG.gameVersion}`}
      status={state.initialized ? 'normal' : 'loading'}
      statusLabel={state.initialized ? `模块就绪 ${readyCount}/${state.subsystems.length}` : '正在初始化'}
      onClose={onClose}
      maxWidthClass="max-w-3xl"
    >
      {/* 分类标签切换 */}
      <div
        className="mb-4 flex flex-wrap items-center gap-1 p-1"
        style={{
          backgroundColor: 'var(--ark-bg-obsidian)',
          border: '1px solid var(--ark-border-hairline)',
        }}
      >
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className="min-h-[34px] px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap"
              style={{
                backgroundColor: active ? 'var(--ark-accent-ice-subtle)' : 'transparent',
                color: active ? 'var(--ark-text-primary)' : 'var(--ark-text-secondary)',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'subsystems' && (
        <div className="divide-y" style={{ borderColor: 'var(--ark-border-hairline)' }}>
          {state.subsystems.map((sub) => (
            <div
              key={sub.id}
              className="flex flex-col justify-between gap-1 py-2.5 sm:flex-row sm:items-center"
              style={{ borderColor: 'var(--ark-border-hairline)' }}
            >
              <div>
                <div className="text-sm font-medium" style={{ color: 'var(--ark-text-primary)' }}>
                  {sub.name}
                </div>
                <div className="text-xs font-mono-tabular" style={{ color: 'var(--ark-text-secondary)' }}>
                  {sub.detail}
                </div>
              </div>
              <StatusIndicator status={sub.ready ? 'normal' : 'warning'} label={sub.ready ? '已就绪' : '待检'} compact />
            </div>
          ))}
        </div>
      )}

      {activeTab === 'resources' && (
        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular">
            <span style={{ color: 'var(--ark-text-secondary)' }}>
              已注册 {state.diagnostics.resourceSummary.total} 项 · 占位降级 {state.diagnostics.resourceSummary.missing} 项
            </span>
            <StatusIndicator status="missing" label="第02阶段暂未导入正式美术资产" compact />
          </div>
          <div
            className="max-h-72 divide-y overflow-y-auto pr-1"
            style={{ borderTop: '1px solid var(--ark-border-hairline)', borderColor: 'var(--ark-border-hairline)' }}
          >
            {resources.map((item) => (
              <div
                key={item.resourceId}
                className="flex items-center justify-between gap-3 py-2 text-xs"
                style={{ borderColor: 'var(--ark-border-hairline)' }}
              >
                <div className="min-w-0">
                  <div className="truncate font-mono-tabular" style={{ color: 'var(--ark-text-primary)' }}>
                    {item.resourceId} · {item.logicalName}
                  </div>
                  <div className="truncate font-mono-tabular text-[11px]" style={{ color: 'var(--ark-text-muted)' }}>
                    {item.expectedPath}
                  </div>
                </div>
                <StatusIndicator
                  status={item.status === 'loaded' ? 'normal' : item.status === 'error' ? 'unavailable' : 'missing'}
                  label={item.status === 'loaded' ? '已载入' : '占位降级'}
                  compact
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'runtime' && (
        <dl className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
          <div className="ark-panel p-3.5">
            <dt style={{ color: 'var(--ark-text-muted)' }}>当前章节 / 场景</dt>
            <dd className="mt-1 font-mono-tabular text-sm" style={{ color: 'var(--ark-text-primary)' }}>
              {state.currentChapterId} / {state.currentSceneId}
            </dd>
            <dd className="mt-1" style={{ color: 'var(--ark-text-secondary)' }}>
              {currentScene?.sceneName ?? '未加载'}
            </dd>
          </div>
          <div className="ark-panel p-3.5">
            <dt style={{ color: 'var(--ark-text-muted)' }}>渲染管线</dt>
            <dd className="mt-1 font-mono-tabular text-sm" style={{ color: 'var(--ark-text-primary)' }}>
              {state.diagnostics.webglSupported
                ? state.diagnostics.isSoftwareGl
                  ? 'Three.js · 软件兼容模式'
                  : 'Three.js · WebGL2 硬件加速'
                : '2D 安全降级'}
            </dd>
            <dd className="mt-1 truncate font-mono-tabular" style={{ color: 'var(--ark-text-secondary)' }}>
              当前镜头：{state.currentShotId || '--'}
            </dd>
          </div>
          <div className="ark-panel p-3.5">
            <dt style={{ color: 'var(--ark-text-muted)' }}>本地存储通道</dt>
            <dd className="mt-1 font-mono-tabular text-sm" style={{ color: 'var(--ark-text-primary)' }}>
              {state.diagnostics.storageBackend === 'indexeddb' ? 'IndexedDB 已启用' : '内存回退模式'}
            </dd>
            <dd className="mt-1" style={{ color: 'var(--ark-text-secondary)' }}>
              偏好配置持久保存于 localStorage
            </dd>
          </div>
          <div className="ark-panel p-3.5">
            <dt style={{ color: 'var(--ark-text-muted)' }}>探索与档案进度</dt>
            <dd className="mt-1 font-mono-tabular text-sm" style={{ color: 'var(--ark-text-primary)' }}>
              热点 {state.exploredHotspots.length} · 档案 {state.unlockedArchives.length}/{engine.archiveManager.getCount()}
            </dd>
            <dd className="mt-1" style={{ color: 'var(--ark-text-secondary)' }}>
              阶段：{GAME_CONFIG.stageLabel}
            </dd>
          </div>
        </dl>
      )}
    </HoloModal>
  );
}
