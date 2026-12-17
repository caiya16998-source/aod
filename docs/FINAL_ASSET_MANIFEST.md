# 《末日方舟》第一部 · 正式资源总清单 (FINAL_ASSET_MANIFEST.md)

本文档记录《末日方舟》第一部网页 AVG 游戏在第 08-C 阶段完成的全项目资源盘点与核验结果。

---

## 一、 资源总体状态概览

| 资源大类 | 总映射条目 | 真实文件存在 (ready) | 缺失/未提供 (missing) | 占位/其他状态 | 备注说明 |
| --- | --- | --- | --- | --- | --- |
| **人物立绘 (Portraits)** | 153 映射 | 48 个 WebP 文件 | 0 | 105 映射复用 | 7 名正式角色立绘及表情动作全部 ready |
| **3D 场景模型 (3D Models)** | 13 类场景 | 0 个 GLB 文件 | 13 类场景模型 | `procedural_fallback` | 正式 GLB 模型暂缺，当前采用 Three.js 程序化舞台几何与热点代理 |
| **音频资源 (Audio)** | 29 映射 + 7 语音 | 0 个正式音频文件 | 全部音频文件 | `silent_fallback` | 正式音频文件暂缺，当前采用静默降级与五通道容错架构 |
| **历史图像 (Legacy JPG)** | 36 个文件 | 36 个 JPG 文件 | 0 | `legacy_unreferenced` | 位于 `src/assets/images/`，未在当前 WebP 体系中引用，作为历史参考保留 |

---

## 二、 核心角色立绘清单状态 (48 张 WebP 文件)
- **CH_LUHENG (陆恒)**: 12 张 WebP (pre_rebirth, chanyi_default, pacific_casual等) -> `ready`
- **CH_LUMO (陆默)**: 6 张 WebP (chanyi_minimal, neural_pilot等) -> `ready` (严格独立于陆恒)
- **CH_NIANZHOU (念舟)**: 6 张 WebP (trench_wine_red, pacific_summer等) -> `ready`
- **CH_LUHAO (陆浩)**: 6 张 WebP (chanyi_youth, swim_casual等) -> `ready`
- **CH_SHENHUI (沈慧)**: 6 张 WebP (home_daily, five_years_later等) -> `ready`
- **CH_LUYU (陆羽)**: 6 张 WebP (age_5, age_10 阶段区分) -> `ready`
- **CH_WANGWANG (旺旺)**: 6 张 WebP (awake_default, holding_bone_shard等) -> `ready`

---

## 三、 3D 场景模型状态 (13 类)
- 全部标记为 `missing` (正式 GLB 文件暂缺)，但 `SceneManager` 具备完整的程序化舞台渲染与降级热点交互 (`procedural_fallback`)。

---

## 四、 音频资源状态
- BGM (10)、Ambience (9)、SFX (8)、UI (2) 及 7 角色语音接口全部标记为 `missing`，由 `AudioManager` 提供完善的静默降级与异步加载保护。
