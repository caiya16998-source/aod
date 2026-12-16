# 《末日方舟》第03阶段：剧情引擎与对话演出系统

> **版本**：`0.3.0-stage03`  
> **存档协议**：`Schema v2`（向后兼容 v1 自动迁移）  
> **核心原则**：剧情内容是数据，剧情执行是引擎，视觉表现是 UI 与场景系统。

---

## 1. 数据驱动剧情节点模型 (`src/game/story/StoryTypes.ts`)

统一支持六类节点 `StoryNodeType`：
- `narration`：旁白节点（居中展示、`speakerId: null`、自动弱化立绘发言焦点）
- `dialogue`：人物对话节点（严格通过 `speakerId` 绑定立绘与表情）
- `choice`：玩家抉择节点（支持条件隐藏/置灰、防重复点击锁、历史记录与主线汇合）
- `event`：剧情事件节点（支持 `requiresConfirmation` 确认暂停自动播放与一次性事件去重）
- `sceneTransition`：场景切换节点（向 `EventBus` 派发 `SCENE_REQUEST`，自动播放期间等待转场结束）
- `chapterEnd`：章节结束节点（正式节点派发 `CHAPTER_COMPLETE`；`isEngineTest: true` 节点隔离，不污染九章解锁进度）

并新增结构化 `StoryAction` 联合类型（`character_show` / `character_hide` / `character_expression` / `scene_request` / `shot_request` / `hotspot_enable` / `hotspot_disable` / `audio_play` / `audio_stop` / `archive_unlock` / `set_flag` / `autosave` / `pause_autoplay`）与图引用校验报告 `StoryValidationReport`。

---

## 2. 逐字演出与独立自动播放系统 (`src/game/story/DialogueManager.ts`)

- **状态机**：`idle | typing | completed | paused` 四态清晰流转。
- **中文安全切分**：使用 `Array.from(text)` 逐码点渲染，配合中文标点（`。！？；…—`）自然微停顿，无乱码、跳字或重复字符。
- **两段式点击逻辑**：
  1. 处于 `typing` 时首次点击对话区或按钮 -> 调用 `revealAll()` 立即补全整句，绝不跳句。
  2. 处于 `completed` 时再次点击 -> 经 `StoryEngine.advance()` 冷却防连点校验后推进至 `nextNodeId`。
- **独立自动播放**：
  - 逐字计时器与自动播放等待计时器完全独立。
  - 支持开启/关闭、手动暂停/恢复、遇选项/确认事件/章末自动暂停、遇场景转场自动等待。
  - 离开玩法界面（返回主菜单、章节选择）或销毁引擎时自动清理全部定时器，零泄漏。

---

## 3. 玩家选择与条件分支系统 (`src/game/story/ChoiceManager.ts`)

- 支持五类条件：`flag`、`chapter_completed`、`hotspot_explored`、`choice_made`、`archive_unlocked` 及运算符 `eq | neq | has | not_has | gte | lte`。
- 支持不满足条件时按选项配置隐藏（`hideWhenUnavailable: true`）或置灰不可点（`hideWhenUnavailable: false` + `disabledDisplayText`）。
- 同一节点选择内置 `tryLockSelection` 防快速连点重复触发。
- 选择结果可写旗标、解锁档案、触发动作并汇回统一主线，严格不破坏原著九章剧情与太平洋升空飞向黑色十字架母舰的结局。

---

## 4. 统一 18 项标准剧情事件协议 (`src/game/core/EventBus.ts`)

`StoryEngine` 不直接操作 Three.js、Audio 或 DOM，全部通过以下 18 个标准事件与 `GameEngine` 及各子系统联动：
`DIALOGUE_START`、`DIALOGUE_COMPLETE`、`DIALOGUE_ADVANCE`、`CHOICE_PRESENTED`、`CHOICE_SELECTED`、`STORY_NODE_ENTER`、`STORY_NODE_EXIT`、`CHARACTER_SHOW`、`CHARACTER_HIDE`、`CHARACTER_EXPRESSION`、`SCENE_REQUEST`、`SHOT_REQUEST`、`HOTSPOT_ENABLE`、`HOTSPOT_DISABLE`、`AUDIO_PLAY`、`AUDIO_STOP`、`ARCHIVE_UNLOCK`、`CHAPTER_COMPLETE`。

---

## 5. 人物身份与视角隔离

- 所有立绘显隐与表情指令均严格依赖 `characterId`（如 `CH_LUHENG` 与 `CH_LUMO` 独立绑定，绝不做姓名模糊匹配）。
- 第六章《陆默》继续锁定 `CH_LUMO` 第一人称视角配置，完整保留原著结构。

---

## 6. 存档集成与一次性事件防重 (`SaveManager` + `GameEngine`)

- `SaveData` 升级至 `schemaVersion: 2`，记录 `storyRuntimeStatus`、`activePortraits`、`executedEventNodeIds`、`visitedChapters`、`completedChapters`、`dialogueHistory`，并对旧版 v1 存档自动迁移补全。
- 读档恢复时调用 `storyEngine.jumpToNode(id, { restored: true, immediateText: true })`，结合 `executedEventNodeIds` 确保已完成的一次性剧情事件、档案解锁与旗标副作用绝不重复触发。
- 自动存档检查点仅在 `DIALOGUE_COMPLETE`（整句显示完毕）后触发，绝不在逐字显示过程中写入存档。

---

## 7. 模块化章节脚本组织与独立 `ENGINE_TEST`

- 正式第一章校验脚本拆分维护于 `src/data/chapters/chapter01/`：
  - `scenes.ts`：场景与镜头索引
  - `events.ts`：标准化事件动作集
  - `choices.ts`：不改变原著主线的开篇选项
  - `dialogues.ts`：忠实核对原著开篇段落的校验节点
  - `storyNodes.ts`：第一章正式节点汇出
- 独立测试套件 `src/data/chapters/chapter01/engineTest.ts`（`isEngineTest: true`，ID 均以 `ENGINE_TEST_` 开头）与正式剧情彻底隔离，可通过游戏顶部“引擎测试”按钮一键启动验证全部剧情引擎能力。
