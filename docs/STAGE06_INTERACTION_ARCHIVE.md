# 《末日方舟》第06阶段技术文档：场景交互、探索热点与剧情档案系统

> 工程版本：`0.6.0-stage06`  
> 继承基础：严格兼容第01阶段基础架构、第02阶段硬科幻全息 UI 规范、第03阶段数据驱动剧情引擎、第04阶段 Three.js 3D 场景与镜头系统，以及第05阶段人物立绘与演出系统。

---

## 1. 阶段目标与架构保护边界

第06阶段在不重写、不破坏既有子系统的前提下，完成**场景交互—观察查看—线索发现—选择联动—剧情档案—存档迁移**六环打通：

1. **禁止并行系统**：
   - 场景热点系统继续以唯一 `HotspotManager`（`src/game/scene/HotspotManager.ts`）为核心扩展，不另建平行热点管理器。
   - 玩家选择与条件评估继续复用唯一 `ChoiceManager`（`src/game/story/ChoiceManager.ts`），在其现有条件类型上增量加入 `clue_discovered` 与选择上下文追踪。
   - 剧情推进与事件派发严禁绕过 `StoryEngine`（`src/game/story/StoryEngine.ts`）直接篡改进度。
   - 观察模式的镜头推进与退出恢复严格复用单一 `CameraManager` 与现有 WebGLRenderer，绝不创建第二个 Three.js 渲染器。
2. **原著绝对忠实与九章主线完整保留**：
   - 第一部九章主线（第1–9章）剧情节点、人物关系、事件先后顺序保持原样；任何因选择产生的新热点、补充信息与档案解锁仅作用于可选探索层，绝不改写第一部结局。
   - 所有档案、线索、观察详细文本均经原著核对；用于玩家交互检索归纳或测试验证的补充说明，显式标注 `canonSource: 'original_supplement'` 与 `【游戏原创补充设定】`。
3. **跨模块边界清晰**：
   - `ClueManager` 负责线索发现、幂等去重与未读管理；`ArchiveManager` 负责档案解锁、条件联动、多源去重与已读跟踪；`HotspotManager` 负责 7 态评估、优先级排序、条件过滤、一次性触发锁与冷却防抖；`GameEngine` 统一协调并经 `EventBus` 同步至 React UI。

---

## 2. 模块清单与增量职责

| 模块路径 | 职责与第06阶段增量 |
| --- | --- |
| `src/game/scene/SceneTypes.ts` | 扩展统一热点类型模型：支持 `inspect` / `dialogue` / `investigate` / `interact` / `archive` / `trigger`（并兼容 Stage 01–05 旧键值）；新增 `HotspotVisualState`（7 态）、`HotspotObservationDetail`、`HotspotInteractionResult`、`visibilityCondition`、`unlockCondition`、`oneTime`、`priority`、`isPriorityTarget`。 |
| `src/game/scene/HotspotManager.ts` | 增强热点条件过滤（复用 `ChoiceManager`）、7 种视觉状态评估（`priority` / `hovered` / `completed` / `discovered` / `condition_unmet` / `interactive` / `uninteracted`）、优先级排序、一次性触发防重锁（`triggeredOnceIds`）、冷却防抖及与正篇隔离的测试重置。 |
| `src/game/exploration/ClueTypes.ts` & `ClueManager.ts` | 独立线索发现数据模型与管理器：6 类线索（人物/科技/环境/历史/文明/事件）、发现条件校验、首次发现幂等去重、未读统计（`markRead`）、`CLUE_DISCOVERED` / `CLUE_READ` 事件派发及联动档案解锁触发。 |
| `src/game/archive/ArchiveTypes.ts` & `ArchiveManager.ts` | 扩展档案分类（兼容既有 6 分类及新增 `event` 入口）、`fullContent` / `canonSource` / `relatedClueIds` / `relatedCharacterIds` / `relatedTechnologies` / `unlockCondition`；实现多来源解锁严格去重、条件解锁自动评估、已读/未读状态跟踪与旧存档平滑迁移（历史已解锁默认标记已读防红点误导）。 |
| `src/game/story/ChoiceManager.ts` & `StoryEngine.ts` | `ChoiceManager` 新增 `clue_discovered` 条件求值、`ChoiceRecord` 补充 `chapterId` 与 `resultFlags`；`StoryEngine` 在节点进入时同步执行 `discoverClueIds`、`unlockArchiveIds` 与条件档案评估，绝不绕过主线状态机。 |
| `src/game/storage/StorageTypes.ts` & `SaveManager.ts` | 存档 Schema 升级至 **v3**（`GAME_CONFIG.saveSchemaVersion = 3`）：持久化 `triggeredOneTimeHotspots`、`completedHotspots`、`discoveredClues`、`readClues`、`readArchives`、`archiveUnlockRecords`；`migrateSaveData` 完整向下兼容 v1/v2 存档。 |
| `src/data/clues/index.ts` | 录入 14 条核对原著的可发现线索（覆盖第1–9章，漏掉任何线索均不阻塞主线）。 |
| `src/data/archives/index.ts` | 在保留第01–05阶段原有 20 条档案 ID 与默认解锁配置基础上，完善为 **26 条**正式剧情档案，补全 `fullContent`、关联线索与解锁提示。 |
| `src/data/hotspots/index.ts` | 在保留既有 10 处热点上增量至 **13 处**正式场景热点（含第1章分支显现热点 `HS_CH01_DOCTOR_CASE_NOTE`、第7章 `HS_CH07_NEURAL_CHAIR`、第9章 `HS_CH09_MOTHERSHIP_CROSS`），全部配备 `observationDetail` 与交互联动配置。 |
| `src/data/interaction/interactionTest.ts` | 独立隔离的 `INTERACTION_TEST_01` ~ `08` 测试套件（统一带 `INTERACTION_TEST_` 前缀与 `isInteractionTest: true`），完整覆盖本阶段全部能力且不污染正篇。 |
| `src/components/Exploration/ObservationPanel.tsx` & `HotspotOverlay.tsx` | 新增场景观察信息面板（展示名称/简述/详述/来源标识/相关人物/技术/线索/档案入口、支持 ESC/关闭/切场景安全退出与镜头锁释放）；升级热点覆层支持 7 种克制冰蓝全息状态、移动端纯点击提示与非阻塞发现反馈条。 |
| `src/components/Archive/ArchivePanel.tsx` & `HoloArchiveViewer.tsx` | 增强方舟档案库：全 7 类标签筛选（含线索记录页签）、关键词检索、已读/未读计数与消除、`canonSource` 原著核对角标、关联人物与线索跳转；同步升级全息档案弹窗视图。 |

