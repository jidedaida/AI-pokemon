import type { PokemonType } from '../types/game';

export interface TypeStyle {
  zh: string;
  bg: string;
  border: string;
  text: string;
  hex: string;
}

export const TYPE_STYLES: Record<PokemonType, TypeStyle> = {
  Fire: { zh: '火', bg: 'bg-orange-500/90', border: 'border-orange-300', text: 'text-white', hex: '#f97316' },
  Water: { zh: '水', bg: 'bg-sky-500/90', border: 'border-sky-300', text: 'text-white', hex: '#0ea5e9' },
  Grass: { zh: '草', bg: 'bg-emerald-500/90', border: 'border-emerald-300', text: 'text-white', hex: '#22c55e' },
  Electric: { zh: '电', bg: 'bg-amber-400/95', border: 'border-yellow-200', text: 'text-slate-950', hex: '#eab308' },
  Ice: { zh: '冰', bg: 'bg-cyan-400/90', border: 'border-cyan-200', text: 'text-slate-950', hex: '#22d3ee' },
  Fighting: { zh: '格斗', bg: 'bg-red-600/95', border: 'border-red-300', text: 'text-white', hex: '#dc2626' },
  Poison: { zh: '毒', bg: 'bg-violet-600/90', border: 'border-violet-300', text: 'text-white', hex: '#8b5cf6' },
  Ground: { zh: '地面', bg: 'bg-amber-700/95', border: 'border-amber-400', text: 'text-white', hex: '#b45309' },
  Flying: { zh: '飞行', bg: 'bg-sky-400/90', border: 'border-sky-200', text: 'text-white', hex: '#38bdf8' },
  Psychic: { zh: '超能', bg: 'bg-fuchsia-500/90', border: 'border-pink-300', text: 'text-white', hex: '#e879f9' },
  Bug: { zh: '虫', bg: 'bg-lime-600/90', border: 'border-lime-300', text: 'text-white', hex: '#84cc16' },
  Rock: { zh: '岩石', bg: 'bg-yellow-700/95', border: 'border-yellow-500', text: 'text-white', hex: '#a16207' },
  Ghost: { zh: '幽灵', bg: 'bg-purple-700/95', border: 'border-purple-300', text: 'text-white', hex: '#7e22ce' },
  Dragon: { zh: '龙', bg: 'bg-indigo-600/95', border: 'border-indigo-300', text: 'text-white', hex: '#6366f1' },
  Dark: { zh: '恶', bg: 'bg-zinc-800/95', border: 'border-zinc-400', text: 'text-zinc-100', hex: '#52525b' },
  Steel: { zh: '钢', bg: 'bg-slate-400/90', border: 'border-slate-200', text: 'text-slate-950', hex: '#94a3b8' },
  Fairy: { zh: '妖精', bg: 'bg-pink-400/90', border: 'border-pink-200', text: 'text-white', hex: '#f472b6' },
  Normal: { zh: '一般', bg: 'bg-stone-500/90', border: 'border-stone-300', text: 'text-white', hex: '#78716c' },
};

