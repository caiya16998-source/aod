import type { GameSettings } from '../storage/StorageTypes';

export const GAME_CONFIG = {
  gameTitle: '末日方舟',
  englishTitle: 'ARK OF DOOM',
  partLabel: '第一部',
  gameVersion: '0.5.0-stage05',
  stageLabel: '第05阶段 · 人物立绘、表情与电影化演出系统',
  saveSchemaVersion: 2,
  indexedDbName: 'doomsday_ark_part1_db',
  indexedDbVersion: 1,
  settingsStorageKey: 'doomsday_ark_settings_v1',
  totalChapters: 9,
  maxManualSaveSlots: 6,
  targetAspectRatio: 16 / 9,
  canonProtectionRules: [
    '完整保留小说九章原著剧情、人物关系、叙事顺序与关键事件',
    '严格区分陆恒（CH_LUHENG）与陆默（CH_LUMO）角色ID与立绘资产',
    '第六章保留陆默第一人称观察视角（POV）',
    '第七章保留陆恒决策方向、陆默神经驾驶、念舟统筹全船与乘员分工',
    '第八章保留陆浩探索方舟、博物馆与发现恐龙人冷冻舱流程',
    '第九章保留旺旺苏醒、解冻、翻译交流、命名与建立伙伴关系流程',
    '第一部以方舟子舰于太平洋升空、飞向黑色十字架母舰作结',
  ] as const,
} as const;

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  masterVolume: 0.8,
  bgmVolume: 0.7,
  ambientVolume: 0.65,
  sfxVolume: 0.85,
  graphicsQuality: 'high',
  displayMode: 'cinematic_16_9',
  textSpeed: 36,
  autoPlayDelayMs: 2600,
  reducedMotion: false,
  showHotspotHints: true,
};
