import type { AreaDef, BallDef, BallType, MoveDef, PokemonType, SpecialMechanic, TagDef, TagRarity, TagShellType } from '../types/game';
import { assetUrl } from '../utils/assetUrl';
import rawPokemon200 from './pokemon200.json';
import { ASSET_MANIFEST } from './assetManifest';
import { MEZASTAR_VOL1_TO_3_SUPERSTARS, type OfficialMezastarSuperstar } from './mezastarSuperstars';

interface RawPokemonEntry {
  id: number;
  slug: string;
  name: string;
  rarity: number;
  energy: number;
  types: string[];
  stats: number[];
  move: [string, string, string, number];
  mech: string | null;
  mechLabel?: string;
}

function getShellByRarity(rarity: TagRarity): TagShellType {
  if (rarity >= 6) return 'black';
  if (rarity === 5) return 'star';
  return 'white';
}

function getRouletteSlots(rarity: TagRarity): [number, number, number, number, number, number] {
  switch (rarity) {
    case 6:
      return [20, 30, 40, 55, 25, 45];
    case 5:
      return [15, 20, 35, 50, 20, 35];
    case 4:
      return [10, 20, 30, 45, 15, 25];
    case 3:
      return [10, 15, 25, 35, 15, 20];
    default:
      return [5, 10, 20, 30, 10, 15];
  }
}

function typeToVfx(type: PokemonType): MoveDef['vfx'] {
  switch (type) {
    case 'Fire': return 'fire';
    case 'Water': return 'water';
    case 'Grass': return 'grass';
    case 'Electric': return 'electric';
    case 'Ice': return 'ice';
    case 'Psychic': return 'psychic';
    case 'Dragon': return 'dragon';
    case 'Fighting': return 'fighting';
    case 'Ghost': return 'ghost';
    case 'Dark': return 'dark';
    case 'Flying': return 'flying';
    case 'Rock':
    case 'Ground':
    case 'Steel': return 'rock';
    case 'Fairy': return 'fairy';
    case 'Bug': return 'grass';
    case 'Poison': return 'ghost';
    default: return 'fighting';
  }
}

function getSeriesByIndex(idx: number): { series: string; setPrefix: string } {
  if (idx < 67) return { series: '第1弹 · 启程篇', setPrefix: '1-1' };
  if (idx < 134) return { series: '第2弹 · 进化篇', setPrefix: '2-1' };
  return { series: '第3弹 · 传说篇', setPrefix: '3-1' };
}

const SUPERSTAR_BY_SPECIES = new Map<number, OfficialMezastarSuperstar>(
  MEZASTAR_VOL1_TO_3_SUPERSTARS.map((s) => [s.speciesId, s])
);

function buildSuperstarTag(tagId: string, official: OfficialMezastarSuperstar): TagDef {
  const asset = ASSET_MANIFEST[official.speciesId];
  const [hp, atk, spAtk, def, spDef, spd] = official.stats;
  const moveType = official.move[1];
  return {
    tagId,
    arcadeCode: official.arcadeCode,
    series: official.series,
    shellType: 'black',
    speciesId: official.speciesId,
    name: official.name,
    enName: official.enName,
    rarity: 6,
    energy: official.energy,
    types: official.types,
    hp,
    atk,
    spAtk,
    def,
    spDef,
    spd,
    move: {
      name: official.move[0],
      type: moveType,
      category: official.move[2],
      power: official.move[3],
      vfx: typeToVfx(moveType),
    },
    mechanic: official.mechanic,
    mechanicLabel: official.mechanicLabel,
    rouletteSlots: getRouletteSlots(6),
    frontSprite: assetUrl(asset?.front ?? `/assets/sprites/front/${official.speciesId}.gif`),
    backSprite: assetUrl(asset?.back ?? `/assets/sprites/back/${official.speciesId}.gif`),
    artwork: assetUrl(asset?.artwork ?? `/assets/artwork/${official.speciesId}.png`),
    illustration: asset?.illustration ? assetUrl(asset.illustration) : undefined,
    model3d: asset?.model3d ? assetUrl(asset.model3d) : undefined,
    cry: assetUrl(asset?.cry ?? `/assets/cries/${official.speciesId}.ogg`),
    description: `${official.series} 6★ 明星宝可梦（${official.arcadeCode}），专属招式「${official.move[0]}」。`,
    isOfficialSuperstar: true,
    officialSeriesVol: official.vol,
  };
}

