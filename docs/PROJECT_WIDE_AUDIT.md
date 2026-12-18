# 《末日方舟》第一部 · 全项目工程审计总报告 (`PROJECT_WIDE_AUDIT.md`)

## 一、审计依据与范围
本次审计严格以项目真实文件系统、`package.json`、`vite.config.ts`、`src/` 源码及 `public/assets/` 实盘资产为依据，核对并治理了架构复杂度、旧 3D 遗留、冗余资产、BGM 失效根因、状态高频渲染、生产构建分包与历史文档膨胀问题。

## 二、审计前后核心指标对比

| 审计维度 | 优化前基线（实测） | 优化后终态（实测） | 变化幅度 / 说明 |
| :--- | :--- | :--- | :--- |
| `public/assets/` 总体积 | `188,550,803 B`（~179.8 MiB） | `34,703,402 B`（~33.10 MiB） | **-81.59%**（-153.85 MB） |
| 正式场景底图（28张）体积 | `71,425,030 B`（28 张 2720x1530 JPEG） | `5,982,820 B`（28 张 1920x1080 WebP） | **-91.62%**（-65.44 MB） |
| `public/assets/aistudio/` 临时/重复目录 | `101,168,379 B`（46 个文件） | **已清零并移除**（3 首 MP3 迁移至 `public/assets/audio/bgm/`） | **-101.17 MB** |
| 生产包 `dist/` 总体积 | `190,335,066 B`（~181.5 MiB） | `35,919,872 B`（~34.26 MiB） | **-81.13%**（-154.42 MB） |
| 主入口 JS Bundle (`index-*.js`) | `1,746.24 kB`（gzip `454.34 kB`） | `464.26 kB`（gzip `105.62 kB`） | **-73.41%**（gzip **-76.75%**） |
| `src/` `.ts`/`.tsx` 文件数 | 126 个 | 124 个（清理死文件 `App.tsx` 与 `assetRoots.ts`） | 零不可达死模块 |
| `package.json` 依赖数（deps + devDeps） | 10 + 9 项 | 6 + 8 项（移除 `three`/`@types/three`/`express`/`dotenv`/`@google/genai` 等） | 移除 5 项未用/遗留包 |
| 正式视觉/音乐资源清单就绪状态 | 仅 7 项立绘为 `loaded`，BGM/场景标记 `missing` | **45 项 `loaded`**（28 场景 + 7 立绘 + 10 BGM） | 修复 BGM 静音阻断根因 |
| `docs/` 文档数量 | 59 篇平铺混杂（含大量 6–24 行占位文档） | 16 篇正式文档 + 9 篇 `archive/stages/` 历史归档 | 清理 34 篇过期/重复文档 |

## 三、关键发现与根因修复
1. **BGM 无法播放的真实根因**：`src/data/audio/index.ts` 已引用 `.mp3`，但 `src/data/resources/manifest.ts` 仍保留旧的 `.ogg` 路径与 `status: 'missing'`，导致 `AudioManager.preloadTier()` 的 `isManifestResourceAvailable()` 返回 `false` 并提前中止加载。已通过迁移 MP3 至 `public/assets/audio/bgm/` 并同步更新 `manifest.ts` 为 `status: 'loaded'` 彻底解决。
2. **Three.js 仅服务于测试场景却撑大主包**：正式 27 场景全为图片背景，但 `three` 与 `RoomEnvironment` 使首屏主包达到 `1,746.24 kB`。已用纯 TypeScript 透视投影数学重构 `CameraManager` 与 `SceneManager`，并改用轻量 CSS/SVG 空间测试视口承接 `SCENE_TEST_01–05`，彻底卸载 `three`。
3. **残留 3D 与占位 UI 文案**：清除了 `MainMenu.tsx` 的“主视觉背景占位运行中”、`DitingInfoPanel.tsx` 的“第02阶段暂未导入正式美术资产”、`GameViewport.tsx` 在正式场景上的“3D 占位参考台”，以及 `ObservationPanel.tsx` 的“图像参考槽位保留兼容”降级提示。
4. **每秒全树重渲染缺陷**：`GameEngine.startPlayTimeClock()` 原每秒调用 `this.state.update({ playTimeSeconds })`，导致游戏过程中每秒触发整棵 React 树重渲染。已改为内部计时器累积，仅在切换界面、存档或状态同步时写入快照。

## 四、保留项与未测项声明
- **严格保护**：九章（212 节点）、27 正式场景、28 分镜、7 名独立角色（51 张 WebP）、Schema v3 存档与 5 组独立测试套件入口均完整保留。
- **未在真实浏览器实测的指标**：实时浏览器 FPS、TTI、真实页面音频播放波形与点击延迟在本无头 CLI 环境中**未测量**（已在对应报告中诚实标注）。
