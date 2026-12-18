# 《末日方舟》第04阶段技术文档：3D 场景管理与电影化镜头系统

> 版本：`0.4.0-stage04`  
> 阶段范围：Three.js 单 Renderer 生命周期、数据驱动 3D 场景管理、电影化镜头与第一人称主观相机、热点交互与转场系统、第03阶段剧情引擎异步联动，以及独立 `SCENE_TEST_01`–`SCENE_TEST_05` 测试套件。  
> 边界约束：本阶段未提前制作全部九章正式美术场景，未改动原著九章剧情、人物关系（`CH_LUHENG` 与 `CH_LUMO` 严格区分、第六章陆默第一人称视角保留）及太平洋起飞飞向黑色十字架母舰结局。

---

## 1. 总体架构与增量演进

在第 01–03 阶段已建立的 14 模块引擎与数据驱动剧情内核基础上，第 04 阶段对 3D 场景演出层进行模块化升级：

```text
StoryEngine (第03阶段数据驱动叙事内核)
   │  emit: SCENE_REQUEST / SHOT_REQUEST / HOTSPOT_ENABLE / HOTSPOT_DISABLE
   ▼
EventBus (第04阶段双向反馈事件协议)
   │  emit: SCENE_LOADED / SCENE_UNLOADED / SHOT_STARTED / SHOT_COMPLETED
   │        TRANSITION_STARTED / TRANSITION_COMPLETED / HOTSPOT_HOVER / HOTSPOT_TRIGGERED
   ▼
GameEngine (异步等待队列 pendingSceneWaits / pendingShotWaits & 输入锁定保护)
   ├── SceneManager (唯一 WebGLRenderer + 场景注册/缓存/卸载/对象表 + Layer 1 热点碰撞与 3D->2D 投影)
   ├── CameraManager (8 类电影景别 + 15 类镜头动作 + 5 种缓动曲线 + 第一人称主观模式 + 防重与跳过)
   ├── HotspotManager (悬停/点击分离 + 条件锁定 + 一次性防重 + 显隐/启停控制)
   └── TransitionManager (黑场/淡入/淡出/交叉溶解/全息溶解/水波转场 + 中点切场回调 + 跳过安全)
```

---

## 2. 唯一 WebGLRenderer 与三层资源生命周期

为根治主菜单、章节选择、游戏视口之间切换时可能引发的 WebGL 上下文重复创建与显存泄漏，`SceneManager`（`src/game/scene/SceneManager.ts`）强制执行单一渲染器与三级资源边界：

| 资源层级 | 包含对象 | 创建时机 | 销毁时机 |
| :--- | :--- | :--- | :--- |
| **层级 1：跨场景共享资源** | 唯一 `THREE.WebGLRenderer`、`THREE.Scene` 根舞台、`RoomEnvironment` 生成的 PMREM 环境反射贴图（`envRenderTarget`） | 首次 `mount(container)` 时创建一次（`rendererCreationCount === 1`） | 仅在 `GameEngine.dispose()` -> `SceneManager.dispose()` 时彻底释放；`unmount()` 仅分离 DOM 并停止渲染循环，绝不销毁 WebGL 上下文 |
| **层级 2：可复用场景缓存** | 声明 `cachePolicy: 'reuse'` 的高频场景 `CachedSceneBundle`（如 `SCENE_TEST_01`、未来高频主舱） | 首次加载时构建并按需挂入 `sceneCache` | 切场时仅从场景树 `remove(root)` 并移入 `sceneCache`，再次进入直接复用（`reusedCache: true`）；显式调用 `unloadScene(sceneId)`、`clearSceneCache()` 或 `dispose()` 时释放 |
| **层级 3：单场景即时释放资源** | 声明 `cachePolicy: 'rebuild'`（默认）的场景对象树、场景专属灯光组（`SCENE_LIGHTS`）、热点 Layer 1 代理碰撞体（`HOTSPOT_COLLIDERS`） | 场景加载中点构建 | 切离该场景或调用 `unloadScene()` 时立即递归调用 `disposeObject3D()` 释放几何体、材质与纹理 |

