# 《末日方舟》第一部 · 第07阶段：存档系统加固与统一电影化音频系统

## 1. 阶段定位
第07阶段在不推翻第01–06阶段架构、保留 Schema v3 存档结构、不改动九章主线剧情与人物身份隔离的前提下，完成两大基础设施升级：
1. **存档与设置系统可靠性加固**（`SaveManager.ts` / `SettingsManager.ts` / `GameEngine.ts`）
2. **统一 5 通道电影化音频管理与按需加载系统**（`AudioTypes.ts` / `AudioAssetLoader.ts` / `AudioManager.ts` / `src/data/audio/index.ts` / `src/data/resources/manifest.ts`）

---

## 2. 存档系统加固说明

### 2.1 Schema v3 兼容与迁移
- 保持 `GAME_CONFIG.saveSchemaVersion = 3`。
- `SaveManager.migrateSaveData()` 支持 v1 / v2 / v3 存档无损补全与平滑迁移（补齐 `storyRuntimeStatus`、`activePortraits`、`discoveredClues`、`readClues`、`completedHotspots`、`readArchives` 等字段）。
- `SaveManager.assertValidRawSave()` 拦截缺字段（`saveId`、`chapterId`、`sceneId`）、非法 JSON 与高于 v3 的未知版本（`schemaVersion > 3`），防止损坏或高版本存档静默覆盖。

### 2.2 并发写入与防抖队列
- **串行 FIFO 写入链**：`SaveManager.writeChain` 严格串行化所有自动存档与手动存档事务，避免 IndexedDB 并发写覆盖。
- **Epoch 过期拦截**：`nextSlotEpoch` 与 `nextAutoSaveEpoch`（统一映射 `SAVE_AUTO`）保证较旧异步请求不会覆盖更新时间戳的快照。
- **自动保存去重与节奏控制**：`GameEngine.scheduleAutoSave()` 在 `typing` 逐字演出期间延后触发，待 `DIALOGUE_COMPLETE`、关键选择、线索发现、档案解锁、一次性热点完成或章节进入时防抖写入；`createAutoSave()` 对重复摘要自动跳过写入。
- **存储预算裁剪与异常暴露**：写入前 `trimForStorageBudget()` 将 `dialogueHistory` 控制在 200 条内；`armSimulatedWriteFailure()` 可用于验证存储异常时 UI 真实报错而不误报成功。

### 2.3 JSON 备份导出 / 导入防损坏
- 备份格式标识：`format: "doomsday-ark-save-backup"`，`schemaVersion: 3`。
- 导入限制：拒绝空内容、>5MB 超限文件、非法 JSON、缺失核心字段或未知高版本；先全量校验通过后再批量落盘。

---

## 3. 统一 5 通道音频系统

### 3.1 通道架构（单一 `AudioContext` + `masterGain` + 5 路 `GainNode`）
| 通道 | 用途 | 对应设置项 |
| --- | --- | --- |
| `bgm` | 主菜单、章节主题、高潮与片尾旋律 | `bgmVolume` / `bgmEnabled` |
| `ambient` | 医院走廊、家庭夜晚、江底风声、方舟舱室、海洋、深空环境循环 | `ambientVolume` / `ambientEnabled` |
| `sfx` | 镜头转场、热点触发、线索发现、档案解锁等一次性音效 | `sfxVolume` / `sfxEnabled` |
| `voice` | 7 名角色独立语音接口（`CH_LUHENG` ≠ `CH_LUMO`） | `voiceVolume` / `voiceEnabled` |
| `ui` | 主菜单确认、存档写入/读取、面板返回等操作反馈 | `uiVolume` / `uiEnabled` |

全局主静音（`muted`）与主音量（`masterVolume`）统一通过 `SettingsManager.sanitize()` 校验持久化至 `localStorage`。

### 3.2 关键稳定性机制
- **按需加载与缺失零重试**：`AudioAssetLoader` 识别 HTTP 404/410 与 Vite SPA fallback（`text/html`），登记为 `missing` 后静默降级，不再无限重试；并发相同路径通过 `inFlightBySrc` 合并去重；支持 `pruneUnusedCache()` 仅清理零引用缓存。
- **BGM 连续性与交叉淡入淡出防重叠**：切换同曲目不停顿重播；快速连切时通过 `bgmRequestSeq` 与旧定时器取消机制防止多首 BGM 叠音。
- **SFX 并发限流与重复冷却**：全局并发上限、优先级淘汰与 `dedupeMs` 冷却窗口防爆音。
- **自动播放解锁与切后台**：浏览器策略拦截时设置 `autoplayBlocked: true` 并仅记录最新 BGM/Ambient，用户在主菜单、顶栏或设置页点击手势解锁后立即恢复；`visibilitychange` 切后台自动挂起上下文，回到前台无缝恢复而不重启 BGM。
- **7 名角色语音接口隔离**：`VOICE_LUHENG_SAMPLE`、`VOICE_LUMO_SAMPLE`、`VOICE_NIANZHOU_SAMPLE`、`VOICE_LUHAO_SAMPLE`、`VOICE_SHENHUI_SAMPLE`、`VOICE_LUYU_SAMPLE`、`VOICE_WANGWANG_SAMPLE` 均通过独立 `characterId` 鉴权；对话推进/跳过及读档自动中断旧语音，且读档恢复（`restored: true`）绝不重复回放历史节点语音与音效。

---

## 4. 独立 `SYSTEM_TEST_01` ~ `12` 校验套件
所有第07阶段测试场景、镜头、节点与调试音轨均以 `SYSTEM_TEST_` 命名并标记 `isSystemTest: true`，可在顶栏“系统测试”按钮进入调试，退出时自动清理并返回第一章，绝不污染九章正篇与存档。
