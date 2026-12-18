# 《末日方舟》第一部 · 无效文件与遗留资源清理报告 (`FILE_CLEANUP_REPORT.md`)

## 一、清理原则
仅删除经 `grep` 全局引用检索与文件系统校验确认**无任何运行时引用或已存在规范正式副本**的文件；严禁删除 27 张正式场景图、7 名角色 51 张立绘、3 首正式 BGM 及九章数据与测试套件。

## 二、代码与空目录清理清单

| 清理对象 | 大小 / 行数 | 清理原因 | 影响验证 |
| :--- | :--- | :--- | :--- |
| `src/App.tsx` | 8 行 | 入口 `src/main.tsx` 直接挂载 `./app/GameApp`，该文件无任何被引用关系 | `tsc --noEmit` 与 `vite build` 通过 |
| `src/assets/assetRoots.ts` | 15 行 | 静态未引用路径映射表，且无导出消费方 | 全局 `grep` 零引用 |
| `src/assets/images/`（空目录） | 0 文件 | 遗留空目录，移除后整个死 `src/assets/` 目录已清理 | 构建产物零影响 |

## 三、`public/assets/aistudio/` 冗余导入目录清理（101,168,379 B）

在确认将唯一正式使用的 3 首 BGM `.mp3` 文件安全迁移至 `public/assets/audio/bgm/` 后，清理了整个 `public/assets/aistudio/` 目录（共 46 个文件）：

| 类别 | 数量 | 总大小（约） | 处理方式与依据 |
| :--- | :--- | :--- | :--- |
| 场景 JPEG 原图重复副本（含 `Gemini_Generated_Image__1__14469762.jpeg` 主菜单原图） | 28 个 | ~71.4 MB | `public/assets/scenes/` 已有完全一致的 MD5 正式文件（现已转为 1920x1080 WebP），并已更新 `GameViewport.tsx` 主菜单指向 `/assets/scenes/ch09/SC_MAIN_MENU_BG.webp` |
| 未被引用的遗留 JPEG (`4.______d03b34ab.jpeg`) | 1 个 | ~2.23 MB | `src/` 与 `docs/` 均无任何引用 |
| 原始立绘 JPEG（`LUHAO`/`LUMO`/`LUYU`/`NIANZHOU`/`SHENHUI`/`WANGWANG`） | 7 个 | ~12.4 MB | 已全部规范转换并保存在 `public/assets/portraits/`（51 个 WebP），源码无任何 `.jpeg` 立绘引用 |
| 历史对话上传的调试截图 PNG（`image_*.png`） | 6 个 | ~2.3 MB | 对话截图，非游戏资产，零源码引用 |
| 原始剧本文档（`_________ce57f01b.md`） | 1 个 | ~102 KB | 已拆分为 `src/data/chapters/chapter01..09`，运行时无引用 |
| 正式 BGM 配乐（`Where_We_Keep_The_Light_*.mp3`, `Where_the_Tide_Ends_*.mp3`, `Measure_of_the_Deep_*.mp3`） | 3 个 | `12,761,448 B` | **保留并正式归位**至 `public/assets/audio/bgm/`（命名为小写规范文件名） |

## 四、场景原图格式升级清理
- `public/assets/scenes/ch01..ch09/` 下原有的 28 张高分辨率 JPEG（`2720x1530`，合计 `71,425,030 B`）已全部经 `ffmpeg` 转码为 `1920x1080` WebP（合计 `5,982,820 B`），通过 `ffprobe` 校验分辨率无误后删除原 `.jpeg` 文件。

## 五、文档清理清单
详见 `docs/MARKDOWN_DOCUMENT_GOVERNANCE.md`：历史 9 篇阶段文档移入 `docs/archive/stages/`，删除 34 篇 6–57 行的占位/重复/过时报告。
