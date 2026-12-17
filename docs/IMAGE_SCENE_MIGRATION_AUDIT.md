# 图片场景迁移审计报告 (IMAGE_SCENE_MIGRATION_AUDIT.md)

本报告为《末日方舟》第一部将实时 3D 渲染场景系统迁移改造为高清图片场景系统（Image-Based Scene System）的第一阶段只读审计结果。

---

## 一、 现有 3D 场景系统依赖分析
1. **直接依赖 Three.js 的模块**：
   - `SceneManager.ts`：负责唯一 `WebGLRenderer` 生命周期、场景灯光、程序化舞台、网格平台、极简白室及 Layer 1 热点射线检测。
   - `CameraManager.ts`：负责 Three.js `PerspectiveCamera` 运动、镜头动画、缓动与第一人称视角（Yaw/Pitch）。
2. **上层业务依赖场景接口的模块**：
   - `GameEngine.ts`：调用 `sceneManager.loadScene()`、`cameraManager.playShot()`、`hotspotManager.triggerHotspot()`。
   - `GameViewport.tsx`：挂载 Three.js 渲染 `canvas` 并提供视口点击交互。
   - `StoryEngine.ts` / 章节事件 (`sceneTransition`, `shotRequest`)。

---

## 二、 迁移改造策略（兼容适配架构）
为了在不重写上层 212 个剧情节点、33 个测试套件及 Schema v3 存档的前提下实现平滑升级：
1. 保留原有 `SceneManager` 与 `CameraManager` 的公有接口签名（如 `loadScene`, `playShot`, `getCurrentScene` 等），内部将其重构或适配为委托至新的高清图片场景呈现系统 (`ImageSceneManager`, `ImageCameraController`, `ImageHotspotLayer`)。
2. 保持 27 个正式场景 ID 与 28 个正式镜头 ID 100% 不变。
3. 热点坐标从 3D 世界坐标系平滑迁移为基于 16:9 原始图片比例的百分比坐标体系 (`x: 0–100`, `y: 0–100`)，并具备屏幕自适应缩放与裁切对齐。
4. 原有人物立绘层 (`CharacterManager` / `PortraitManager`) 继续以独立图层精准叠加于图片场景背景之上。
