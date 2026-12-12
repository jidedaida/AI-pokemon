/**
 * 生成 200 只热门宝可梦严格正态分布图鉴 src/data/pokemon200.json
 * 分布目标：2★=24, 3★=48, 4★=56, 5★=48, 6★=24 (总计 200 只)
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

// 新增的 100 只热门宝可梦（精选跨世代高人气进化链、准神、幻兽、地区人气王）
// 格式: [id, slug, name, types, moveName, moveType, cat, mech?, mechLabel?]
const EXTRA_100_RAW = [
  // Gen 1 补全经典人气 (20)
  [12, 'butterfree', '巴大蝶', ['Bug', 'Flying'], '虫鸣', 'Bug', 'Special'],
  [18, 'pidgeot', '大比鸟', ['Normal', 'Flying'], '暴风', 'Flying', 'Special', 'MEGA', '超级大比鸟'],
  [37, 'vulpix', '六尾', ['Fire'], '火焰漩涡', 'Fire', 'Special'],
  [38, 'ninetales', '九尾', ['Fire'], '大字爆炎', 'Fire', 'Special'],
  [39, 'jigglypuff', '胖丁', ['Normal', 'Fairy'], '巨声', 'Normal', 'Special'],
  [52, 'meowth', '喵喵', ['Normal'], '聚宝功', 'Normal', 'Physical'],
  [54, 'psyduck', '可达鸭', ['Water'], '念力', 'Psychic', 'Special'],
  [65, 'alakazam', '胡地', ['Psychic'], '精神强念', 'Psychic', 'Special', 'MEGA', '超级胡地'],
  [68, 'machamp', '怪力', ['Fighting'], '爆裂拳', 'Fighting', 'Physical', 'DYNAMAX', '超极巨会心一击'],
  [80, 'slowbro', '呆壳兽', ['Water', 'Psychic'], '热水', 'Water', 'Special'],
  [95, 'onix', '大岩蛇', ['Rock', 'Ground'], '岩石封锁', 'Rock', 'Physical'],
  [104, 'cubone', '卡拉卡拉', ['Ground'], '骨头回力镖', 'Ground', 'Physical'],
  [115, 'kangaskhan', '袋兽', ['Normal'], '百万吨重拳', 'Normal', 'Physical', 'MEGA', '超级袋兽'],
  [123, 'scyther', '飞天螳螂', ['Bug', 'Flying'], '连斩', 'Bug', 'Physical'],
  [125, 'electabuzz', '电击兽', ['Electric'], '雷电拳', 'Electric', 'Physical'],
  [126, 'magmar', '鸭嘴火兽', ['Fire'], '喷射火焰', 'Fire', 'Special'],
  [132, 'ditto', '百变怪', ['Normal'], '变身冲击', 'Normal', 'Physical'],
  [142, 'aerodactyl', '化石翼龙', ['Rock', 'Flying'], '原始之力', 'Rock', 'Special', 'MEGA', '超级化石翼龙'],
  [175, 'togepi', '波克比', ['Fairy'], '挥指', 'Fairy', 'Special'],
  [181, 'ampharos', '电龙', ['Electric'], '十万伏特', 'Electric', 'Special', 'MEGA', '超级电龙'],

  // Gen 2 城都人气 (16)
  [152, 'chikorita', '菊草叶', ['Grass'], '飞叶快刀', 'Grass', 'Physical'],
  [154, 'meganium', '大竺葵', ['Grass'], '日光束', 'Grass', 'Special'],
  [155, 'cyndaquil', '火球鼠', ['Fire'], '火花', 'Fire', 'Special'],
  [157, 'typhlosion', '火暴兽', ['Fire'], '喷火', 'Fire', 'Special'],
  [158, 'totodile', '小锯鳄', ['Water'], '咬住', 'Dark', 'Physical'],
  [160, 'feraligatr', '大力鳄', ['Water'], '水流裂破', 'Water', 'Physical'],
  [183, 'marill', '玛力露', ['Water', 'Fairy'], '水流尾', 'Water', 'Physical'],
  [199, 'slowking', '呆呆王', ['Water', 'Psychic'], '预知未来', 'Psychic', 'Special'],
  [208, 'steelix', '大钢蛇', ['Steel', 'Ground'], '铁尾', 'Steel', 'Physical', 'MEGA', '超级大钢蛇'],
  [214, 'heracross', '赫拉克罗斯', ['Bug', 'Fighting'], '超级角击', 'Bug', 'Physical', 'MEGA', '超级赫拉克罗斯'],
  [229, 'houndoom', '黑鲁加', ['Dark', 'Fire'], '恶之波动', 'Dark', 'Special', 'MEGA', '超级黑鲁加'],
  [243, 'raikou', '雷公', ['Electric'], '打雷', 'Electric', 'Special'],
  [244, 'entei', '炎帝', ['Fire'], '圣之火', 'Fire', 'Physical'],
  [247, 'pupitar', '沙基拉斯', ['Rock', 'Ground'], '岩崩', 'Rock', 'Physical'],
  [251, 'celebi', '时拉比', ['Psychic', 'Grass'], '飞叶风暴', 'Grass', 'Special'],
  [202, 'wobbuffet', '果然翁', ['Psychic'], '双倍奉还', 'Psychic', 'Special'],

  // Gen 3 丰缘人气 (16)
  [281, 'kirlia', '奇鲁莉安', ['Psychic', 'Fairy'], '魔法叶', 'Grass', 'Special'],
  [302, 'sableye', '勾魂眼', ['Dark', 'Ghost'], '暗影爪', 'Ghost', 'Physical'],
  [303, 'mawile', '大嘴娃', ['Steel', 'Fairy'], '嬉闹', 'Fairy', 'Physical', 'MEGA', '超级大嘴娃'],
  [330, 'flygon', '沙漠蜻蜓', ['Ground', 'Dragon'], '大地之力', 'Ground', 'Special'],
  [334, 'altaria', '七夕青鸟', ['Dragon', 'Flying'], '龙之波动', 'Dragon', 'Special', 'MEGA', '超级七夕青鸟'],
  [350, 'milotic', '美纳斯', ['Water'], '水炮', 'Water', 'Special'],
  [359, 'absol', '阿勃梭鲁', ['Dark'], '暗袭要害', 'Dark', 'Physical', 'MEGA', '超级阿勃梭鲁'],
  [371, 'bagon', '宝贝龙', ['Dragon'], '龙息', 'Dragon', 'Special'],
  [374, 'beldum', '铁哑铃', ['Steel', 'Psychic'], '猛撞', 'Normal', 'Physical'],
  [377, 'regirock', '雷吉洛克', ['Rock'], '尖石攻击', 'Rock', 'Physical'],
  [378, 'regice', '雷吉艾斯', ['Ice'], '暴风雪', 'Ice', 'Special'],
  [379, 'registeel', '雷吉斯奇鲁', ['Steel'], '加农光炮', 'Steel', 'Special'],
  [380, 'latias', '拉帝亚斯', ['Dragon', 'Psychic'], '薄雾球', 'Psychic', 'Special', 'MEGA', '超级拉帝亚斯'],
  [381, 'latios', '拉帝欧斯', ['Dragon', 'Psychic'], '洁净光芒', 'Psychic', 'Special', 'MEGA', '超级拉帝欧斯'],
  [385, 'jirachi', '基拉祈', ['Steel', 'Psychic'], '破灭之愿', 'Steel', 'Special'],
  [386, 'deoxys', '代欧奇希斯', ['Psychic'], '精神突进', 'Psychic', 'Special'],

  // Gen 4 神奥人气 (14)
  [387, 'turtwig', '草苗龟', ['Grass'], '飞叶快刀', 'Grass', 'Physical'],
  [389, 'torterra', '土台龟', ['Grass', 'Ground'], '地震', 'Ground', 'Physical'],
  [403, 'shinx', '小猫怪', ['Electric'], '电光', 'Electric', 'Physical'],
  [405, 'luxray', '伦琴猫', ['Electric'], '疯狂伏特', 'Electric', 'Physical'],
  [407, 'roserade', '罗丝雷朵', ['Grass', 'Poison'], '花瓣舞', 'Grass', 'Special'],
  [442, 'spiritomb', '花岩怪', ['Ghost', 'Dark'], '恶之波动', 'Dark', 'Special'],
  [461, 'weavile', '玛狃拉', ['Dark', 'Ice'], '冰柱坠击', 'Ice', 'Physical'],
  [466, 'electivire', '电击魔兽', ['Electric'], '雷电拳', 'Electric', 'Physical'],
  [467, 'magmortar', '鸭嘴炎兽', ['Fire'], '喷射火焰', 'Fire', 'Special'],
  [468, 'togekiss', '波克基斯', ['Fairy', 'Flying'], '空气斩', 'Flying', 'Special'],
  [473, 'mamoswine', '象牙猪', ['Ice', 'Ground'], '地震', 'Ground', 'Physical'],
  [479, 'rotom', '洛托姆', ['Electric', 'Ghost'], '放电', 'Electric', 'Special'],
  [487, 'giratina', '骑拉帝纳', ['Ghost', 'Dragon'], '暗影潜袭', 'Ghost', 'Physical'],
  [491, 'darkrai', '达克莱伊', ['Dark'], '暗黑洞', 'Dark', 'Special'],

  // Gen 5 合众人气 (12)
  [495, 'snivy', '藤藤蛇', ['Grass'], '青草搅拌器', 'Grass', 'Special'],
  [497, 'serperior', '君主蛇', ['Grass'], '飞叶风暴', 'Grass', 'Special'],
  [498, 'tepig', '暖暖猪', ['Fire'], '蓄能焰袭', 'Fire', 'Physical'],
  [500, 'emboar', '炎武王', ['Fire', 'Fighting'], '闪焰冲锋', 'Fire', 'Physical'],
  [501, 'oshawott', '水水獭', ['Water'], '贝壳刃', 'Water', 'Physical'],
  [503, 'samurott', '大剑鬼', ['Water'], '水炮', 'Water', 'Special'],
  [530, 'excadrill', '龙头地鼠', ['Ground', 'Steel'], '直冲钻', 'Ground', 'Physical'],
  [553, 'krookodile', '流氓鳄', ['Ground', 'Dark'], '地震', 'Ground', 'Physical'],
  [612, 'haxorus', '双斧战龙', ['Dragon'], '逆鳞', 'Dragon', 'Physical'],
  [625, 'bisharp', '劈斩司令', ['Dark', 'Steel'], '铁头', 'Steel', 'Physical'],
  [646, 'kyurem', '酋雷姆', ['Dragon', 'Ice'], '冰封世界', 'Ice', 'Special'],
  [649, 'genesect', '盖诺赛克特', ['Bug', 'Steel'], '高科技光炮', 'Steel', 'Special'],

  // Gen 6~9 顶流人气 (22)
  [650, 'chespin', '哈力栗', ['Grass'], '藤鞭', 'Grass', 'Physical'],
  [652, 'chesnaught', '布里卡隆', ['Grass', 'Fighting'], '木槌', 'Grass', 'Physical'],
  [653, 'fennekin', '火狐狸', ['Fire'], '火焰漩涡', 'Fire', 'Special'],
  [655, 'delphox', '妖火红狐', ['Fire', 'Psychic'], '魔法火焰', 'Fire', 'Special'],
  [663, 'talonflame', '烈箭鹰', ['Fire', 'Flying'], '勇鸟猛攻', 'Flying', 'Physical'],
  [706, 'goodra', '黏美龙', ['Dragon'], '龙之波动', 'Dragon', 'Special'],
  [715, 'noivern', '音波龙', ['Flying', 'Dragon'], '爆音波', 'Normal', 'Special'],
  [717, 'yveltal', '伊裴尔塔尔', ['Dark', 'Flying'], '死亡之翼', 'Flying', 'Special'],
  [718, 'zygarde', '基格尔德', ['Dragon', 'Ground'], '千箭齐发', 'Ground', 'Physical'],
  [730, 'primarina', '西狮海壬', ['Water', 'Fairy'], '泡影的咏叹调', 'Water', 'Special'],
  [745, 'lycanroc', '鬃岩狼人', ['Rock'], '冲岩', 'Rock', 'Physical'],
  [785, 'tapu-koko', '卡璞·鸣鸣', ['Electric', 'Fairy'], '自然之怒', 'Fairy', 'Special'],
  [800, 'necrozma', '奈克洛兹玛', ['Psychic'], '光子喷涌', 'Psychic', 'Special'],
  [807, 'zeraora', '捷拉奥拉', ['Electric'], '等离子闪电拳', 'Electric', 'Physical'],
  [812, 'rillaboom', '轰擂金刚猩', ['Grass'], '鼓击', 'Grass', 'Physical', 'DYNAMAX', '超极巨狂欢乱打'],
  [818, 'inteleon', '千面避役', ['Water'], '狙击', 'Water', 'Special', 'DYNAMAX', '超极巨水枪狙击'],
  [823, 'corviknight', '钢铠鸦', ['Flying', 'Steel'], '钢翼', 'Steel', 'Physical', 'DYNAMAX', '超极巨钢铁阵风'],
  [890, 'eternatus', '无极汰那', ['Poison', 'Dragon'], '极巨炮', 'Dragon', 'Special'],
  [909, 'fuecoco', '呆火鳄', ['Fire'], '火花', 'Fire', 'Special'],
  [911, 'skeledirge', '骨纹巨声鳄', ['Fire', 'Ghost'], '闪焰高歌', 'Fire', 'Special'],
  [914, 'quaquaval', '狂欢浪舞鸭', ['Water', 'Fighting'], '流水旋舞', 'Water', 'Physical'],
  [959, 'tinkaton', '巨锻匠', ['Fairy', 'Steel'], '巨力锤', 'Steel', 'Physical'],
];

// 明确指定最高人气 6★ 池（正好 24 只顶级传说/超人气王牌！）
const SIX_STAR_IDS = new Set([
  6,    // 喷火龙
  149,  // 快龙
  150,  // 超梦
  151,  // 梦幻
  248,  // 班基拉斯
  249,  // 洛奇亚
  250,  // 凤王
  376,  // 巨金怪
  382,  // 盖欧卡
  383,  // 固拉多
  384,  // 烈空坐
  445,  // 烈咬陆鲨
  448,  // 路卡利欧
  483,  // 帝牙卢卡
  484,  // 帕路奇亚
  487,  // 骑拉帝纳
  493,  // 阿尔宙斯
  643,  // 莱希拉姆
  644,  // 捷克罗姆
  658,  // 甲贺忍蛙
  716,  // 哲尔尼亚斯
  888,  // 苍响
  1007, // 故勒顿
  1008, // 密勒顿
]);

// 明确指定 2★ 初级萌宠池（正好 24 只！）
const TWO_STAR_IDS = new Set([
  1, 4, 7, 172, 58, 92, 129, 147, 246, 252, 255, 258,
  280, 390, 393, 443, 656, 722, 813, 906, 37, 152, 155, 909,
]);

// 明确指定 5★ 闪蓝王牌星盘池（正好 48 只：人气满进、准神、幻兽、亚神、人气神兽）
const FIVE_STAR_IDS = new Set([
  3, 9, 25, 94, 130, 143, 144, 145, 146, 197, 212, 245,
  254, 257, 260, 282, 373, 635, 637, 700, 791, 792, 815, 887,
  889, 937, 65, 68, 142, 157, 160, 214, 243, 244, 251, 350,
  380, 381, 385, 386, 468, 491, 612, 646, 649, 717, 718, 800,
]);

// 明确指定 3★ 进化中阶与高人气轻宠（正好 48 只！）
const THREE_STAR_IDS = new Set([
  2, 5, 8, 93, 133, 447, 570, 584, 657, 12, 39, 52,
  54, 95, 104, 123, 125, 126, 132, 175, 158, 183, 202, 247,
  281, 302, 371, 374, 387, 403, 479, 495, 498, 501, 650, 653,
  18, 38, 80, 115, 154, 181, 199, 303, 334, 407, 442, 745,
]);

function buildStatsForRarity(rarity, seed) {
  // 按星级生成合理且富有特色的六维与宝可能量
  const ranges = {
    2: { energy: [46, 66], stat: [48, 82], power: [58, 70] },
    3: { energy: [76, 98], stat: [66, 106], power: [78, 94] },
    4: { energy: [108, 128], stat: [82, 136], power: [106, 122] },
    5: { energy: [136, 156], stat: [96, 154], power: [128, 144] },
    6: { energy: [162, 188], stat: [110, 188], power: [148, 164] },
  };
  const r = ranges[rarity];
  let h = (seed * 2654435761) >>> 0;
  const next = () => {
    h = (Math.imul(h ^ (h >>> 15), 2246822519) + 3266489917) >>> 0;
    return (h % 1000) / 1000;
  };
  const lerp = (a, b) => Math.round(a + (b - a) * next());
  return {
    energy: lerp(r.energy[0], r.energy[1]),
    stats: [
      lerp(r.stat[0] + 10, r.stat[1] + 10),
      lerp(r.stat[0], r.stat[1]),
      lerp(r.stat[0], r.stat[1]),
      lerp(r.stat[0] - 4, r.stat[1] - 8),
      lerp(r.stat[0] - 4, r.stat[1] - 8),
      lerp(r.stat[0], r.stat[1]),
    ],
    power: lerp(r.power[0], r.power[1]),
  };
}

async function run() {
  const existing100 = JSON.parse(await fs.readFile(path.join(ROOT, 'src', 'data', 'pokemon100.json'), 'utf8'));
  const seen = new Set(existing100.map((p) => p.id));

  const extraEntries = [];
  for (const row of EXTRA_100_RAW) {
    const [id, slug, name, types, moveName, moveType, cat, mech = null, mechLabel] = row;
    if (seen.has(id)) {
      throw new Error(`Duplicate species id detected: ${id} (${name})`);
    }
    seen.add(id);
    extraEntries.push({
      id,
      slug,
      name,
      rarity: 4, // 下面统一按严格正态池分配
      energy: 118,
      types,
      stats: [120, 100, 100, 90, 90, 95],
      move: [moveName, moveType, cat, 114],
      mech,
      ...(mechLabel ? { mechLabel } : {}),
    });
  }

  const all200 = [...existing100, ...extraEntries];
  if (all200.length !== 200) {
    throw new Error(`Expected 200 Pokemon, got ${all200.length}`);
  }

  const counts = { 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };

  const normalized = all200.map((p) => {
    let rarity = 4;
    if (SIX_STAR_IDS.has(p.id)) rarity = 6;
    else if (FIVE_STAR_IDS.has(p.id)) rarity = 5;
    else if (THREE_STAR_IDS.has(p.id)) rarity = 3;
    else if (TWO_STAR_IDS.has(p.id)) rarity = 2;
    else rarity = 4;

    counts[rarity]++;

    const gen = buildStatsForRarity(rarity, p.id);
    // 保留原 100 只里本来就是同星级的手调精准数据（含实拍庞岩怪 112 能量！）
    const keepOriginal = existing100.some((e) => e.id === p.id && e.rarity === rarity);

    return {
      ...p,
      rarity,
      energy: keepOriginal ? p.energy : gen.energy,
      stats: keepOriginal ? p.stats : gen.stats,
      move: keepOriginal ? p.move : [p.move[0], p.move[1], p.move[2], gen.power],
    };
  });

  // 按全国图鉴 ID 升序排列，图鉴浏览更舒适专业
  normalized.sort((a, b) => a.id - b.id);

  console.log('200 只热门宝可梦星级正态分布统计：', counts);
  const expected = { 2: 24, 3: 48, 4: 56, 5: 48, 6: 24 };
  for (const k of [2, 3, 4, 5, 6]) {
    if (counts[k] !== expected[k]) {
      throw new Error(`星级 ${k}★ 数量为 ${counts[k]}，期望正态分布 ${expected[k]}`);
    }
  }

  await fs.writeFile(
    path.join(ROOT, 'src', 'data', 'pokemon200.json'),
    JSON.stringify(normalized, null, 2),
    'utf8'
  );
  console.log('成功生成 src/data/pokemon200.json（200 只，严格对称正态分布 24/48/56/48/24）！');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
