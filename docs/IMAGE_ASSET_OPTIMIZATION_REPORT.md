# 《末日方舟》第一部 · 图片与多媒体资产审计及优化报告 (IMAGE_ASSET_OPTIMIZATION_REPORT.md)

> **约束声明**：遵照严格保护正式美术资产的要求，本阶段**未删除、未降画质重压缩、未改写** `public/assets/` 下任何正式场景图、人物立绘与背景音乐；已完成全库逐文件像素/编码/体积审计，并给出安全加载优化与下一步可选瘦身方案供确认。

---

## 一、全库正式资产普查数据（实测扫描 84 个文件）

| 资产类别 | 文件数 | 磁盘总体积 | 平均单文件体积 | 像素分辨率分布 | 编码格式 |
|---|---|---|---|---|---|
| **正式场景图**（`public/assets/scenes/`） | `30` | `6,378,214 B`（`6,228.7 KB`） | `207.6 KB` | 全部 `1920×1080`（30/30） | WebP（`VP8`） |
| **正式主立绘**（`public/assets/portraits/*` 非头像） | `37` | `8,343,450 B`（`8,147.9 KB`） | `220.2 KB` | `1200×1800`（32张）、`1488×1800`（5张） | WebP（`VP8X` 含 Alpha） |
| **人物头像/缩略图**（`*_avatar.webp` / `*_thumbnail.webp`） | `14` | `5,001,728 B`（`4,884.5 KB`） | `348.9 KB` | **`1600×2500` / `1728×2304` / `2048×2048`** | WebP（`VP8X`） |
| **背景音乐**（`public/assets/audio/bgm/`） | `3` | `12,761,448 B`（`12,462.4 KB`） | `4,154.1 KB` | — | MP3 |
| **总计** | **`84`** | **`32,484,840 B`（`30.98 MB`）** | — | — | — |

### 典型高体积资产清单（Top 5 场景 / 立绘 / 超大缩略图）
- **最大场景图（1920×1080 WebP）**：
  1. `ch02/SC_GINKGO_TABLE_01.webp`：`614.1 KB`
  2. `ch02/SC_SIM_MEADOW_01.webp`：`473.8 KB`
  3. `ch01/SC_KINDERGARTEN_01.webp`：`471.3 KB`
  4. `ch08/SC_MUSEUM_01.webp`：`417.9 KB`
  5. `ch09/SC_PACIFIC_01.webp`：`341.5 KB`
  - 最小场景图：`ch06/SC_LUMO_ROOM_01.webp`（`36.9 KB`）、`ch05/SC_PRINT_BAY_01.webp`（`89.7 KB`）。
- **最大主立绘（1200×1800 WebP）**：
  1. `CH_SHENHUI_gentle_home_daily.webp`：`355.5 KB`
  2. `CH_LUMO_focused_neural_pilot.webp`：`351.0 KB`
  3. `CH_LUMO_serious_neural_pilot.webp`：`308.3 KB`
- **异常超大头像/缩略图（关键优化机会）**：
  - 全库 7 张 `*_thumbnail.webp` 分辨率高达 **`2048×2048`**（单张 `198.7–448.5 KB`，如 `CH_LUYU_thumbnail.webp` `448.5 KB`、`CH_LUMO_thumbnail.webp` `412.2 KB`）。
  - 全库 7 张 `*_avatar.webp` 分辨率高达 **`1600×2500`** 或 **`1728×2304`**（单张 `203.2–528.5 KB`，如 `CH_LUMO_avatar.webp` `528.5 KB`、`CH_SHENHUI_avatar.webp` `514.0 KB`）。
  - 这 14 张图合计占用 **`4.77 MB`（占全库人物立绘总大小的 37.5%）**，但实际界面中（如 `HoloArchiveViewer.tsx` 人物档案卡片）仅以小尺寸展示！

---

## 二、已落地的运行时图片加载优化（无损原图）

1. **主菜单首屏唯一图优先**
   - `MainMenu.tsx` 将背景改为直接 `<img>` + `fetchPriority="high"` + `decoding="async"`，配合 `index.html` `<link rel="preload" as="image">`；取消启动期预拉取 `SC_HOSPITAL_01.webp` 和 `CH_LUHENG_tired_pre_rebirth.webp`，首屏图片请求由 `3 张 (556.0 KB)` 降至 **`1 张 (166.7 KB)`（-70.7%）**。
2. **后台异步解码，消除切换掉帧**
   - `SceneManager.preloadImage()` 与 `PortraitAssetLoader.fetchImageInternal()` 在图片 `onload` 后主动调用 `await img.decode().catch(() => undefined)`，在离屏阶段完成光栅化解码，避免切换场景与立绘瞬间卡顿主线程。
3. **次级视图懒加载**
   - `ChapterSelect.tsx`、`ArchivePanel.tsx`、`HoloArchiveViewer.tsx` 中的缩略图与档案配图统一启用 `loading="lazy"` + `decoding="async"`，未滚动或未打开对应分类时不发起图片请求。
4. **场景与立绘按需邻近加载 + LRU 裁剪**
   - 仅当前场景与紧邻下一场景参与预加载；切换章节与读档时通过 `characterManager.pruneUnusedAssetCache(12)` 自动清理空闲离场立绘引用。

---

## 三、待用户确认的后续资产瘦身建议（当前未修改任何文件）

> 因遵守“不得擅自删改或重压正式原图”原则，以下高收益优化仅作为方案列出，如需执行可随时确认：

1. **【高收益 · 零感知画质损失】头像与缩略图尺寸对齐**：
   - 将 7 张 `*_thumbnail.webp`（`2048×2048`）缩放至 `320×320` 或 `512×512` WebP；将 7 张 `*_avatar.webp`（`1600×2500` / `1728×2304`）缩放至 `384×512` WebP。
   - 预计可使这 14 张文件从 **`4,884.5 KB` 降至 `~350–500 KB`**，净减少构建与传输体积约 **`4.4 MB`**（-90%）。
2. **【高收益 · 移动端自适应】场景图响应式双档（`1920w` + `1280w` AVIF/WebP）**：
   - 对 `SC_GINKGO_TABLE_01.webp`（`614 KB`）、`SC_SIM_MEADOW_01.webp`（`474 KB`）、`SC_KINDERGARTEN_01.webp`（`471 KB`）等少数超过 `400 KB` 的场景补充 AVIF 或 1280px 移动端变体，可在弱网移动端再降 `35%–55%` 图片流量。
3. **【音频流式化】** 3 首 BGM（共 `12.17 MB` MP3）目前已完全从启动首屏移除；未来可考虑在桌面端保持 192kbps MP3/AAC，或在移动端按 Opus/96kbps 压制，可再缩减 ~50% 音频流量。