---

## 3. 场景热点 7 态视觉与 6 类交互语义

### 3.1 7 种统一视觉状态（`HotspotVisualState`）
1. `priority`：当前重点目标（高优先级核心交互点，冰蓝外圈脉冲指示）。
2. `hovered`：桌面端鼠标悬停激活态（移动触控不依赖 hover 即可点击提示与触发）。
3. `interactive`：已交互过但仍可重复查看/触发的可用态。
4. `uninteracted`：默认未交互的可用态。
5. `condition_unmet`：条件不足态（明确提示前置条件，点击给出温和锁定说明，不静默无反应）。
6. `discovered`：已完成观察或发现内容的可再次查阅态。
7. `completed`：一次性探索或调查已完成态（后续点击受保护拦截，绝不重复触发一次性事件）。

### 3.2 6 类热点交互语义
- `inspect`：打开 `ObservationPanel`，按需通过 `CameraManager.playShot(focusShotId)` 轻微推进聚焦，退出或按 ESC 自动恢复原镜头。
- `dialogue`（兼容 `trigger_dialogue`）：经 `StoryEngine.jumpToNode` 进入关联剧情对话响应节点。
- `investigate`：执行主动调查，发现并记录对应 `ClueData`，评估条件档案解锁并反馈。
- `interact`（兼容 `open_hologram` / `focus_camera`）：操作船内设备或全息终端（如开启 `diting` 谛听全息面板）。
- `archive`（兼容 `unlock_archive`）：解锁档案条目并可直接跳转进入对应档案详情页。
- `trigger`：满足条件后向 `StoryEngine` 派发节点跳转事件，严禁绕过剧情引擎改写进度。

---

## 4. 独立 `INTERACTION_TEST_01` ~ `08` 验证套件

通过游戏顶部状态栏 `交互测试` 按钮进入，或通过 `GameEngine.enterInteractionTest(testId)` 调度执行：
1. `INTERACTION_TEST_01`：7 种热点视觉状态与 6 类交互语义完整覆盖。
2. `INTERACTION_TEST_02`：`visibilityCondition` 动态显隐、`unlockCondition` 锁定解锁及 `oneTime` 一次性点击防重与读档持久化。
3. `INTERACTION_TEST_03`：观察信息面板开启、镜头推进聚焦（`INTERACTION_TEST_SHOT_03_FOCUS`）及关闭 / ESC / 切场景释放状态。
4. `INTERACTION_TEST_04`：线索首次发现记录、关联档案解锁、未读提示增减及重复点击幂等去重。
5. `INTERACTION_TEST_05`：选项 A / B 驱动可选热点显现/隐藏联动，验证不影响九章正篇结局。
6. `INTERACTION_TEST_06`：剧情节点、线索发现、热点触发多源同指同一档案时的严格幂等去重。
7. `INTERACTION_TEST_07`：档案分类筛选、关键词搜索、已读清除与旧版 Schema v2 存档向下兼容迁移。
8. `INTERACTION_TEST_08`：EventBus 闭环、防穿透保护以及退出测试清理全部 `INTERACTION_TEST_` 数据（正篇零污染）。

---

## 5. 自动化与实机核验清单

### 5.1 自动化回归结果
- TypeScript 静态类型检查：`npm run lint`（`tsc --noEmit`）通过，0 报错。
- 生产构建验证：`npm run build`（`vite build`）通过，产物完整。
- Node/TSX 引擎全流程无头校验：覆盖 `CH_01` 选择驱动热点显隐、`HS_CH01_MRI_SCAN` 观察/线索/档案联动、`INTERACTION_TEST_01`~`08` 全用例、Schema v2 → v3 迁移导入恢复、`CH_06` 第一人称 POV 防护、`SCENE_TEST_01` 与 `CHARACTER_TEST_01` 回归，全部断言通过。

### 5.2 浏览器实机预览自测建议步骤
1. 进入第一章诊室，推进至选择节点并勾选留意核磁片，确认诊桌新增 `特别观察案例诊断单` 热点显形；点击 `增强核磁影像片` 验证观察面板、镜头推进与按 `ESC` 恢复原镜头。
2. 点击顶部 `交互测试`，依次切换 `01` 至 `08` 验证各状态图标、移动端非 hover 点击、全息设备开启、线索红点增量与退出测试零残留。
3. 打开底部 `线索与档案`，切换分类标签与输入关键词检索，点开未读条目确认未读计数清零，并在 `存档/读档` 面板确认显示已探索热点/线索/档案统计。
