# 《末日方舟》第一部 · 全项目架构与文件系统审计报告

## 一、项目概述
- **项目名称**：《末日方舟》第一部 (The Ark of Doomsday - Part 1)
- **核心架构**：React SPA + TypeScript + Vite + Tailwind CSS
- **叙事规模**：9章主线、212个剧情节点、27个高清场景、28个电影镜头、7位核心登场角色
- **核心存储**：IndexedDB / LocalStorage 存档系统（兼容 Schema v3）

---

## 二、全项目文件系统盘点与统计
经递归扫描全项目目录结构，共统计出文件及目录如下：
- **源码文件（src/）**：约 65 个核心 TypeScript / TSX 模块与游戏引擎子系统。
- **视觉资产（public/assets/）**：27张正式场景高清图、7位角色全套立绘及表情（含高清 WebP 资产）。
- **音频资产（public/assets/audio/ & aistudio/）**：包含 3 首核心正剧 BGM（`Where We Keep The Light`、`Where the Tide Ends`、`Measure of the Deep`）及 5 通道音效接口定义。
- **文档与测试（docs/ & tests/）**：涵盖系统架构、资产规范、单元测试与自动化回归套件。

---

## 三、模块依赖关系与架构审计
1. **引擎层（GameEngine & Core）**：作为全局协调中枢，统筹 `StoryEngine`、`SceneManager`、`CharacterManager`、`AudioManager` 与 `SaveManager`。
2. **场景系统（ImageSceneManager）**：已全面过渡为高清静态图像与电影级镜头推进架构，彻底剔除早期实时 3D 渲染开销与无用模型残留。
3. **音频系统（AudioManager）**：5通道电影化音频架构（BGM / Ambient / SFX / Voice / UI），支持平滑淡入淡出、交叉切换及浏览器自动播放受限的优雅降级。
4. **存档系统（SaveManager）**：Schema v3 结构稳定，确保向后兼容 v1/v2 存档。
