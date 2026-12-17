# 图片场景系统架构设计 (IMAGE_SCENE_ARCHITECTURE.md)

本文档定义《末日方舟》第一部向高清图片场景系统（Image-Based Scene System）迁移改造后的整体架构。

---

## 一、 核心架构组件
1. **`ImageSceneManager`**：
   - 负责 27 个正式场景的统一注册、当前场景状态维护、图片预加载与缓存调度。
   - 维持与原有 `SceneManager` 完全一致的对外面向 `GameEngine` 的公有 API。
2. **`ImageSceneRenderer`**：
   - 取代实时 Three.js WebGLRenderer 渲染场景，采用高性能全屏 16:9 高清图片背景、平滑淡入淡出转场与视口裁切。
3. **`ImageCameraController`**：
   - 将原有 28 个正式 3D 镜头动作（推拉 `push_in`, `pull_out`, 平移 `pan_left`, `pan_right` 等）转化为基于 CSS Transform / 2D Canvas 的平滑电影化镜头运动。
4. **`ImageHotspotLayer`**：
   - 将原有的 3D 世界坐标 / 射线检测热点平滑升级为基于 16:9 原始图片比例的百分比坐标体系 (`x: 0–100`, `y: 0–100`)，在任何屏幕分辨率下自动等比缩放与定位。

---

## 二、 架构优势
- **极致轻量与流畅**：彻底移除了非必要的实时 3D 渲染开销，首屏与场景切换速度大幅提升。
- **电影级质感**：专注于好莱坞级硬科幻写实场景图与 2D 人物立绘的完美融合。
- **100% 架构兼容**：StoryEngine、DialogueManager、存档 Schema v3、音频系统与 33 个测试套件保持零改动完美兼容。
