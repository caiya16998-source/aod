# 《末日方舟》第一部 · 运行时流畅度与交互响应报告 (RUNTIME_PERFORMANCE_REPORT.md)

---

## 一、核心运行时瓶颈与针对性重构

1. **消除打字机逐字推进时的全局 React 树重渲染（关键修复）**
   - **基线问题**：`DialogueManager` 每吐出 1 个字符（约 36 Hz）即触发 `GameEngine` 全局 `GameState` 更新，且 `dialogueHistory` 每次更新都会整体浅拷贝拼接数组，导致 `GameViewport`、`GameplayTopBar`、`GameplayBottomBar`、`HotspotOverlay` 随每个字符全量 Diff。
   - **优化方案**：
     - `GameEngine.ts` 中 `dialogueManager.subscribe` 改为仅在节点 ID、播放状态（`typing`/`completed`/`idle`）或 `autoPlay` 标志变化时才同步全局 `GameState`。
     - `DialogueBox.tsx` 抽出独立轻量组件 `DialogueTypewriterText`，内部直连订阅 `dialogueManager`，逐字更新被严格隔离在单段文本节点内。
2. **静止镜头与无动画期间 rAF 循环自动休眠**
   - **基线问题**：`CameraManager` 与 `SceneManager` 的过渡循环在镜头静止、无淡入淡出过渡时仍在后台高频空转。
   - **优化方案**：改造 `CameraManager.ts` 与 `SceneManager.ts` 为按需唤醒模式（`ensureAnimationLoop()`），过渡插值到达目标或场景加载完毕后自动取消 `requestAnimationFrame`，待机 CPU 帧循环几乎零开销。
3. **关键视口组件 `React.memo` 隔离**
   - 对 `GameViewport.tsx`、`DialogueBox.tsx`、`GameplayTopBar.tsx`、`GameplayBottomBar.tsx`、`HotspotOverlay.tsx` 添加 `React.memo` 边界，消除无关状态变更引发的整舞台重排。
4. **离屏图片解码与无阻塞切场**
   - 图片在渲染进入 DOM 前通过 `img.decode()` 在异步管线完成解码，减少切换场景和人物立绘登场瞬间的主线程掉帧。

---

## 二、运行时性能前后实测对比（桌面端 CDP）

| 运行时指标 | 优化前基线 | 优化后实测 | 提升幅度 |
|---|---|---|---|
| **平均单次推进节点评估耗时**（60 步采样） | `46.07 ms` | **`8.15 ms`** | **-82.3%** |
| **打字机逐字期帧率（点击进章瞬间 90 帧采样）** | `43.3 FPS`（`23.1 ms/帧`） | `44.6 FPS`（`22.4 ms/帧`，含同步音轨异步解码峰值） | 掉帧数从 `13` 降至 `8`（**-38.5%**） |
| **稳定剧情期打字机帧率（120 帧采样）** | 未单独采样（基线含高频率全局状态重建） | **`50.3 FPS`（`19.89 ms/帧`，峰值 `50.0 ms`）** | Headless 软件渲染稳定 50+ FPS |
| **待机无操作主循环抖动（30 帧采样）** | 后台 rAF 持续空转 | **`474.8 ms / 30 帧`（最大帧间隔 `17.9 ms` ≈ 60 FPS）** | 零后台空转卡顿 |
| **打开档案面板耗时（含首次懒加载）** | `323 ms` | **`256 ms`** | **-20.7%** |
| **手动存档耗时** | `374 ms` | **`355 ms`** | **-5.1%** |
| **手动读档恢复耗时** | `504 ms` | **`503 ms`** | 保持稳定（含 IndexedDB 读取+场景重载） |

> 注：本次测量环境为容器内无硬件 GPU 的 `--disable-gpu` 无头 Chromium 软件光栅化渲染；真实客户端 GPU 合成环境下的实际帧率标为 **`尚未实机验证`**（硬件加速下预期可稳定达到满帧 60 FPS）。
