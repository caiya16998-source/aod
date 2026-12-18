# 《末日方舟》第一部 · 资产全量盘点与审计报告 (`ASSET_INVENTORY_AND_AUDIT.md`)

## 一、盘点方法
通过 `find`、`du -sb`、`ffprobe` 与 `npx tsx` 对 `public/assets/` 全部实盘文件与 `src/data/` 注册清单进行了逐文件、逐路径、逐像素的核对，确保清单与磁盘状态 100% 一致。

## 二、静态资产总览（优化前后）

| 资产大类 | 目录路径 | 实际文件数 | 优化前占用 | 优化后占用 | 实盘校验结论 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 正式场景底图（含主菜单背景） | `public/assets/scenes/ch01..ch09/` | **28**（27 场景 + 1 主视觉） | `71,425,030 B` (JPEG 2720x1530) | `5,982,820 B` (WebP 1920x1080) | **全部存在**，`ffprobe` 均校验 `1920x1080` 通过 |
| 正式人物立绘（7 名角色） | `public/assets/portraits/CH_*/` | **51**（WebP） | `15,958,874 B` | `15,958,874 B`（原样保留） | **全部存在**，源码引用的 48 条不同路径缺失 `0` 项 |
| 正式 BGM 配乐 | `public/assets/audio/bgm/` | **3**（MP3） | 在 `aistudio/` 内（`12,761,448 B`） | `12,761,608 B`（目录含元信息） | **全部存在**，`manifest.ts` 已切换为 `status: 'loaded'` |
| 临时导入根目录 | `public/assets/aistudio/` | 46 -> **0** | `101,168,379 B` | **0 B（已删除）** | 已安全移除全部重复副本与调试截图 |
| **资产总计** | `public/assets/` | **82 个正式文件** | **`188,550,803 B`** | **`34,703,402 B`** | **压缩率 81.59%** |

## 三、分章节正式资产映射核对

### 3.1 27 个正式场景 + 1 张主菜单背景（均 `.webp` `1920x1080`）
- **主菜单**：`ch09/SC_MAIN_MENU_BG.webp` (`BG_MAIN_MENU`, `163K`)
- **第一章（4）**：`SC_HOSPITAL_01.webp`、`SC_KINDERGARTEN_01.webp`、`SC_HOME_DINING_01.webp`、`SC_BRIDGE_NIGHT_01.webp`
- **第二章（2）**：`SC_SIM_MEADOW_01.webp`、`SC_GINKGO_TABLE_01.webp`
- **第三章（3）**：`SC_RIVERBED_01.webp`、`SC_HOLO_HOME_FEED_01.webp`、`SC_MOTHERSHIP_HOLO_01.webp`
- **第四章（3）**：`SC_HOME_FIVE_YEARS_01.webp`、`SC_HOME_FLASHBACK_VOTE_01.webp`、`SC_ARK_OBSERVE_HOME_01.webp`
- **第五章（3）**：`SC_ARK_DINING_01.webp`、`SC_PRINT_BAY_01.webp`、`SC_ARK_LOUNGE_01.webp`
- **第六章（3）**：`SC_LUMO_ROOM_01.webp`、`SC_ARK_CORRIDOR_01.webp`、`SC_CULTIVATION_BAY_01.webp`
- **第七章（3）**：`SC_ARK_COMMAND_01.webp`、`SC_ARK_BRIDGE_01.webp`、`SC_RIVER_SILENT_NAV_01.webp`
- **第八章（3）**：`SC_CULTIVATION_BAY_02.webp`、`SC_LUHAO_ROOM_01.webp`、`SC_MUSEUM_01.webp`
- **第九章（3）**：`SC_CRYO_CHAMBER_01.webp`、`SC_PACIFIC_01.webp`、`SC_MOTHERSHIP_01.webp`

### 3.2 七名角色立绘核对
- `CH_LUHENG`（陆恒，独立于陆默）：20 个 `.webp` 文件存在（注：`CH_LUHENG_neutral/serious/worried_pre_rebirth.webp` 与 `calm_pre_rebirth.webp` MD5 一致；`characters/index.ts` 引用 48 个唯一路径无一缺失）。
- `CH_LUMO`（陆默）：5 个 `.webp` 文件。
- `CH_NIANZHOU`（念舟）：7 个 `.webp` 文件。
- `CH_LUHAO`（陆浩）：5 个 `.webp` 文件。
- `CH_SHENHUI`（沈慧）：5 个 `.webp` 文件。
- `CH_LUYU`（陆羽）：5 个 `.webp` 文件。
- `CH_WANGWANG`（旺旺）：4 个 `.webp` 文件。

### 3.3 音频资源状态核对（共 36 条注册轨道）
- **BGM（10 条注册，对应 3 个 MP3 文件，`status: 'loaded'`）**：
  - 主菜单及第 1–3 章：`/assets/audio/bgm/where_we_keep_the_light.mp3`（`4,233,963 B`）
  - 第 4–6 章：`/assets/audio/bgm/where_the_tide_ends.mp3`（`4,204,497 B`）
  - 第 7–9 章：`/assets/audio/bgm/measure_of_the_deep.mp3`（`4,322,988 B`）
- **未制作预留通道（26 条，`status: 'missing'`，静默安全降级）**：
  - Ambient 环境音 9 条（`AMB_*`）
  - SFX 音效 8 条（`SFX_*`）
  - UI 提示音 2 条（`SFX_UI_*`）
  - Voice 7 名角色独立配音接口（`VOICE_*`）

> 说明：由于 `SC_CULTIVATION_BAY_01.webp`（第6章）与 `SC_CULTIVATION_BAY_02.webp`（第8章）原图 MD5 相同、陆恒部分 `pre_rebirth` 表情原图同源，为保护场景和立绘映射关系均完整保留各自文件与命名。
