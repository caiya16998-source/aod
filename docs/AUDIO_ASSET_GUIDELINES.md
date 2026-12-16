# 《末日方舟》第一部 · 音频资产接入与替换指南

## 1. 当前资产状态（真实情况说明）
截至第07阶段开发完成，项目中 `/public/assets/audio/` 目录下**尚未部署正式音频文件**。`src/data/resources/manifest.ts` 中所有音轨均诚实标注为 `status: 'missing'`，由 `AudioAssetLoader` 与 `AudioManager` 执行静默零重试降级，绝不伪造正式音乐或角色配音。

---

## 2. 目录与命名规范

请按以下路径将制作完成的音频资产放入 `public/assets/audio/`：

| 分类 | 目录 | 推荐格式 | 清单示例 ID |
| --- | --- | --- | --- |
| 背景音乐 BGM | `public/assets/audio/bgm/` | `.ogg` (Opus/Vorbis) + 备选 `.mp3` | `BGM_MAIN_MENU`, `BGM_CH01_PROLOGUE`, `BGM_CH02_WARM_CRANE`, `BGM_CH03_ABYSS_BASE`, `BGM_CH04_CREATOR_RETURN`, `BGM_CH05_EIGHT_PROBES`, `BGM_CH06_NEURAL_SYNC`, `BGM_CH07_SILENT_CRUISE`, `BGM_CH08_FOSSIL_ECHO`, `BGM_CH09_CROSS_ASCEND` |
| 场景环境音 Ambient | `public/assets/audio/ambient/` | `.ogg` (无缝循环) | `AMB_HOSPITAL_HALL`, `AMB_HOME_EVENING`, `AMB_SIM_WIND`, `AMB_ARK_ENGINE`, `AMB_CRETACEOUS_HOLO`, `AMB_PACIFIC_OCEAN`, `AMB_DEEP_SPACE` |
| 剧情与交互音效 SFX | `public/assets/audio/sfx/` | `.ogg` / `.wav` | `SFX_SCENE_TRANSITION`, `SFX_HOTSPOT_TRIGGER`, `SFX_CLUE_DISCOVER`, `SFX_ARCHIVE_UNLOCK`, `SFX_UI_CONFIRM`, `SFX_UI_BACK`, `SFX_PROBE_PING`, `SFX_ARK_HOLO_BOOT` 等 |
| 人物语音 Voice | `public/assets/audio/voice/<character>/` | `.ogg` (48kHz 单声道) | `VOICE_LUHENG_*`, `VOICE_LUMO_*`, `VOICE_NIANZHOU_*`, `VOICE_LUHAO_*`, `VOICE_SHENHUI_*`, `VOICE_LUYU_*`, `VOICE_WANGWANG_*` |

---

## 3. 7 名角色语音接口严格隔离规则
1. **绝对隔离陆恒（CH_LUHENG）与陆默（CH_LUMO）**：
   - `CH_LUHENG` 仅绑定陆恒本人配音文件（沉稳、临床外科医生质感）。
   - `CH_LUMO` 仅绑定陆默本人配音文件（第一人称电子意识体、克制冷静），严禁复用陆恒任何语音资源。
2. **其余角色独立文件夹**：
   - `CH_NIANZHOU`（念舟）、`CH_LUHAO`（陆浩）、`CH_SHENHUI`（沈慧）、`CH_LUYU`（陆羽）、`CH_WANGWANG`（汪汪）各自使用独立 `voiceId` 与 `characterId` 校验，缺失文件时自动静默降级显示字幕。

---

## 4. 接入新音频文件三步流程
1. 将对应 `.ogg` 音频文件放入 `public/assets/audio/...` 对齐 `assetPath`。
2. 在 `src/data/resources/manifest.ts` 中将对应 `resourceId` 的 `status` 从 `'missing'` 更新为 `'loaded'`（或部署后由 `AudioAssetLoader` 在运行时按需请求解码）。
3. 在 `src/data/audio/index.ts` 中按需补充时长 `duration`、推荐 `fadeIn`/`fadeOut` 毫秒值、SFX `priority` 与 `dedupeMs` 冷却参数，无需修改 `AudioManager` 内核代码。
