# 《末日方舟》第一部 · 九章剧情映射表

> **唯一剧情依据**：`/public/assets/aistudio/_________ce57f01b.md`（全文第 7–2216 行，第一至九章原著正文）
> **编制阶段**：第 08-B 阶段（正式代码接入前强约束映射基线）
> **核心准则**：严格按原著事件顺序逐段映射，不凭摘要补写、不遗漏关键事件、不改写人物关系、不合并 `CH_LUHENG` 与 `CH_LUMO`、不破坏第六章 `CH_LUMO` 第一人称 POV、不在第一部末尾扩写第二部。

---

## 0. 全局修复前置项（第 08-A 审计问题闭环）

### 0.1 补齐缺失场景与配套镜头（共 14 处新增，与原有 13 处合计 27 处正式唯一场景）
> 注：`SC_HOME_DINING_01` 原已于第01–07阶段注册（共 13 处固有正式场景），第 08-B 阶段仅同步补充其 `entryNodeId` / `exitNodeId` 与镜头 `SHOT_CH01_DINING_WIDE`；下表为本阶段实际新增的 **14 处**缺失场景。
| 章节 | 缺失 Scene ID | 场景名称 | 环境标签 | 灯光氛围 | 配套 Shot ID | 入口节点绑定 |
| --- | --- | --- | --- | --- | --- | --- |
| CH_01 | `SC_KINDERGARTEN_01` | 幼儿园门口与归途 | `city` | `warm_home` | `SHOT_CH01_KINDERGARTEN` | `NODE_CH01_008_SC_KINDERGARTEN` |
| CH_01 | `SC_BRIDGE_NIGHT_01` | 凌晨跨江大桥与江底微光 | `city` | `abyss_blue` | `SHOT_CH01_BRIDGE`, `SHOT_CH01_ABYSS_DROP` | `NODE_CH01_025_SC_BRIDGE` |
| CH_02 | `SC_GINKGO_TABLE_01` | 金色银杏树下 · 纳米长桌 | `ark_interior` | `hologram_sun` | `SHOT_CH02_GINKGO` | `NODE_CH02_012_SC_GINKGO` |
| CH_03 | `SC_HOLO_HOME_FEED_01` | 探针重构全息 · 五年后的家 | `riverbed` | `abyss_blue` | `SHOT_CH03_HOLO_HOME` | `NODE_CH03_011_SC_HOLO_HOME` |
| CH_03 | `SC_MOTHERSHIP_HOLO_01` | 穹顶星空 · 黑色十字架母舰投影 | `deep_space` | `starlight` | `SHOT_CH03_MOTHERSHIP` | `NODE_CH03_025_SC_MOTHERSHIP` |
| CH_04 | `SC_HOME_FLASHBACK_VOTE_01` | 五年前陆家饭桌 · 学区房投票 | `home` | `warm_home` | `SHOT_CH04_VOTE` | `NODE_CH04_009_SC_VOTE` |
| CH_04 | `SC_ARK_OBSERVE_HOME_01` | 江底方舟 · 观影与成绩单 | `riverbed` | `abyss_blue` | `SHOT_CH04_ARK_OBSERVE` | `NODE_CH04_025_SC_ARK_OBSERVE` |
| CH_05 | `SC_PRINT_BAY_01` | 方舟打印区外走廊 | `ark_interior` | `surgical_white` | `SHOT_CH05_PRINT_BAY` | `NODE_CH05_009_SC_PRINT_BAY` |
| CH_05 | `SC_ARK_LOUNGE_01` | 方舟观影休闲厅与餐桌 | `ark_interior` | `surgical_white` | `SHOT_CH05_LOUNGE` | `NODE_CH05_014_SC_LOUNGE` |
| CH_06 | `SC_ARK_CORRIDOR_01` | 四百米极简白色长廊（POV） | `ark_interior` | `surgical_white` | `SHOT_CH06_CORRIDOR` | `NODE_CH06_009_SC_CORRIDOR` |
| CH_06 | `SC_CULTIVATION_BAY_01` | 方舟培育区 · 六座透明培养舱 | `ark_interior` | `surgical_white` | `SHOT_CH06_CULTIVATION` | `NODE_CH06_016_SC_CULTIVATION` |
| CH_07 | `SC_RIVER_SILENT_NAV_01` | 江底暗流静默航行视野 | `riverbed` | `abyss_blue` | `SHOT_CH07_SILENT_NAV` | `NODE_CH07_024_SC_SILENT_NAV` |
| CH_08 | `SC_CULTIVATION_BAY_02` | 培育区 · 陆浩苏醒（修复 `CHAPTER_08.firstSceneId`） | `ark_interior` | `surgical_white` | `SHOT_CH08_CULTIVATION` | `NODE_CH08_ENTRY_001` |
| CH_08 | `SC_LUHAO_ROOM_01` | 陆浩原木卧室 · 史前海陆投影窗 | `ark_interior` | `hologram_sun` | `SHOT_CH08_LUHAO_ROOM` | `NODE_CH08_022_SC_LUHAO_ROOM` |

### 0.2 补齐缺失档案（共 2 条）
- `ARC_EXP_LUYU_REPORT`（CH_04）：陆羽十岁成绩单与“分数是学校手里的尺子，量不了他”原著片段。
- `ARC_EXP_NEURAL_LINK`（CH_07）：方舟多线管神经接驳、心跳>120、拔离江底引发凌晨 2:30 四级微震记录。

---

## 1. 第一章：《最优解》（CH_01 · 原文第 7–119 行）
- **视角**：`CH_LUHENG`（`third_person_limited`），陆恒使用 `pre_rebirth` 姿态。
- **场景链路**：`SC_HOSPITAL_01` → `SC_KINDERGARTEN_01` → `SC_HOME_DINING_01` → `SC_BRIDGE_NIGHT_01`

