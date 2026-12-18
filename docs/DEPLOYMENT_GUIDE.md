# 《末日方舟》第一部 · 静态网站部署指南 (DEPLOYMENT_GUIDE.md)

本文档说明如何将《末日方舟》第一部部署至 Render Static Site 或其他静态托管平台。

---

## 一、 静态托管配置 (Render Static Site)
- **Repository**：连接您的 GitHub 仓库。
- **Branch**：`main` 或发布分支。
- **Build Command**：`npm run build`（Render 检测到 `bun.lock` 会自动先安装依赖；若需手动安装请用 `npm install --legacy-peer-deps && npm run build`）
- **Publish Directory**：`dist`

---

## 二、 SPA 路由与刷新配置
由于本项目采用单页应用（SPA）前端架构，为防止在深层页面或子路由刷新时出现 404 错误，请在静态托管平台配置路由重写规则（Rewrite Rules）：
- **Source**：`/*`
- **Destination**：`/index.html`
- **Action**：`Rewrite (200)`

---

## 三、 部署后检查清单
1. 访问线上公开链接，确认主菜单正常加载。
2. 检查控制台无阻断性 JavaScript 错误或资源 404。
3. 验证新建存档与页面刷新后读档功能正常。
