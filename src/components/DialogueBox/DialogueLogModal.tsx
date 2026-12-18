import type { DialogueHistoryEntry, StoryNodeType } from '../../game/story/StoryTypes';
import { formatChapterNumber, formatTimestamp } from '../../utils/formatters';
import { HoloModal } from '../Hologram/HoloModal';

interface DialogueLogModalProps {
  open: boolean;
  entries: DialogueHistoryEntry[];
  onClose: () => void;
}

const NODE_TYPE_LABELS: Record<StoryNodeType, string> = {
  narration: '旁白',
  dialogue: '对话',
  choice: '抉择',
  event: '事件',
  sceneTransition: '转场',
  chapterEnd: '章末',
};

/**
 * 严格只读的剧情对话回看窗口：
 * 按发生顺序完整展示序号、章节、旁白/对话区分、说话人ID与完整文本，不允许修改任何剧情状态。
 */
export function DialogueLogModal({ open, entries, onClose }: DialogueLogModalProps) {
  return (
    <HoloModal
      open={open}
      title="对话回看"
      subtitle={`DIALOGUE LOG · 只读记录 · 共 ${entries.length} 条`}
      status="normal"
      statusLabel="按时间序完整留存"
      onClose={onClose}
      maxWidthClass="max-w-2xl"
    >
      {entries.length === 0 ? (
        <p className="py-10 text-center text-xs" style={{ color: 'var(--ark-text-muted)' }}>
          当前尚无对话历史记录。
        </p>
      ) : (
        <div className="divide-y" style={{ borderColor: 'var(--ark-border-hairline)' }}>
          {entries.map((entry) => {
            const isNarration = entry.speakerId === null || entry.nodeType === 'narration';
            return (
              <div
                key={`${entry.sequence}-${entry.nodeId}-${entry.timestamp}`}
                className="py-3.5"
                style={{ borderColor: 'var(--ark-border-hairline)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular">
                  <div className="flex items-center gap-2">
                    <span style={{ color: 'var(--ark-text-muted)' }}>
                      #{String(entry.sequence).padStart(3, '0')}
                    </span>
                    <span style={{ color: 'var(--ark-text-secondary)' }}>
                      [{NODE_TYPE_LABELS[entry.nodeType] ?? '记录'}]
                    </span>
                    <span
                      className="font-semibold"
                      style={{ color: isNarration ? 'var(--ark-text-secondary)' : 'var(--ark-accent-ice)' }}
                    >
                      {entry.speakerName}
                    </span>
                    {entry.speakerId && (
                      <span className="text-[11px]" style={{ color: 'var(--ark-text-muted)' }}>
                        {entry.speakerId}
                      </span>
                    )}
                  </div>
                  <span style={{ color: 'var(--ark-text-muted)' }}>
                    {formatChapterNumber(entry.chapterNumber)} · {entry.nodeId} · {formatTimestamp(entry.timestamp)}
                  </span>
                </div>
                <p
                  className="mt-1.5 text-sm leading-relaxed"
                  style={{ color: isNarration ? 'var(--ark-text-secondary)' : 'var(--ark-text-primary)' }}
                >
                  {entry.text}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </HoloModal>
  );
}