| 顺序 | 原文行号 | 原著事件 | StoryNode ID | 节点类型 | 说话人 (`speakerId`) | 场景 / 镜头 | 选择 · 热点 · 线索 · 档案 | 下一节点 / 衔接 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | L9 | 两年间歇失明呕吐，三月前倒在会议室 | `NODE_CH01_ENTRY_001` | `narration` | 旁白 (`null`) | `SC_HOSPITAL_01` / `SHOT_CH01_001` | 启用 `HS_CH01_MRI_SCAN`；解锁 `ARC_CHAR_LUHENG` | `NODE_CH01_002_MRI_ROOM` |
| 2 | L11 | 神经外科增强核磁，医生看片摘眼镜 | `NODE_CH01_002_MRI_ROOM` | `narration` | 旁白 (`null`) | `SC_HOSPITAL_01` / `SHOT_CH01_002` | 出场 `CH_LUHENG` (`tired`, `pre_rebirth`) | `NODE_CH01_003_DOCTOR_LINE` |
| 3 | L13 | 医生告知晚期、3-6个月、60万与100%复发、建议切片观察 | `NODE_CH01_003_DOCTOR_LINE` | `dialogue` | 神经外科医生 (`null`) | `SC_HOSPITAL_01` / `SHOT_CH01_002` | — | `NODE_CH01_004_CHOICE` |
| 4 | L15 | 三十五岁、存款不足三十万；分支观察核磁片或离开 | `NODE_CH01_004_CHOICE` | `choice` | 陆恒 (`CH_LUHENG`) | `SC_HOSPITAL_01` / `SHOT_CH01_002` | `CH01_OPENING_CHOICES` (`ch01_inspected_mri_in_dialogue`) | `004A` 或 `005` |
| 5 | L15 | 阅片灯箱前对折收起诊断单 | `NODE_CH01_004A_MRI_NOTE` | `narration` | 旁白 (`null`) | `SC_HOSPITAL_01` / `SHOT_CH01_001` | 显现条件热点 `HS_CH01_DOCTOR_CASE_NOTE` | `NODE_CH01_005_OUTSIDE_STEPS` |
| 6 | L15 | 走出医院台阶秋阳，拨沈慧号码 | `NODE_CH01_005_OUTSIDE_STEPS` | `narration` | 旁白 (`null`) | `SC_HOSPITAL_01` / `SHOT_CH01_001` | 自动存档点；解锁 `ARC_CHAR_SHENHUI` | `NODE_CH01_006_CALL_LUHENG` |
| 7 | L17 | “今天我接陆羽回家。” | `NODE_CH01_006_CALL_LUHENG` | `dialogue` | 陆恒 (`CH_LUHENG`) | `SC_HOSPITAL_01` / `SHOT_CH01_001` | — | `NODE_CH01_007_CALL_SHENHUI` |
| 8 | L19 | “今天这么早下班？真是破天荒。” | `NODE_CH01_007_CALL_SHENHUI` | `dialogue` | 沈慧 (`CH_SHENHUI`) | `SC_HOSPITAL_01` / `SHOT_CH01_001` | 解锁 `ARC_CHAR_LUYU` | `NODE_CH01_008_SC_KINDERGARTEN` |
| 9 | L21–27 | 转场幼儿园放学，接住扑入怀中的五岁陆羽 | `NODE_CH01_008_SC_KINDERGARTEN` → `009` → `010` | `sceneTransition` / `narration` / `dialogue` | 陆羽 (`CH_LUYU`, `age_5`) / 陆恒 (`CH_LUHENG`) | `SC_KINDERGARTEN_01` / `SHOT_CH01_KINDERGARTEN` | 清场转景 | `NODE_CH01_011_TOY_CRUISE` |
| 10 | L29–43 | 拿出白色玩具邮轮，陆羽欣喜约定陪睡、缓慢走回家 | `NODE_CH01_011_TOY_CRUISE` → `013` | `dialogue` / `narration` | 陆恒 / 陆羽 (`age_5_toy_ship`) | `SC_KINDERGARTEN_01` / `SHOT_CH01_KINDERGARTEN` | — | `NODE_CH01_014_SC_DINING` |
| 11 | L45–57 | 转场餐桌：诺亚方舟故事与大禹治水（选择回应方式） | `NODE_CH01_014_SC_DINING` → `017_ARK_CHOICE` | `sceneTransition` / `dialogue` / `choice` | 陆羽 / 陆恒 (`CH_LUHENG`) | `SC_HOME_DINING_01` / `SHOT_CH01_DINING_WIDE` | 启用 `HS_CH01_TOY_CRUISE`；发现 `CLUE_CH01_ARK_SEED_PROMISE`；解锁 `ARC_EXP_TOY_CRUISE` | `NODE_CH01_018_NOT_ANIMALS` |
| 12 | L59–75 | “方舟装的从来不是动物，是活下去的念头。”与最后沉默 | `NODE_CH01_018_NOT_ANIMALS` → `020` | `dialogue` / `narration` | 陆恒 / 陆羽 | `SC_HOME_DINING_01` / `SHOT_CH01_DINING_WIDE` | — | `NODE_CH01_021_NIGHT_VOICES` |
| 13 | L77–89 | 深夜多重人格争论：理性“最优解”天平、痛觉分担、死寂 | `NODE_CH01_021_NIGHT_VOICES` → `024` | `narration` / `dialogue` | 旁白 / 理性的声音 (`null`) / 另一个声音 (`null`) | `SC_HOME_DINING_01` / `SHOT_CH01_DINING_WIDE` | 保持陆恒不知各人格名字的叙事边界 | `NODE_CH01_025_SC_BRIDGE` |
| 14 | L91–107 | 凌晨四点五十轻吻妻儿出门、过量止痛药、大桥俯瞰江底呼吸微光、翻过栏杆 | `NODE_CH01_025_SC_BRIDGE` → `NODE_CH01_029_FINAL_CONFIRM` | `sceneTransition` / `narration` / `choice` / `dialogue` | 陆恒 / 理性的声音 (`null`) | `SC_BRIDGE_NIGHT_01` / `SHOT_CH01_BRIDGE` | 可观察江底微光或直接告别，同归翻栏跃下 | `NODE_CH01_030_PLUNGE` |
| 15 | L109–117 | 坠江落水，江底沉默千万年巨物张开双臂接纳 | `NODE_CH01_030_PLUNGE` → `NODE_CH01_END` | `narration` / `chapterEnd` | 旁白 (`null`) | `SC_BRIDGE_NIGHT_01` / `SHOT_CH01_ABYSS_DROP` | `CHAPTER_COMPLETE(CH_01)` 解锁 `CH_02` | 跳转 `CH_02` |

