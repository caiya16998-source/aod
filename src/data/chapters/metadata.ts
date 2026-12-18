import type { ChapterData } from '../../game/story/StoryTypes';

/**
 * 第一部九章轻量级元数据清单（首屏零剧情正文导入）：
 * 仅保留章节展示、解锁条件、入口场景与首节点 ID，正式章节剧情节点在进入对应章节时按需异步加载。
 */
export const CHAPTER_01_META: ChapterData = {
  chapterId: 'CH_01',
  chapterNumber: 1,
  title: '最优解',
  description:
    '三十五岁的陆恒在市一医院被确诊晚期脑肿瘤。他接五岁的儿子陆羽放学，送上白色玩具邮轮，并在餐桌旁与家人谈起诺亚方舟与大禹治水。深夜多重人格激烈争论后，他于凌晨四点五十走向跨江大桥，纵身坠入江底，被沉默千万年的巨物接纳。',
  firstSceneId: 'SC_HOSPITAL_01',
  storyNodes: ['NODE_CH01_ENTRY_001'],
  sceneIds: ['SC_HOSPITAL_01', 'SC_KINDERGARTEN_01', 'SC_HOME_DINING_01', 'SC_BRIDGE_NIGHT_01'],
  characterIds: ['CH_LUHENG', 'CH_SHENHUI', 'CH_LUYU'],
  archiveIds: ['ARC_CHAR_LUHENG', 'ARC_CHAR_SHENHUI', 'ARC_CHAR_LUYU', 'ARC_EXP_TOY_CRUISE'],
  unlockConditions: [{ type: 'always' }],
  povCharacterId: 'CH_LUHENG',
  povMode: 'third_person_limited',
  canonAnchor: '原著第一章：市一医院确诊、玩具邮轮、餐桌方舟对话、跨江大桥坠江与江底巨物接纳。',
  developmentStatus: 'playable',
};

export const CHAPTER_02_META: ChapterData = {
  chapterId: 'CH_02',
  chapterNumber: 2,
  title: '神说',
  description:
    '陆恒在仿制的阳光与草地中苏醒，病痛与颅内嘈杂声音一并消失。方舟管理员为其配备液态/固态可变贴身战衣“蝉衣”与两枚悬浮圆盘“谛听”，乘悬浮椅至金色银杏树下享用纳米凝聚餐食，陆恒暂留方舟但尚未交付信任。',
  firstSceneId: 'SC_SIM_MEADOW_01',
  storyNodes: ['NODE_CH02_ENTRY_001'],
  sceneIds: ['SC_SIM_MEADOW_01', 'SC_GINKGO_TABLE_01'],
  characterIds: ['CH_LUHENG', 'CH_NIANZHOU'],
  archiveIds: ['ARC_TECH_CHANYI', 'ARC_TECH_DITING'],
  unlockConditions: [{ type: 'previous_chapter', requiredChapterId: 'CH_01' }],
  povCharacterId: 'CH_LUHENG',
  povMode: 'third_person_limited',
  canonAnchor: '原著第二章：医疗舱苏醒、模拟草地、蝉衣、谛听、悬浮椅、银杏树纳米餐食与首次对话。',
  developmentStatus: 'playable',
};

export const CHAPTER_03_META: ChapterData = {
  chapterId: 'CH_03',
  chapterNumber: 3,
  title: '江底',
  description:
    '虚拟景致褪去，陆恒置身五十米深的黑暗江底舱室。方舟揭示其身体耗时五年重塑至二十岁巅峰、由“息壤”维持机能的真相；通过地壳深处两公里长、根须延展三千公里的“探针”网络呈现五年后的家与妻儿，并展示太空中旋转的黑色十字架母舰。',
  firstSceneId: 'SC_RIVERBED_01',
  storyNodes: ['NODE_CH03_ENTRY_001'],
  sceneIds: ['SC_RIVERBED_01', 'SC_HOLO_HOME_FEED_01', 'SC_PROBE_NETWORK_01', 'SC_MOTHERSHIP_HOLO_01'],
  characterIds: ['CH_LUHENG', 'CH_NIANZHOU', 'CH_SHENHUI', 'CH_LUYU'],
  archiveIds: ['ARC_TECH_ARK_CORE', 'ARC_TECH_XIRANG', 'ARC_TECH_PROBE', 'ARC_TECH_MOTHERSHIP'],
  unlockConditions: [{ type: 'previous_chapter', requiredChapterId: 'CH_02' }],
  povCharacterId: 'CH_LUHENG',
  povMode: 'third_person_limited',
  canonAnchor: '原著第三章：江底真相、五年重塑、息壤、地下探针网络与盲区、黑色十字架母舰初现。',
  developmentStatus: 'playable',
};

