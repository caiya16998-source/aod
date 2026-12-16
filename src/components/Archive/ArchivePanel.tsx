import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Eye, Lock } from 'lucide-react';
import type { ArchiveCategory, ArchiveEntry } from '../../game/archive/ArchiveTypes';
import type { GameEngine } from '../../game/core/GameEngine';
import type { GameStateSnapshot } from '../../game/core/GameState';
import { HoloArchiveViewer, StatusIndicator } from '../Hologram';

interface ArchivePanelProps {
  engine: GameEngine;
  state: GameStateSnapshot;
}

type FilterCategory = 'all' | ArchiveCategory;

const FILTER_TABS: Array<{ id: FilterCategory; label: string }> = [
  { id: 'all', label: '全部档案' },
  { id: 'character', label: '人物档案' },
  { id: 'technology', label: '科技档案' },
  { id: 'exploration', label: '探索资料' },
];

export function ArchivePanel({ engine, state }: ArchivePanelProps) {
  const [filter, setFilter] = useState<FilterCategory>(state.archiveFilterCategory);
  const [inspecting, setInspecting] = useState<ArchiveEntry | null>(null);

  useEffect(() => {
    setFilter(state.archiveFilterCategory);
  }, [state.archiveFilterCategory]);

  const allEntries = useMemo(() => engine.archiveManager.listAll(), [engine]);
  const unlockedSet = useMemo(() => new Set(state.unlockedArchives), [state.unlockedArchives]);

  const visibleEntries = useMemo(
    () => (filter === 'all' ? allEntries : allEntries.filter((entry) => entry.category === filter)),
    [allEntries, filter],
  );

  return (
    <div className="ark-fade-in mx-auto w-full max-w-[1280px] px-4 py-7 sm:px-6 lg:px-8">
      <div
        className="flex flex-col justify-between gap-4 pb-5 lg:flex-row lg:items-end"
        style={{ borderBottom: '1px solid var(--ark-border-hairline)' }}
      >
        <div>
          <div className="text-xs font-mono-tabular" style={{ color: 'var(--ark-accent-ice)' }}>
            已解密 {state.unlockedArchives.length} / {allEntries.length} 条记录
          </div>
          <h1 className="mt-1.5 font-semibold" style={{ fontSize: 'var(--ark-text-h1)', color: 'var(--ark-text-primary)' }}>
            方舟档案库
          </h1>
          <p className="mt-1 text-xs" style={{ color: 'var(--ark-text-secondary)' }}>
            全部条目由 ArchiveManager 统一管理；点击任意条目可打开全息资料检视器查看详情或解锁条件。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            className="flex flex-wrap items-center gap-1 p-1"
            style={{
              backgroundColor: 'var(--ark-bg-obsidian)',
              border: '1px solid var(--ark-border-hairline)',
            }}
          >
            {FILTER_TABS.map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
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

          <button
            type="button"
            onClick={() => engine.navigateTo('main-menu')}
            className="ark-btn ark-btn-secondary min-h-[38px]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            返回主菜单
          </button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {visibleEntries.map((entry) => {
          const unlocked = unlockedSet.has(entry.archiveId);
          return (
            <button
              key={entry.archiveId}
              type="button"
              onClick={() => setInspecting(entry)}
              className="ark-panel group flex flex-col justify-between p-5 text-left transition-colors"
              style={{
                borderColor: unlocked ? 'var(--ark-border-hairline)' : 'rgba(155, 167, 184, 0.1)',
                opacity: unlocked ? 1 : 0.78,
              }}
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular">
                  <span style={{ color: 'var(--ark-text-muted)' }}>{entry.archiveId}</span>
                  <StatusIndicator
                    status={unlocked ? 'normal' : 'unavailable'}
                    label={unlocked ? entry.relatedChapterId : '未解锁'}
                    compact
                  />
                </div>

                <h2
                  className="mt-2.5 flex items-center gap-2 text-base font-semibold"
                  style={{ color: 'var(--ark-text-primary)' }}
                >
                  {!unlocked && <Lock className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--ark-text-muted)' }} />}
                  <span>{unlocked ? entry.title : `${entry.title}（待解锁）`}</span>
                </h2>

                <p className="mt-1 text-xs" style={{ color: 'var(--ark-accent-ice)' }}>
                  {unlocked ? entry.subtitle : `关联章节 ${entry.relatedChapterId} · 推进剧情或探索解锁`}
                </p>

                <p className="mt-3 line-clamp-3 text-xs leading-relaxed" style={{ color: 'var(--ark-text-secondary)' }}>
                  {unlocked
                    ? entry.summary
                    : '该条目已纳入方舟档案索引。正式内容将在对应章节剧情或场景热点触发后自动解锁。'}
                </p>
              </div>

              <div
                className="mt-4 flex items-center justify-between pt-3 text-[11px] font-mono-tabular"
                style={{ borderTop: '1px solid var(--ark-border-hairline)', color: 'var(--ark-text-muted)' }}
              >
                <span>{entry.category}</span>
                <span className="inline-flex items-center gap-1" style={{ color: 'var(--ark-accent-ice)' }}>
                  <Eye className="h-3 w-3" />
                  全息检视
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <HoloArchiveViewer
        entry={inspecting}
        unlocked={inspecting ? unlockedSet.has(inspecting.archiveId) : false}
        engine={engine}
        onClose={() => setInspecting(null)}
      />
    </div>
  );
}
