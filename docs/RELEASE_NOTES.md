# 《末日方舟》第一部 · 正式发布说明 (RELEASE_NOTES.md)

- **游戏名称**：《末日方舟》第一部
- **当前版本**：`v1.0.0-rc.1` (Release Candidate 1)
- **游戏类型**：电影化硬科幻网页 AVG / 视觉小说 / 互动叙事游戏
- **技术栈**：React 19, TypeScript, Vite, Three.js, Tailwind CSS, IndexedDB, Web Audio API

---

## 一、 核心内容与剧情范围
本版本完整包含《末日方舟》第一部全部九章正文剧情（共 212 个正式剧情节点）：
1. 第一章《最优解》
2. 第二章《神说》
3. 第三章《江底》
4. 第四章《家》
5. 第五章《念舟》
6. 第六章《陆默》（第一人称 POV 保护）
7. 第七章《方舟·启航》（三人神经驾驶分工）
8. 第八章《陆浩》
9. 第九章《恐龙人》（旺旺解冻、太平洋浮出水面与母舰升空结局）

---

## 二、 核心系统与功能
- **数据驱动剧情引擎 (StoryEngine)**：完整的九章图结构校验、选择分支、条件判定与章节解锁。
- **3D 场景与镜头演出 (SceneManager / CameraManager)**：单实例 WebGLRenderer 生命周期管理，支持程序化降级舞台与热点观察。
- **人物立绘管理 (CharacterManager / PortraitManager)**：48 张高质量 WebP 立绘动态加载、表情、动作与透明度控制。
- **探索与解谜系统**：6 类交互语义热点、线索发现（`ClueManager`）与剧情档案解锁（`ArchiveManager`）。
- **存档与数据持久性**：IndexedDB 异步存储支持自动/手动存档、Schema v3 校验、v1/v2 存档向后迁移及 JSON 备份导入导出。
- **五通道音频体系**：BGM、Ambience、SFX、UI、Voice 五通道独立混音与静默降级。

---

## 三、 资源状态说明
- **人物立绘**：48 张 WebP 立绘文件完整就绪 (`ready`)。
- **3D 场景模型**：正式 GLB 模型暂缺 (`missing`)，当前由 Three.js 程序化降级舞台渲染 (`procedural_fallback`)。
- **音频素材**：正式音频文件暂缺 (`missing`)，当前由五通道静默降级机制容错。

---

## 四、 浏览器与环境要求
- 支持现代浏览器（Chrome、Edge、Firefox、Safari）。
- 建议在桌面端或主流平板/手机浏览器以 16:9 比例全屏或响应式游玩。
- 存档绑定在当前浏览器域名与 IndexedDB 存储中，清除浏览器隐私数据或更换域名可能导致存档重置（可通过 JSON 导出/导入备份）。
