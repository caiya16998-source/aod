# 《末日方舟》第一部 · 代码架构简化与重构报告

## 一、架构优化重点
1. **场景架构纯净化**：全面移除了实时 3D WebGL 视口挂载及旧医院 3D 模型网格残影，统一采用高清静态场景图像 (`imagePath`) 与电影级镜头推进 (`ImageCameraController`)。
2. **状态机与管理器解耦**：`StoryEngine`、`DialogueManager`、`ChoiceManager`、`HotspotManager` 保持清晰单一职责，通过 `EventBus` 进行松耦合事件通知。
3. **UI 资产直渲染**：`ChapterSelect` 及 `HoloArchiveViewer` 均已直接挂载真实的高清场景图片与人物立绘 WebP 资源，彻底移除了早期的文本占位提示。

---
*重构后系统层级更为轻量直观，维护成本大幅下降。*