### 渲染循环与性能治理

- **替代弃用 `THREE.Clock`**：渲染帧间隔改用 `performance.now()` 计算并钳制单帧最大 `dt <= 0.1s`，避免后台切回造成镜头跳变。
- **零每帧临时对象分配**：`CameraManager.update()` 与 `SceneManager.projectHotspotsToScreen()` / `raycastHotspotAtClientPoint()` 复用模块级预分配 `THREE.Vector3` / `THREE.Vector2`。
- **软件渲染与画质自适应**：依据 `detectWebGLCapability()` 自动限制 DPR（low: `1` / medium: `1.5` / high: `<= 2`），软件渲染器下禁用阴影与抗锯齿并采用 `fenceSync` 安全步进。
- **WebGL 上下文丢失恢复**：注册 `webglcontextlost` / `webglcontextrestored` 监听并在 `dispose()` 时完整移除。
- **安全降级**：缺失未注册 `sceneId` 时不崩溃，更新 `sceneError` 并派发 `SCENE_LOADED({ success: false })`；缺失 3D 美术资产时由 `ResourceManager` 记录并自动以显式标记 `userData.isPlaceholder = true` 的复合占位几何体承接。

---

## 3. 数据驱动场景定义（`SceneDefinition`）

在 `src/game/scene/SceneTypes.ts` 中，`SceneDefinition`（`SceneData` 兼容别名）统一描述场景元数据与空间结构：

- **标识与归属**：`sceneId`、`chapterId`、`sceneName`、`description`、`isSceneTest?`
- **环境配置（`SceneEnvironmentConfig`）**：`backgroundColor`、`fogType`（`none | linear | exp2`）、`fogColor`、`fogNear`、`fogFar`、`fogDensity`、`starfieldCount`、`floorStyle`（`grid_platform | minimal_room | none`）、`useEnvironmentReflection`
- **灯光配置（`SceneLightingConfig`）**：环境光（`AmbientLight`）、半球光（`HemisphereLight`）、主方向光（`DirectionalLight` + 阴影）、轮廓光（`DirectionalLight`）、多点光源（`PointLight[]`）、聚光灯（`SpotLight[]`）
- **对象清单（`SceneObjectDescriptor[]`）**：支持 `composite_beacon`、`pedestal`、`holo_pillar`、`room_shell`、`glb_placeholder` 及基础几何体，通过 `addSceneObject / removeSceneObject / getSceneObject / listSceneObjectIds` 动态管理
- **缓存与转场**：`cachePolicy: 'reuse' | 'rebuild'`、`transition: TransitionType`、`defaultShotId`、`cameraSequence`、`hotspotIds`、`resourceDependencies`

---

## 4. 电影化镜头系统与第一人称主观相机

`CameraManager`（`src/game/scene/CameraManager.ts`）基于 `ShotDefinition`（`ShotData` 兼容别名）提供统一电影镜头演出：

### 4.1 支持景别（8+ 类）

- `establishing`（建立全景，默认 FOV 56）
- `wide`（广角/全景，默认 FOV 52）
- `medium`（中景，默认 FOV 45）
- `overShoulder`（过肩镜头，默认 FOV 42）
- `close` / `closeUp`（近景，默认 FOV 38）
- `closeup` / `extremeCloseUp`（特写/极近特写，默认 FOV 30）
- `detail`（局部物件细节，默认 FOV 34）
- `pointOfView` / `pov`（第一人称主观视角，默认 FOV 58）

### 4.2 支持镜头动作与缓动

