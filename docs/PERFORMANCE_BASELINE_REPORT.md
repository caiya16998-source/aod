# 《末日方舟》第一部 · 全项目性能基线报告 (PERFORMANCE_BASELINE_REPORT.md)

> **测量范围**：优化前的只读生产构建基线（`vite build` + `vite preview --port 4173`，无头 Chromium 1440×900 桌面端与 390×844 / DPR=2 / 1.6 Mbps / 150ms RTT / 4× CPU 降速移动端）。
> **数据原则**：以下全部指标均为实测原始数据；无法在本地容器测得的线上 Render CDN 边缘节点与真机数据统一标注为 `尚未实机验证`。

---

## 一、首次加载性能基线（桌面端冷启动 · 1440×900）

| 指标 | 基线实测值 | 瓶颈定位 |
|---|---|---|
| HTML 文档下载（TTFB / 体积） | `2 ms` / `1,155 B` | 本地 preview 响应极快；缺少外链样式非阻塞降级 |
| `DOMInteractive` | `87 ms` | 静态 HTML 骨架解析正常 |
| `DOMContentLoaded` | `489 ms` | Google Fonts `<link rel="stylesheet">` 同步阻塞渲染树，耗时约 `202 ms` |
| `FCP`（首次内容绘制） | `1,376 ms` | 主菜单背景未设高优 `<link rel="preload">` 且受阻塞 CSS 影响 |
| `LCP`（最大内容绘制） | `2,104 ms` | 主菜单背景图使用 CSS `backgroundImage`，浏览器发现晚、无 `fetchpriority="high"` |
| 主菜单完全可交互耗时（`initElapsedMs`） | `1,801 ms` | 同步执行全量 9 章剧本注册、全图校验与音频启动拉取 |
| 主线程长任务（Long Tasks > 50 ms） | `11 个`（最长 `220 ms`） | 主包解析 + `StoryEngine.validateGraph()` 全图校验 + 初始全量导入 |
| 启动期网络请求总数 | `28 个` | 包含不必要的首屏预下载 |
| 启动期传输总量（Encoded Bytes） | **`10,025,858 B`（`9,790.9 KB` / `9.56 MB`）** | 启动即拉取 `where_the_tide_ends.mp3`（`4.20 MB`）与 `where_we_keep_the_light.mp3`（`4.23 MB`），以及 CH_01 场景+立绘 |
| 启动期 JS 传输体积 | `311,767 B`（`304.5 KB`，9 个请求） | 九章正式剧本与 5 套独立测试套件全部打入首屏 |
| 启动期图片传输体积 | `569,322 B`（`556.0 KB`，3 张图） | 启动即预拉取 CH_01 首场景与陆恒立绘 |
| 启动期字体传输体积 | `571,733 B`（`558.3 KB`，11 个 woff2） | 外部 Google Fonts 分片请求较多 |
| 启动期 CSS 传输体积 | `132,898 B`（`129.8 KB`，2 个请求） | 含阻塞式 Google Fonts CSS |
| 启动期后 JS 堆内存（`performance.memory`） | `13.64 MB` | 全量九章节点与测试脚本驻留内存 |
| 开始游戏 → 第一章首帧显示（`ch1RenderedMs`） | `379 ms`（因启动时已提前下载 CH_01 首图与音频） | 牺牲了首屏 `9.56 MB` 下载换取点击后快速显示 |

### 核心启动瓶颈清单（已通过源码与实测确认）
1. `GameEngine.performInitialize()` 启动时直接导入全部 `PART1_STORY_NODES`（9 章全量剧本）及 5 组独立测试套件（`ENGINE_TEST` / `SCENE_TEST` / `CHARACTER_TEST` / `INTERACTION_TEST` / `SYSTEM_TEST`），并同步执行 `validateGraph()`。
2. 启动期调用 `preloadTier('boot')`、`enterChapter('CH_01')` 与 `playBgm('BGM_MAIN_MENU')`，导致刚进入主菜单即同时发起 **`8.44 MB`** 的双 MP3 下载与 CH_01 资源拉取。
3. `Hologram/index.ts` barrel 导出将全息模态框等次级组件耦合进主链路。
4. `MainMenu.tsx` 背景采用 CSS `backgroundImage`，无 `<link rel="preload" as="image">` 与 `fetchPriority="high"`。

---

## 二、桌面端热重载基线（缓存二次访问）

| 指标 | 基线实测值 | 问题诊断 |
|---|---|---|
| `initElapsedMs` | `766 ms` | 虽资源协商走 304，但仍需重新执行全量剧本与全图校验 |
| `DOMContentLoaded` / `FCP` / `LCP` | `36 ms` / `808 ms` / `808 ms` | `28` 个请求全部触发 HTTP 304 协商，无 `immutable` 零请求强缓存 |
| 强缓存命中数（`from memory/disk cache`） | `0 / 28` | 缺少 `_headers` / `Cache-Control: immutable` 配置 |
| 长任务数 | `2 个`（`53 ms`、`52 ms`） | 主线程仍重复解析大型首屏模块 |

---

## 三、移动端弱网模拟基线（390×844，DPR=2，1.6 Mbps / 150 ms RTT，4× CPU）

| 指标 | 基线实测值 | 说明 |
|---|---|---|
| `initElapsedMs` | **`9,841 ms`（9.84 秒）** | 首屏双音频与大包阻塞导致近 10 秒才完全进入主菜单可交互态 |
| `DOMContentLoaded` | `2,930 ms` | Google Fonts 阻塞 `2,317 ms` |
| `FCP` / `LCP` | `3,708 ms` / **`9,032 ms`** | 主菜单背景被非首屏图片与 8.4MB 音频抢占带宽 |
| 长任务数（4× CPU） | `8 个`（峰值 `294 ms`） | 主包 JS 编译与初始化卡顿明显 |
| 真机实测（iOS Safari / Android Chrome / Render CDN） | **尚未实机验证** | 仅完成本地 Chromium CDP 弱网/降速模拟 |

---

## 四、运行时与构建体积基线

| 维度 | 基线实测值 | 瓶颈定位 |
|---|---|---|
| 打字机逐字渲染帧率（90 帧采样） | **`43.3 FPS`**（平均帧耗时 `23.1 ms`，峰值 `83.3 ms`） | `dialogueManager` 每字符触发全局 `GameState` 通知及历史数组克隆，引发全树重渲染 |
| 90 帧内掉帧数（> 33.4 ms） | **`13 / 90`（14.4%）** | 同上，且 `CameraManager` 空闲时仍持续占用 rAF 循环 |
| 单次推进评估耗时（60 步平均） | **`46.07 ms`** | 频繁全量状态同步与无 `React.memo` 隔离 |
| 手动存档窗口耗时 / 读档窗口耗时 | `374 ms` / `504 ms` | 包含 UI 打开与全量状态切换等待窗口 |
| 构建产物 `dist/` 总体积 | `33,716,633 B`（`32.15 MB`，100 个文件） | 含 30 张场景 WebP（`6.08 MB`）、51 张立绘 WebP（`12.73 MB`）、3 首 MP3（`12.17 MB`）及未拆分的 JS 单体（`1.14 MB` 未压缩） |
| 控制台报错 / 未捕获异常 | `0` / `0` | 基线功能正常 |
