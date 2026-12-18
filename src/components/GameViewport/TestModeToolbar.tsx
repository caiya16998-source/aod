import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Eye,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';
import {
  CHARACTER_TEST_IDS,
  CHARACTER_TEST_SUITES,
  type CharacterTestId,
} from '../../data/characters/characterTest';
import {
  INTERACTION_TEST_IDS,
  INTERACTION_TEST_SUITES,
  type InteractionTestId,
} from '../../data/interaction/interactionTest';
import { SCENE_TEST_IDS, type SceneTestId } from '../../data/scenes/sceneTest';
import {
  SYSTEM_TEST_IDS,
  SYSTEM_TEST_SUITES,
  type SystemTestId,
} from '../../data/system/systemTest';
import type { GameEngine } from '../../game/core/GameEngine';
import type { GameStateSnapshot } from '../../game/core/GameState';

interface TestModeToolbarProps {
  engine: GameEngine;
  state: GameStateSnapshot;
}

const SCENE_TEST_SHORT_LABELS: Record<SceneTestId, string> = {
  SCENE_TEST_01: '01 基础空间',
  SCENE_TEST_02: '02 电影镜头',
  SCENE_TEST_03: '03 热点交互',
  SCENE_TEST_04: '04 第一人称',
  SCENE_TEST_05: '05 剧情联动',
};