/** 宝可梦官方标准 18 属性相克表（完整保留 2x 克制、0.5x 抵抗、0x 免疫） */
const OFFICIAL_CHART: Partial<Record<PokemonType, Partial<Record<PokemonType, number>>>> = {
  Normal: { Rock: 0.5, Steel: 0.5, Ghost: 0 },
  Fire: { Fire: 0.5, Water: 0.5, Grass: 2, Ice: 2, Bug: 2, Rock: 0.5, Dragon: 0.5, Steel: 2 },
  Water: { Fire: 2, Water: 0.5, Grass: 0.5, Ground: 2, Rock: 2, Dragon: 0.5 },
  Electric: { Water: 2, Electric: 0.5, Grass: 0.5, Ground: 0, Flying: 2, Dragon: 0.5 },
  Grass: { Fire: 0.5, Water: 2, Grass: 0.5, Poison: 0.5, Ground: 2, Flying: 0.5, Bug: 0.5, Rock: 2, Dragon: 0.5, Steel: 0.5 },
  Ice: { Fire: 0.5, Water: 0.5, Grass: 2, Ice: 0.5, Ground: 2, Flying: 2, Dragon: 2, Steel: 0.5 },
  Fighting: { Normal: 2, Ice: 2, Poison: 0.5, Flying: 0.5, Psychic: 0.5, Bug: 0.5, Rock: 2, Ghost: 0, Dark: 2, Steel: 2, Fairy: 0.5 },
  Poison: { Grass: 2, Poison: 0.5, Ground: 0.5, Rock: 0.5, Ghost: 0.5, Steel: 0, Fairy: 2 },
  Ground: { Fire: 2, Electric: 2, Grass: 0.5, Poison: 2, Flying: 0, Bug: 0.5, Rock: 2, Steel: 2 },
  Flying: { Electric: 0.5, Grass: 2, Fighting: 2, Bug: 2, Rock: 0.5, Steel: 0.5 },
  Psychic: { Fighting: 2, Poison: 2, Psychic: 0.5, Dark: 0, Steel: 0.5 },
  Bug: { Fire: 0.5, Grass: 2, Fighting: 0.5, Poison: 0.5, Flying: 0.5, Psychic: 2, Ghost: 0.5, Dark: 2, Steel: 0.5, Fairy: 0.5 },
  Rock: { Fire: 2, Ice: 2, Fighting: 0.5, Ground: 0.5, Flying: 2, Bug: 2, Steel: 0.5 },
  Ghost: { Normal: 0, Psychic: 2, Ghost: 2, Dark: 0.5 },
  Dragon: { Dragon: 2, Steel: 0.5, Fairy: 0 },
  Dark: { Fighting: 0.5, Psychic: 2, Ghost: 2, Dark: 0.5, Fairy: 0.5 },
  Steel: { Fire: 0.5, Water: 0.5, Electric: 0.5, Ice: 2, Rock: 2, Steel: 0.5, Fairy: 2 },
  Fairy: { Fire: 0.5, Fighting: 2, Poison: 0.5, Dragon: 2, Dark: 2, Steel: 0.5 },
};

/** 返回宝可梦官方精确双属性乘算倍率：0 / 0.25 / 0.5 / 1 / 2 / 4 */
export function getOfficialTypeMultiplier(moveType: PokemonType, defenderTypes: PokemonType[]): number {
  let mult = 1;
  const row = OFFICIAL_CHART[moveType];
  if (row) {
    for (const defType of defenderTypes) {
      const val = row[defType];
      if (val !== undefined) mult *= val;
    }
  }
  return mult;
}

/** 战斗中应用的实际倍率（严格体现官方克制分级，同时免疫给予极微弱 0.2x 兜底避免卡关） */
export function getTypeEffectiveness(moveType: PokemonType, defenderTypes: PokemonType[]): number {
  const official = getOfficialTypeMultiplier(moveType, defenderTypes);
  if (official === 0) return 0.2;
  if (official >= 4) return 2.0;
  if (official >= 2) return 1.55;
  if (official <= 0.25) return 0.45;
  if (official < 1) return 0.65;
  return 1.0;
}

export function getOfficialTypeLabel(moveType: PokemonType, defenderTypes: PokemonType[]): string {
  const official = getOfficialTypeMultiplier(moveType, defenderTypes);
  if (official === 0) return '0x 属性免疫!';
  if (official >= 4) return '4x 超级克制!!';
  if (official >= 2) return '2x 效果拔群!';
  if (official <= 0.25) return '0.25x 极其微弱';
  if (official < 1) return '0.5x 效果不好';
  return '1x 普通';
}

export function getEffectivenessHint(moveType: PokemonType, defenderTypes: PokemonType[]): 'super' | 'not_very' | 'neutral' {
  const official = getOfficialTypeMultiplier(moveType, defenderTypes);
  if (official >= 2) return 'super';
  if (official < 1) return 'not_very';
  return 'neutral';
}
