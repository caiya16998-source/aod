import { ArrowLeft, Eye, Lock, Play } from 'lucide-react';
import type { GameEngine } from '../../game/core/GameEngine';
import type { GameStateSnapshot } from '../../game/core/GameState';
import type { ChapterProgressStatus } from '../../game/story/ChapterManager';
import { formatChapterNumber } from '../../utils/formatters';
import { StatusIndicator, type ArkStatusKind } from '../Hologram';

interface ChapterSelectProps {
  engine: GameEngine;
  state: GameStateSnapshot;
}

const PROGRESS_META: Record<ChapterProgressStatus, { label: string; kind: ArkStatusKind }> = {
  not_started: { label: '未开始', kind: 'normal' },
  in_progress: { label: '进行中', kind: 'loading' },
  completed: { label: '已完成', kind: 'normal' },
  locked: { label: '尚未解锁', kind: 'unavailable' },
};

const MOOD_GRADIENTS: Record<string, string> = {
  cold_clinical: 'linear-gradient(135deg, #0b1422 0%, #152336 60%, #09101a 100%)',
  warm_home: 'linear-gradient(135deg, #16141a 0%, #262023 55%, #0c1018 100%)',
  abyss_blue: 'linear-gradient(135deg, #040c18 0%, #0b2239 58%, #040810 100%)',
  hologram_sun: 'linear-gradient(135deg, #0c1821 0%, #1b2d38 58%, #091118 100%)',
  surgical_white: 'linear-gradient(135deg, #111926 0%, #1d293a 58%, #0b111b 100%)',
  pacific_sun: 'linear-gradient(135deg, #081829 0%, #12314a 58%, #06101c 100%)',
  starlight: 'linear-gradient(135deg, #04060d 0%, #111829 58%, #03050a 100%)',
};

