import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Download, FolderOpen, ImageOff, Save, Trash2, Upload } from 'lucide-react';
import { GAME_CONFIG } from '../../game/core/GameConfig';
import type { GameEngine } from '../../game/core/GameEngine';
import type { GameStateSnapshot } from '../../game/core/GameState';
import type { SaveData } from '../../game/storage/StorageTypes';
import { formatPlayTime, formatTimestamp } from '../../utils/formatters';
import { StatusIndicator } from '../Hologram/StatusIndicator';

interface SaveLoadPanelProps {
  engine: GameEngine;
  state: GameStateSnapshot;
}

export function SaveLoadPanel({ engine, state }: SaveLoadPanelProps) {
  const [saves, setSaves] = useState<SaveData[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const refreshSaves = useCallback(async () => {
    const list = await engine.listSaves();
    setSaves(list);
  }, [engine]);

  useEffect(() => {
    void refreshSaves();
  }, [refreshSaves]);

  const handleSaveSlot = async (slotIndex: number) => {
    try {
      const record = await engine.createManualSave(slotIndex);
      void engine.audioManager.playUiCue('SFX_UI_CONFIRM');
      setFeedback(`已保存至槽位 0${slotIndex}（${record.chapterId} · ${record.currentNodeId || record.sceneId}）`);
      await refreshSaves();
    } catch (err) {
      setFeedback(err instanceof Error ? `保存失败：${err.message}` : '保存失败：请检查浏览器存储权限或剩余空间。');
    }
  };

  const handleAutoSave = async () => {
    try {
      const record = await engine.createAutoSave('手动触发自动存档', { bypassDedup: true });
      void engine.audioManager.playUiCue('SFX_UI_CONFIRM');
      setFeedback(`已刷新自动存档（${record.chapterId} · ${record.currentNodeId || record.sceneId}）`);
      await refreshSaves();
    } catch (err) {
      setFeedback(err instanceof Error ? `自动存档写入失败：${err.message}` : '自动存档写入失败：请检查浏览器存储状态。');
    }
  };

  const handleLoad = async (saveId: string) => {
    const ok = await engine.loadSave(saveId);
    if (ok) {
      void engine.audioManager.playUiCue('SFX_UI_CONFIRM');
    } else {
      setFeedback(engine.getSnapshot().saveError ?? '读取存档失败：未找到目标存档记录。');
    }
  };

  const handleDelete = async (saveId: string) => {
    await engine.deleteSave(saveId);
    void engine.audioManager.playUiCue('SFX_UI_BACK');
    setFeedback(`已删除存档 ${saveId}`);
    await refreshSaves();
  };

  const handleExport = async () => {
    const json = await engine.exportSavesJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `doomsday-ark-saves-${Date.now()}.json`;
    link.click();
    URL.revokeObjectURL(url);
    void engine.audioManager.playUiCue('SFX_UI_CONFIRM');
    setFeedback('已导出 JSON 存档备份文件。');
  };

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      const count = await engine.importSavesJson(content);
      void engine.audioManager.playUiCue('SFX_UI_CONFIRM');
      setFeedback(`备份导入完成，共恢复 ${count} 条存档记录。`);
      await refreshSaves();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : '导入失败：备份文件格式无效或已损坏。');
    } finally {
      event.target.value = '';
    }
  };

  const autoSave = saves.find((item) => item.saveId === 'SAVE_AUTO') ?? null;
  const manualSlots = Array.from({ length: GAME_CONFIG.maxManualSaveSlots }, (_, idx) => idx + 1);
  const autoSaveStatusMeta: Record<GameStateSnapshot['autoSaveStatus'], { kind: 'normal' | 'loading' | 'warning' | 'unavailable'; label: string }> = {
    idle: { kind: 'normal', label: '自动保存待机' },
    scheduled: { kind: 'loading', label: '计划自动保存中' },
    saving: { kind: 'loading', label: '正在安全写入队列' },
    saved: { kind: 'normal', label: '自动保存已落盘' },
    error: { kind: 'unavailable', label: '自动保存异常' },
  };
  const currentAutoStatus = autoSaveStatusMeta[state.autoSaveStatus];

  return (
    <div className="ark-fade-in mx-auto w-full max-w-[1280px] px-4 py-7 sm:px-6 lg:px-8">
      <div
        className="flex flex-col justify-between gap-4 pb-5 lg:flex-row lg:items-end"
        style={{ borderBottom: '1px solid var(--ark-border-hairline)' }}
      >
        <div>
          <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono-tabular">
            <span style={{ color: 'var(--ark-accent-ice)' }}>
              存储引擎：{state.diagnostics.storageBackend === 'indexeddb' ? 'IndexedDB' : '内存回退'}
            </span>
            <span aria-hidden="true" style={{ color: 'var(--ark-text-muted)' }}>
              ·
            </span>
            <span style={{ color: 'var(--ark-text-secondary)' }}>Schema v{GAME_CONFIG.saveSchemaVersion}</span>
            <span aria-hidden="true" style={{ color: 'var(--ark-text-muted)' }}>
              ·
            </span>
            <StatusIndicator status={currentAutoStatus.kind} label={currentAutoStatus.label} compact />
            {state.saveQueuePending > 0 && (
              <span style={{ color: 'var(--ark-accent-ice)' }}>写入队列：{state.saveQueuePending}</span>
            )}
          </div>
          <h1 className="mt-1.5 font-semibold" style={{ fontSize: 'var(--ark-text-h1)', color: 'var(--ark-text-primary)' }}>
            存档管理
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void handleAutoSave()} className="ark-btn ark-btn-primary whitespace-nowrap shrink-0">
            <Save className="h-3.5 w-3.5" style={{ color: 'var(--ark-accent-ice)' }} />
            写入自动存档
          </button>
          <button type="button" onClick={() => void handleExport()} className="ark-btn ark-btn-secondary whitespace-nowrap shrink-0">
            <Download className="h-3.5 w-3.5" />
            导出备份
          </button>
          <button type="button" onClick={() => fileInputRef.current?.click()} className="ark-btn ark-btn-secondary whitespace-nowrap shrink-0">
            <Upload className="h-3.5 w-3.5" />
            导入备份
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
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={(e) => void handleImportFile(e)}
            className="hidden"
          />
        </div>
      </div>

      {(feedback || state.saveError || state.lastAutoSaveError) && (
        <div
          className="mt-4 px-4 py-2.5 text-xs"
          style={{
            backgroundColor: state.saveError || state.lastAutoSaveError ? 'rgba(42, 16, 20, 0.92)' : 'var(--ark-accent-ice-subtle)',
            border: `1px solid ${state.saveError || state.lastAutoSaveError ? 'var(--ark-danger)' : 'var(--ark-border-accent)'}`,
            color: 'var(--ark-text-primary)',
          }}
        >
          {state.saveError ?? state.lastAutoSaveError ?? feedback}
        </div>
      )}

      {/* 自动存档槽位（含 16:9 截图预留位与第07阶段队列状态） */}
      <section className="ark-panel mt-6 grid grid-cols-1 gap-5 p-5 md:grid-cols-12">
        <div
          className="flex aspect-video flex-col items-center justify-center p-4 text-center md:col-span-4"
          style={{
            backgroundColor: 'var(--ark-bg-obsidian)',
            border: '1px solid var(--ark-border-hairline)',
          }}
        >
          <ImageOff className="h-4 w-4" style={{ color: 'var(--ark-text-muted)' }} />
          <span className="mt-2 text-[11px] font-mono-tabular" style={{ color: 'var(--ark-accent-ice)' }}>
            {autoSave ? autoSave.sceneId : 'AUTO CAPTURE SLOT'}
          </span>
          <span className="mt-1 text-[10px]" style={{ color: 'var(--ark-text-muted)' }}>
            存档截图预留位置
          </span>
        </div>

        <div className="flex flex-col justify-between md:col-span-8">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular">
              <span style={{ color: 'var(--ark-accent-ice)' }}>AUTO SAVE · SAVE_AUTO</span>
              <div className="flex flex-wrap items-center gap-3">
                {state.lastAutoSaveReason && (
                  <span className="text-[11px]" style={{ color: 'var(--ark-text-muted)' }}>
                    最近触发：{state.lastAutoSaveReason}
                    {state.lastAutoSaveAt ? ` (${formatTimestamp(state.lastAutoSaveAt)})` : ''}
                  </span>
                )}
                <StatusIndicator
                  status={autoSave ? 'normal' : 'missing'}
                  label={autoSave ? '已存档' : '空白槽位'}
                  compact
                />
              </div>
            </div>
            <h2 className="mt-2 text-base font-semibold" style={{ color: 'var(--ark-text-primary)' }}>
              {autoSave ? autoSave.label : '自动存档槽位（空）'}
            </h2>
            {autoSave ? (
              <dl className="mt-3 grid grid-cols-1 gap-2 text-xs font-mono-tabular sm:grid-cols-3" style={{ color: 'var(--ark-text-secondary)' }}>
                <div>
                  <dt style={{ color: 'var(--ark-text-muted)' }}>所属章节</dt>
                  <dd className="mt-0.5">{autoSave.chapterId}</dd>
                </div>
                <div>
                  <dt style={{ color: 'var(--ark-text-muted)' }}>当前场景</dt>
                  <dd className="mt-0.5 truncate">{autoSave.sceneId}</dd>
                </div>
                <div>
                  <dt style={{ color: 'var(--ark-text-muted)' }}>存档时间</dt>
                  <dd className="mt-0.5">{formatTimestamp(autoSave.saveTimestamp)}</dd>
                </div>
              </dl>
            ) : (
              <p className="mt-2 text-xs" style={{ color: 'var(--ark-text-secondary)' }}>
                尚未写入自动存档，关键节点/选择/探索发现将自动写入，或点击上方“写入自动存档”。
              </p>
            )}
          </div>

          {autoSave && (
            <div className="mt-4 flex flex-wrap items-center gap-2 pt-3" style={{ borderTop: '1px solid var(--ark-border-hairline)' }}>
              <button type="button" onClick={() => void handleLoad(autoSave.saveId)} className="ark-btn ark-btn-primary min-h-[36px] whitespace-nowrap shrink-0">
                <FolderOpen className="h-3.5 w-3.5" />
                读取存档
              </button>
              <button type="button" onClick={() => void handleDelete(autoSave.saveId)} className="ark-btn ark-btn-danger min-h-[36px] whitespace-nowrap shrink-0">
                <Trash2 className="h-3.5 w-3.5" />
                删除
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 手动存档槽位（每项含 16:9 截图预留位） */}
      <section className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {manualSlots.map((slotIndex) => {
          const saveId = `SAVE_MANUAL_${slotIndex}`;
          const record = saves.find((item) => item.saveId === saveId) ?? null;

          return (
            <article key={saveId} className="ark-panel flex flex-col justify-between overflow-hidden">
              {/* 存档截图预留位置 */}
              <div
                className="flex aspect-video w-full flex-col items-center justify-center px-4 text-center"
                style={{
                  backgroundColor: 'var(--ark-bg-obsidian)',
                  borderBottom: '1px solid var(--ark-border-hairline)',
                }}
              >
                <span className="text-[11px] font-mono-tabular" style={{ color: record ? 'var(--ark-accent-ice)' : 'var(--ark-text-muted)' }}>
                  {record ? `${record.chapterId} · ${record.sceneId}` : `SLOT 0${slotIndex} · EMPTY`}
                </span>
                <span className="mt-1 text-[10px]" style={{ color: 'var(--ark-text-muted)' }}>
                  {record ? '存档截图预留位置（后续接入画面捕获）' : '空白槽位 · 等待保存'}
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <div className="flex items-center justify-between text-[11px] font-mono-tabular" style={{ color: 'var(--ark-text-muted)' }}>
                    <span>手动槽位 0{slotIndex}</span>
                    <span>{record ? record.gameVersion : '--'}</span>
                  </div>
                  <h3 className="mt-1.5 text-sm font-semibold" style={{ color: 'var(--ark-text-primary)' }}>
                    {record ? record.label : '未使用的存档槽位'}
                  </h3>
                  {record ? (
                    <div className="mt-2 space-y-1 text-[11px] font-mono-tabular" style={{ color: 'var(--ark-text-secondary)' }}>
                      <p>场景：{record.sceneId}</p>
                      <p>
                        探索：{record.exploredHotspots.length} 热点 · {record.discoveredClues?.length ?? 0} 线索 ·{' '}
                        {record.unlockedArchives.length} 档案
                      </p>
                      <p>时长：{formatPlayTime(record.playTime)}</p>
                      <p>时间：{formatTimestamp(record.saveTimestamp)}</p>
                    </div>
                  ) : (
                    <p className="mt-2 text-xs" style={{ color: 'var(--ark-text-muted)' }}>
                      点击下方“保存”将当前章节、场景与探索状态写入 IndexedDB。
                    </p>
                  )}
                </div>

                <div
                  className="mt-4 flex items-center gap-2 pt-3"
                  style={{ borderTop: '1px solid var(--ark-border-hairline)' }}
                >
                  <button
                    type="button"
                    onClick={() => void handleSaveSlot(slotIndex)}
                    className="ark-btn ark-btn-secondary min-h-[36px] flex-1 px-2 text-xs"
                  >
                    <Save className="h-3.5 w-3.5" />
                    保存
                  </button>
                  <button
                    type="button"
                    disabled={!record}
                    onClick={() => record && void handleLoad(record.saveId)}
                    className="ark-btn ark-btn-primary min-h-[36px] flex-1 px-2 text-xs"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    读取
                  </button>
                  {record && (
                    <button
                      type="button"
                      onClick={() => void handleDelete(record.saveId)}
                      aria-label={`删除槽位 ${slotIndex}`}
                      className="ark-btn ark-btn-danger min-h-[36px] px-2.5"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