export const CHAPTER_04_META: ChapterData = {
  chapterId: 'CH_04',
  chapterNumber: 4,
  title: '家',
  description:
    '双线展现陆恒失踪后的五年家庭岁月：沈慧餐桌多摆五年碗筷，回溯五岁陆羽为学区房投下决定票；十岁陆羽独自消化孤立与沉默，深夜端水安慰母亲。清明祭扫衣冠冢后，沈慧将全家福擦净收进储藏箱。江底陆恒看完影像与成绩单，终获心安。',
  firstSceneId: 'SC_HOME_FIVE_YEARS_01',
  storyNodes: ['NODE_CH04_ENTRY_001'],
  sceneIds: ['SC_HOME_FIVE_YEARS_01', 'SC_POLICE_STATION_01', 'SC_HOME_FLASHBACK_VOTE_01', 'SC_ARK_OBSERVE_HOME_01'],
  characterIds: ['CH_SHENHUI', 'CH_LUYU', 'CH_LUHENG', 'CH_NIANZHOU'],
  archiveIds: ['ARC_EXP_FAMILY_PHOTO', 'ARC_EXP_LUYU_REPORT'],
  unlockConditions: [{ type: 'previous_chapter', requiredChapterId: 'CH_03' }],
  povCharacterId: 'CH_SHENHUI',
  povMode: 'multi_perspective',
  canonAnchor: '原著第四章：五年空碗筷、学区房家庭投票、十岁陆羽的沉静成长、收起全家福与陆恒释怀。',
  developmentStatus: 'playable',
};

export const CHAPTER_05_META: ChapterData = {
  chapterId: 'CH_05',
  chapterNumber: 5,
  title: '念舟',
  description:
    '陆恒将纳米早餐换回清粥馒头煎蛋与咸菜，却难耐孤舰无形对话的空寂。随口一问后，方舟耗时一天打印出酒红风衣人形终端。两人在餐桌笨拙练习“无用的人类对话”，陆恒为其起名“念舟”——思念家人的念，方舟的舟。',
  firstSceneId: 'SC_ARK_DINING_01',
  storyNodes: ['NODE_CH05_ENTRY_001'],
  sceneIds: ['SC_ARK_DINING_01', 'SC_PRINT_BAY_01', 'SC_ARK_LOUNGE_01'],
  characterIds: ['CH_LUHENG', 'CH_NIANZHOU'],
  archiveIds: ['ARC_CHAR_NIANZHOU', 'ARC_CIV_OBSERVATION_EPOCH'],
  unlockConditions: [{ type: 'previous_chapter', requiredChapterId: 'CH_04' }],
  povCharacterId: 'CH_LUHENG',
  povMode: 'third_person_limited',
  canonAnchor: '原著第五章：家常早餐、打印区等待、酒红风衣念舟登场、餐桌对话与“念舟”命名。',
  developmentStatus: 'playable',
};

export const CHAPTER_06_META: ChapterData = {
  chapterId: 'CH_06',
  chapterNumber: 6,
  title: '陆默',
  description:
    '严格保留陆默第一人称视角：在极简白室苏醒后三分钟测完蝉衣性能并清空虚拟办公室，随念舟穿行四百米长廊抵达培育区，见到其余六座培养舱与本体陆恒。揭晓“脑肿瘤实为受颅骨限制的更高级脑组织”之谜，得名“陆默”，正式出任方舟驾驶员。',
  firstSceneId: 'SC_LUMO_ROOM_01',
  storyNodes: ['NODE_CH06_ENTRY_001'],
  sceneIds: ['SC_LUMO_ROOM_01', 'SC_ARK_CORRIDOR_01', 'SC_CULTIVATION_BAY_01'],
  characterIds: ['CH_LUMO', 'CH_NIANZHOU', 'CH_LUHENG'],
  archiveIds: ['ARC_CHAR_LUMO', 'ARC_TECH_ARK_SUBVESSEL', 'ARC_CIV_OBSERVATION_EPOCH', 'ARC_CLUE_TUMOR_TRUTH'],
  unlockConditions: [{ type: 'previous_chapter', requiredChapterId: 'CH_05' }],
  povCharacterId: 'CH_LUMO',
  povMode: 'first_person',
  canonAnchor: '原著第六章：陆默第一人称观察、培育区八个人格、高级脑组织真相与驾驶员使命确立。',
  developmentStatus: 'playable',
};

