# 《末日方舟》第一部 · 外部资产分步导入与规范指南 (ASSET_IMPORT_GUIDE.md)

为了协助您在后续步骤中分步导入正式外部资产（3D 场景模型与五通道音频），本文档详细梳理了缺失文件的分类、格式规范、命名要求及目标目录结构。

项目中的人物立绘（48 张 WebP）已经全部就绪 (`ready`)，本指南主要针对目前标记为缺失 (`missing`) 的 **3D 场景模型** 与 **五通道音频**。

---

## 一、 资产目录总览 (`public/assets/` 与 `src/assets/`)

项目统一通过资源路径或 `ASSET_ROOTS`（`src/assets/assetRoots.ts`）管理外部资源。建议将导入的正式文件放置于 `public/assets/` 对应的子目录中。

```text
public/assets/
├── portraits/                  # 人物立绘（已全部就绪：48张 WebP）
│   ├── CH_LUHENG/
│   ├── CH_LUMO/
│   ├── CH_NIANZHOU/
│   ├── CH_LUHAO/
│   ├── CH_SHENHUI/
│   ├── CH_LUYU/
│   └── CH_WANGWANG/
├── scenes3d/                   # 3D 场景模型（GLB 格式，待导入）
│   ├── scene_hospital_01.glb
│   ├── scene_home_dining_01.glb
│   ├── scene_sim_meadow_01.glb
│   ├── scene_riverbed_01.glb
│   ├── scene_home_five_years_01.glb
│   ├── scene_ark_dining_01.glb
│   ├── scene_lumo_room_01.glb
│   ├── scene_ark_command_01.glb
│   ├── scene_ark_bridge_01.glb
│   ├── scene_museum_01.glb
│   ├── scene_cryo_chamber_01.glb
│   ├── scene_pacific_01.glb
│   └── scene_mothership_01.glb
└── audio/                      # 五通道音频资源（OGG/MP3 格式，待导入）
    ├── bgm/                    # 主菜单与九章背景音乐 (10条)
    ├── ambience/               # 全场景环境音轨 (9条)
    ├── sfx/                    # 剧情与探索音效 (8条)
    ├── ui/                     # 界面交互轻量音效 (2条)
    └── voice/                  # 角色语音接口 (7角色预留)
```

---

## 二、 分类一：3D 场景模型 (3D Models)

- **当前状态**：`missing`（代码中具备完整的 Three.js 程序化舞台几何体降级方案 `procedural_fallback`，即使暂未导入 GLB 也能完美进行九章游玩）。
- **格式规范**：标准二进制 glTF 格式 (`.glb`)。
- **目标目录**：`public/assets/scenes3d/`

### 13 类场景模型命名与对照表

| 场景 ID (`SceneId`) | 中文名称 | 目标文件名 (`.glb`) | 对应章节 |
| --- | --- | --- | --- |
| `SC_HOSPITAL_01` | 医院病房与走廊 | `scene_hospital_01.glb` | 第一章 |
| `SC_HOME_DINING_01` | 居家餐桌与客厅 | `scene_home_dining_01.glb` | 第一章 |
| `SC_SIM_MEADOW_01` | 模拟银杏草地与溪流 | `scene_sim_meadow_01.glb` | 第二章 |
| `SC_RIVERBED_01` | 江底五十米舱室 | `scene_riverbed_01.glb` | 第三章 |
| `SC_HOME_FIVE_YEARS_01` | 五年后沈慧陆羽的家 | `scene_home_five_years_01.glb` | 第四章 |
| `SC_ARK_DINING_01` | 方舟餐厅 | `scene_ark_dining_01.glb` | 第五章 |
| `SC_LUMO_ROOM_01` | 陆默极简白室 | `scene_lumo_room_01.glb` | 第六章 |
| `SC_ARK_COMMAND_01` | 方舟指挥室 | `scene_ark_command_01.glb` | 第七/八章 |
| `SC_ARK_BRIDGE_01` | 神经驾驶室 | `scene_ark_bridge_01.glb` | 第七章 |
| `SC_MUSEUM_01` | 历史博物馆 | `scene_museum_01.glb` | 第八/九章 |
| `SC_CRYO_CHAMBER_01` | 冷冻室与恐龙人展区 | `scene_cryo_chamber_01.glb` | 第八/九章 |
| `SC_PACIFIC_01` | 太平洋中心浮出水面 | `scene_pacific_01.glb` | 第九章 |
| `SC_MOTHERSHIP_01` | 黑色十字架母舰接口 | `scene_mothership_01.glb` | 第九/三章 |