/** 203 只热门宝可梦全图鉴（完整收录星光第1-3弹 30 只 6★ 明星宝可梦） */
const baseMappedCatalog: TagDef[] = (rawPokemon200 as RawPokemonEntry[]).map((raw, index) => {
  const numStr = String(index + 1).padStart(3, '0');
  const tagId = `PK-${numStr}`;

  // 若属于前三弹明星宝可梦，直接采用黑盘 6★ 设定
  const official = SUPERSTAR_BY_SPECIES.get(raw.id);
  if (official) {
    return buildSuperstarTag(tagId, official);
  }

  const rarity = raw.rarity as TagRarity;
  const { series, setPrefix } = getSeriesByIndex(index);
  const moveType = raw.move[1] as PokemonType;
  const asset = ASSET_MANIFEST[raw.id];

  const [hp, atk, spAtk, def, spDef, spd] = raw.stats;

  return {
    tagId,
    arcadeCode: `${setPrefix}-${numStr} SC`,
    series,
    shellType: getShellByRarity(rarity),
    speciesId: raw.id,
    name: raw.name,
    enName: raw.slug.charAt(0).toUpperCase() + raw.slug.slice(1),
    rarity,
    energy: raw.energy,
    types: raw.types as PokemonType[],
    hp,
    atk,
    spAtk,
    def,
    spDef,
    spd,
    move: {
      name: raw.move[0],
      type: moveType,
      category: raw.move[2] as 'Physical' | 'Special',
      power: raw.move[3],
      vfx: typeToVfx(moveType),
    },
    mechanic: (raw.mech as SpecialMechanic) ?? null,
    mechanicLabel: raw.mechLabel,
    rouletteSlots: getRouletteSlots(rarity),
    frontSprite: assetUrl(asset?.front ?? `/assets/sprites/front/${raw.id}.gif`),
    backSprite: assetUrl(asset?.back ?? `/assets/sprites/back/${raw.id}.gif`),
    artwork: assetUrl(asset?.artwork ?? `/assets/artwork/${raw.id}.png`),
    illustration: asset?.illustration ? assetUrl(asset.illustration) : undefined,
    model3d: asset?.model3d ? assetUrl(asset.model3d) : undefined,
    cry: assetUrl(asset?.cry ?? `/assets/cries/${raw.id}.ogg`),
    description: `${raw.name}（全国图鉴 #${String(raw.id).padStart(3, '0')}），擅长招式「${raw.move[0]}」。`,
  };
});

// 追加原 200 图鉴中缺失的前三弹明星宝可梦（#784 杖尾鳞甲龙 / #647 凯路迪欧 / #861 长毛巨魔）
const existingSpecies = new Set(baseMappedCatalog.map((t) => t.speciesId));
const extraSuperstarTags: TagDef[] = MEZASTAR_VOL1_TO_3_SUPERSTARS
  .filter((s) => !existingSpecies.has(s.speciesId))
  .map((s, idx) => buildSuperstarTag(`PK-${String(baseMappedCatalog.length + idx + 1).padStart(3, '0')}`, s));

export const TAG_CATALOG: TagDef[] = [...baseMappedCatalog, ...extraSuperstarTags];

export const MEZASTAR_SUPERSTAR_TAGS: TagDef[] = TAG_CATALOG
  .filter((t) => t.isOfficialSuperstar)
  .sort((a, b) => a.arcadeCode.localeCompare(b.arcadeCode));

export const TAG_BY_ID: Record<string, TagDef> = Object.fromEntries(
  TAG_CATALOG.map((t) => [t.tagId, t])
);