---

## 2. 第二章：《神说》（CH_02 · 原文第 123–283 行）
- **视角**：`CH_LUHENG`（`third_person_limited`），陆恒首次以 `chanyi_default` 姿态出场。
- **注意**：方舟在本章仅以无形声线出现（`speakerId: 'CH_NIANZHOU'`, `speakerName: '方舟'`, `portraitPosition: 'offscreen'`），不得提前显示念舟人形立绘。
- **场景链路**：`SC_SIM_MEADOW_01` → `SC_GINKGO_TABLE_01`

| 顺序 | 原文行号 | 原著事件 | StoryNode ID | 节点类型 | 说话人 | 场景 / 镜头 | 选择 · 热点 · 线索 · 档案 | 下一节点 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | L125–139 | 阳光苏醒、视野清晰、轻触悬浮盒子贴合蝉衣、推门见草地溪流 | `NODE_CH02_ENTRY_001` → `NODE_CH02_003_EXIT_DOOR` | `narration` | 旁白 / `CH_LUHENG` | `SC_SIM_MEADOW_01` / `SHOT_CH02_001` | 解锁 `ARC_TECH_CHANYI` | `NODE_CH02_004_VOICE_WAKES` |
| 2 | L141–163 | “你醒了” / “这里是天堂吗？而你是神？” / 无需接受审判 | `NODE_CH02_004_VOICE_WAKES` → `NODE_CH02_007_NO_JUDGEMENT` | `dialogue` | 陆恒 (`CH_LUHENG`) / 方舟 (`CH_NIANZHOU`, offscreen) | `SC_SIM_MEADOW_01` / `SHOT_CH02_001` | — | `NODE_CH02_008_RUN_AND_LAUGH` |
| 3 | L165–183 | 铺路狂奔体会巅峰身体、突然惊觉脑内声音全部消失、询问家人 | `NODE_CH02_008_RUN_AND_LAUGH` → `NODE_CH02_011_ASK_FAMILY` | `narration` / `dialogue` | 陆恒 / 方舟 (offscreen) | `SC_SIM_MEADOW_01` / `SHOT_CH02_001` | “我替你保管，一样都不会少” | `NODE_CH02_012_SC_GINKGO` |
| 4 | L185–215 | 坐悬浮椅飞驰至金色银杏树下、光点凝聚米其林三星餐食、揭明仿制景致 | `NODE_CH02_012_SC_GINKGO` → `NODE_CH02_016_INTRO_CHANYI` | `sceneTransition` / `narration` / `dialogue` | 旁白 / 陆恒 / 方舟 | `SC_GINKGO_TABLE_01` / `SHOT_CH02_GINKGO` | 音效 `SFX_HOVER_CHAIR` | `NODE_CH02_017_CHANYI_CHOICE` |
| 5 | L217–235 | “蝉衣”变色草地迷彩、液态固态流转、模块化挂点说明 | `NODE_CH02_017_CHANYI_CHOICE` → `NODE_CH02_018A_LIQUID_FLOW` | `dialogue` / `choice` | 方舟 / 陆恒 | `SC_GINKGO_TABLE_01` / `SHOT_CH02_GINKGO` | 可体验液态/变色与肩部感应，汇入谛听介绍 | `NODE_CH02_019_DITING_NOTICE` |
| 6 | L237–251 | 双肩银灰圆盘“谛听”（一主一备）离肩悬浮、全息投影展开 | `NODE_CH02_019_DITING_NOTICE` → `NODE_CH02_020_DITING_HOLO` | `dialogue` / `narration` | 方舟 / 陆恒 | `SC_GINKGO_TABLE_01` / `SHOT_CH02_GINKGO` | 启用 `HS_CH02_DITING_DISC`；发现 `CLUE_CH02_CHANYI_AND_DITING`；解锁 `ARC_TECH_DITING` | `NODE_CH02_021_WHO_ARE_YOU` |
| 7 | L253–281 | 追问“你到底是谁”“为什么是我”、暂时留下但未交付信任 | `NODE_CH02_021_WHO_ARE_YOU` → `NODE_CH02_END` | `dialogue` / `chapterEnd` | 陆恒 / 方舟 | `SC_GINKGO_TABLE_01` / `SHOT_CH02_GINKGO` | `CHAPTER_COMPLETE(CH_02)` 解锁 `CH_03` | 跳转 `CH_03` |

---

## 3. 第三章：《江底》（CH_03 · 原文第 287–450 行）
- **视角**：`CH_LUHENG`（`third_person_limited`）。
- **场景链路**：`SC_RIVERBED_01` → `SC_HOLO_HOME_FEED_01` → `SC_MOTHERSHIP_HOLO_01`

