# 《末日方舟》人物立绘资产制作与命名规范 (Character Portrait Specification)

本规范旨在确保导入系统的全部人物立绘图片在视觉上保持统一、电影级硬科幻质感，并且能够被游戏引擎精准识别与渲染。

---

## 一、 核心设计与构图要求

1. **构图重点（上半身与表情特写）**：
   - 立绘应**着重展现人物上半身（胸部/肩部以上）、面部表情与神态**。
   - 避免全身过远视角，确保在各类分辨率下角色的眼睛、神态和情感张力清晰可见。

2. **背景与透明度**：
   - 必须采用**透明背景（Alpha Channel / 透明通道 PNG 或带透明层的 WebP格式）**，以便无缝叠加于各章节高清静态场景之上。
   - 严禁纯白、纯黑或实体纯色背景。

3. **画幅与尺寸建议**：
   - 推荐分辨率：**1024 × 1600 像素**（或同比例竖向高清图，纵横比约为 1:1.56）。
   - 格式：`webp`（推荐，体积小、画质高）或 `png`。

---

## 二、 目录结构规范

所有角色立绘文件需按照以下目录结构上传至 `public/assets/portraits/`：

```text
public/assets/portraits/
├── CH_LUHENG/          # 陆恒（主角、科学家/指挥官）
├── CH_LUMO/            # 陆默（克隆体、第一人称 POV）
├── CH_NIANZHOU/        # 念舟（神秘引路人）
├── CH_LUHAO/           # 陆浩（少年陆浩）
├── CH_SHENHUI/         # 沈慧（妻子）
├── CH_LUYU/            # 陆羽（女儿，分 5岁 与 10岁 阶段）
└── CH_WANGWANG/        # 旺旺（白垩纪恐龙人）
```

---

## 三、 命名与资源映射规则

文件命名格式：
`{CHARACTER_ID}_{EXPRESSION}_{POSE_OR_CLOTHING}.webp`

### 1. 陆恒 (`CH_LUHENG`)
- `CH_LUHENG_avatar.webp` （头像缩略图）
- `CH_LUHENG_thumbnail.webp` （系统小头像）
- `CH_LUHENG_calm_chanyi_default.webp` （平静 - 禅衣常服）
- `CH_LUHENG_serious_chanyi_default.webp` （严肃 - 禅衣）
- `CH_LUHENG_worried_chanyi_default.webp` （忧虑 - 禅衣）
- `CH_LUHENG_smile_chanyi_default.webp` （微笑 - 禅衣）
- `CH_LUHENG_thoughtful_chanyi_default.webp` （沉思 - 禅衣）
- `CH_LUHENG_calm_pacific_casual.webp` （平静 - 太平洋海面常服）
- `CH_LUHENG_tired_pre_rebirth.webp` （疲惫 - 五年前日常）
- `CH_LUHENG_gentle_pre_rebirth.webp` （温和 - 五年前日常）

### 2. 陆默 (`CH_LUMO`)
- `CH_LUMO_avatar.webp`
- `CH_LUMO_thumbnail.webp`
- `CH_LUMO_neutral_chanyi_minimal.webp` （平静 - 极简白室）
- `CH_LUMO_thoughtful_chanyi_minimal.webp` （沉思 - 极简白室）
- `CH_LUMO_focused_neural_pilot.webp` （专注 - 神经驾驶舱）
- `CH_LUMO_serious_neural_pilot.webp` （严肃 - 神经驾驶舱）

### 3. 念舟 (`CH_NIANZHOU`)
- `CH_NIANZHOU_avatar.webp`
- `CH_NIANZHOU_thumbnail.webp`
- `CH_NIANZHOU_gentle_trench_wine_red.webp` （温和 - 酒红风衣）
- `CH_NIANZHOU_curious_trench_wine_red.webp` （好奇 - 酒红风衣）
- `CH_NIANZHOU_serious_trench_wine_red.webp` （严肃 - 酒红风衣）
- `CH_NIANZHOU_smile_pacific_summer.webp` （微笑 - 盛夏海面）

### 4. 陆浩 (`CH_LUHAO`)
- `CH_LUHAO_avatar.webp`
- `CH_LUHAO_thumbnail.webp`
- `CH_LUHAO_excited_chanyi_youth.webp` （振奋 - 青少年禅衣）
- `CH_LUHAO_curious_chanyi_youth.webp` （好奇 - 青少年禅衣）
- `CH_LUHAO_serious_chanyi_youth.webp` （严肃 - 青少年禅衣）
- `CH_LUHAO_happy_swim_casual.webp` （欣喜 - 游泳常服）

### 5. 沈慧 (`CH_SHENHUI`)
- `CH_SHENHUI_avatar.webp`
- `CH_SHENHUI_thumbnail.webp`
- `CH_SHENHUI_gentle_home_daily.webp` （温和 - 居家日常）
- `CH_SHENHUI_worried_home_daily.webp` （忧虑 - 居家日常）
- `CH_SHENHUI_gentle_five_years_later.webp` （温和 - 五年后）
- `CH_SHENHUI_tired_five_years_later.webp` （疲惫 - 五年后）

### 6. 陆羽 (`CH_LUYU`)
- `CH_LUYU_avatar.webp`
- `CH_LUYU_thumbnail.webp`
- `CH_LUYU_curious_age_5.webp` （好奇 - 5岁阶段）
- `CH_LUYU_curious_age_5_toy_ship.webp` （好奇 - 5岁玩具邮轮）
- `CH_LUYU_calm_age_10.webp` （沉静 - 10岁阶段）
- `CH_LUYU_thoughtful_age_10.webp` （沉思 - 10岁阶段）

### 7. 旺旺 (`CH_WANGWANG`)
- `CH_WANGWANG_avatar.webp`
- `CH_WANGWANG_thumbnail.webp`
- `CH_WANGWANG_gentle_awake_default.webp` （温和 - 苏醒态）
- `CH_WANGWANG_surprised_awake_default.webp` （愕然 - 苏醒态）
- `CH_WANGWANG_curious_awake_default.webp` （好奇 - 苏醒态）
- `CH_WANGWANG_curious_museum_gaze.webp` （好奇 - 博物馆注视）
- `CH_WANGWANG_thoughtful_holding_bone_shard.webp` （沉思 - 手持骨片）
