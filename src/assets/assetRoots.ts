/**
 * 工程资源目录逻辑映射表。
 * 正式素材按类别分置在 src/assets/* 与 public/assets/*，统一经由 ResourceManager 按 ID 检索。
 */
export const ASSET_ROOTS = {
  backgrounds: 'src/assets/backgrounds',
  scenes3d: 'src/assets/scenes3d',
  characters: 'src/assets/characters',
  props: 'src/assets/props',
  audio: 'src/assets/audio',
  effects: 'src/assets/effects',
  ui: 'src/assets/ui',
  publicAssets: 'public/assets',
} as const;
