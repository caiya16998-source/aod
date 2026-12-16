# 《末日方舟》第一部网页 AVG 游戏 · 第 01 阶段技术架构与验收说明

- **项目名称**：《末日方舟》（第一部）
- **当前版本**：`0.1.0-stage01`
- **本阶段目标**：总体项目分析、技术架构设计、真实工程目录建立、核心数据结构与模块骨架搭建、九章注册、统一资源占位与最小可运行入口验证。

---

## 1. 原有项目技术栈分析

| 项目项 | 原有现状 | 处理策略 |
|---|---|---|
| 前端框架 | React `19.0.1` + ReactDOM `19.0.1` | 保留并扩展模块化组件与自定义 Hook |
| 类型系统 | TypeScript `7.0.2` (`tsc --noEmit`) | 保留并建立全量领域数据结构接口 |
| 构建工具 | Vite `8.3.0` + `@vitejs/plugin-react` | 保留，端口 `3000`，保留资源拷贝插件 |
| 样式方案 | Tailwind CSS `4.3.3` (`@tailwindcss/vite`) | 保留并新增 `src/styles/tokens.css` 统一硬科幻视觉变量 |
| 图标库 | `lucide-react` `0.546.0` | 保留用于交互功能性图标 |
| 3D 渲染 | 原先未安装 | 仅最小必要引入 `three` 与 `@types/three` |
| 持久化 | 原先无游戏存档层 | 采用浏览器原生 `IndexedDB`（存档）与 `localStorage`（设置），零额外依赖 |
| 既有服务端依赖 | `express`、`dotenv`、`@google/genai` | 按“不随意删除原有配置”原则予以保留 |

---

## 2. 总体架构与模块职责

核心架构遵循三大分离原则：**剧情系统与渲染系统分离、游戏数据与程序逻辑分离、场景资源与人物资源分离**。

```
React UI Components (src/components/*, src/app/*)
        │  (通过 useGameEngine 订阅只读快照 & 调用公开指令)
        ▼
   GameEngine (src/game/core/GameEngine.ts)
   ├── EventBus / GameState / GameConfig / ResourceManager
   ├── Story Subsystem:   StoryEngine ─► ChapterManager / DialogueManager / ChoiceManager
   ├── Scene Subsystem:   SceneManager ─► CameraManager / TransitionManager / HotspotManager
   ├── Character System:  CharacterManager ─► PortraitManager
   ├── Audio Subsystem:   AudioManager
   ├── Archive Subsystem: ArchiveManager
   └── Storage Subsystem: SaveManager (IndexedDB) / SettingsManager (localStorage)
        ▲
        │  (统一纯数据注册，无硬编码素材路径)
   Data Layer (src/data/chapters/chapter01..09, characters, scenes, dialogues, hotspots, audio, archives, resources)
```

### 性能与稳定性基线
1. **单一 Three.js 渲染器**：`SceneManager` 在独立 DOM `ref` 容器中创建唯一 `WebGLRenderer`，组件卸载或场景切换时递归释放几何体、材质与纹理。
2. **软件 WebGL 守护**：通过 `WEBGL_debug_renderer_info` 检测软件渲染器（如 SwiftShader/llvmpipe），仅调节像素比、抗锯齿、阴影与帧步进，不改变任何游戏逻辑与布局。
3. **无阻塞资源降级**：所有资源均以统一 ID 注册于 `ResourceManager`；素材未就绪时标记为 `missing` 并返回统一占位元数据，绝不因单一资源缺失阻断运行。
4. **零渲染循环 GC 分配**：`CameraManager` 在模块顶层预分配可复用向量，以帧率无关指数平滑阻尼执行镜头过渡。

---

## 3. 原著九章注册与剧情保护锚点

| 章节 ID | 章节标题 | 叙事视角 | 起始场景 ID | 原著保护锚点 |
|---|---|---|---|---|
| `CH_01` | 第一章《最优解》 | 陆恒（第三人称限知） | `SC_HOSPITAL_01` | 市一医院确诊、白色玩具邮轮、餐桌方舟对话、跨江大桥坠江与江底巨物接纳 |
| `CH_02` | 第二章《神说》 | 陆恒（第三人称限知） | `SC_SIM_MEADOW_01` | 医疗舱苏醒、模拟草地、蝉衣、谛听、悬浮椅、金色银杏树纳米餐食 |
| `CH_03` | 第三章《江底》 | 陆恒（第三人称限知） | `SC_RIVERBED_01` | 五十米江底舱室、五年身体重塑、息壤、地下探针网络与盲区、黑色十字架母舰 |
| `CH_04` | 第四章《家》 | 沈慧/陆羽/陆恒（多线） | `SC_HOME_FIVE_YEARS_01` | 五年多摆碗筷、学区房家庭投票、十岁陆羽成长、收起全家福与陆恒释怀 |
| `CH_05` | 第五章《念舟》 | 陆恒（第三人称限知） | `SC_ARK_DINING_01` | 家常早餐、打印区等待、酒红风衣人形终端登场与“念舟”命名 |
| `CH_06` | 第六章《陆默》 | **陆默（第一人称 POV）** | `SC_LUMO_ROOM_01` | 陆默独立 ID (`CH_LUMO`)、极简白室苏醒、四百米长廊、培育区八个人格与高级脑组织真相 |
| `CH_07` | 第七章《方舟·启航》 | 陆默/陆恒（多线） | `SC_ARK_COMMAND_01` | 陆恒决策、陆默神经驾驶、念舟统筹分工，神经链路合体启航与四级微震新闻 |
| `CH_08` | 第八章《陆浩》 | 陆浩（第三人称限知） | `SC_MUSEUM_01` | 陆浩苏醒、浅滩避险与清淤机器人、史前卧室、历史博物馆与独立冷冻室恐龙人 |
| `CH_09` | 第九章《恐龙人》 | 陆浩/多线视角 | `SC_CRYO_CHAMBER_01` | 旺旺解冻、翻译器校准与命名、太平洋浮出平台，最终升空飞向黑色十字架母舰 |

---

## 4. 后续开发路线（第 02 阶段起）

1. **第 02 阶段**：完善对话逐字器、演出时间轴、全息 UI 弹窗（谛听全息面板/地下探针地球仪/成绩单与家庭影像）及第一章《最优解》完整可玩分镜。
2. **第 03 阶段**：接入正式 GLTF/3D 场景加载管线、2D 人物立绘与多表情差分资源，分章节推进第二至五章完整剧情。
3. **第 04 阶段**：实现第六章陆默第一人称观察体验、第七章指挥室/驾驶室神经对接交互、第八至九章博物馆探索、旺旺互动及太平洋升空终章演出。
4. **第 05 阶段**：全量音频接入、移动端触控与画质分级调优、全章回归测试与正式部署发布。
