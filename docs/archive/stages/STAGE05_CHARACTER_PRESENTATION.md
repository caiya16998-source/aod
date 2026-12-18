# 《末日方舟》第05阶段技术文档：人物立绘、表情管理与电影化人物演出系统

> 工程版本：`0.5.0-stage05`  
> 继承基础：严格兼容第01阶段基础架构、第02阶段硬科幻 UI 规范、第03阶段数据驱动剧情引擎与第04阶段 Three.js 3D 场景与电影化镜头系统。

---

## 1. 阶段目标与架构边界

第05阶段构建了一套独立、数据驱动、可与剧情引擎和 3D 镜头协同的 2D 人物立绘与电影化演出系统，并严格遵守以下工程红线：

1. **视觉分层隔离**：2D 人物立绘层（`CharacterPortraitLayer`，`z-10`）严格位于 Three.js 3D 场景（`z-0`）之上、探索热点（`z-15`）与对话框（`z-20`）之下。立绘显示、表情切换、多人物站位变更和异步图片加载**绝不侵入 Three.js 场景树，绝不触发 `WebGLRenderer` 重建**。
2. **核心人物严格独立**：七位核心角色（`CH_LUHENG`、`CH_LUMO`、`CH_NIANZHOU`、`CH_LUHAO`、`CH_SHENHUI`、`CH_LUYU`、`CH_WANGWANG`）各自拥有独立的 `characterId`、`portraitManifest`、可用表情/姿态清单与运行态。
   - **陆恒（`CH_LUHENG`）与陆默（`CH_LUMO`）严格隔离**，绝不共享 ID、实例、立绘清单或表情状态。
   - **陆羽（`CH_LUYU`）严格区分 `age_5`（缩放 `0.74`）与 `age_10`（缩放 `0.88`）** 两套独立年龄姿态与资源映射。
   - **旺旺（`CH_WANGWANG`）具备独立非人类恐龙人剪影（`silhouetteKind: 'saurian'`）与宽画幅比例（`frameWidthRatio: 1.24`，默认缩放 `1.06`）**。
   - **第六章《陆默》第一人称视角保护**：`PortraitManager.setFirstPersonPovGuard(true, 'CH_LUMO')` 激活时，除非显式传入 `allowDuringFirstPersonPov: true`，否则自动拦截 `CH_LUMO` 自身立绘覆盖主观视口，而其余交互人物（如念舟、陆恒）可正常登场。
3. **占位诚实性**：本阶段不生成正式美术立绘；在正式图片接入前，UI 清晰呈现按体型/物种区分的硬科幻剪影与 `立绘占位 · 可替换正式图` 文本提示，不冒充最终美术图。

---

## 2. 模块清单与职责划分

| 模块路径 | 职责说明 |
| --- | --- |
| `src/game/character/CharacterTypes.ts` | 统一定义 18 项表情类型 `CharacterExpression`（覆盖 12 通用表情 + Stage 01–04 兼容键）、`PortraitAssetEntry`、`CharacterData`、`ActivePortraitState`、18 类演出动作 `CharacterPresentationActionType`、`CharacterPresentationCommand/Result`、`PortraitAssetCacheStats`、`ResponsivePortraitLayout`。 |
| `src/game/character/PortraitAssetLoader.ts` | 按需图片加载器：支持 `placeholder://` 零开销解析、真实图片异步加载、并发去重（`inFlightBySrc`）、引用计数缓存（`activeRefs`）、前瞻预加载（`preloadAssets`）、闲置清理（`pruneUnusedCache` / `clearUnusedAssetCache`）、可注入测试加载器（`setCustomLoader`）及失败安全降级。 |
| `src/data/characters/index.ts` | 全部 7 位核心角色的完整数据表与标准化 `portraitManifest`（`CH_<ID>_<expression>_<pose>.webp` 命名映射 + avatar/thumbnail + `fallbackAssetId`）。 |
| `src/game/character/PortraitManager.ts` | 2D 舞台状态与电影化演出内核：统一执行 18 类演出动作、集中式定时器管理、跳过演出精确落位（`skipActivePresentations`）、缺失表情/姿态自动回退、`previousValidSrc` 防闪烁保留、讲话高亮与非讲话者暗化、第六章第一人称 POV 防护、五档分辨率响应式布局计算（`computeResponsivePortraitLayout`）及完整 `dispose()`。 |
| `src/game/character/CharacterManager.ts` | 角色注册表、清单动态更新、节点前瞻预载（`preloadForNodes`）、舞台订阅及与 `PortraitManager` / `PortraitAssetLoader` 的统一门面。 |
| `src/components/CharacterPortrait/CharacterPortraitLayer.tsx` | `React.memo` 优化的 2D 人物立绘 UI 舞台层：通过 `ResizeObserver` 响应视口变化、支持 3+ 多人物 `left/center/right/custom` 定位、图层排序、缩放、明暗滤镜、纯 GPU 合成层呼吸/淡入淡出过渡、`<img>` 无闪烁交叉切换与五类角色剪影占位。 |
| `src/data/characters/characterTest.ts` | 7 组严格隔离的独立人物测试套件（`CHARACTER_TEST_01` ~ `CHARACTER_TEST_07`）及 5 档视口预设参数，所有节点均带 `CHARACTER_TEST_` 前缀与 `isCharacterTest: true`。 |

---

## 3. 统一 18 类电影化人物演出动作

