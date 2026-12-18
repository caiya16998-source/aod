# 《末日方舟》第一部 · 加载速度专项优化报告 (LOADING_OPTIMIZATION_REPORT.md)

---

## 一、核心优化举措

1. **九章剧情数据与测试套件彻底按需拆包**
   - 新增 `/src/data/chapters/metadata.ts`：仅包含九章轻量化章节索引元数据与入口节点 ID（`[NODE_CH0X_ENTRY_001]`），首屏不再引入九章 `storyNodes` 正文。
   - 新增 `/src/data/dialogues/chapterLoaders.ts`：提供带并发去重的按章动态导入 `loadChapterNodes(chapterId)`；进入新章或读档跨章时按需拉取，进入下一章前再按需预热。
   - 新增 `/src/game/core/TestSuitesLoader.ts`：将 `ENGINE_TEST`、`SCENE_TEST`、`CHARACTER_TEST`、`INTERACTION_TEST`、`SYSTEM_TEST` 五套独立测试数据改为动态导入，正式玩家全程 **0 字节下载**。
2. **首屏与非首屏 UI 路由/组件分包**
   - 拆分 `/src/components/GameViewport/GameplayStage.tsx` 与 `/src/components/GameViewport/TestModeToolbar.tsx`，`GameApp.tsx` 通过 `React.lazy` 懒加载 `GameplayStage`、`ChapterSelect`、`ArchivePanel`、`SaveLoadPanel`、`SettingsPanel`、`DialogueLogModal`、`DitingInfoPanel`、`ProbeEarthPanel`。
   - 清理 `Hologram/index.ts` barrel 导出链，改为各页面直接路径导入，避免拖拽大组件进主包。
   - `MainMenu.tsx` 对“开始游戏 / 继续游戏”添加悬停/聚焦预加载 `GameplayStage`；`GameEngine.enterChapter()` 并行执行 `ensureChapterLoaded(chapterId)` 与 `import('GameplayStage')`。
   - `vite.config.ts` 配置 `manualChunks`：精确切分 `react-vendor`、`lucide-vendor`、`chapter01`–`chapter09`、`test-suites`、`archives-data`。
3. **移除启动期阻塞与冗余重任务**
   - `GameEngine.performInitialize()` 启动时不再执行 `validateGraph()` 全图校验、不再 `preloadTier('boot')`、不再预进入 `CH_01`。
   - `index.html` 将 Google Fonts 样式表改造为 `media="print" onload="this.media='all'"` 非阻塞加载（保留 `<noscript>` 回退），消除 `200+ ms`（移动端 `2,317 ms`）render-blocking CSS。
   - `index.html` 添加 `<link rel="preload" as="image" type="image/webp" href="/assets/scenes/ch09/SC_MAIN_MENU_BG.webp" fetchpriority="high" />`，`MainMenu.tsx` 改用语义化 `<img fetchPriority="high" decoding="async" />` 替代 CSS `backgroundImage`。
4. **音频启动下载阻断与带宽让路**
   - `AudioManager.queuePendingBgm('BGM_MAIN_MENU')` 与 `ensureAudioGraph()` 不再在首次用户手势前自动触发 `4.20 MB` MP3 下载；`unlockByUserGesture()` 增加 `160 ms` 判定窗口，避免玩家直接点击“开始游戏”时白白下载主菜单 BGM。
   - `AudioAssetLoader` 启用 `fetch(src, { priority: 'low' })`，`enterChapter()` 在首场景渲染后延迟 `120 ms` 再启动章节 BGM 拉取，防止 4MB+ 音频抢占首场景图片与脚本带宽。

---

## 二、优化前后实测对比

| 指标 | 优化前基线 | 优化后实测 | 变化幅度 |
|---|---|---|---|
| **桌面端冷启动传输总量** | `10,025,858 B` (`9,790.9 KB`) | **`1,104,062 B` (`1,078.2 KB`)** | **-89.0%** |
| **桌面端冷启动请求数** | `28 个` | **`20 个`** | **-28.6%** |
| **桌面端冷启动 JS 传输** | `311,767 B` (`9` 个请求) | **`230,959 B` (`5` 个请求)** | **-25.9%** |
| **桌面端冷启动音频拉取** | `8,439,004 B` (`8.05 MB`) | **`0 B`** | **-100.0%** |
| **桌面端冷启动图片拉取** | `569,322 B` (`3` 张) | **`166,760 B` (`1` 张)** | **-70.7%** |
| **桌面端 `DOMContentLoaded`** | `489 ms` | **`317 ms`** | **-35.2%** |
| **桌面端 `FCP`** | `1,376 ms` | **`920 ms`** | **-33.1%** |
| **桌面端 `LCP`** | `2,104 ms` | **`920 ms`** | **-56.3%** |
| **桌面端主菜单可交互（`initElapsedMs`）** | `1,801 ms` | **`926 ms`** | **-48.6%** |
| **桌面端主线程长任务数 / 峰值** | `11 个` / `220 ms` | **`5 个` / `163 ms`** | **-54.5% / -25.9%** |
| **桌面端热重载 `initElapsedMs`** | `766 ms` | **`149 ms`** | **-80.5%** |
| **桌面端热重载长任务数** | `2 个` | **`0 个`** | **-100.0%** |
| **开始游戏 → CH_01 首帧（桌面）** | `379 ms`（提前预载） | `563 ms`（按需现载） | `合计首次进章：2,180 ms → 1,489 ms (-31.7%)` |
| **移动端弱网启动 `initElapsedMs`** | `9,841 ms` | **`3,424 ms`** | **-65.2%** |
| **移动端弱网 `LCP`** | `9,032 ms` | **`3,380 ms`** | **-62.6%** |
| **移动端弱网累计进第一章总耗时** | `9,841 + 571 = 10,412 ms` | **`3,424 + 2,223 = 5,647 ms`** | **-45.8%** |

---

## 三、完整性校验

- 九章 `storyNodes` 动态加载后，章节跳转（`CH_01` → `CH_04` → `CH_06` → `CH_09`）、第六章第一人称 POV 防护、第九章终幕展示与 Schema v3 读档跨章恢复全部验证通过，文本与节点映射 100% 保持原样。
