# 《末日方舟》第 02 阶段：基础界面与电影化视觉系统说明

- **版本**：`0.2.0-stage02`
- **构建原则**：完整沿用第 01 阶段核心架构与数据结构，零额外第三方依赖，仅对核心引擎做最小必要只读扩展。

## 1. 全局设计令牌规范 (`src/styles/tokens.css`)

- **主背景**：深空黑 `--ark-bg-abyss (#06090F)`、深石墨黑 `--ark-bg-obsidian (#0A0F18)`、电影黑边 `--ark-bg-letterbox (#030509)`。
- **面板底色**：半透明石墨灰 `--ark-panel-bg (rgba(14,20,30,0.88))` 与 `--ark-panel-elevated (rgba(20,29,43,0.94))`，在 WebGL 视口上方严禁使用 `backdrop-blur` 以保障软件 WebGL 流畅度。
- **文字层级**：主文字 `--ark-text-primary (#ECEFF4)`、次要文字 `--ark-text-secondary (#9BA7B8)`、弱化文字 `--ark-text-muted (#647184)`；采用 `Plus Jakarta Sans` + `Noto Sans SC` + `JetBrains Mono` 等宽数字。
- **语义与强调**：克制冰蓝 `--ark-accent-ice (#7CC8F8)`、正常 `--ark-status-ok (#5DA99A)`、警告 `--ark-status-warning (#C89B54)`、危险/不可用 `--ark-status-danger (#B84A52)`。
- **工业几何与交互**：精密细线边框、极小圆角（`2px`）、统一按钮状态类（`.ark-btn-primary / secondary / ghost / danger`）及 `prefers-reduced-motion` 兼容。

## 2. 最小必要核心接口扩展记录

1. `src/game/story/ChapterManager.ts`：新增只读方法 `getProgressStatus()` 与类型 `ChapterProgressStatus ('not_started' | 'in_progress' | 'completed' | 'locked')`，严格沿用第 01 阶段既有 `unlockConditions`，未改动解锁规则。
2. `src/game/core/GameState.ts`：新增只读快照字段 `visitedChapters`、`completedChapters`、`archiveFilterCategory`。
3. `src/game/core/GameEngine.ts`：新增公开接口 `getChapterProgressStatus()`、`openArchive(category)`、`toggleHotspotHints()`，并在进入章节时记录 `visitedChapters`。
4. `src/data/archives/index.ts`：补齐科技档案总条 `ARC_TECH_ARK_CORE`（“方舟”），与蝉衣、谛听、息壤、地壳探针网络、方舟子舰、黑色十字架母舰共同组成完整 7 项科技档案。
5. `src/game/core/GameConfig.ts`：补充英文副标题 `englishTitle: 'ARK OF DOOM'` 并更新阶段版本号为 `0.2.0-stage02`。

## 3. 新增与升级组件清单

- **新增全息组件库 (`src/components/Hologram/`)**：
  - `StatusIndicator.tsx`（正常 / 加载中 / 警告 / 不可用 / 素材缺失）
  - `HoloModal.tsx`（统一弹窗、Escape 监听自动清理、可滚动内容区）
  - `DitingInfoPanel.tsx`（谛听系统信息终端）
  - `ProbeEarthPanel.tsx`（地下探针与地球剖面通用展示框架）
  - `HoloArchiveViewer.tsx`（全息资料检视器）
- **新增游戏主界面栏位 (`src/components/GameViewport/`)**：
  - `GameplayTopBar.tsx`（低调顶部章节/场景与快捷菜单栏）
  - `GameplayBottomBar.tsx`（默认弱化/可展开底部六项功能栏）
- **升级既有页面组件**：
  - `MainMenu.tsx`、`ChapterSelect.tsx`、`GameViewport.tsx`、`CharacterPortraitLayer.tsx`、`DialogueBox.tsx`、`DialogueLogModal.tsx`、`HotspotOverlay.tsx`、`ArchivePanel.tsx`、`SaveLoadPanel.tsx`、`SettingsPanel.tsx`、`GameApp.tsx`。