---

## 三、 分类二：五通道音频资源 (Audio Assets)

- **当前状态**：`missing`（代码中具备 `AudioManager` 异步加载与静默降级保护，缺失时不阻断剧情）。
- **格式规范**：Vorbis 编码的 `.ogg`（推荐）或 `.mp3`。
- **目标目录**：`public/assets/audio/`

### 1. BGM 通道 (`public/assets/audio/bgm/`)
- `bgm_main_menu.ogg` (对应 `BGM_MAIN_MENU`)
- `bgm_ch01_optimal_solution.ogg` (对应 `BGM_CH01`)
- `bgm_ch02_god_said.ogg` (对应 `BGM_CH02`)
- `bgm_ch03_riverbed.ogg` (对应 `BGM_CH03`)
- `bgm_ch04_home.ogg` (对应 `BGM_CH04`)
- `bgm_ch05_nianzhou.ogg` (对应 `BGM_CH05`)
- `bgm_ch06_lumo.ogg` (对应 `BGM_CH06`)
- `bgm_ch07_ark_launch.ogg` (对应 `BGM_CH07`)
- `bgm_ch08_luhao.ogg` (对应 `BGM_CH08`)
- `bgm_ch09_dinosaur_man.ogg` (对应 `BGM_CH09`)

### 2. Ambience 通道 (`public/assets/audio/ambience/`)
- `amb_hospital_hall.ogg` (对应 `AMB_HOSPITAL_HALL`)
- `amb_home_evening.ogg` (对应 `AMB_HOME_EVENING`)
- `amb_sim_wind.ogg` (对应 `AMB_SIM_WIND`)
- `amb_deep_river.ogg` (对应 `AMB_DEEP_RIVER`)
- `amb_ark_hum.ogg` (对应 `AMB_ARK_HUM`)
- `amb_ark_engine.ogg` (对应 `AMB_ARK_ENGINE`)
- `amb_cretaceous_holo.ogg` (对应 `AMB_CRETACEOUS_HOLO`)
- `amb_pacific_ocean.ogg` (对应 `AMB_PACIFIC_OCEAN`)
- `amb_deep_space.ogg` (对应 `AMB_DEEP_SPACE`)

### 3. SFX / UI 通道 (`public/assets/audio/sfx/` & `public/assets/audio/ui/`)
- `sfx_door_open.ogg` (`SFX_DOOR_OPEN`)
- `sfx_hologram.ogg` (`SFX_HOLOGRAM`)
- `sfx_hover_chair.ogg` (`SFX_HOVER_CHAIR`)
- `sfx_system_alert.ogg` (`SFX_SYSTEM_ALERT`)
- `sfx_hotspot_trigger.ogg` (`SFX_HOTSPOT_TRIGGER`)
- `sfx_clue_discover.ogg` (`SFX_CLUE_DISCOVER`)
- `sfx_archive_unlock.ogg` (`SFX_ARCHIVE_UNLOCK`)
- `sfx_scene_transition.ogg` (`SFX_SCENE_TRANSITION`)
- `ui_confirm.ogg` (`SFX_UI_CONFIRM`)
- `ui_back.ogg` (`SFX_UI_BACK`)

### 4. Voice 通道 (`public/assets/audio/voice/`)
- `voice_luheng_sample.ogg` (`VOICE_LUHENG_SAMPLE`)
- `voice_lumo_sample.ogg` (`VOICE_LUMO_SAMPLE`)
- `voice_nianzhou_sample.ogg` (`VOICE_NIANZHOU_SAMPLE`)
- `voice_luhao_sample.ogg` (`VOICE_LUHAO_SAMPLE`)
- `voice_shenhui_sample.ogg` (`VOICE_SHENHUI_SAMPLE`)
- `voice_luyu_sample.ogg` (`VOICE_LUYU_SAMPLE`)
- `voice_wangwang_sample.ogg` (`VOICE_WANGWANG_SAMPLE`)

---

## 四、 导入步骤与验证建议
1. 您可以按类别（例如先导入 BGM，再导入 3D 场景 GLB）分批将文件放入上述对应目录。
2. 放入后，项目会自动通过 `ResourceManager` / `AudioManager` / `SceneManager` 的注册表进行资产路径匹配。
3. 导入后随时可运行 `npm run build` 或 `compile_applet` 验证构建与静态引用是否正常。
