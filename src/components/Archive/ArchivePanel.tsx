import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Eye, Lock, Search } from 'lucide-react';
import type { ArchiveCategory, ArchiveEntry } from '../../game/archive/ArchiveTypes';
import type { GameEngine } from '../../game/core/GameEngine';
import type { GameStateSnapshot } from '../../game/core/GameState';
import type { ClueData } from '../../game/exploration/ClueTypes';
import { HoloArchiveViewer } from '../Hologram/HoloArchiveViewer';
import { StatusIndicator } from '../Hologram/StatusIndicator';

interface ArchivePanelProps {
  engine: GameEngine;
  state: GameStateSnapshot;
}

type FilterCategory = 'all' | ArchiveCategory;

const FILTER_TABS: Array<{ id: FilterCategory; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'character', label: '人物' },
  { id: 'technology', label: '科技' },
  { id: 'exploration', label: '探索' },
  { id: 'civilization', label: '文明' },
  { id: 'history', label: '历史' },
  { id: 'clue', label: '线索' },
];

const CATEGORY_TEXT: Record<ArchiveCategory, string> = {
  character: '人物档案',
  technology: '科技档案',
  exploration: '探索资料',
  civilization: '文明档案',
  history: '历史档案',
  clue: '线索档案',
  chronicle: '纪年档案',
};

const CLUE_CATEGORY_TEXT: Record<ClueData['category'], string> = {
  character: '人物线索',
  technology: '科技线索',
  environment: '环境线索',
  history: '历史线索',
  civilization: '文明线索',
  event: '事件线索',
};