| 顺序 | 原文行号 | 原著事件 | StoryNode ID | 节点类型 | 说话人 | 场景 / 镜头 | 选择 · 热点 · 线索 · 档案 | 下一节点 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | L289–307 | 虚拟草地褪去显露五十米江底舱室、心脏停跳后保全大脑与“肿瘤组织”、五年身体重塑 | `NODE_CH03_ENTRY_001` → `NODE_CH03_003_FIVE_YEAR_REBUILD` | `narration` / `dialogue` | 陆恒 / 方舟 (`CH_NIANZHOU`, offscreen) | `SC_RIVERBED_01` / `SHOT_CH03_001` | — | `NODE_CH03_004_TWENTY_REFLECTION` |
| 2 | L309–331 | 镜面地面照见二十岁容貌、非地球活体纳米系统“息壤”与热力学消耗、只要大脑在就不会死 | `NODE_CH03_004_TWENTY_REFLECTION` → `NODE_CH03_007_XIRANG_NAME` | `narration` / `dialogue` | 旁白 / 方舟 / 陆恒 | `SC_RIVERBED_01` / `SHOT_CH03_001` | 发现 `CLUE_CH03_XIRANG_IMMUNITY`；解锁 `ARC_TECH_XIRANG` | `NODE_CH03_008_ARK_NAME` |
| 3 | L333–351 | 揭晓代号“方舟”、存在数亿年、预测宏观毁灭无法定微观、要求看家人（告知已过五年） | `NODE_CH03_008_ARK_NAME` → `NODE_CH03_009_FAMILY_REQUEST` | `dialogue` | 方舟 / 陆恒 | `SC_RIVERBED_01` / `SHOT_CH03_001` | 解锁 `ARC_TECH_ARK_CORE` | `NODE_CH03_011_SC_HOLO_HOME` |
| 4 | L353–379 | 切换模糊全息家庭画面：沈慧添白发、十岁陆羽、墙上泛黄太阳全家画；争执回家与否后承认“不是最优解” | `NODE_CH03_011_SC_HOLO_HOME` → `NODE_CH03_016A_IMPACT_THOUGHT` | `sceneTransition` / `dialogue` / `choice` | 旁白 / 陆恒 / 方舟 | `SC_HOLO_HOME_FEED_01` / `SHOT_CH03_HOLO_HOME` | 可追问探针原理或直接谈论命运改变 | `NODE_CH03_016_PROBE_DEPTH` |
| 5 | L381–419 | 地壳数十公里深两公里长探针与三千公里根须网络、观测目的、能量守恒与地球盲区 | `NODE_CH03_016_PROBE_DEPTH` → `NODE_CH03_018_BLINDSPOT` | `dialogue` | 方舟 / 陆恒 | `SC_HOLO_HOME_FEED_01` / `SHOT_CH03_HOLO_HOME` | 启用 `HS_CH03_PROBE_MAP`；发现 `CLUE_CH03_PROBE_BLINDSPOT`；解锁 `ARC_TECH_PROBE` | `NODE_CH03_019_FATE_MELODY` |
| 6 | L421–429 | “命运是有旋律的”“你回去本身就是最大的变量” | `NODE_CH03_019_FATE_MELODY` | `dialogue` | 陆恒 / 方舟 | `SC_HOLO_HOME_FEED_01` / `SHOT_CH03_HOLO_HOME` | — | `NODE_CH03_025_SC_MOTHERSHIP` |
| 7 | L431–447 | 切换深空群星：缓慢旋转的黑色十字架母舰、数据汇总服务器、先参观方舟、悬浮椅离开 | `NODE_CH03_025_SC_MOTHERSHIP` → `NODE_CH03_END` | `sceneTransition` / `dialogue` / `chapterEnd` | 陆恒 / 方舟 | `SC_MOTHERSHIP_HOLO_01` / `SHOT_CH03_MOTHERSHIP` | 解锁 `ARC_TECH_MOTHERSHIP`；`CHAPTER_COMPLETE(CH_03)` 解锁 `CH_04` | 跳转 `CH_04` |

---

## 4. 第四章：《家》（CH_04 · 原文第 454–652 行）
- **视角**：`multi_perspective`（地表沈慧与陆羽五年主线 → 五年前学区房投票回忆 → 如今十岁陆羽与收起全家福 → 江底陆恒观看全息释怀入睡）。
- **场景链路**：`SC_HOME_FIVE_YEARS_01` → `SC_HOME_FLASHBACK_VOTE_01` → `SC_HOME_FIVE_YEARS_01` → `SC_ARK_OBSERVE_HOME_01`

| 顺序 | 原文行号 | 原著事件 | StoryNode ID | 节点类型 | 说话人 | 场景 / 镜头 | 选择 · 热点 · 线索 · 档案 | 下一节点 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | L456–484 | 五年前当晚多摆一副碗筷、报警、大桥信号消失与打捞无果、沈慧问“没有尸体，那他就还可能回来” | `NODE_CH04_ENTRY_001` → `NODE_CH04_004_NO_CORPSE` | `narration` / `dialogue` | `CH_SHENHUI` (`five_years_later`) / 民警 (`null`) | `SC_HOME_FIVE_YEARS_01` / `SHOT_CH04_001` | 启用 `HS_CH04_EMPTY_WALL` | `NODE_CH04_005_TEN_YEARS_EGGS` |
| 2 | L486–502 | 十岁陆羽会煎两面焦鸡蛋、周五伴母去派出所、沈慧回绝说亲、“往后全靠她撑着”、节俭爷爷与开家长会的奶奶 | `NODE_CH04_005_TEN_YEARS_EGGS` → `NODE_CH04_006_GRANDPARENTS` | `narration` | 旁白 / `CH_LUYU` (`age_10`) / `CH_LUHENG` (记忆) | `SC_HOME_FIVE_YEARS_01` / `SHOT_CH04_001` | — | `NODE_CH04_009_SC_VOTE` |
| 3 | L504–564 | 五年前周末五口人晚饭：学区房贷款 vs 就近省钱争执，五岁陆羽投出决定一票：“累了睡一觉就不累了，变笨了怎么办？” | `NODE_CH04_009_SC_VOTE` → `NODE_CH04_015_VOTE_DECIDED` | `sceneTransition` / `dialogue` / `choice` | 爷爷/奶奶(`null`) / `CH_SHENHUI` (`home_daily`) / `CH_LUHENG` (`pre_rebirth`) / `CH_LUYU` (`age_5`) | `SC_HOME_FLASHBACK_VOTE_01` / `SHOT_CH04_VOTE` | 记住“遇到事，先自己想清楚了再选” | `NODE_CH04_017_SC_RETURN_TEN` |
| 4 | L566–596 | 回到十岁小学现实：孤立、垫底成绩单、独自扛住不换校、深夜塞温水劝母睡觉、清明扫衣冠冢 | `NODE_CH04_017_SC_RETURN_TEN` → `NODE_CH04_020_QINGMING_TOMB` | `sceneTransition` / `narration` / `dialogue` | 旁白 / `CH_LUYU` (`age_10`) / `CH_SHENHUI` (`five_years_later`) | `SC_HOME_FIVE_YEARS_01` / `SHOT_CH04_001` | — | `NODE_CH04_023_PHOTO_AWAY` |
| 5 | L598–604 | 夜里九点陆羽入睡，沈慧把擦拭五年的全家福取下擦最后一遍收进储藏箱底 | `NODE_CH04_023_PHOTO_AWAY` | `narration` | 旁白 / `CH_SHENHUI` | `SC_HOME_FIVE_YEARS_01` / `SHOT_CH04_001` | 发现 `CLUE_CH04_STORED_PHOTO`；解锁 `ARC_EXP_FAMILY_PHOTO` | `NODE_CH04_025_SC_ARK_OBSERVE` |
| 6 | L606–648 | 江底五十米陆恒看完录像与十岁陆羽最后一行成绩单、看那块空墙、“能力无法量化”、听从蝉衣倦意提示安心睡了一觉 | `NODE_CH04_025_SC_ARK_OBSERVE` → `NODE_CH04_END` | `sceneTransition` / `dialogue` / `choice` / `chapterEnd` | `CH_LUHENG` (`chanyi_default`) / 方舟 (`CH_NIANZHOU`, offscreen) | `SC_ARK_OBSERVE_HOME_01` / `SHOT_CH04_ARK_OBSERVE` | 解锁 `ARC_EXP_LUYU_REPORT`；`CHAPTER_COMPLETE(CH_04)` 解锁 `CH_05` | 跳转 `CH_05` |