- **15 类动作**：`static`、`push_in`、`pull_out`、`pan_left`、`pan_right`、`truck_left`、`truck_right`、`pedestal_up`、`pedestal_down`、`orbit`、`orbit_slow`、`smooth_turn`、`focus_shift`、`handheld_subtle`、`ascend`。
- **5 类缓动**：`linear`、`easeInOutQuad`、`easeInOutCubic`、`easeOutCubic`、`easeInCubic`。
- **并发与中断控制**：
  - 同一进行中镜头重复触发返回原 `Promise`，杜绝重复起播与闪跳；
  - 支持显式 `instantCut: true` 或 `duration <= 0` 瞬切；
  - 支持 `skipCurrentShot()` 立即落位到终点姿态、清空超时计时器并派发 `SHOT_COMPLETED({ interrupted: true })`；
  - 支持 `nextShotId` 自动衔接下一镜头；
  - 无 WebGL 循环（2D 降级或无头测试）时自动启动超时兜底计时器，确保剧情异步等待永不死锁。

### 4.3 第一人称主观相机模式（第六章《陆默》视角能力底座）

- 通过 `shotType: 'pointOfView'`（配 `firstPerson: FirstPersonCameraConfig`）或 `setFirstPersonMode()` 激活；
- 支持设置眼睛空间坐标（`setFirstPersonPosition`）、偏航/俯仰方向控制（`adjustFirstPersonLook` / `setFirstPersonOrientation`）及角度上下限钳制（`maxYawDeg` / `maxPitchDeg`）；
- 视口层（`GameViewport.tsx`）提供指针拖拽环视与方向按钮控制，且可随时在不同第一人称观察位点间平滑切换（如 `SCENE_TEST_04_POV_CENTER` -> `SCENE_TEST_04_POV_LEFT` -> `SCENE_TEST_04_POV_DOOR`）。

---

## 5. 场景热点交互与转场系统

### 5.1 热点交互（`HotspotManager` + `SceneManager` + `HotspotOverlay`）

- **Layer 1 轻量碰撞与节流射线检测**：`SceneManager.syncHotspotColliders()` 仅为当前激活热点创建不可见代理碰撞体（Layer 1），悬停检测内置 `48ms` 节流，绝不对全场景网格做每帧射线检测。
- **悬停与点击严格分离**：悬停仅更新 `hoveredHotspotId` 并派发 `HOTSPOT_HOVER`，不触发业务状态；点击经 `HotspotManager.triggerHotspot()` 统一校验：
  1. 是否处于展示/转场输入锁定（锁定期间拒绝触发）；
  2. 热点是否可见（`visible`）且启用（`enabled`）；
  3. 条件是否满足（通过 `ChoiceManager.evaluateCondition()` 评估 `unlockCondition`）；
  4. 一次性热点是否已触发（`once && triggeredOnce` 防重）。
- **UI 层级防遮挡**：`HotspotOverlay` 位于 `z-15`，始终低于对话框（`z-20`）、弹窗与菜单；支持桌面悬停提示（`promptText`）与触屏直接点击，清晰区分默认、悬停、已探索、条件锁定/禁用四类视觉状态。

### 5.2 转场演出（`TransitionManager`）

- 支持 `cut`、`fade_in`、`fade_out`、`fade_black`、`crossfade`、`hologram_dissolve`、`water_veil`；
- 在遮罩不透明中点执行 `onMidpoint`（场景卸载、相机预设切换与新场景挂载），确保视觉无缝；
- 派发 `TRANSITION_STARTED` / `TRANSITION_COMPLETED`，并支持 `skip()` 安全结束转场；
- 视口遮罩层禁用 `backdrop-blur`，避免在全屏动画期间造成性能抖动。

---

## 6. 与第03阶段剧情引擎的事件联动机制

