# 《末日方舟》第一部 · 依赖、配置与构建环境审计报告 (`DEPENDENCY_AND_CONFIG_AUDIT.md`)

## 一、依赖精简与移除明细
经核查 `src/` 全部源码导入关系，清除了旧 3D 渲染管线及未使用的服务端/AI 包，`package.json` 依赖总量由 `10 dependencies + 9 devDependencies` 精简为 `6 dependencies + 8 devDependencies`。

### 1.1 已移除依赖（5 项）
| 包名 | 原所属区 | 移除原因 |
| :--- | :--- | :--- |
| `three` | `dependencies` | 正式 27 场景已全面采用高清图片方案，仅 `SCENE_TEST` 测试舞台使用；已完成纯 TS 透视数学与 CSS/SVG 测试视口替代 |
| `@types/three` | `devDependencies` | 随 `three` 移除 |
| `@google/genai` | `dependencies` | 源码零导入，本单机 AVG 产品不包含生成式 AI 运行时调用 |
| `express` | `dependencies` | 本项目为纯前端 Vite SPA 构建产物（`vite build`），无后端运行入口 `server.ts` |
| `@types/express` / `dotenv` | `devDependencies` / `dependencies` | 随 `express` 及服务端冗余配置一并移除，零源码引用 |

### 1.2 保留核心依赖（实盘清单）
- **运行与构建核心 (`dependencies`)**：`react` (`^19.0.1`)、`react-dom` (`^19.0.1`)、`lucide-react` (`^0.546.0`)、`vite` (`^8.3.0`)、`@vitejs/plugin-react` (`^6.1.1`)、`@tailwindcss/vite` (`^4.3.3`)。
- **开发与类型检查工具 (`devDependencies`)**：`typescript` (`^7.0.2`)、`tsx` (`^4.21.0`)、`@types/node` (`^22.14.0`)、`@types/react` (`^19.3.0`)、`@types/react-dom` (`^19.3.0`)、`autoprefixer` (`^10.4.21`)、`esbuild` (`^0.25.0`)、`tailwindcss` (`^4.3.3`)。

---

## 二、核心配置文件审计

### 2.1 `vite.config.ts`
- **路径兼容性修复**：将原 CommonJS `__dirname` 替换为 ESM 原生 `import.meta.dirname`，消除 Vite 8 原生配置加载器发出的 `__dirname` 兼容性警告。
- **生产分包策略 (`build.rollupOptions.output.manualChunks`)**：
  - `react-vendor`：单独拆分 `react` 与 `react-dom`。
  - `lucide-vendor`：单独拆分 `lucide-react` 图标库。
  - `story-data`：单独拆分 `/src/data/chapters/` 与 `/src/data/archives/` 剧情与档案大体积文本数据，避免与基础引擎主入口混编。
- **环境约束保留**：`server.hmr` 与 `watch` 遵循 `DISABLE_HMR` 环境变量开关，未改动预览端口行为。

### 2.2 `tsconfig.json` & `index.html`
- `tsconfig.json`：`strict` 相关与 `"noEmit": true`、`moduleResolution: "bundler"` 保持一致，排除 `dist`。
- `index.html`：`<title>` 与 `<meta name="description">` 已与 `metadata.json` 保持同步，不引入外部未声明脚本或字体 CDN。

### 2.3 `metadata.json` 环境合规保留说明
- `metadata.json` 中的 `"name": "末日方舟"` 与 `"majorCapabilities": ["MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API"]` 属于平台运行时能力与标识元数据约束；根据工程运行安全规范，本次审计**未修改或删除**该配置字段，仅作为平台元信息保留。