---

## 5. 第五章：《念舟》（CH_05 · 原文第 656–946 行）
- **视角**：`CH_LUHENG`（`third_person_limited`）。
- **核心里程碑**：第 01–12 节方舟仍无形；第 13 节打印门开启后 `CH_NIANZHOU`（`trench_wine_red`）正式人形登场。
- **场景链路**：`SC_ARK_DINING_01` → `SC_PRINT_BAY_01` → `SC_ARK_LOUNGE_01`

| 顺序 | 原文行号 | 原著事件 | StoryNode ID | 节点类型 | 说话人 | 场景 / 镜头 | 选择 · 热点 · 线索 · 档案 | 下一节点 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | L658–682 | 精致早餐（三分熟牛排等）随口改回白粥馒头微焦煎蛋咸菜，“浪费指数几乎为零” | `NODE_CH05_ENTRY_001` → `NODE_CH05_003_PORRIDGE_APPEARS` | `dialogue` / `narration` / `choice` | `CH_LUHENG` / 方舟 (`CH_NIANZHOU`, offscreen) | `SC_ARK_DINING_01` / `SHOT_CH05_001` | 启用 `HS_CH05_PRINT_DOOR` | `NODE_CH05_005_LONELY_SHIP` |
| 2 | L684–738 | 空船孤寂、“活人需要对面坐着另一个活人”、随口问造身体、“一天打印一具实体” | `NODE_CH05_005_LONELY_SHIP` → `NODE_CH05_008_PRINT_A_BODY` | `dialogue` | `CH_LUHENG` / 方舟 (offscreen) | `SC_ARK_DINING_01` / `SHOT_CH05_001` | — | `NODE_CH05_009_SC_PRINT_BAY` |
| 3 | L740–776 | 打印区门外等待如同当年产房外、午间吃鱼讨论无味觉与“吃饭不必只说有用的话” | `NODE_CH05_009_SC_PRINT_BAY` → `NODE_CH05_011_LUNCH_FISH` | `sceneTransition` / `dialogue` | `CH_LUHENG` / 方舟 (offscreen) | `SC_PRINT_BAY_01` / `SHOT_CH05_PRINT_BAY` | — | `NODE_CH05_014_SC_LOUNGE` |
| 4 | L778–838 | 次日观《东部世界》，鞋跟声响起，酒红长风衣黑丝长发高鼻白肤女子步出、读取记忆审美解释 | `NODE_CH05_014_SC_LOUNGE` → `NODE_CH05_017_WHY_THIS_LOOK` | `sceneTransition` / `narration` / `dialogue` | `CH_NIANZHOU` (`trench_wine_red`, 正式上台) / `CH_LUHENG` | `SC_ARK_LOUNGE_01` / `SHOT_CH05_LOUNGE` | 发现 `CLUE_CH05_NIANZHOU_CREATION`；解锁 `ARC_CHAR_NIANZHOU` | `NODE_CH05_018_SIT_OPPOSITE` |
| 5 | L840–892 | 餐桌对面共餐（纳米分解食物），笨拙练习“这条鱼看起来味道不错” | `NODE_CH05_018_SIT_OPPOSITE` → `NODE_CH05_022_TEACH_PRACTICE` | `dialogue` / `choice` | `CH_LUHENG` / `CH_NIANZHOU` | `SC_ARK_LOUNGE_01` / `SHOT_CH05_LOUNGE` | — | `NODE_CH05_025_NAMING_NIANZHOU` |
| 6 | L894–944 | 整条船齐声“我在”引发取名——“念舟”（思念的念，方舟的舟）、新家人情感假设、学人类口吻任务 | `NODE_CH05_025_NAMING_NIANZHOU` → `NODE_CH05_END` | `dialogue` / `chapterEnd` | `CH_LUHENG` / `CH_NIANZHOU` | `SC_ARK_LOUNGE_01` / `SHOT_CH05_LOUNGE` | `CHAPTER_COMPLETE(CH_05)` 解锁 `CH_06` | 跳转 `CH_06` |

---

## 6. 第六章：《陆默》（CH_06 · 原文第 950–1150 行）
- **视角**：**严格锁定 `CH_LUMO` 第一人称 POV**（`povMode: 'first_person'`, `povCharacterId: 'CH_LUMO'`）；陆默自身绝不显示在舞台立绘中（`portraitPosition: 'offscreen'` + `PortraitManager` POV 防护）；陆恒与陆默完全独立。
- **场景链路**：`SC_LUMO_ROOM_01` → `SC_ARK_CORRIDOR_01` → `SC_CULTIVATION_BAY_01`

