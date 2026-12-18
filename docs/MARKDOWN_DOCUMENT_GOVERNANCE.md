# 《末日方舟》第一部 · Markdown 文档治理报告 (`MARKDOWN_DOCUMENT_GOVERNANCE.md`)

## 一、治理背景
治理前 `docs/` 目录混杂了 **59 篇** Markdown 文件：既有第 01–08B 阶段的阶段设计稿，也堆积了 30 余篇内容仅 6–24 行的占位审计草稿与过时 3D/迁移重复报告，且项目根目录缺少 `README.md`。

## 二、治理结果汇总

| 治理动作 | 数量 | 具体处理说明 |
| :--- | :--- | :--- |
| 新建根目录工程说明 | 1 篇 | 新增 `/README.md`，说明产品定位、目录结构与构建校验命令 |
| 归档历史阶段设计文档 | 9 篇 | 将 `STAGE01_ARCHITECTURE.md` ~ `STAGE08B_FINAL_ACCEPTANCE.md` 移入 `docs/archive/stages/` |
| 删除重复与占位草稿 | 34 篇 | 移除已由统一工程报告覆盖的 6–57 行旧草稿（如 `STAGE08C_*`、`STAGE08D_*`、`IMAGE_SCENE_*`、`LEGACY_3D_CLEANUP_REPORT.md`、`FINAL_3D_RESIDUAL_AUDIT.md`、`MAIN_MENU_BACKGROUND_FIX.md` 等） |
| 保留现行有效指南与说明 | 6 篇 | `NINE_CHAPTER_STORY_MAPPING.md`、`ASSET_IMPORT_GUIDE.md`、`CHARACTER_PORTRAIT_SPECIFICATION.md`、`REMAINING_ASSET_PRODUCTION_GUIDE.md`、`DEPLOYMENT_GUIDE.md`、`RELEASE_NOTES.md` |
| 重写工程治理正式报告 | 10 篇 | 本次重写并基于实测数据填写全部 10 份工程审计、优化与验收报告 |

## 三、现存 `docs/` 目录结构（共 25 个 `.md` 文件）
- **10 份核心工程治理报告**：`PROJECT_WIDE_AUDIT.md`、`FILE_CLEANUP_REPORT.md`、`ASSET_INVENTORY_AND_AUDIT.md`、`MARKDOWN_DOCUMENT_GOVERNANCE.md`、`ARCHITECTURE_SIMPLIFICATION_REPORT.md`、`DEPENDENCY_AND_CONFIG_AUDIT.md`、`PERFORMANCE_OPTIMIZATION_REPORT.md`、`BUILD_AND_DELIVERY_OPTIMIZATION.md`、`REGRESSION_AND_COMPATIBILITY_REPORT.md`、`FINAL_ENGINEERING_ACCEPTANCE.md`。
- **6 份参考与运营文档**：`NINE_CHAPTER_STORY_MAPPING.md`、`ASSET_IMPORT_GUIDE.md`、`CHARACTER_PORTRAIT_SPECIFICATION.md`、`REMAINING_ASSET_PRODUCTION_GUIDE.md`、`DEPLOYMENT_GUIDE.md`、`RELEASE_NOTES.md`。
- **9 份历史阶段归档**：位于 `docs/archive/stages/`，供追溯原第01–08B阶段实现背景。
