# 《末日方舟》第一部 · 架构简化与去 3D 重构报告 (`ARCHITECTURE_SIMPLIFICATION_REPORT.md`)

## 一、核心架构痛点
1. 游戏正式主线已全面转向**高清图片场景 + 电影化镜头缩放/推拉 + 2D 立绘演出**，但工程仍耦合着 `three`（`WebGLRenderer`、`PMREMGenerator`、`RoomEnvironment`、`Raycaster`、`BoxGeometry` 等），仅服务于 `SCENE_TEST_01–05` 占位舞台，导致首屏主包臃肿。
2. 视图层仍残留“3D 占位参考台”、“主视觉背景占位运行中”、“WebGL 不可用静态降级”遮罩（在不支持 WebGL 的浏览器里甚至会覆盖高清图片场景），以及“第02阶段暂未导入正式美术资产”等过期文案。
3. `GameApp.tsx` 同步引入所有二级界面与弹窗（`ArchivePanel`、`ChapterSelect`、`SaveLoadPanel`、`SettingsPanel`、`DialogueLogModal`、`DitingInfoPanel`、`ProbeEarthPanel`）。

## 二、实施的结构化简化措施

| 模块 / 文件 | 重构前 | 重构后 |
| :--- | :--- | :--- |
| `src/game/scene/CameraManager.ts` | 依赖 `THREE.Vector3`、`THREE.PerspectiveCamera`、`THREE.MathUtils`（670 行） | **零 `three` 依赖**纯 TS 三维向量数学与 `projectWorldToNdc()` 透视投影，完整保留 8 类景别、15 类动作、第一人称主观相机及异步过渡锁 |
| `src/game/scene/SceneManager.ts` | 依赖 `three` + `RoomEnvironment` 创建 `WebGLRenderer` 与几何体（1,311 行） | **316 行**统一图片场景与轻量空间测试舞台管理器：内置 LRU（上限 8 张）WebP 图片解码缓存与并发去重预加载，继续支持 `SCENE_TEST` 的缓存复用、卸载计数与热点投影/命中测试 |
| `src/utils/webgl.ts` | 依赖 `three` 并包含 `disposeObject3D` 网格材质递归销毁函数（91 行） | **60 行**轻量环境能力探针，零第三方依赖 |
| `src/components/GameViewport/GameViewport.tsx` | 主菜单硬编码 `/assets/aistudio/*.jpeg`；无图场景挂载 WebGL `<canvas>` 并附带全屏 WebGL 降级遮罩与“3D 占位参考台”角标 | 主菜单切换至 `/assets/scenes/ch09/SC_MAIN_MENU_BG.webp`；`!currentScene.imagePath` 测试场景使用轻量 CSS/SVG 空间测试视口（支持 POV 拖拽/转向）；正式场景不再显示 3D 占位角标与 WebGL 遮罩 |
| `src/components/Exploration/ObservationPanel.tsx` | `visual` 解析缺失时降级显示“当前实时 3D 舞台视角已同步对准目标区域（图像参考槽位保留兼容）” | `manifest.ts` 已全部注册 27 张正式场景图 `BG_*`，并增加 `sceneInfo.imagePath` 兜底，所有观察弹窗直接展示正式高清场景图 |
| `src/app/GameApp.tsx` | 全部页面与弹窗静态导入 | 7 个非首屏界面与全息弹窗改为 `React.lazy` + `Suspense` 按需加载 |
| `src/components/MainMenu/MainMenu.tsx`、`DitingInfoPanel.tsx`、`SettingsPanel.tsx`、`ChapterSelect.tsx`、`GameplayTopBar.tsx`、`screenRoutes.ts` | 残留“第02阶段暂未导入”、“主视觉占位”、“Three.js 3D 视口”等文字 | 全部清理并统一为当前真实的图片场景与音频系统状态描述 |

## 三、受保护的接口契约
- `GameEngine` 对外状态快照 `GameStateSnapshot`、事件总线 `EventBus`、`StoryEngine`、`CharacterManager`（含第6章 POV 防护）、`HotspotManager`、`ClueManager`、`ArchiveManager`、`AudioManager`（5 通道）及 `SaveManager`（Schema v3）接口全部保持向后兼容，无破坏性签名变更。