| 顺序 | 原文行号 | 原著事件 | StoryNode ID | 节点类型 | 说话人 | 场景 / 镜头 | 选择 · 热点 · 线索 · 档案 | 下一节点 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | L952–968 | 稳健心跳与全新参数醒来、极简白室判断、三分钟测完蝉衣液固切换变色隐形延迟 | `NODE_CH06_ENTRY_001` → `NODE_CH06_003_SECOND_CONCLUSION` | `narration` / `dialogue` | 我（陆默 `CH_LUMO`, offscreen） | `SC_LUMO_ROOM_01` / `SHOT_CH06_POV_001` | 解锁 `ARC_CHAR_LUMO` | `NODE_CH06_005_SILENCE_CHOICE` |
| 2 | L970–986 | 推门见空无一人的仿制办公室、发觉脑中安静得出奇、下令“出来，生命体”，虚景清空 | `NODE_CH06_005_SILENCE_CHOICE` → `NODE_CH06_006A_DEDUCE_THIRD` | `narration` / `dialogue` / `choice` | 我（陆默 `CH_LUMO`, offscreen） | `SC_LUMO_ROOM_01` / `SHOT_CH06_POV_001` | 可先分析“脑内安静/冗余假象”再清空场景 | `NODE_CH06_009_SC_CORRIDOR` |
| 3 | L988–1032 | 四百米极简长廊、尽头门开现身酒红风衣念舟、“方舟子舰 1500 米聚变引擎”、“有效观测五亿二千二百三十八万六千九百四十一年” | `NODE_CH06_009_SC_CORRIDOR` → `NODE_CH06_013_EPOCH_OBSERVE` | `sceneTransition` / `dialogue` | `CH_LUMO` (offscreen) / `CH_NIANZHOU` (center/right) | `SC_ARK_CORRIDOR_01` / `SHOT_CH06_CORRIDOR` | 解锁 `ARC_TECH_ARK_SUBVESSEL`、`ARC_CIV_OBSERVATION_EPOCH` | `NODE_CH06_016_SC_CULTIVATION` |
| 4 | L1034–1066 | 培育区六座亮灯培养舱（一孩三男两女，加陆恒与我共八人格）与坐悬浮椅的陆恒重逢、得名“陆默” | `NODE_CH06_016_SC_CULTIVATION` → `NODE_CH06_020_CHILD_POD` | `sceneTransition` / `dialogue` | `CH_LUMO` (offscreen) / `CH_LUHENG` (left) | `SC_CULTIVATION_BAY_01` / `SHOT_CH06_CULTIVATION` | 启用 `HS_CH06_CULTIVATION_PODS`；发现 `CLUE_CH06_EIGHT_PERSONALITIES`；提及“那个人最好别醒” | `NODE_CH06_022_VOTE_CHOICE` |
| 5 | L1068–1102 | 讨论十二三岁少年舱与陆羽年龄、“跳桥那票我投的赞成”、为少年预设名字“陆浩” | `NODE_CH06_022_VOTE_CHOICE` → `NODE_CH06_023_VOTE_CONFIRMED` | `dialogue` / `choice` | `CH_LUMO` (offscreen) / `CH_LUHENG` / `CH_NIANZHOU` | `SC_CULTIVATION_BAY_01` / `SHOT_CH06_CULTIVATION` | — | `NODE_CH06_026_TUMOR_TRUTH` |
| 6 | L1104–1150 | 念舟揭晓“脑肿瘤实为受颅骨限制的更高级脑组织单独培育”、承认“你头痛那两年是我在成长”、主动承接驾驶员使命去驾驶室 | `NODE_CH06_026_TUMOR_TRUTH` → `NODE_CH06_END` | `dialogue` / `chapterEnd` | `CH_NIANZHOU` / `CH_LUMO` (offscreen) / `CH_LUHENG` | `SC_CULTIVATION_BAY_01` / `SHOT_CH06_CULTIVATION` | 解锁 `ARC_CLUE_TUMOR_TRUTH`；`CHAPTER_COMPLETE(CH_06)` 解锁 `CH_07` | 跳转 `CH_07` |

---

## 7. 第七章：《方舟·启航》（CH_07 · 原文第 1154–1379 行）
- **视角**：`multi_perspective`（第三人称进入指挥室/驾驶室 → 明确切换 `陆默POV` 合体拔出江泥 → 回到指挥室与次日地震新闻、昼缓夜行）。
- **核心分工**：**陆恒决定去哪儿（最高指挥权） · 陆默负责抵达（神经驾驶） · 念舟照看整艘船与全部乘员**。
- **场景链路**：`SC_ARK_COMMAND_01` → `SC_ARK_BRIDGE_01` → `SC_RIVER_SILENT_NAV_01`

| 顺序 | 原文行号 | 原著事件 | StoryNode ID | 节点类型 | 说话人 | 场景 / 镜头 | 选择 · 热点 · 线索 · 档案 | 下一节点 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | L1156–1188 | 陆默只看最高优先级驾驶舱、距800米乘悬浮椅飞往舰背塔楼指挥室 | `NODE_CH07_ENTRY_001` → `NODE_CH07_002_TOWER_COMMAND` | `narration` / `dialogue` | 旁白 / `CH_LUMO` / `CH_NIANZHOU` / `CH_LUHENG` | `SC_ARK_COMMAND_01` / `SHOT_CH07_001` | 启用 `HS_CH07_HOLO_TABLE`；解锁 `ARC_EXP_ARK_COMMAND` | `NODE_CH07_003_DOME_BRAIN` |
| 2 | L1190–1220 | 带工具爪的升级版谛听与中央3D全息沙盘台、无护栏光圈升降（蝉衣缓冲坠落保护） | `NODE_CH07_003_DOME_BRAIN` → `NODE_CH07_004_LIGHT_RING` | `narration` / `dialogue` | `CH_NIANZHOU` / `CH_LUMO` / `CH_LUHENG` | `SC_ARK_COMMAND_01` / `SHOT_CH07_001` | — | `NODE_CH07_008_SC_BRIDGE` |
| 3 | L1222–1258 | 进入单人神经驾驶室，固定驾驶座与多线管头盔、明确三人分工、陆恒下令“方舟，启航”、触须无痛入颅与心率>120 | `NODE_CH07_008_SC_BRIDGE` → `NODE_CH07_012_VITALS` | `sceneTransition` / `dialogue` / `choice` | `CH_NIANZHOU` / `CH_LUHENG` / `CH_LUMO` (`neural_pilot`) | `SC_ARK_BRIDGE_01` / `SHOT_CH07_BRIDGE_CLOSE` | 启用 `HS_CH07_NEURAL_CHAIR`；发现 `CLUE_CH07_BINARY_NEURAL_LINK` | `NODE_CH07_015_LUMO_POV_START` |
| 4 | L1276–1302 | **陆默 POV**：开颅旧忆闪回 → 心脏如聚变太阳燃烧 → 挣扎拔出1500米舰身脱离千万年江泥、释放静默航行愉悦感 | `NODE_CH07_015_LUMO_POV_START` → `NODE_CH07_018_SILENT_JOY` | `narration` (`pov_shift`) | `CH_LUMO` (offscreen POV) | `SC_ARK_BRIDGE_01` / `SHOT_CH07_BRIDGE_CLOSE` | 解锁 `ARC_EXP_NEURAL_LINK` | `NODE_CH07_021_BINARY_EXPLAIN` |
| 5 | L1304–1336 | 念舟解释人类二进制“编译器”脑结构、四台监测无人机报平安、陆恒破例喝“闷倒驴”被谛听清除毒物 | `NODE_CH07_021_BINARY_EXPLAIN` → `NODE_CH07_023_DITING_DETOX` | `dialogue` | `CH_LUHENG` / `CH_NIANZHOU` / `CH_LUMO` (通讯) / 谛听 (`null`) | `SC_ARK_BRIDGE_01` / `SHOT_CH07_BRIDGE_CLOSE` | — | `NODE_CH07_024_SC_SILENT_NAV` |
| 6 | L1338–1376 | 次日江底凌晨2:30四级地震新闻、昼缓夜速静默顺江而下、陆恒探望驾驶室与培养舱将醒的少年陆浩 | `NODE_CH07_024_SC_SILENT_NAV` → `NODE_CH07_END` | `sceneTransition` / `dialogue` / `chapterEnd` | 旁白 / `CH_LUHENG` / `CH_NIANZHOU` / `CH_LUMO` | `SC_RIVER_SILENT_NAV_01` / `SHOT_CH07_SILENT_NAV` | `CHAPTER_COMPLETE(CH_07)` 解锁 `CH_08` | 跳转 `CH_08` |