export const TWO_STAR_TAGS: TagDef[] = TAG_CATALOG.filter((t) => t.rarity === 2);
export const THREE_STAR_TAGS: TagDef[] = TAG_CATALOG.filter((t) => t.rarity === 3);
export const FOUR_STAR_TAGS: TagDef[] = TAG_CATALOG.filter((t) => t.rarity === 4);
export const FIVE_STAR_TAGS: TagDef[] = TAG_CATALOG.filter((t) => t.rarity === 5);
export const SIX_STAR_TAGS: TagDef[] = TAG_CATALOG.filter((t) => t.rarity === 6);

/** 严格参考宝可梦官方正作精灵球捕获倍率：精灵球 1.0x / 超级球 1.5x / 高级球 2.0x / 大师球 255x (必中) */
export const BALL_CATALOG: Record<BallType, BallDef> = {
  'poke-ball': {
    id: 'poke-ball',
    name: '精灵球 (1.0x)',
    multiplier: 1.0,
    color: '#ef4444',
    glow: 'rgba(239, 68, 68, 0.55)',
    icon: assetUrl('/assets/balls/poke-ball.png'),
    weight: 42,
  },
  'great-ball': {
    id: 'great-ball',
    name: '超级球 (1.5x)',
    multiplier: 1.5,
    color: '#3b82f6',
    glow: 'rgba(59, 130, 246, 0.65)',
    icon: assetUrl('/assets/balls/great-ball.png'),
    weight: 30,
  },
  'ultra-ball': {
    id: 'ultra-ball',
    name: '高级球 (2.0x)',
    multiplier: 2.0,
    color: '#eab308',
    glow: 'rgba(234, 179, 8, 0.7)',
    icon: assetUrl('/assets/balls/ultra-ball.png'),
    weight: 22,
  },
  'master-ball': {
    id: 'master-ball',
    name: '大师球 (必中)',
    multiplier: 255,
    color: '#a855f7',
    glow: 'rgba(168, 85, 247, 0.85)',
    icon: assetUrl('/assets/balls/master-ball.png'),
    weight: 6,
  },
};

export const BALL_ROULETTE_RING: BallType[] = [
  'poke-ball',
  'great-ball',
  'poke-ball',
  'ultra-ball',
  'great-ball',
  'master-ball',
  'poke-ball',
  'ultra-ball',
];

export const BALL_ROULETTE_RING_PITY: BallType[] = [
  'great-ball',
  'ultra-ball',
  'great-ball',
  'master-ball',
  'ultra-ball',
  'master-ball',
  'great-ball',
  'ultra-ball',
];

function tagsByTypes(types: PokemonType[], minR: number, maxR: number): string[] {
  const list = TAG_CATALOG.filter(
    (t) => t.rarity >= minR && t.rarity <= maxR && t.types.some((tp) => types.includes(tp))
  ).map((t) => t.tagId);
  return list.length > 0 ? list : TAG_CATALOG.filter((t) => t.rarity >= minR && t.rarity <= maxR).map((t) => t.tagId);
}