export function ArchivePanel({ engine, state }: ArchivePanelProps) {
  const [filter, setFilter] = useState<FilterCategory>(state.archiveFilterCategory);
  const [searchQuery, setSearchQuery] = useState('');
  const [inspecting, setInspecting] = useState<ArchiveEntry | null>(null);

  useEffect(() => {
    setFilter(state.archiveFilterCategory);
  }, [state.archiveFilterCategory]);

  // 支持从观察面板或档案热点直接跳转定位至指定档案详情
  useEffect(() => {
    if (!state.selectedArchiveId) return;
    const entry = engine.archiveManager.getEntry(state.selectedArchiveId);
    if (entry) {
      setInspecting(entry);
      if (engine.archiveManager.isUnlocked(entry.archiveId)) {
        engine.markArchiveRead(entry.archiveId);
      }
    }
  }, [engine, state.selectedArchiveId]);

  const unlockedSet = useMemo(() => new Set(state.unlockedArchives), [state.unlockedArchives]);
  const readSet = useMemo(() => new Set(state.readArchives), [state.readArchives]);
  const discoveredClueMap = useMemo(
    () => new Map(state.discoveredClues.map((c) => [c.clueId, c])),
    [state.discoveredClues],
  );

  const allEntries = useMemo(() => {
    const entries = engine.archiveManager.listAll();
    return entries.filter(
      (entry) => state.isInteractionTestMode || !entry.isInteractionTest || unlockedSet.has(entry.archiveId),
    );
  }, [engine, state.isInteractionTestMode, unlockedSet]);

  const allClues = useMemo(() => {
    const clues = engine.clueManager.listAll();
    return clues.filter(
      (clue) => state.isInteractionTestMode || !clue.isInteractionTest || discoveredClueMap.has(clue.clueId),
    );
  }, [engine, state.isInteractionTestMode, discoveredClueMap]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visibleEntries = useMemo(() => {
    return allEntries.filter((entry) => {
      if (filter !== 'all' && entry.category !== filter) return false;
      if (!normalizedQuery) return true;
      const unlocked = unlockedSet.has(entry.archiveId);
      const haystack = unlocked
        ? `${entry.title} ${entry.subtitle} ${entry.summary} ${entry.fullContent ?? ''} ${entry.archiveId}`
        : `${entry.title} ${entry.relatedChapterId} ${entry.archiveId}`;
      return haystack.toLowerCase().includes(normalizedQuery);
    });
  }, [allEntries, filter, normalizedQuery, unlockedSet]);

  const visibleClues = useMemo(() => {
    if (filter !== 'clue' && filter !== 'all') return [];
    if (filter === 'all' && state.discoveredClues.length === 0 && !normalizedQuery) return [];
    return allClues.filter((clue) => {
      const discovered = discoveredClueMap.has(clue.clueId);
      if (filter === 'all' && !discovered) return false;
      if (!normalizedQuery) return true;
      const haystack = discovered
        ? `${clue.title} ${clue.description} ${clue.discoveryText} ${clue.clueId}`
        : `${clue.chapterId} ${clue.clueId}`;
      return haystack.toLowerCase().includes(normalizedQuery);
    });
  }, [allClues, discoveredClueMap, filter, normalizedQuery, state.discoveredClues.length]);

  const handleOpenEntry = (entry: ArchiveEntry) => {
    setInspecting(entry);
    if (unlockedSet.has(entry.archiveId)) {
      engine.markArchiveRead(entry.archiveId);
    }
  };

  const handleCloseViewer = () => {
    setInspecting(null);
    if (state.selectedArchiveId) {
      engine.selectArchive(null);
    }
  };

  return (
    <div className="ark-fade-in mx-auto w-full max-w-[1280px] px-4 py-7 sm:px-6 lg:px-8">
      <div
        className="flex flex-col justify-between gap-4 pb-5"
        style={{ borderBottom: '1px solid var(--ark-border-hairline)' }}
      >
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono-tabular">
              <span style={{ color: 'var(--ark-accent-ice)' }}>
                已解密档案 {allEntries.filter((e) => unlockedSet.has(e.archiveId)).length} / {allEntries.length}
              </span>
              <span aria-hidden="true" style={{ color: 'var(--ark-text-muted)' }}>
                ·
              </span>
              <span style={{ color: state.unreadArchiveCount > 0 ? 'var(--ark-accent-ice)' : 'var(--ark-text-secondary)' }}>
                未读档案 {state.unreadArchiveCount}
              </span>
              <span aria-hidden="true" style={{ color: 'var(--ark-text-muted)' }}>
                ·
              </span>
              <span style={{ color: 'var(--ark-text-secondary)' }}>
                已发现线索 {allClues.filter((c) => discoveredClueMap.has(c.clueId)).length} / {allClues.length}
                {state.unreadClueCount > 0 ? `（未读 ${state.unreadClueCount}）` : ''}
              </span>
            </div>
            <h1 className="mt-1.5 font-semibold" style={{ fontSize: 'var(--ark-text-h1)', color: 'var(--ark-text-primary)' }}>
              方舟档案与探索线索库
            </h1>
            <p className="mt-1 text-xs" style={{ color: 'var(--ark-text-secondary)' }}>
              收录人物、科技、探索、文明、历史档案及场景线索；未读条目点击后自动消标，严格区分原著设定与补充资料。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2"
                style={{ color: 'var(--ark-text-muted)' }}
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="检索档案或线索关键词..."
                aria-label="检索档案或线索"
                className="min-h-[38px] w-56 pr-3 pl-8 text-xs focus:outline-none sm:w-64"
                style={{
                  backgroundColor: 'var(--ark-bg-obsidian)',
                  border: '1px solid var(--ark-border-hairline)',
                  color: 'var(--ark-text-primary)',
                }}
              />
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

        {/* 分类筛选标签条 */}
        <div
          className="flex flex-wrap items-center gap-1 p-1 self-start"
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
                className="min-h-[34px] px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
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
      </div>

      {/* 线索发现记录区（在线索标签页或全部视图存在已发现线索时展示） */}
      {visibleClues.length > 0 && (
        <section className="mt-6" aria-label="探索发现线索">
          <div className="flex items-center justify-between gap-2 pb-2">
            <h2 className="text-sm font-semibold" style={{ color: 'var(--ark-text-primary)' }}>
              探索发现线索记录
            </h2>
            <span className="text-xs font-mono-tabular" style={{ color: 'var(--ark-text-muted)' }}>
              {visibleClues.length} 条显示中
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {visibleClues.map((clue) => {
              const rec = discoveredClueMap.get(clue.clueId);
              const discovered = Boolean(rec);
              const unread = Boolean(rec && !rec.isRead);
              return (
                <div
                  key={clue.clueId}
                  onClick={() => {
                    if (discovered && unread) {
                      engine.markClueRead(clue.clueId);
                    }
                  }}
                  role={discovered ? 'button' : undefined}
                  tabIndex={discovered ? 0 : undefined}
                  onKeyDown={(e) => {
                    if (discovered && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      engine.markClueRead(clue.clueId);
                    }
                  }}
                  className="ark-panel p-4 text-left transition-colors"
                  style={{
                    borderColor: unread
                      ? 'var(--ark-border-accent)'
                      : discovered
                        ? 'var(--ark-border-hairline)'
                        : 'rgba(155, 167, 184, 0.1)',
                    opacity: discovered ? 1 : 0.72,
                    cursor: discovered ? 'pointer' : 'default',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular">
                    <span style={{ color: 'var(--ark-text-muted)' }}>
                      {CLUE_CATEGORY_TEXT[clue.category]} · {clue.chapterId}
                    </span>
                    <StatusIndicator
                      status={!discovered ? 'unavailable' : unread ? 'warning' : 'normal'}
                      label={!discovered ? '未发现' : unread ? '未读新线索' : '已读'}
                      compact
                    />
                  </div>

                  <h3 className="mt-2 text-sm font-semibold" style={{ color: 'var(--ark-text-primary)' }}>
                    {discovered ? clue.title : `待发现线索（${clue.chapterId} 场景探索）`}
                  </h3>

                  <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--ark-text-secondary)' }}>
                    {discovered
                      ? clue.description
                      : '可在对应章节场景中观察或调查热点获得该线索；遗漏可选线索不影响主线完成。'}
                  </p>

                  {discovered && clue.relatedArchiveIds.length > 0 && (
                    <div
                      className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2.5 text-[11px]"
                      style={{ borderTop: '1px solid var(--ark-border-hairline)' }}
                    >
                      <span className="font-mono-tabular" style={{ color: 'var(--ark-text-muted)' }}>
                        {clue.canonSource === 'original_supplement' ? '游戏原创补充设定' : `原著依据 / ${clue.canonChapterRef ?? clue.chapterId}`}
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {clue.relatedArchiveIds.map((archiveId) => {
                          const targetEntry = engine.archiveManager.getEntry(archiveId);
                          if (!targetEntry) return null;
                          return (
                            <button
                              key={archiveId}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (unread) engine.markClueRead(clue.clueId);
                                handleOpenEntry(targetEntry);
                              }}
                              className="underline decoration-dotted underline-offset-4 font-mono-tabular"
                              style={{ color: 'var(--ark-accent-ice)' }}
                            >
                              关联档案: {targetEntry.title}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 剧情档案条目网格 */}
      <section className="mt-6" aria-label="剧情档案条目">
        {visibleEntries.length === 0 ? (
          <div
            className="ark-panel p-8 text-center text-xs"
            style={{ color: 'var(--ark-text-muted)' }}
          >
            当前筛选分类或关键词下暂无匹配档案条目。
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {visibleEntries.map((entry) => {
              const unlocked = unlockedSet.has(entry.archiveId);
              const isUnread = unlocked && !readSet.has(entry.archiveId);
              const avatarSrc =
                unlocked && entry.category === 'character' && entry.relatedCharacterIds?.[0]
                  ? engine.characterManager
                      .getCharacter(entry.relatedCharacterIds[0])
                      ?.portraitManifest.find((m) => m.assetType === 'avatar')?.src
                  : undefined;

              return (
                <button
                  key={entry.archiveId}
                  type="button"
                  onClick={() => handleOpenEntry(entry)}
                  className="ark-panel group flex flex-col justify-between p-5 text-left transition-colors"
                  style={{
                    borderColor: isUnread
                      ? 'var(--ark-border-accent)'
                      : unlocked
                        ? 'var(--ark-border-hairline)'
                        : 'rgba(155, 167, 184, 0.1)',
                    opacity: unlocked ? 1 : 0.78,
                  }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular">
                      <span style={{ color: 'var(--ark-text-muted)' }}>
                        {entry.archiveId} · {CATEGORY_TEXT[entry.category]}
                      </span>
                      <StatusIndicator
                        status={!unlocked ? 'unavailable' : isUnread ? 'warning' : 'normal'}
                        label={!unlocked ? '未解锁' : isUnread ? '未读' : entry.relatedChapterId}
                        compact
                      />
                    </div>

                    <div className="mt-2.5 flex items-center gap-3">
                      {avatarSrc && !avatarSrc.startsWith('placeholder://') && (
                        <img
                          src={avatarSrc}
                          alt={entry.title}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          draggable={false}
                          className="h-11 w-11 shrink-0 object-cover select-none"
                          style={{
                            backgroundColor: 'var(--ark-bg-obsidian)',
                            border: '1px solid var(--ark-border-hairline)',
                          }}
                        />
                      )}
                      <div className="min-w-0">
                        <h2
                          className="flex items-center gap-2 text-base font-semibold"
                          style={{ color: 'var(--ark-text-primary)' }}
                        >
                          {!unlocked && <Lock className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--ark-text-muted)' }} />}
                          <span className="truncate">{unlocked ? entry.title : `${entry.title}（待解锁）`}</span>
                        </h2>

                        <p className="mt-0.5 truncate text-xs" style={{ color: 'var(--ark-accent-ice)' }}>
                          {unlocked
                            ? entry.subtitle
                            : entry.unlockSourceHint ?? `关联章节 ${entry.relatedChapterId} · 推进剧情或探索解锁`}
                        </p>
                      </div>
                    </div>

                    <p className="mt-3 line-clamp-3 text-xs leading-relaxed" style={{ color: 'var(--ark-text-secondary)' }}>
                      {unlocked
                        ? entry.summary
                        : '该条目已纳入方舟档案索引。正式内容将在对应章节剧情、线索发现或场景热点触发后自动解锁。'}
                    </p>
                  </div>

                  <div
                    className="mt-4 flex items-center justify-between pt-3 text-[11px] font-mono-tabular"
                    style={{ borderTop: '1px solid var(--ark-border-hairline)', color: 'var(--ark-text-muted)' }}
                  >
                    <span>
                      {entry.canonSource === 'original_supplement' ? '游戏原创补充设定' : '原著核对设定'}
                    </span>
                    <span className="inline-flex items-center gap-1" style={{ color: 'var(--ark-accent-ice)' }}>
                      <Eye className="h-3 w-3" />
                      全息检视
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <HoloArchiveViewer
        entry={inspecting}
        unlocked={inspecting ? unlockedSet.has(inspecting.archiveId) : false}
        engine={engine}
        onClose={handleCloseViewer}
      />
    </div>
  );
}
