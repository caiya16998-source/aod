# 《末日方舟》第一部 · 网络请求与缓存策略优化报告 (NETWORK_AND_CACHE_OPTIMIZATION_REPORT.md)

---

## 一、部署现状与 Render 构建排查说明

1. **当前代码仓库类型**：纯前端 SPA（Vite 8 + React 19 + TypeScript，构建产物输出至 `dist/`）。
2. **关于此前 Render 部署报错（`error: lockfile had changes, but lockfile is frozen`）**：
   - 截图中 Render 服务使用了 `bun install --frozen-lockfile && bun run build`（Web Service 模式），由于 `package.json` 移除了 `@types/express` 而 `bun.lock` 仍记录旧依赖导致校验失败。
   - 本项目无后端 Express 路由需求，推荐采用 **Render Static Site**（零冷启动、原生边缘 CDN、自动 Brotli/Gzip 压缩与自定义 HTTP 头），并已在仓库根目录新增 `/render.yaml` 与 `/public/_headers`。
   - **重要提示**：按任务规定，本次优化**未自行触发线上部署**；Render 线上边缘节点的真实缓存命中率、Brotli 压缩率与 TTFB 当前标注为 **`尚未实机验证`**。

---

## 二、已落地的缓存头与路由配置

### 1. `/public/_headers`（Static Site / Edge CDN 通用标准头）
- `/index.html`：`Cache-Control: no-cache, no-store, must-revalidate`（保证新版本发布后用户立即获取最新入口清单，不卡旧版）。
- `/assets/*.js` 与 `/assets/*.css`：`Cache-Control: public, max-age=31536000, immutable`（Vite 带内容哈希的脚本与样式表永久强缓存，二次访问零网络请求）。
- `/assets/scenes/*`、`/assets/portraits/*`、`/assets/audio/*`、`/*` 安全头：`Cache-Control: public, max-age=604800, stale-while-revalidate=86400` + `X-Content-Type-Options: nosniff`（媒体资源缓存 7 天并后台静默更新）。

### 2. `/render.yaml`（Render Static Site 蓝图）
- 显式配置 `runtime: static`、`buildCommand: npm ci && npm run build`、`staticPublishPath: ./dist`。
- 内置 `headers` 策略与 SPA 路由重写规则（`/* -> /index.html`, rewrite），防止子界面刷新出现 404。

---

## 三、请求数与网络效率实测对比（本地 `vite preview` + CDP）

| 网络指标 | 优化前基线 | 优化后实测 | 说明 |
|---|---|---|---|
| 启动期总请求数 | `28 个` | **`20 个`** | 移除首屏 4 个无用脚本分片、2 张非首屏图、2 个 MP3 预拉取 |
| 启动期传输总字节（Desktop Cold） | `10,025,858 B`（`9.56 MB`） | **`1,104,062 B`（`1.05 MB`）** | **净减少 `8.51 MB`（-89.0%）** |
| 启动期 Google Fonts CSS 阻塞 | 同步阻塞（`202 ms` 桌面 / `2,317 ms` 弱网） | **非阻塞异步挂载** | `media="print" onload="this.media='all'"` |
| 热重载传输字节（Desktop Warm） | `2,552 B`（`28` 个 304 协商） | **`1,328 B`（`20` 个 304 协商）** | 本地 `vite preview` 默认不注入 `immutable`，上线 Render Static Site 后 JS/CSS 将从 304 升级为 `0 ms` 磁盘强缓存（Render 线上实测：**尚未实机验证**） |
| 重复请求与资源 404 检查 | 0 个 404 | **0 个 404 / 0 个失败请求** | 通过 `AudioAssetLoader` 并发去重与 `PortraitAssetLoader` 缓存验证 |
| 音频请求优先级 | 默认竞争带宽 | **`fetch(..., { priority: 'low' })` + 首场景后延迟 120ms** | 确保 4.2MB MP3 不再阻塞脚本和首张高清场景图 |
