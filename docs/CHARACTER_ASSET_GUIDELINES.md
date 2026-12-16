# 《末日方舟》人物立绘美术与资源接入规范（CHARACTER_ASSET_GUIDELINES）

> 版本：`v1.0`（随第05阶段人物立绘与演出系统建立）  
> 适用范围：《末日方舟》第一部全九章核心人物（`CH_LUHENG`、`CH_LUMO`、`CH_NIANZHOU`、`CH_LUHAO`、`CH_SHENHUI`、`CH_LUYU`、`CH_WANGWANG`）及后续新增人物立绘、表情、姿态与头像资源。

---

## 1. 推荐文件格式与用途

| 资源类型 | 推荐主格式 | 备选兼容格式 | 透明通道要求 | 单张体积建议 |
| --- | --- | --- | --- | --- |
| 正式立绘（默认/表情/姿态/特殊形态） | `WebP`（有损质量 82–88 或近无损） | `PNG-32`（透明通道） | **必须支持 Alpha 透明通道** | `WebP ≤ 280 KB`；`PNG ≤ 900 KB` |
| 角色头像 / 档案缩略图 | `WebP` | `PNG` / `JPG`（仅非透明框体） | 建议透明或深空底色 `#0A0F18` | `≤ 60 KB` |
| 占位调试资源 | 逻辑占位 URI（`placeholder://...`）与内联 SVG 剪影 | — | 由 UI 层显式标注 `立绘占位` | 0 KB 外部网络请求 |

> 严禁将未去背、白边毛刺或 JPG 纯白底图直接作为正式立绘接入舞台层。

---

## 2. 画幅、构图、对齐与视觉一致性规范

### 2.1 标准人物画幅与锚点
- **标准人类半身/大半身立绘**：建议 `1200 × 1800` px（2:3 竖幅）或 `1024 × 1536` px；`CharacterPortraitLayer` 使用 `origin-bottom` 底部对齐（锚点 `y = 1.0`），确保立绘底部贴合对话框上沿安全区。
- **非人类宽画幅立绘（`CH_WANGWANG` 旺旺）**：建议 `1440 × 1800` px（画幅系数 `frameWidthRatio: 1.24`），为白垩纪恐龙人独特的头冠、颈肩与肢体廓形预留横向空间，绝不压扁或裁切。
- **儿童与少年比例区分**：
  - `CH_LUYU`（陆羽）严格按年龄阶段提供独立立绘与比例：`age_5`（五岁，默认舞台缩放 `0.74`）与 `age_10`（十岁，默认舞台缩放 `0.88`）。
  - `CH_LUHAO`（陆浩）默认舞台缩放 `0.94`，保持少年身形与成年人（`1.0`）的视觉高度差。

### 2.2 同角色表情/姿态一致性要求
1. **同一 `poseId` 下的所有表情立绘**必须共享完全一致的画布尺寸、头部位置、肩线与底部锚点，确保 `change_expression` 仅做局部表情微淡入淡出（`180ms`），**绝不发生跳动、漂移或比例突跳**。
2. 人物脚部或下身截断边应自然贴合画布底边（预留 `0px` 底部无效留白，顶部留白 `6%–10%` 以兼容轻微呼吸位移动画）。
3. **光照与色调规范**：适配硬科幻电影暗调场景（深空黑/石墨灰/冰蓝全息环境光），立绘边缘避免过曝荧光描边；暗化状态由渲染层统一通过 `brightness(0.62) saturate(0.82)` 控制，无需单独输出暗化版图片。

---

## 3. 原著核心人物身份与资源硬性隔离规则

