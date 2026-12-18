# 《末日方舟》第一部 · 最终工程验收报告 (`FINAL_ENGINEERING_ACCEPTANCE.md`)

## 一、工程治理总评
《末日方舟》第一部已完成全项目架构梳理、冗余 3D 与死代码清理、101 MB 临时/重复资产移除、28 张正式场景图 `1920x1080` WebP 压缩、BGM 失效根因修复（`manifest.ts` 同步 + 迁移 MP3）、渲染频率与预加载优化、Vite 生产分包与懒加载改造，以及 59 篇混乱文档的标准化归档治理。

所有核心剧情内容（9 章、212 个正式节点、27 正式场景、28 正式镜头、7 名独立角色、28 档案、14 线索、13 热点、Schema v3 存档兼容）均在零破坏前提下完整保留。

---

## 二、验收交付物索引（`docs/`）
1. `docs/PROJECT_WIDE_AUDIT.md` — 全项目审计对比总表与关键根因汇总
2. `docs/FILE_CLEANUP_REPORT.md` — 死文件、临时测试截图及冗余依赖清理清单
3. `docs/ASSET_INVENTORY_AND_AUDIT.md` — 82 个实盘正式资产逐项盘点与分章映射核对
4. `docs/MARKDOWN_DOCUMENT_GOVERNANCE.md` — 59 篇旧文档去留、归档与新目录规范
5. `docs/ARCHITECTURE_SIMPLIFICATION_REPORT.md` — 去 Three.js 重构、测试舞台轻量化与 UI 占位文案清理
6. `docs/DEPENDENCY_AND_CONFIG_AUDIT.md` — `package.json` 精简、Vite 分包配置与 `metadata.json` 约束说明
7. `docs/PERFORMANCE_OPTIMIZATION_REPORT.md` — 每秒重渲染修复、WebP 压缩、LRU 缓存与未来节点预加载
8. `docs/BUILD_AND_DELIVERY_OPTIMIZATION.md` — `npm run build` 产物体积实测对比与静态部署缓存策略
9. `docs/REGRESSION_AND_COMPATIBILITY_REPORT.md` — `validateGraph`、`tsc`、存档迁移及资源校验实测报告
10. `docs/FINAL_ENGINEERING_ACCEPTANCE.md` — 最终工程验收、风险保留清单与人工确认项（本报告）

---

## 三、因风险而保留的项目
以下项目为保护游戏现有功能稳定性或遵守平台运行契约而故意保留：
1. **`SC_CULTIVATION_BAY_01.webp`（第6章）与 `SC_CULTIVATION_BAY_02.webp`（第8章）**：虽图像内容 MD5 相同，但分属不同章节独立场景 ID 与镜头配置，保留各自文件以确保后续第8章单独替换美术时零耦合。
2. **`CH_LUHENG` 部分 `pre_rebirth` 同源表情文件**：`neutral` / `serious` / `worried` 目前与 `calm_pre_rebirth.webp` 同源，保留独立命名路径以确保 48 条立绘状态映射无 404。
3. **26 条未制作音频预留槽位**：`AMB_*`（9）、`SFX_*`（8）、`SFX_UI_*`（2）、`VOICE_*`（7）在 `manifest.ts` 保留 `status: 'missing'`，运行时自动静默跳过，为后续补录音效/配音保留零改动热插拔接口。
4. **5 套开发测试模式数据与入口**：`ENGINE_TEST` 与 `SCENE/CHARACTER/INTERACTION/SYSTEM_TEST` 相关数据模块完整保留，供后续内容迭代回归使用。
5. **`metadata.json` 平台字段**：保留 `majorCapabilities` 与原有应用名，遵守平台运行环境规范。

---

## 四、需人工打开浏览器最终确认的事项
1. 进入游戏主菜单与第 1 / 4 / 7 章，确认浏览器用户手势解锁后 3 首正式 MP3 BGM 正常出声、音量滑块及跨章切换无异常；
2. 逐一体验懒加载面板（章节、档案、存档/读档、设置）与第 6 章第一人称探索热点交互，确认画面、立绘渲染及 `localStorage` 存档读写无误。