---

## 8. 第八章：《陆浩》（CH_08 · 原文第 1383–1775 行）
- **视角**：`CH_LUHAO`（`third_person_limited`）。
- **修复关键**：`SC_CULTIVATION_BAY_02` 正式注册为 `CHAPTER_08.firstSceneId`。
- **场景链路**：`SC_CULTIVATION_BAY_02` → `SC_ARK_COMMAND_01` → `SC_LUHAO_ROOM_01` → `SC_MUSEUM_01` → `SC_CRYO_CHAMBER_01`

| 顺序 | 原文行号 | 原著事件 | StoryNode ID | 节点类型 | 说话人 | 场景 / 镜头 | 选择 · 热点 · 线索 · 档案 | 下一节点 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | L1385–1426 | 陆浩苏醒正值撞击江底沙脊、拉两人钻桌底躲“地震”、提及“同学舒雅”、得知身处潜艇顿时兴奋、获知“不用上学咯” | `NODE_CH08_ENTRY_001` → `NODE_CH08_004_SUBMARINE_REVEAL` | `narration` / `dialogue` | `CH_LUHAO` (`chanyi_youth`) / `CH_LUHENG` / `CH_NIANZHOU` | `SC_CULTIVATION_BAY_02` / `SHOT_CH08_CULTIVATION` | 解锁 `ARC_CHAR_LUHAO` | `NODE_CH08_009_SC_COMMAND` |
| 2 | L1443–1522 | 乘小号定制悬浮椅赴指挥室、暴雨浅滩沙脊左倾险情、陆默直言埋尾风险、68% vs 5%概率测算、陆恒拍板后退并派出二十八台清淤机器人作业三日 | `NODE_CH08_009_SC_COMMAND` → `NODE_CH08_015_TWENTY_EIGHT_ROBOTS` | `sceneTransition` / `dialogue` / `choice` | `CH_LUHENG` / `CH_NIANZHOU` / `CH_LUMO` (通讯) / `CH_LUHAO` | `SC_ARK_COMMAND_01` / `SHOT_CH07_001` | 发现 `CLUE_CH07_SHALLOW_SHOAL_PLAN`；解锁 `ARC_EXP_SHOAL_SILENT` | `NODE_CH08_022_SC_LUHAO_ROOM` |
| 3 | L1523–1590 | 原木卧室（恐龙模型、小太阳、零食冰箱、沧龙/白垩纪落地投影窗）、十二点午餐机器人上菜与谈论陆羽 | `NODE_CH08_022_SC_LUHAO_ROOM` → `NODE_CH08_025_LUNCH_LUYU` | `sceneTransition` / `narration` / `dialogue` | `CH_LUHAO` / `CH_NIANZHOU` / `CH_LUHENG` | `SC_LUHAO_ROOM_01` / `SHOT_CH08_LUHAO_ROOM` | — | `NODE_CH08_029_SC_MUSEUM_TOUR` |
| 4 | L1591–1659 | 参观水培仓（息壤原料、宇宙热寂问答）与能源室（受控核聚变小太阳），进入比两座指挥室更大的历史博物馆追鹦鹉嘴龙 | `NODE_CH08_029_SC_MUSEUM_TOUR` → `NODE_CH08_033_FATE_AND_ANOTHER_PILOT` | `sceneTransition` / `dialogue` | `CH_LUHAO` / `CH_NIANZHOU` / `CH_LUHENG` / `CH_LUMO` | `SC_MUSEUM_01` / `SHOT_CH08_001` | 解锁 `ARC_TECH_HYDROPONIC`、`ARC_EXP_MUSEUM` | `NODE_CH08_036_CRYO_CHOICE` |
| 5 | L1661–1737 | 冷冻室“诺亚方舟”生态种子、展厅切至白垩纪浅水智慧棘龙科族群（磨骨片、小行星海啸灭绝）、得知“它单独存放，和你一样特别” | `NODE_CH08_036_CRYO_CHOICE` → `NODE_CH08_040_SPECIAL_TANK` | `dialogue` / `choice` | `CH_LUHENG` / `CH_NIANZHOU` / `CH_LUHAO` | `SC_MUSEUM_01` / `SHOT_CH08_001` | 启用 `HS_CH08_CRYO_TANK`；发现 `CLUE_CH08_SPINOSAURID_CIVILIZATION`；解锁 `ARC_CIV_CRETACEOUS_SPINOSAURID` | `NODE_CH08_042_SC_CRYO_CHAMBER` |
| 6 | L1739–1773 | 独立冷冻室：霜层后紧扣石化骨片的暗灰长吻生物，“冻结期间没有意识”、“被留下来的问题”，午睡约定 | `NODE_CH08_042_SC_CRYO_CHAMBER` → `NODE_CH08_END` | `sceneTransition` / `dialogue` / `chapterEnd` | `CH_LUHAO` / `CH_NIANZHOU` / `CH_LUHENG` | `SC_CRYO_CHAMBER_01` / `SHOT_CH09_001` | 解锁 `ARC_EXP_CRYO_VAULT`；`CHAPTER_COMPLETE(CH_08)` 解锁 `CH_09` | 跳转 `CH_09` |

