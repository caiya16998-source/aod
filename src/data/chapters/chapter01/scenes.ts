/**
 * 第一章《最优解》场景与镜头索引。
 * 数据集中维护，供剧情节点与场景调度引用，避免散落硬编码字符串。
 */
export const CHAPTER01_DEFAULT_SCENE_ID = 'SC_HOSPITAL_01' as const;

export const CHAPTER01_SCENE_IDS = {
  hospital: 'SC_HOSPITAL_01',
  homeDining: 'SC_HOME_DINING_01',
} as const;

export const CHAPTER01_SHOT_IDS = {
  hospitalWide: 'SHOT_CH01_001',
  hospitalClose: 'SHOT_CH01_002',
  diningWide: 'SHOT_CH01_DINING_WIDE',
} as const;
