export type ScreenRouteId =
  | 'main-menu'
  | 'chapter-select'
  | 'gameplay'
  | 'archive'
  | 'save-load'
  | 'settings';

export interface ScreenRouteMeta {
  id: ScreenRouteId;
  label: string;
  description: string;
}

export const SCREEN_ROUTES: Record<ScreenRouteId, ScreenRouteMeta> = {
  'main-menu': {
    id: 'main-menu',
    label: '主菜单',
    description: '《末日方舟》第一部工程入口与系统初始化概览',
  },
  'chapter-select': {
    id: 'chapter-select',
    label: '章节选择',
    description: '第一部九章注册目录、原著视角与场景入口',
  },
  gameplay: {
    id: 'gameplay',
    label: '剧情视口',
    description: '3D 场景视口、2D 人物立绘层、热点与对话框预留框架',
  },
  archive: {
    id: 'archive',
    label: '游戏档案',
    description: '人物档案、方舟科技档案与探索资料索引',
  },
  'save-load': {
    id: 'save-load',
    label: '存档管理',
    description: 'IndexedDB 自动存档、手动档位与 JSON 备份接口',
  },
  settings: {
    id: 'settings',
    label: '游戏设置',
    description: '音频通道、画质等级、显示比例与文本播放设置',
  },
};