---

## 9. 第九章：《恐龙人》（CH_09 · 原文第 1779–2216 行）
- **视角**：`multi_perspective`（陆浩 & 旺旺冷冻室苏醒与博物馆/水池陪伴 → 暴雨夜静默过浅滩 → 太平洋海面背脊平台与升空飞向黑色十字架母舰）。
- **场景链路**：`SC_CRYO_CHAMBER_01` → `SC_MUSEUM_01` → `SC_PACIFIC_01` → `SC_MOTHERSHIP_01`

| 顺序 | 原文行号 | 原著事件 | StoryNode ID | 节点类型 | 说话人 | 场景 / 镜头 | 选择 · 热点 · 线索 · 档案 | 下一节点 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | L1781–1800 | 陆浩三天不间断携恐龙玩具、图册探望独立冷冻室，清淤工作同步推进 | `NODE_CH09_ENTRY_001` → `NODE_CH09_002_THREE_DAYS_LUNCH` | `narration` / `dialogue` | `CH_LUHAO` (`chanyi_youth`) | `SC_CRYO_CHAMBER_01` / `SHOT_CH09_001` | 启用 `HS_CH09_FOSSIL_BONE` | `NODE_CH09_003_DEFROST_DEBATE` |
| 2 | L1801–1870 | 餐桌提议解冻遭念舟与陆默先后反对，“那它也可以是我们的人”、陆恒破例批准（限船内活动） | `NODE_CH09_003_DEFROST_DEBATE` → `NODE_CH09_008_LUHENG_APPROVES` | `dialogue` / `choice` | `CH_LUHAO` / `CH_NIANZHOU` / `CH_LUMO` (通讯) / `CH_LUHENG` | `SC_CRYO_CHAMBER_01` / `SHOT_CH09_001` | 玩家确认约定或追问风险，皆达陆恒批准 | `NODE_CH09_010_DEFROST_PAIN` |
| 3 | L1871–1973 | 一小时解冻疼痛传导、初醒滑倒发出“汪——汪汪！”、念舟校准翻译器（“这里…哪里”、“水。懂”）、隔力场嗅闻与贴掌、取名“旺旺”且自认“哥哥” | `NODE_CH09_010_DEFROST_PAIN` → `NODE_CH09_019_NAME_WANGWANG` | `narration` / `dialogue` | `CH_LUHAO` / `CH_NIANZHOU` / `CH_WANGWANG` (`holding_bone_shard`) / `CH_LUHENG` | `SC_CRYO_CHAMBER_01` / `SHOT_CH09_001` | 发现 `CLUE_CH09_FOSSIL_BONE_MEMORY`；解锁 `ARC_CHAR_WANGWANG`、`ARC_HIS_TRANSLATOR_BOND` | `NODE_CH09_021_SC_MUSEUM_BALL` |
| 4 | L1975–2025 | 博物馆白垩纪海岸：旺旺紧握骨片悲鸣呼唤“以前”全息同类；皮球滚地游戏、卧室新增浅水池软台与骨头玩具、甩水互学 | `NODE_CH09_021_SC_MUSEUM_BALL` → `NODE_CH09_027_BEDROOM_POOL` | `sceneTransition` / `dialogue` | `CH_WANGWANG` (`museum_gaze` → `awake_default`) / `CH_LUHAO` / `CH_NIANZHOU` / `CH_LUHENG` | `SC_MUSEUM_01` / `SHOT_CH08_001` | — | `NODE_CH09_030_STORM_SHOAL` |
| 5 | L2027–2126 | 第三夜旺旺尾尖搭床边入眠、狂风暴雨夜沿28台机器人所清通道无震动驶过浅滩、追逐弄歪全息海图提问母舰、博物馆骑背违约被宽容 | `NODE_CH09_030_STORM_SHOAL` → `NODE_CH09_037_RIDE_IN_MUSEUM` | `narration` / `dialogue` | `CH_LUHENG` / `CH_LUMO` / `CH_NIANZHOU` / `CH_LUHAO` / `CH_WANGWANG` | `SC_MUSEUM_01` / `SHOT_CH08_001` | 发现浅滩顺利通过 | `NODE_CH09_039_SC_PACIFIC` |
| 6 | L2127–2194 | 三月后抵达太平洋中心首次浮出、背脊平台日光躺椅、谛听投屏泳池憋气（“你以前住在空气里”）、“地球只计算生存和繁衍”、日光下十指相握 | `NODE_CH09_039_SC_PACIFIC` → `NODE_CH09_048_HOLDING_HANDS_SUN` | `sceneTransition` / `dialogue` / `choice` | `CH_LUHENG` (`pacific_casual`) / `CH_NIANZHOU` (`pacific_summer`) / `CH_LUHAO` (`swim_casual`) / `CH_WANGWANG` | `SC_PACIFIC_01` / `SHOT_CH09_ASCENT` | 可查看泳池投影或直接感叹生命 | `NODE_CH09_050_SC_MOTHERSHIP` |
| 7 | L2195–2216 | 晴朗星夜接驳窗口开启、五人齐聚指挥室与驾驶室、背脊收拢离海、旺旺初瞰缩小的太平洋问“有鱼吗”、方舟穿云飞向黑色十字架母舰（第一部完） | `NODE_CH09_050_SC_MOTHERSHIP` → `NODE_CH09_END` | `sceneTransition` / `dialogue` / `chapterEnd` | `CH_NIANZHOU` / `CH_LUHENG` / `CH_WANGWANG` / `CH_LUHAO` | `SC_MOTHERSHIP_01` / `SHOT_CH09_ASCENT` | 启用 `HS_CH09_MOTHERSHIP_CROSS`；发现 `CLUE_CH09_MOTHERSHIP_ASCENT`；解锁 `ARC_EXP_PACIFIC_ASCENT`；`CHAPTER_COMPLETE(CH_09)` | 第一部主线完结（禁止扩写第二部） |