/** 6 大野外探索区域（覆盖全部 200 只热门宝可梦） */
export const AREA_CATALOG: AreaDef[] = [
  {
    id: 'volcano',
    name: '烈焰熔岩火山',
    subtitle: '火 / 格斗 / 地面 / 岩石 · 喷火龙 / 固拉多 / 炎帝 / 故勒顿',
    themeGradient: 'from-orange-950 via-red-950 to-slate-950',
    arenaBg: 'radial-gradient(circle at 50% 25%, rgba(249,115,22,0.44), rgba(127,29,29,0.3) 45%, rgba(2,6,23,0.96) 85%)',
    accentColor: '#f97316',
    bossPool: tagsByTypes(['Fire', 'Fighting', 'Ground', 'Rock'], 4, 6),
    minionPool: tagsByTypes(['Fire', 'Fighting', 'Ground', 'Rock'], 2, 4),
  },
  {
    id: 'thunder_bay',
    name: '苍雷碧海湾',
    subtitle: '水 / 电 / 冰 · 甲贺忍蛙 / 盖欧卡 / 雷公 / 密勒顿 / 捷拉奥拉',
    themeGradient: 'from-sky-950 via-blue-950 to-slate-950',
    arenaBg: 'radial-gradient(circle at 50% 25%, rgba(14,165,233,0.44), rgba(30,58,138,0.32) 45%, rgba(2,6,23,0.96) 85%)',
    accentColor: '#38bdf8',
    bossPool: tagsByTypes(['Water', 'Electric', 'Ice'], 4, 6),
    minionPool: tagsByTypes(['Water', 'Electric', 'Ice'], 2, 4),
  },
  {
    id: 'emerald_forest',
    name: '翡翠精灵森林',
    subtitle: '草 / 妖精 / 虫 / 一般 · 苍响 / 哲尔尼亚斯 / 时拉比 / 卡比兽',
    themeGradient: 'from-emerald-950 via-green-950 to-slate-950',
    arenaBg: 'radial-gradient(circle at 50% 25%, rgba(34,197,94,0.4), rgba(20,83,45,0.32) 45%, rgba(2,6,23,0.96) 85%)',
    accentColor: '#4ade80',
    bossPool: tagsByTypes(['Grass', 'Fairy', 'Bug', 'Normal'], 4, 6),
    minionPool: tagsByTypes(['Grass', 'Fairy', 'Bug', 'Normal'], 2, 4),
  },
  {
    id: 'shadow_ruins',
    name: '幽暗星灵遗迹',
    subtitle: '超能 / 幽灵 / 恶 / 毒 · 超梦 / 达克莱伊 / 骑拉帝纳 / 耿鬼',
    themeGradient: 'from-purple-950 via-fuchsia-950 to-slate-950',
    arenaBg: 'radial-gradient(circle at 50% 25%, rgba(168,85,247,0.44), rgba(88,28,135,0.34) 45%, rgba(2,6,23,0.96) 85%)',
    accentColor: '#c084fc',
    bossPool: tagsByTypes(['Psychic', 'Ghost', 'Dark', 'Poison'], 4, 6),
    minionPool: tagsByTypes(['Psychic', 'Ghost', 'Dark', 'Poison'], 2, 4),
  },
  {
    id: 'steel_citadel',
    name: '钢铁波导要塞',
    subtitle: '钢 / 格斗 / 岩石 · 路卡利欧 / 巨金怪 / 帝牙卢卡 / 盖诺赛克特',
    themeGradient: 'from-slate-800 via-zinc-900 to-slate-950',
    arenaBg: 'radial-gradient(circle at 50% 25%, rgba(148,163,184,0.38), rgba(51,65,85,0.34) 45%, rgba(2,6,23,0.96) 85%)',
    accentColor: '#94a3b8',
    bossPool: tagsByTypes(['Steel', 'Fighting', 'Rock'], 4, 6),
    minionPool: tagsByTypes(['Steel', 'Fighting', 'Rock', 'Ice'], 2, 4),
  },
  {
    id: 'sky_pillar',
    name: '传说天柱之巅',
    subtitle: '全系 5★/6★ 传说汇集 · 烈空坐 / 阿尔宙斯 / 超梦 / 洛奇亚 / 凤王',
    themeGradient: 'from-teal-950 via-indigo-950 to-slate-950',
    arenaBg: 'radial-gradient(circle at 50% 25%, rgba(45,212,191,0.44), rgba(49,46,129,0.36) 45%, rgba(2,6,23,0.96) 85%)',
    accentColor: '#2dd4bf',
    bossPool: [...SIX_STAR_TAGS, ...FIVE_STAR_TAGS.slice(0, 12)].map((t) => t.tagId),
    minionPool: TAG_CATALOG.filter((t) => t.rarity === 3 || t.rarity === 4).map((t) => t.tagId),
  },
];
