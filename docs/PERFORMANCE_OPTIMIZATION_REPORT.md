# 《末日方舟》第一部 · 性能优化与加载加速报告 (`PERFORMANCE_OPTIMIZATION_REPORT.md`)

## 一、核心性能瓶颈定位与优化措施

### 1.1 运行时 React 渲染优化：消除每秒全树重渲染
- **审计发现**：`src/game/core/GameEngine.ts` 的 `startPlayTimeClock()` 原实现每秒调用 `this.state.update({ playTimeSeconds: ... })`，导致游戏进行中每秒广播全量 `GameStateSnapshot` 并触发以 `GameApp` 为根的整棵组件树无意义重渲染。
- **修复措施**：改为 `internalPlayTimeSeconds` 内部计时器静默累加，仅在 `navigateTo()`、`saveGame()`、`loadSave()`、`syncRuntimeState()` 等节点切换或交互时刻同步到 React 状态快照。

### 1.2 视觉资产轻量化与解码加速（实测降低 91.62%）
- **审计发现**：27 个正式场景 + 1 张主菜单背景原为 `2720x1530` 高体积 JPEG（合计 `71,425,030 B`），单张平均 `~2.55 MB`，在场景切换和观察面板弹出时解码开销偏高。
- **优化措施**：全部统一转码缩放为标准 `1920x1080` WebP（合计 `5,982,820 B`），体积下降 **91.62%**（减少 **65.44 MB**）；主菜单背景图同步迁至 `/assets/scenes/ch09/SC_MAIN_MENU_BG.webp`（`163 KB` 级别）。

### 1.3 场景图片 LRU 缓存与未来节点静默预加载
- **LRU 内存控制**：`src/game/scene/SceneManager.ts` 内置上限为 `8` 张的已解码 `HTMLImageElement` LRU 缓存，淘汰最久未使用的底图引用，防止长流程游玩（九章连续切换 27 场景）时浏览器图片解码缓存持续膨胀。
- **并发去重预加载与提前预热**：新增 `preloadSceneById()`（带 `inFlightPreloads` Promise 去重）与 `preloadScenesForIds()`。在 `GameEngine` 触发 `STORY_NODE_ENTER` 时，自动识别当前节点后继 `nextNodeId` 及可选分支 `choices[*].nextNodeId` 所关联的下一场景，后台静默预热未来 1–2 个节点的场景图片。

### 1.4 首屏包分割与二级面板懒加载
- `vite.config.ts` 将 `react-vendor`（`404.35 kB`）、`story-data`（`193.77 kB`）、`lucide-vendor`（`32.71 kB`）从入口拆分。
- `src/app/GameApp.tsx` 通过 `React.lazy` + `Suspense` 按需加载 `ArchivePanel`、`ChapterSelect`、`SaveLoadPanel`、`SettingsPanel`、`DialogueLogModal`、`DitingInfoPanel`、`ProbeEarthPanel`，将首屏核心引擎与视口逻辑主入口降至 **`464.26 kB`**（gzip **`105.62 kB`**，较重构前 `1,746.24 kB` 下降 **73.41%**）。
- 移除 `three` 及其 `WebGLRenderer` / `PMREMGenerator` / `RoomEnvironment` 上下文初始化，首屏与测试视口均不再分配 GPU WebGL 上下文与离屏环境贴图。

---

## 二、已测量 vs 未测量声明（真实性边界）
- **已完成静态与构建实测**：
  - 资产磁盘体积（`188.55 MB` -> `34.70 MB`）、场景底图压缩率（**-91.62%**）、Vite 生产分包体积（主入口 gzip `454.34 kB` -> `105.62 kB`）以及代码级计时器/缓存逻辑均已通过文件系统与构建工具实测验证。
- **真实浏览器运行时动态指标（未测量）**：
  - 以下指标依赖真实浏览器的渲染线程、音频硬件解码与网络模拟，在本无头 CLI 环境中**未测量**，待人工浏览器实机验收：
    - 真实浏览器首屏首次可交互时间（TTI）与 LCP 毫秒数；
    - 场景切镜动画与对话打字机并发时的实时 FPS 与内存峰值曲线；
    - 真实用户交互触发 `AudioManager` 播放 MP3 BGM 时的解码延迟与跨章无缝切换听感。