export function TestModeToolbar({ engine, state }: TestModeToolbarProps) {
  if (state.isSystemTestMode) {
    return (
      <div
        className="flex flex-col gap-1.5 p-2.5 text-[11px]"
        style={{
          backgroundColor: 'rgba(8, 14, 24, 0.94)',
          border: '1px solid var(--ark-border-accent)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular">
          <span style={{ color: 'var(--ark-accent-ice)' }}>
            SYSTEM_TEST · 存档:{state.autoSaveStatus} (队列:{state.saveQueuePending}) · BGM:{state.audio.bgmState}
          </span>
          <button
            type="button"
            onClick={() => void engine.exitSystemTest()}
            className="ark-btn ark-btn-ghost min-h-[26px] px-2 py-0.5 text-[11px] whitespace-nowrap shrink-0"
          >
            退出系统测试
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {SYSTEM_TEST_IDS.map((id: SystemTestId) => {
            const active = state.activeSystemTestId === id;
            const suite = SYSTEM_TEST_SUITES[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => void engine.enterSystemTest(id)}
                className="min-h-[26px] px-2 py-0.5 text-[11px] font-mono-tabular transition-colors"
                style={{
                  backgroundColor: active ? 'var(--ark-accent-ice-subtle)' : 'transparent',
                  border: `1px solid ${active ? 'var(--ark-border-accent)' : 'var(--ark-border-hairline)'}`,
                  color: active ? 'var(--ark-text-primary)' : 'var(--ark-text-secondary)',
                }}
              >
                {suite.shortLabel}
              </button>
            );
          })}
        </div>

        <div
          className="grid grid-cols-1 gap-1 px-2 py-1.5 text-[10px] font-mono-tabular sm:grid-cols-2"
          style={{
            backgroundColor: 'rgba(4, 8, 14, 0.72)',
            border: '1px solid var(--ark-border-hairline)',
            color: 'var(--ark-text-secondary)',
          }}
        >
          <div>BGM：{state.audio.currentBgmId ?? '无'} · 境：{state.audio.currentAmbientId ?? '无'}</div>
          <div>
            语音：{state.audio.voiceState.characterId ?? '待机'} · SFX：{state.audio.activeSfxIds.length} ·{' '}
            {state.audio.autoplayBlocked ? '等待解锁' : '音频在线'}
          </div>
          <div>
            缓存：{state.audio.cacheStats.cachedAssetCount} · 命中：{state.audio.cacheStats.cacheHits} · 缺失：
            {state.audio.cacheStats.missingCount}
          </div>
          <div>
            保存：{state.lastAutoSaveReason ?? '无'} · {state.lastAutoSaveError ?? '无错误'}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <button
            type="button"
            onClick={() => void engine.unlockAudio()}
            className="ark-btn ark-btn-secondary min-h-[26px] px-2 py-0.5 text-[11px] whitespace-nowrap shrink-0"
          >
            解锁音频
          </button>
          <button
            type="button"
            onClick={() => engine.updateSettings({ muted: !state.settings.muted })}
            className="ark-btn ark-btn-secondary min-h-[26px] px-2 py-0.5 text-[11px] whitespace-nowrap shrink-0"
          >
            {state.settings.muted ? '取消静音' : '全局静音'}
          </button>
          <button
            type="button"
            onClick={() => void engine.audioManager.playSfx('SYSTEM_TEST_SFX_PING')}
            className="ark-btn ark-btn-secondary min-h-[26px] px-2 py-0.5 text-[11px] whitespace-nowrap shrink-0"
          >
            触发测试 SFX
          </button>
          <button
            type="button"
            onClick={() =>
              void engine.audioManager.playVoice({
                voiceId: 'VOICE_LUHENG_SAMPLE',
                characterId: 'CH_LUHENG',
                nodeId: 'SYSTEM_TEST_NODE_10',
              })
            }
            className="ark-btn ark-btn-secondary min-h-[26px] px-2 py-0.5 text-[11px] whitespace-nowrap shrink-0"
          >
            陆恒语音接口
          </button>
          <button
            type="button"
            onClick={() =>
              void engine.audioManager.playVoice({
                voiceId: 'VOICE_LUMO_SAMPLE',
                characterId: 'CH_LUMO',
                nodeId: 'SYSTEM_TEST_NODE_10',
              })
            }
            className="ark-btn ark-btn-secondary min-h-[26px] px-2 py-0.5 text-[11px] whitespace-nowrap shrink-0"
          >
            陆默语音接口
          </button>
          <button
            type="button"
            onClick={() => engine.navigateTo('save-load')}
            className="ark-btn ark-btn-secondary min-h-[26px] px-2 py-0.5 text-[11px] whitespace-nowrap shrink-0"
          >
            打开存档面板
          </button>
        </div>
      </div>
    );
  }

  if (state.isInteractionTestMode) {
    return (
      <div
        className="flex flex-col gap-1.5 p-2.5 text-[11px]"
        style={{
          backgroundColor: 'rgba(8, 14, 24, 0.94)',
          border: '1px solid var(--ark-border-accent)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular">
          <span style={{ color: 'var(--ark-accent-ice)' }}>
            INTERACTION_TEST · 热点 {state.evaluatedHotspots.length} / 线索 {state.discoveredClues.length}{' '}
            (未读 {state.unreadClueCount}) / 档案 {state.unlockedArchives.length} (未读{' '}
            {state.unreadArchiveCount})
          </span>
          <button
            type="button"
            onClick={() => void engine.exitInteractionTest()}
            className="ark-btn ark-btn-ghost min-h-[26px] px-2 py-0.5 text-[11px]"
          >
            退出交互测试
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {INTERACTION_TEST_IDS.map((id: InteractionTestId) => {
            const active = state.activeInteractionTestId === id;
            const suite = INTERACTION_TEST_SUITES[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => void engine.enterInteractionTest(id)}
                className="min-h-[28px] px-2 py-0.5 text-[11px] font-mono-tabular transition-colors"
                style={{
                  backgroundColor: active ? 'var(--ark-accent-ice-subtle)' : 'transparent',
                  border: `1px solid ${active ? 'var(--ark-border-accent)' : 'var(--ark-border-hairline)'}`,
                  color: active ? 'var(--ark-text-primary)' : 'var(--ark-text-secondary)',
                }}
              >
                {suite.shortLabel}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <button
            type="button"
            onClick={() => engine.openArchive('clue')}
            className="ark-btn ark-btn-secondary min-h-[26px] px-2 py-0.5 text-[11px]"
          >
            打开档案与线索库
          </button>
          {state.activeInteractionTestId === 'INTERACTION_TEST_03' && (
            <button
              type="button"
              onClick={() => engine.triggerHotspot('INTERACTION_TEST_03_HS_OBSERVE')}
              className="ark-btn ark-btn-secondary min-h-[26px] px-2 py-0.5 text-[11px]"
            >
              触发观察模式
            </button>
          )}
          {state.activeInteractionTestId === 'INTERACTION_TEST_06' && (
            <button
              type="button"
              onClick={() => engine.triggerHotspot('INTERACTION_TEST_06_HS_ARCHIVE_SRC')}
              className="ark-btn ark-btn-secondary min-h-[26px] px-2 py-0.5 text-[11px]"
            >
              二次验证多源幂等
            </button>
          )}
        </div>
      </div>
    );
  }

  if (state.isCharacterTestMode) {
    return (
      <div
        className="flex flex-col gap-1.5 p-2 text-[11px]"
        style={{
          backgroundColor: 'rgba(8, 14, 24, 0.92)',
          border: '1px solid var(--ark-border-accent)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular">
          <span style={{ color: 'var(--ark-accent-ice)' }}>
            CHARACTER_TEST · 人物立绘与演出校验（在场 {state.activePortraits.length} / Renderer:{' '}
            {state.diagnostics.rendererCreationCount}）
          </span>
          <button
            type="button"
            onClick={() => void engine.exitCharacterTest()}
            className="ark-btn ark-btn-ghost min-h-[24px] px-2 py-0.5 text-[11px]"
          >
            退出测试
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {CHARACTER_TEST_IDS.map((id: CharacterTestId) => {
            const active = state.activeCharacterTestId === id;
            const suite = CHARACTER_TEST_SUITES[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => void engine.enterCharacterTest(id)}
                className="min-h-[26px] px-2 py-0.5 text-[11px] font-mono-tabular transition-colors"
                style={{
                  backgroundColor: active ? 'var(--ark-accent-ice-subtle)' : 'transparent',
                  border: `1px solid ${active ? 'var(--ark-border-accent)' : 'var(--ark-border-hairline)'}`,
                  color: active ? 'var(--ark-text-primary)' : 'var(--ark-text-secondary)',
                }}
              >
                {suite.shortLabel}
              </button>
            );
          })}
        </div>

        {state.activeCharacterTestId === 'CHARACTER_TEST_01' && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={() =>
                void engine.runCharacterPresentation({
                  action: 'change_expression',
                  characterId: 'CH_LUHENG',
                  expression: 'serious',
                })
              }
              className="ark-btn ark-btn-secondary min-h-[26px] px-2 py-0.5 text-[11px]"
            >
              切换严肃
            </button>
            <button
              type="button"
              onClick={() =>
                void engine.runCharacterPresentation({
                  action: 'change_expression',
                  characterId: 'CH_LUHENG',
                  expression: 'thoughtful',
                })
              }
              className="ark-btn ark-btn-secondary min-h-[26px] px-2 py-0.5 text-[11px]"
            >
              切换沉思
            </button>
            <button
              type="button"
              onClick={() =>
                void engine.runCharacterPresentation({
                  action: 'hide',
                  characterId: 'CH_LUHENG',
                  durationMs: 180,
                })
              }
              className="ark-btn ark-btn-secondary min-h-[26px] px-2 py-0.5 text-[11px]"
            >
              隐藏陆恒
            </button>
            <button
              type="button"
              onClick={() =>
                void engine.runCharacterPresentation({
                  action: 'show',
                  characterId: 'CH_LUHENG',
                  expression: 'calm',
                  position: 'center',
                })
              }
              className="ark-btn ark-btn-secondary min-h-[26px] px-2 py-0.5 text-[11px]"
            >
              重新显示
            </button>
          </div>
        )}

        {state.activeCharacterTestId === 'CHARACTER_TEST_02' && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={() =>
                void engine.runCharacterPresentation({
                  action: 'set_layer',
                  characterId: 'CH_LUHENG',
                  layer: 6,
                })
              }
              className="ark-btn ark-btn-secondary min-h-[26px] px-2 py-0.5 text-[11px]"
            >
              提升陆恒层级(L6)
            </button>
            <button
              type="button"
              onClick={() =>
                void engine.runCharacterPresentation({
                  action: 'focus',
                  characterId: 'CH_NIANZHOU',
                  dimOthers: true,
                })
              }
              className="ark-btn ark-btn-secondary min-h-[26px] px-2 py-0.5 text-[11px]"
            >
              聚焦念舟
            </button>
            <button
              type="button"
              onClick={() =>
                void engine.runCharacterPresentation({
                  action: 'hide',
                  characterId: 'CH_LUHAO',
                  durationMs: 180,
                })
              }
              className="ark-btn ark-btn-secondary min-h-[26px] px-2 py-0.5 text-[11px]"
            >
              隐藏陆浩(不影响他人)
            </button>
          </div>
        )}

        {state.activeCharacterTestId === 'CHARACTER_TEST_03' && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={() =>
                void engine.runCharacterPresentation({
                  action: 'move_to',
                  characterId: 'CH_LUHENG',
                  position: 'custom',
                  customCoords: { xPercent: 34 },
                  durationMs: 360,
                })
              }
              className="ark-btn ark-btn-secondary min-h-[26px] px-2 py-0.5 text-[11px]"
            >
              平滑移至34%
            </button>
            <button
              type="button"
              onClick={() =>
                void engine.runCharacterPresentation({
                  action: 'exit_right',
                  characterId: 'CH_NIANZHOU',
                  durationMs: 360,
                })
              }
              className="ark-btn ark-btn-secondary min-h-[26px] px-2 py-0.5 text-[11px]"
            >
              念舟右退场
            </button>
            <button
              type="button"
              onClick={() =>
                void engine.runCharacterPresentation({
                  action: 'enter_center',
                  characterId: 'CH_LUHAO',
                  expression: 'excited',
                  durationMs: 360,
                })
              }
              className="ark-btn ark-btn-secondary min-h-[26px] px-2 py-0.5 text-[11px]"
            >
              陆浩中央入场
            </button>
          </div>
        )}

        {state.activeCharacterTestId === 'CHARACTER_TEST_04' && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={() =>
                void engine.runCharacterPresentation({
                  action: 'change_expression',
                  characterId: 'CH_LUMO',
                  expression: 'angry',
                })
              }
              className="ark-btn ark-btn-secondary min-h-[26px] px-2 py-0.5 text-[11px]"
            >
              测试缺失表情(angry→回退neutral)
            </button>
            <button
              type="button"
              onClick={() =>
                void engine.runCharacterPresentation({
                  action: 'change_expression',
                  characterId: 'CH_LUMO',
                  expression: 'focused',
                })
              }
              className="ark-btn ark-btn-secondary min-h-[26px] px-2 py-0.5 text-[11px]"
            >
              切换合法表情(focused)
            </button>
          </div>
        )}

        {state.activeCharacterTestId === 'CHARACTER_TEST_06' && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={() =>
                void engine.runCharacterPresentation({
                  action: 'change_pose',
                  characterId: 'CH_LUYU',
                  poseId: 'age_10',
                  scale: 0.88,
                })
              }
              className="ark-btn ark-btn-secondary min-h-[26px] px-2 py-0.5 text-[11px]"
            >
              陆羽切至十岁(age_10)
            </button>
            <button
              type="button"
              onClick={() =>
                void engine.runCharacterPresentation({
                  action: 'change_pose',
                  characterId: 'CH_LUYU',
                  poseId: 'age_5',
                  scale: 0.74,
                })
              }
              className="ark-btn ark-btn-secondary min-h-[26px] px-2 py-0.5 text-[11px]"
            >
              陆羽切回五岁(age_5)
            </button>
            <button
              type="button"
              onClick={() =>
                void engine.runCharacterPresentation({
                  action: 'show',
                  characterId: 'CH_LUMO',
                  expression: 'calm',
                  position: 'left',
                })
              }
              className="ark-btn ark-btn-secondary min-h-[26px] px-2 py-0.5 text-[11px]"
            >
              测试POV保护(拦截陆默自身立绘)
            </button>
            <button
              type="button"
              onClick={() =>
                void engine.runCharacterPresentation({
                  action: 'show',
                  characterId: 'CH_LUMO',
                  expression: 'calm',
                  position: 'custom',
                  customCoords: { xPercent: 32 },
                  allowDuringFirstPersonPov: true,
                })
              }
              className="ark-btn ark-btn-secondary min-h-[26px] px-2 py-0.5 text-[11px]"
            >
              陆恒/陆默独立同屏
            </button>
          </div>
        )}

        {state.activeCharacterTestId === 'CHARACTER_TEST_07' && (
          <div className="flex flex-wrap items-center gap-2 pt-0.5 font-mono-tabular" style={{ color: 'var(--ark-text-secondary)' }}>
            <button
              type="button"
              onClick={() => engine.characterManager.clearUnusedAssetCache()}
              className="ark-btn ark-btn-secondary min-h-[26px] px-2 py-0.5 text-[11px]"
            >
              <RefreshCw className="h-3 w-3" />
              清理未使用立绘缓存
            </button>
            <span>
              缓存:{state.diagnostics.portraitCacheStats.cachedAssetCount} / 命中:
              {state.diagnostics.portraitCacheStats.cacheHits}
            </span>
          </div>
        )}
      </div>
    );
  }

  if (state.isSceneTestMode) {
    return (
      <div
        className="flex flex-col gap-1.5 p-2 text-[11px]"
        style={{
          backgroundColor: 'rgba(8, 14, 24, 0.9)',
          border: '1px solid var(--ark-border-accent)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular">
          <span style={{ color: 'var(--ark-accent-ice)' }}>
            SCENE_TEST · 独立空间场景与镜头验证（视口实例: {state.diagnostics.rendererCreationCount}）
          </span>
          <button
            type="button"
            onClick={() => void engine.exitSceneTest()}
            className="ark-btn ark-btn-ghost min-h-[24px] px-2 py-0.5 text-[11px]"
          >
            退出测试
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {SCENE_TEST_IDS.map((id) => {
            const active = state.activeSceneTestId === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => void engine.enterSceneTest(id)}
                className="min-h-[26px] px-2 py-0.5 text-[11px] font-mono-tabular transition-colors"
                style={{
                  backgroundColor: active ? 'var(--ark-accent-ice-subtle)' : 'transparent',
                  border: `1px solid ${active ? 'var(--ark-border-accent)' : 'var(--ark-border-hairline)'}`,
                  color: active ? 'var(--ark-text-primary)' : 'var(--ark-text-secondary)',
                }}
              >
                {SCENE_TEST_SHORT_LABELS[id]}
              </button>
            );
          })}
        </div>

        {state.activeSceneTestId === 'SCENE_TEST_01' && (
          <div className="flex flex-wrap items-center gap-2 pt-0.5 font-mono-tabular" style={{ color: 'var(--ark-text-secondary)' }}>
            <button
              type="button"
              onClick={() => void engine.unloadAndReloadCurrentScene()}
              className="ark-btn ark-btn-secondary min-h-[26px] px-2 py-0.5 text-[11px]"
            >
              <RefreshCw className="h-3 w-3" />
              卸载并重新进入场景
            </button>
            <span>已释放次数: {state.diagnostics.disposedSceneCount}</span>
          </div>
        )}

        {state.activeSceneTestId === 'SCENE_TEST_03' && (
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => engine.toggleHotspotEnabledForTest('SCENE_TEST_03_HS_TOGGLEABLE')}
              className="ark-btn ark-btn-secondary min-h-[26px] px-2 py-0.5 text-[11px]"
            >
              <SlidersHorizontal className="h-3 w-3" />
              切换“可启停测试面板”启用/禁用
            </button>
          </div>
        )}

        {state.firstPersonCamera.active && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5 font-mono-tabular">
            <span className="inline-flex items-center gap-1" style={{ color: 'var(--ark-accent-ice)' }}>
              <Eye className="h-3 w-3" />
              POV ({Math.round(state.firstPersonCamera.yawDeg)}°, {Math.round(state.firstPersonCamera.pitchDeg)}°)
            </span>
            <button
              type="button"
              onClick={() => engine.adjustFirstPersonLook(-18, 0)}
              aria-label="向左看"
              className="ark-btn ark-btn-secondary min-h-[26px] px-1.5 py-0.5"
            >
              <ArrowLeft className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => engine.adjustFirstPersonLook(18, 0)}
              aria-label="向右看"
              className="ark-btn ark-btn-secondary min-h-[26px] px-1.5 py-0.5"
            >
              <ArrowRight className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => engine.adjustFirstPersonLook(0, 12)}
              aria-label="抬头看"
              className="ark-btn ark-btn-secondary min-h-[26px] px-1.5 py-0.5"
            >
              <ArrowUp className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => engine.adjustFirstPersonLook(0, -12)}
              aria-label="低头看"
              className="ark-btn ark-btn-secondary min-h-[26px] px-1.5 py-0.5"
            >
              <ArrowDown className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => engine.setFirstPersonOrientation(0, -2)}
              className="ark-btn ark-btn-ghost min-h-[26px] px-2 py-0.5 text-[11px]"
            >
              回正
            </button>
          </div>
        )}
      </div>
    );
  }

  return null;
}