`CharacterManager.executePresentation(cmd)` 与 `GameEngine.runCharacterPresentation(cmd)` 统一支持以下 18 类动作，所有动作均可配置 `durationMs`、`easing`、`delayMs`、`waitForCompletion`、`skippable`、`interruptible` 与协同镜头 `linkedShotId`：

- **显隐与入退场**：`show`、`hide`、`enter_left`、`enter_right`、`enter_center`、`exit_left`、`exit_right`、`fade_in`、`fade_out`、`clear_all`
- **空间与图层**：`move_to`（支持 `left` / `center` / `right` / `custom` 坐标 `xPercent` 与 `yOffsetPx`）、`set_scale`、`set_layer`
- **表情与姿态**：`change_expression`（仅更新表情与局部淡入，绝不重置位置与缩放）、`change_pose`（支持陆羽 `age_5`/`age_10` 与旺旺特殊姿态切换）
- **焦点与明暗**：`focus`（突出当前讲话者并可选轻柔暗化其余人物）、`dim`、`restore`

---

## 4. 剧情引擎、事件总线与镜头联动

### 4.1 EventBus 标准事件
在 `src/game/core/EventBus.ts` 中扩展并新增了完整人物演出事件：
- `CHARACTER_SHOW`、`CHARACTER_HIDE`、`CHARACTER_EXPRESSION`
- `CHARACTER_POSE`、`CHARACTER_MOVE`、`CHARACTER_FOCUS`、`CHARACTER_DIM`、`CHARACTER_RESTORE`
- `CHARACTER_SCALE`、`CHARACTER_LAYER`、`CHARACTER_CLEAR_ALL`、`CHARACTER_PRESENTATION_COMPLETE`

### 4.2 StoryEngine & GameEngine 联动机制
1. **节点驱动与前瞻预载**：`STORY_NODE_ENTER` 触发时自动预加载后续 1–2 个节点所需立绘资源；节点退出若配置 `resetExpressionOnExit: true` 则自动恢复说话人默认表情。
2. **讲话焦点与旁白态**：有说话人时自动高亮当前讲话者并柔和暗化其余在场人物；进入旁白节点（`speakerId: null`）时自动取消单独讲话高亮、保留所有人物原状，绝不随意凸显某人。
3. **演出等待锁与安全跳过**：`waitForCompletion: true` 时 `GameEngine` 通过 `pendingCharacterWaits` 启用统一演出保护锁（与转场/镜头锁共用，阻塞 `advanceDialogue` 防误触）；调用 `engine.skipPresentation()` 可立即终止进行中的人物动画、精确落位最终位置/显隐状态并解除锁定。
4. **与 3D 镜头及逐字对话并行**：人物演出可通过 `linkedShotId` 或节点 `shotId` 同步驱动 `CameraManager`，且与 `DialogueManager` 逐字播放完全解耦，互不打断。
5. **减弱动态模式支持**：`settings.reducedMotion` 与系统 `prefers-reduced-motion: reduce` 均会禁用呼吸动画并将过渡时长压缩为 `0ms`。

---

## 5. 响应式多分辨率安全区策略

`computeResponsivePortraitLayout(viewportWidth, viewportHeight)` 针对 5 类典型视口输出统一舞台参数：

| 档位 | 典型分辨率 | `breakpoint` | `stageScale` | `maxCardWidthPx` | 槽位水平占比 (`L / C / R`) | 底部安全留空 |
| --- | --- | --- | --- | --- | --- | --- |
| FHD 桌面 | `1920×1080` / `1600×900` | `desktop_fhd` | `1.00` | `256px` | `20% / 50% / 80%` | `212px` |
| HD 桌面 | `1366×768` | `desktop_hd` | `0.94` | `228px` | `20% / 50% / 80%` | `208px` |
| 平板 | `768×1024` | `tablet` | `0.86` | `184px` | `21% / 50% / 79%` | `204px` |
| 手机 | `390×844` | `mobile` | `0.72` | `≤136px` | `22% / 50% / 78%` | `196px` |

---

## 6. 独立 CHARACTER_TEST 测试套件（CHARACTER_TEST_01 ~ 07）

通过游戏视口顶栏 `人物测试` 入口进入，完全隔离于正式九章、`ENGINE_TEST` 与 `SCENE_TEST`：

1. `CHARACTER_TEST_01`：单人物（陆恒 `CH_LUHENG`）显示、表情切换、隐藏、重新显示及清单映射核验。
2. `CHARACTER_TEST_02`：陆恒、念舟、陆浩三人独立同屏、层级重排、聚焦与单人退场互不影响。
3. `CHARACTER_TEST_03`：左/右/中央入场、左右退场、淡入淡出、自定义坐标平滑移动与跳过演出落位。
4. `CHARACTER_TEST_04`：陆默（`CH_LUMO`）缺失表情（`angry` → `neutral`）安全回退、图片加载失败占位降级、连续快速切换不重置位置与缩放。
5. `CHARACTER_TEST_05`：4 节点剧情链驱动 `waitForCompletion` 等待锁、讲话高亮切换、镜头联动、逐字并行与旁白态高亮恢复。
6. `CHARACTER_TEST_06`：陆恒/陆默独立同屏、陆羽 `age_5`/`age_10` 独立资产与比例、旺旺恐龙人宽画幅剪影、第六章第一人称视角防遮挡保护。
7. `CHARACTER_TEST_07`：五档分辨率适配参数、并发防重与引用计数缓存、闲置缓存清理及退出后动画/定时器释放。