| 方向 | 事件名 | 职责 |
| :--- | :--- | :--- |
| 剧情 -> 场景 | `SCENE_REQUEST` | 携带 `sceneId`、`transition`、`waitForCompletion`，触发 `SceneManager.loadScene()`；若 `waitForCompletion: true` 则进入 `pendingSceneWaits` 锁定输入直到 `SCENE_LOADED` |
| 剧情 -> 镜头 | `SHOT_REQUEST` | 携带 `shotId`、`instantCut`、`waitForCompletion`，触发 `CameraManager.playShot()`；若 `waitForCompletion: true` 则进入 `pendingShotWaits` 锁定输入直到 `SHOT_COMPLETED` |
| 剧情 -> 热点 | `HOTSPOT_ENABLE` / `HOTSPOT_DISABLE` | 按 `hotspotIds` 动态切换热点可用状态并同步刷新 `evaluatedHotspots` 与 Layer 1 碰撞体 |
| 场景 -> 剧情 | `SCENE_LOADED` / `SCENE_UNLOADED` | 通知加载结果（含 `reusedCache` / `errorMessage`），自动解除场景异步等待 |
| 镜头 -> 剧情 | `SHOT_STARTED` / `SHOT_COMPLETED` | 通知镜头起止（含 `interrupted`），自动解除镜头异步等待 |
| 热点 -> 剧情 | `HOTSPOT_HOVER` / `HOTSPOT_TRIGGERED` | 热点触发 `trigger_dialogue` / `storyNodeId` 时由 `GameEngine` 驱动 `StoryEngine.goToNode()` |

在 `isPresentationLocked === true`（存在未完成转场或阻塞式场景/镜头等待）期间，`advanceDialogue()`、自动播放推进、选择提交与热点点击均受保护；玩家可随时点击视口内“跳过演出”触发 `skipPresentation()` 安全跳过并立即恢复操作。

---

## 7. 独立测试场景套件（`src/data/scenes/sceneTest.ts`）

所有测试数据以 `SCENE_TEST_` 前缀命名并标记 `isSceneTest: true`，通过顶部栏“场景测试”按钮进入独立控制条，与正式九章完全隔离：

1. **`SCENE_TEST_01`（基础空间场景）**：星空、雾效、多源灯光、复合占位对象、`cachePolicy: 'reuse'` 缓存复用及显式卸载重载。
2. **`SCENE_TEST_02`（电影化镜头测试）**：7 组景别（`establishing` / `wide` / `medium` / `closeUp` / `extremeCloseUp` / `overShoulder` / `detail`）与推进、后退、环绕、纵移、转向、焦点切换及跳过演出。
3. **`SCENE_TEST_03`（热点交互测试）**：4 组热点覆盖悬停提示、一次性防重（`SCENE_TEST_03_HS_PRIMARY`）、条件锁定解锁（`SCENE_TEST_03_HS_GATED`）、手动启用/禁用（`SCENE_TEST_03_HS_TOGGLEABLE`）及全息弹窗联动（`SCENE_TEST_03_HS_HOLO`）。
4. **`SCENE_TEST_04`（第一人称镜头测试）**：极简观测室占位空间，验证 `pointOfView` 主观相机位置、偏航/俯仰方向控制、俯仰角度钳制与三点位切换。
5. **`SCENE_TEST_05`（剧情与镜头异步联动测试）**：4 步联动节点覆盖 `SHOT_REQUEST(waitForShot)` 输入保护、热点反驱 `StoryEngine` 跳转节点、以及 `SCENE_REQUEST(waitForScene)` 跨场景切换与完成回执。

---

## 8. 后续阶段扩展接口预留

- **第05阶段及后续正式九章美术接入**：只需在正式场景数据中配置 `environment`、`lighting`、`objects` 与 `scene3DAsset`（以及后续 GLB 加载器挂点 `glb_placeholder`），无需改动 `SceneManager`、`CameraManager` 或 `StoryEngine` 核心架构。
- **第六章《陆默》第一人称章节**：已保留 `CH_06` 的 `povCharacterId: 'CH_LUMO'` 与 `povMode: 'first_person'` 配置，后续只需为其场景定义 `pointOfView` 镜头与房间热点即可无缝接入。
