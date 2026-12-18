# 《末日方舟》第一部 · 回归测试、数据校验与兼容性报告 (`REGRESSION_AND_COMPATIBILITY_REPORT.md`)

## 一、程序化回归与结构化数据校验结果（实测）

通过 `npx tsx` 对核心数据层、剧情图连通性、引擎防护机制及本地实盘资源进行了自动化校验；通过 `npm run lint`（`tsc --noEmit`）与 `npm run build`（`vite build`）进行了全量编译类型检查。

| 校验项目 | 校验手段 | 实测结果 |
| :--- | :--- | :--- |
| **TypeScript 全量类型校验** | `npm run lint` (`tsc --noEmit`) | **通过**（零报错、零类型冲突） |
| **生产构建验证** | `npm run build` + `compile_applet` | **通过**（1775 模块成功编译，零 `__dirname` 警告） |
| **九章规模与正式节点统计** | `PART1_CHAPTERS` / `STORY_NODES` 扫描 | **9 章、212 个正式节点** + `10` 个 `ENGINE_TEST` 节点，总数 `222` |
| **全剧本有向图连通性 (`validateGraph`)** | `StoryEngine.validateGraph()` | **`valid: true`**，`duplicateNodeIds: []`、`brokenNextLinks: []`、`brokenChoiceLinks: []`、`unknownSpeakerIds: []` |
| **场景与镜头清单核对** | `PART1_SCENES` / `PART1_SHOTS` 扫描 | **27 个正式场景 + 28 个正式镜头**，另含 `SC_MAIN_MENU_BG` |
| **七名角色与第6章第一人称视角防护** | `CharacterManager.executePresentation()` | 7 名角色独立；第6章 `CH_LUMO` `perspectiveMode === 'first_person'` 时调用陆默立绘出场返回 `{ skippedByPovGuard: true }`，`stageCount === 0`（严禁自我出镜立绘，隔离 `CH_LUHENG` 与 `CH_LUMO`） |
| **档案 / 线索 / 热点数量核对** | `data/archives` / `data/clues` / `data/hotspots` | **28 份档案、14 条线索、13 个交互热点**完整保留 |
| **28 张场景图实盘与分辨率** | `fs.existsSync` + `ffprobe` | **28/28 存在**，均为 `1920x1080` WebP（缺失 `0` 张） |
| **48 条立绘路径实盘存在性** | `characters/index.ts` 全路径扫描 | **48/48 唯一路径全存在**（磁盘 51 个 `.webp` 文件，缺失 `0` 张） |
| **10 条 BGM 与 `manifest.ts` 就绪度** | `AUDIO_TRACKS` + `RESOURCE_MANIFEST` | **10/10 BGM 映射存在**，对应磁盘 3 首 MP3；`manifest` 已就绪 `45` 项（28 场景 + 7 立绘 + 10 BGM），26 项预留音效/环境音/语音安全标记为 `missing` |
| **SaveManager Schema v3 迁移兼容性** | v1 历史存档构造导入 `SaveManager` | 成功迁移升级至 Schema v3（正确保留/补全版本、槽位字段与默认快照字段，无崩溃） |
| **残留旧引用全局检索** | `grep` 扫描 `src/` 与 `index.html` | `three`、`aistudio`、`.jpeg` 残留引用 **0 条** |

---

## 二、测试套件可用性核对
为保障后续 QA 回归，以下 5 套测试模式与入口在治理后均保持完整可访问：
- `ENGINE_TEST`（引擎核心步进与分支测试节点，10 节点）
- `SCENE_TEST_01–05`（改由轻量 CSS/SVG 空间测试舞台承接，支持镜头推拉与第一人称视角拖拽）
- `CHARACTER_TEST_01–07`（7 位角色立绘与表情切换演练）
- `INTERACTION_TEST_01–08`（热点观察、线索收集、全息面板触发）
- `SYSTEM_TEST_01–12`（音频通道、存档读档、章末转场检查）

---

## 三、未在真实浏览器实测的项目（诚实声明）
受限于当前无头 CLI 验证环境，以下依赖真实浏览器 DOM、用户鼠标/触摸手势与 Web Audio API 的交互链路**未测量**，建议人工进入预览界面核验：
1. 主菜单及第 1–9 章真实点击“开始游戏 / 切换章节”后的 MP3 BGM 实际出声、音量平滑淡入淡出与静音切换；
2. 点击游戏内“设置 / 档案 / 存档读档 / 章节选择”等懒加载弹窗的首次弹出视觉反馈与 `localStorage` 跨刷新读档；
3. 各分辨率屏幕下立绘定位、剧情对话逐字打印节奏与热点点击坐标准确性。
