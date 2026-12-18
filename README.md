# 《末日方舟》第一部 (ARK OF DOOM - Part 1)

电影化硬科幻网页 AVG（互动叙事与探索冒险）游戏工程，完整改编《末日方舟》第一部第一至九章。

## 核心内容与保护成果

- **九章主线剧情**：212 个正式剧情节点 + 10 个独立 `ENGINE_TEST` 节点，全部通过 `StoryEngine.validateGraph()` 引用完整性校验。
- **27 个正式场景 + 28 个正式分镜**：全部分别配属 1920x1080 高清 WebP 场景底图，支持电影化镜头推进/缩放与转场过渡。
- **7 名独立角色立绘系统**：`CH_LUHENG`（陆恒）、`CH_LUMO`（陆默，严格与陆恒隔离）、`CH_NIANZHOU`（念舟）、`CH_LUHAO`（陆浩）、`CH_SHENHUI`（沈慧）、`CH_LUYU`（陆羽）、`CH_WANGWANG`（旺旺），共 51 张 WebP 立绘文件（`public/assets/portraits/`）。
- **5 通道音频系统**：10 项 BGM 注册（映射至 3 首正式 MP3 配乐：`where_we_keep_the_light.mp3`、`where_the_tide_ends.mp3`、`measure_of_the_deep.mp3`）及预留的环境音/音效/UI/语音安全降级接口。
- **探索、档案与存档系统**：13 处场景热点、14 条探索线索、28 条正式档案条目、IndexedDB 串行队列存档与 Schema v3 迁移（支持 v1/v2 升级与 JSON 导入/导出）。

## 目录结构

```text
├── index.html                 # HTML 入口与字体/元信息配置
├── package.json               # 精简后的依赖与构建脚本
├── vite.config.ts             # Vite 构建配置与 Rollup 分包策略
├── public/assets/
│   ├── audio/bgm/             # 3 首正式 BGM 配乐 (.mp3)
│   ├── portraits/             # 7 名角色共 51 张立绘 (.webp)
│   └── scenes/ch01..ch09/     # 27 个正式场景 + 1 张主菜单背景 (.webp 1920x1080)
├── src/
│   ├── app/                   # 应用入口、路由定义与懒加载界面调度 (GameApp.tsx)
│   ├── components/            # 视口、对话框、立绘舞台、热点探索与全息弹窗组件
│   ├── data/                  # 九章剧情、场景、角色、线索、档案、音频与资源清单数据
│   ├── game/                  # 核心引擎模块 (GameEngine / Story / Scene / Character / Audio / Storage)
│   ├── hooks/                 # React 引擎绑定 Hook
│   └── utils/                 # 图形探针与格式化工具
└── docs/
    ├── archive/stages/        # 第01–08B阶段历史设计文档归档
    └── *.md                   # 工程审计、资产盘点、性能优化与验收报告
```

## 本地开发与构建

```bash
# 安装依赖
npm install

# TypeScript 类型校验
npm run lint

# 生产构建（输出至 dist/）
npm run build
```
