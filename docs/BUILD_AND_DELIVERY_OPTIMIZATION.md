# 《末日方舟》第一部 · 生产构建与交付分发优化报告 (`BUILD_AND_DELIVERY_OPTIMIZATION.md`)

## 一、构建实测对比（`rm -rf dist && npm run build`）

本次最终构建实测使用 Vite v8.4.4，耗时 `928ms`，转换 `1775` 个模块，**零编译警告（已消除原 `__dirname` 警告）**。

### 1.1 总产物体积对比
| 指标项 | 治理前基线（实测） | 治理后终态（实测） | 降幅 |
| :--- | :--- | :--- | :--- |
| `dist/` 总目录字节数 | `190,335,066 B`（~181.5 MiB） | **`35,919,872 B`**（~34.26 MiB） | **-81.13%**（减少 `154.42 MB`） |
| 主入口 JS Bundle | `1,746.24 kB`（gzip `454.34 kB`） | **`464.26 kB`**（gzip **`105.62 kB`**） | **-73.41%**（gzip **-76.75%**） |

### 1.2 治理后完整构建产物分包清单（实测输出）
| 产物路径 | 原始大小 | Gzip 大小 | 分包作用 |
| :--- | :--- | :--- | :--- |
| `dist/index.html` | `2.02 kB` | `0.85 kB` | SPA HTML 入口 |
| `dist/assets/index-BRTFxXFM.css` | `34.61 kB` | `7.56 kB` | Tailwind CSS 样式表 |
| `dist/assets/index-BtuzUX9b.js` | `464.26 kB` | `105.62 kB` | 游戏引擎内核与视口主逻辑 |
| `dist/assets/react-vendor-cBcbVpsD.js` | `404.35 kB` | `123.00 kB` | React / ReactDOM 运行时（长期强缓存） |
| `dist/assets/story-data-5weHaP-n.js` | `193.77 kB` | `56.90 kB` | 九章剧本、档案、线索及热点结构化数据 |
| `dist/assets/lucide-vendor-DVdMZAGe.js` | `32.71 kB` | `11.88 kB` | 图标组件库 |
| `dist/assets/SettingsPanel-CaAfgkMc.js` | `16.41 kB` | `3.87 kB` | 按需懒加载：设置面板 |
| `dist/assets/SaveLoadPanel-Qx4KJaGS.js` | `15.56 kB` | `3.87 kB` | 按需懒加载：存档读档面板 |
| `dist/assets/ArchivePanel-CKIsgLe0.js` | `14.43 kB` | `4.06 kB` | 按需懒加载：档案系统面板 |
| `dist/assets/DitingInfoPanel-BGJ4yI2r.js` | `8.88 kB` | `3.01 kB` | 按需懒加载：谛听系统资料弹窗 |
| `dist/assets/ChapterSelect-DBNimFbe.js` | `8.38 kB` | `2.46 kB` | 按需懒加载：章节选择页 |
| `dist/assets/ProbeEarthPanel-Cmjy_NY8.js` | `7.13 kB` | `2.58 kB` | 按需懒加载：重返探测地球交互面板 |
| `dist/assets/Hologram-C_ZJttp_.js` | `6.21 kB` | `2.12 kB` | 按需拆分：全息档案浏览组件 |
| `dist/assets/HoloModal-C_fagjFh.js` | `4.27 kB` | `1.49 kB` | 按需拆分：通用全息模态框 |
| `dist/assets/DialogueLogModal-C-77ZGZA.js` | `2.74 kB` | `1.08 kB` | 按需懒加载：对话回顾弹窗 |
| `dist/assets/rolldown-runtime-DRW34idl.js` | `0.29 kB` | `0.23 kB` | Vite/Rolldown 轻量运行时 |

---

## 二、静态站点部署与 HTTP 缓存建议
1. **SPA 部署目录**：直接将 `npm run build` 生成的 `dist/` 作为静态站点根目录发布（支持 Render Static Site、Cloudflare Pages、Nginx、Vercel 等纯静态托管，且已配置绝对根路径 `/assets/...` 资源引用）。
2. **推荐 HTTP 响应头策略**：
   - `index.html`：`Cache-Control: no-cache, no-store, must-revalidate`（确保发版后立即指向最新哈希 JS/CSS）。
   - `/assets/*.js`、`/assets/*.css`（含内容哈希）：`Cache-Control: public, max-age=31536000, immutable`。
   - `/assets/scenes/**/*.webp`、`/assets/portraits/**/*.webp`、`/assets/audio/bgm/*.mp3`：`Cache-Control: public, max-age=604800`（支持跨章切换与重复游玩时走浏览器磁盘缓存，避免重复下行 `~33 MB` 媒体资源）。