export function ChapterSelect({ engine, state }: ChapterSelectProps) {
  const chapters = engine.chapterManager.listChapters();

  return (
    <div className="ark-fade-in mx-auto w-full max-w-[1280px] px-4 py-7 sm:px-6 lg:px-8">
      {/* 顶部栏 */}
      <div
        className="flex flex-col justify-between gap-4 pb-5 sm:flex-row sm:items-end"
        style={{ borderBottom: '1px solid var(--ark-border-hairline)' }}
      >
        <div>
          <div className="text-xs font-mono-tabular" style={{ color: 'var(--ark-accent-ice)' }}>
            第一部 · 章节索引 · 共 {chapters.length} 章
          </div>
          <h1 className="mt-1.5 font-semibold" style={{ fontSize: 'var(--ark-text-h1)', color: 'var(--ark-text-primary)' }}>
            章节选择
          </h1>
          <p className="mt-1 text-xs" style={{ color: 'var(--ark-text-secondary)' }}>
            严格遵循原著解锁顺序与叙事结构；未解锁章节保持锁定状态，同时提供工程入口预览供分镜检查。
          </p>
        </div>

        <button
          type="button"
          onClick={() => engine.navigateTo('main-menu')}
          className="ark-btn ark-btn-secondary self-start sm:self-auto"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          返回主菜单
        </button>
      </div>

      {/* 九章统一风格卡片网格 */}
      <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {chapters.map((chapter) => {
          const progress = engine.getChapterProgressStatus(chapter.chapterId);
          const progressMeta = PROGRESS_META[progress];
          const firstScene = engine.sceneManager.getScene(chapter.firstSceneId);
          const bgResource = firstScene
            ? engine.resourceManager.resolveOrPlaceholder(firstScene.backgroundAsset)
            : null;
          const moodGradient = MOOD_GRADIENTS[firstScene?.lightingMood ?? 'abyss_blue'];
          const isCurrent = chapter.chapterId === state.currentChapterId && progress === 'in_progress';
          const isLocked = progress === 'locked';

          return (
            <article
              key={chapter.chapterId}
              className="ark-panel flex flex-col justify-between overflow-hidden"
              style={{
                borderColor: isCurrent ? 'var(--ark-border-accent)' : 'var(--ark-border-hairline)',
              }}
            >
              {/* 16:9 场景预览区域 */}
              <div
                className="relative flex aspect-video w-full flex-col justify-between p-4 overflow-hidden"
                style={{
                  background: moodGradient,
                  borderBottom: '1px solid var(--ark-border-hairline)',
                }}
              >
                {firstScene?.imagePath && (
                  <div className="absolute inset-0 z-0 overflow-hidden">
                    <img
                      src={firstScene.imagePath}
                      alt={firstScene.sceneName}
                      className="h-full w-full object-cover opacity-80 transition-transform duration-500 hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#06090f] via-[#06090f]/50 to-transparent" />
                  </div>
                )}

                <div className="relative z-10 flex items-center justify-between gap-2 text-[11px] font-mono-tabular">
                  <span style={{ color: 'var(--ark-text-secondary)' }}>
                    {String(chapter.chapterNumber).padStart(2, '0')} · {chapter.chapterId}
                  </span>
                  <StatusIndicator status={progressMeta.kind} label={progressMeta.label} compact />
                </div>

                <div className="relative z-10 my-auto text-center">
                  <p className="text-[11px] font-mono-tabular" style={{ color: 'var(--ark-accent-ice)' }}>
                    {firstScene?.sceneId ?? chapter.firstSceneId}
                  </p>
                  <p className="mt-1 text-xs font-medium" style={{ color: 'var(--ark-text-primary)' }}>
                    {firstScene?.sceneName ?? '场景预览占位'}
                  </p>
                  <p className="mt-1 text-[10px] font-mono-tabular" style={{ color: 'var(--ark-text-muted)' }}>
                    {firstScene?.imagePath ? '正式高清场景图已载入' : '统一场景占位 · 正式美术待接入'}
                  </p>
                </div>

                <div className="relative z-10 flex items-center justify-between text-[10px] font-mono-tabular" style={{ color: 'var(--ark-text-muted)' }}>
                  <span>视角：{chapter.povCharacterId}</span>
                  <span>{chapter.povMode === 'first_person' ? '第一人称 POV' : `场景 ${chapter.sceneIds.length}`}</span>
                </div>
              </div>

              {/* 章节信息正文 */}
              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <div className="text-[11px] font-mono-tabular" style={{ color: 'var(--ark-text-muted)' }}>
                    {formatChapterNumber(chapter.chapterNumber)}
                  </div>
                  <h2 className="mt-0.5 text-base font-semibold" style={{ color: 'var(--ark-text-primary)' }}>
                    《{chapter.title}》
                  </h2>
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed" style={{ color: 'var(--ark-text-secondary)' }}>
                    {chapter.description}
                  </p>
                </div>

                <div
                  className="mt-4 flex items-center justify-between gap-2 pt-3"
                  style={{ borderTop: '1px solid var(--ark-border-hairline)' }}
                >
                  {isLocked ? (
                    <>
                      <span
                        className="inline-flex items-center gap-1.5 text-[11px]"
                        style={{ color: 'var(--ark-text-muted)' }}
                      >
                        <Lock className="h-3 w-3" />
                        需先完成上一章
                      </span>
                      <button
                        type="button"
                        onClick={() => void engine.enterChapter(chapter.chapterId, true)}
                        className="ark-btn ark-btn-secondary min-h-[34px] px-3 py-1 text-xs"
                      >
                        <Eye className="h-3.5 w-3.5" style={{ color: 'var(--ark-accent-ice)' }} />
                        入口预览
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="text-[11px] font-mono-tabular" style={{ color: 'var(--ark-text-muted)' }}>
                        人物 {chapter.characterIds.length} · 档案 {chapter.archiveIds.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => void engine.enterChapter(chapter.chapterId, true)}
                        className="ark-btn ark-btn-primary min-h-[34px] px-3.5 py-1 text-xs"
                      >
                        <Play className="h-3.5 w-3.5" style={{ color: 'var(--ark-accent-ice)' }} />
                        进入章节
                      </button>
                    </>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