export const CHAPTER_07_META: ChapterData = {
  chapterId: 'CH_07',
  chapterNumber: 7,
  title: '方舟·启航',
  description:
    '三人乘悬浮椅前往全白指挥室与二楼单人驾驶室，明确“陆恒决策方向、陆默负责驾驶、念舟统筹全船与乘员”分工。陆恒下达启航指令后，陆默经多线管神经链路与一千五百米方舟子舰合体，拔离江底泥沙引发次日四级微震新闻，开启昼缓夜速的静默航程。',
  firstSceneId: 'SC_ARK_COMMAND_01',
  storyNodes: ['NODE_CH07_ENTRY_001'],
  sceneIds: ['SC_ARK_COMMAND_01', 'SC_ARK_BRIDGE_01', 'SC_RIVER_SILENT_NAV_01'],
  characterIds: ['CH_LUHENG', 'CH_LUMO', 'CH_NIANZHOU'],
  archiveIds: ['ARC_EXP_ARK_COMMAND', 'ARC_EXP_NEURAL_LINK'],
  unlockConditions: [{ type: 'previous_chapter', requiredChapterId: 'CH_06' }],
  povCharacterId: 'CH_LUMO',
  povMode: 'multi_perspective',
  canonAnchor: '原著第七章：指挥室与光圈升降、神经链路驾驶、陆默POV合体启航、江底四级地震与昼缓夜行。',
  developmentStatus: 'playable',
};

export const CHAPTER_08_META: ChapterData = {
  chapterId: 'CH_08',
  chapterNumber: 8,
  title: '陆浩',
  description:
    '十二三岁的童年人格陆浩在方舟触碰江底沙脊时苏醒，一度以为地震而拉着两人躲桌底。指挥室应对浅滩搁浅危机并决定后退静默三日清淤后，陆浩参观原木卧室、水培仓、聚变能源室与白垩纪历史博物馆，最终在独立冷冻室发现六千多万年前的智慧恐龙人。',
  firstSceneId: 'SC_CULTIVATION_BAY_02',
  storyNodes: ['NODE_CH08_ENTRY_001'],
  sceneIds: ['SC_CULTIVATION_BAY_02', 'SC_ARK_COMMAND_01', 'SC_LUHAO_ROOM_01', 'SC_MUSEUM_01', 'SC_CRYO_CHAMBER_01'],
  characterIds: ['CH_LUHAO', 'CH_LUHENG', 'CH_NIANZHOU', 'CH_LUMO', 'CH_WANGWANG'],
  archiveIds: [
    'ARC_CHAR_LUHAO',
    'ARC_EXP_SHOAL_SILENT',
    'ARC_TECH_HYDROPONIC',
    'ARC_EXP_MUSEUM',
    'ARC_CIV_CRETACEOUS_SPINOSAURID',
    'ARC_EXP_CRYO_VAULT',
  ],
  unlockConditions: [{ type: 'previous_chapter', requiredChapterId: 'CH_07' }],
  povCharacterId: 'CH_LUHAO',
  povMode: 'third_person_limited',
  canonAnchor: '原著第八章：陆浩苏醒、浅滩危机与二十八台清淤机器人、史前卧室、博物馆与独立冷冻室恐龙人。',
  developmentStatus: 'playable',
};

export const CHAPTER_09_META: ChapterData = {
  chapterId: 'CH_09',
  chapterNumber: 9,
  title: '恐龙人',
  description:
    '陆浩连续三日探望冷冻恐龙人并力排众议请求解冻，获陆恒批准限船内活动。恐龙人苏醒吠叫经翻译器校准，与陆浩隔力场建立信任并得名“旺旺”，随后在博物馆与卧室浅水池相伴成长。暴雨夜方舟顺利穿过浅滩，三月后抵达太平洋中心浮出水面，晴朗星夜升空穿过云层，飞向黑色十字架母舰（第一部完）。',
  firstSceneId: 'SC_CRYO_CHAMBER_01',
  storyNodes: ['NODE_CH09_ENTRY_001'],
  sceneIds: ['SC_CRYO_CHAMBER_01', 'SC_MUSEUM_01', 'SC_PACIFIC_01', 'SC_MOTHERSHIP_01'],
  characterIds: ['CH_LUHAO', 'CH_WANGWANG', 'CH_LUHENG', 'CH_NIANZHOU', 'CH_LUMO'],
  archiveIds: ['ARC_CHAR_WANGWANG', 'ARC_HIS_TRANSLATOR_BOND', 'ARC_EXP_PACIFIC_ASCENT'],
  unlockConditions: [{ type: 'previous_chapter', requiredChapterId: 'CH_08' }],
  povCharacterId: 'CH_LUHAO',
  povMode: 'multi_perspective',
  canonAnchor: '原著第九章：旺旺解冻、翻译交流、命名与伙伴关系、太平洋浮出与升空飞向黑色十字架母舰（第一部完）。',
  developmentStatus: 'playable',
};

export const PART1_CHAPTERS_METADATA: ChapterData[] = [
  CHAPTER_01_META,
  CHAPTER_02_META,
  CHAPTER_03_META,
  CHAPTER_04_META,
  CHAPTER_05_META,
  CHAPTER_06_META,
  CHAPTER_07_META,
  CHAPTER_08_META,
  CHAPTER_09_META,
];