| 角色 ID | 名称 | 资源隔离红线 |
| --- | --- | --- |
| `CH_LUHENG` | 陆恒 | 人类父亲/第一主人公；**严禁与 `CH_LUMO` 共享任何文件、清单或表情状态**。 |
| `CH_LUMO` | 陆默 | 仿生人/第六章《陆默》第一人称主角；独立 ID、独立清单；第六章主观第一人称视角默认启用 `firstPersonPovGuard` 阻止自身立绘遮挡画面。 |
| `CH_NIANZHOU` | 念舟 | 方舟智能体/全息人形；独立姿态含常规与全息形态。 |
| `CH_LUHAO` | 陆浩 | 少年核心人物；独立于陆恒与陆羽。 |
| `CH_SHENHUI` | 沈慧 | 陆恒妻子/医院与家庭章节核心人物；独立清单。 |
| `CH_LUYU` | 陆羽 | **必须严格区分 `age_5`（五岁）与 `age_10`（十岁）两套独立 `poseId` 与 `assetId`**。 |
| `CH_WANGWANG` | 旺旺 | 白垩纪恐龙人；必须保留非人类剪影与宽画幅配置（`frameWidthRatio: 1.24`），包含 `awake_default` / `holding_bone_shard` / `museum_gaze` 等剧情姿态。 |

---

## 4. 统一命名规范

### 4.1 目录建议
```text
public/assets/portraits/
├── CH_LUHENG/
│   ├── CH_LUHENG_calm_chanyi_default.webp
│   ├── CH_LUHENG_serious_chanyi_default.webp
│   ├── CH_LUHENG_avatar.webp
│   └── CH_LUHENG_thumbnail.webp
├── CH_LUMO/
├── CH_NIANZHOU/
├── CH_LUHAO/
├── CH_SHENHUI/
├── CH_LUYU/
│   ├── CH_LUYU_curious_age_5.webp
│   └── CH_LUYU_thoughtful_age_10.webp
└── CH_WANGWANG/
    ├── CH_WANGWANG_curious_awake_default.webp
    └── CH_WANGWANG_thoughtful_holding_bone_shard.webp
```

### 4.2 文件与清单键命名模板
- **正式立绘文件名**：`<characterId>_<expressionId>_<poseId>.<ext>`  
  示例：`CH_LUHENG_thoughtful_chanyi_default.webp`、`CH_LUYU_smile_age_5.webp`、`CH_WANGWANG_serious_museum_gaze.webp`
- **头像与缩略图**：`<characterId>_avatar.webp`、`<characterId>_thumbnail.webp`
- **清单 `assetId`**：`PORTRAIT_<CHARACTER_SHORT>_<POSE>_<EXPRESSION>`（例如 `PORTRAIT_LUHENG_CHANYI_DEFAULT_CALM`），便于静态索引与回退链配置（`fallbackAssetId`）。

---

## 5. 接入与热替换步骤（零引擎改写）

1. 将正式 `WebP` / `PNG` 图片放入 `public/assets/portraits/<characterId>/`。
2. 在 `src/data/characters/index.ts` 中将对应 `PortraitAssetEntry.src` 从 `placeholder://...` 替换为 `/assets/portraits/<characterId>/<file>.webp`，并将对应角色的 `assetStatus` 更新为 `'partial'` 或 `'ready'`。
3. 运行时亦可通过 `engine.characterManager.registerPortraitAssetEntry(characterId, entry)` 动态注册或覆盖清单条目，无需修改 UI 组件、剧情引擎或 Three.js 代码。

---

## 6. 性能与资源治理要求

- **严禁启动全量预载**：系统仅在角色登场或 `STORY_NODE_ENTER` 前瞻 1–2 个后续节点时按需调用 `PortraitAssetLoader`。
- **并发防重与引用计数缓存**：相同 `src` 的并发请求自动合并（`inFlightBySrc`），活跃在场立绘受引用计数保护（`activeRefs`），退场后可通过 `pruneUnusedCache()` / `clearUnusedAssetCache()` 释放。
- **失败安全降级**：任何 404 / 损坏图片均由 `PortraitAssetLoader` 捕获并降级至标注清晰的 `立绘占位` 框，绝不白屏、绝不抛未捕获异常、绝不触发 `WebGLRenderer` 重建。
