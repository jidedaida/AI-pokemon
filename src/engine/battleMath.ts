import { BALL_CATALOG } from '../data/tags';
import { getOfficialTypeLabel, getOfficialTypeMultiplier, getTypeEffectiveness } from '../data/typeChart';
import type { BallType, BattleUnit, DamageResult, TagDef, TagRarity } from '../types/game';

/** 依据每张星盘的真实体力 HP 与星级计算战斗最大生命值（杜绝低星一击秒高星） */
export function computeBattleMaxHp(tag: TagDef, role: 'player' | 'minion' | 'boss'): number {
  const roleMult = role === 'boss' ? 2.85 : role === 'player' ? 2.35 : 2.05;
  const rarityShield = tag.rarity >= 6 ? 70 : tag.rarity === 5 ? 42 : tag.rarity === 4 ? 20 : 0;
  return Math.round(tag.hp * roleMult + rarityShield);
}

/**
 * 深度融入卡面 6 维数值 + 宝可能量 + 官方 18 属性克制 + 速度先手压制：
 * - 物理招式严格对比 攻击(atk) / 防御(def)，特殊招式严格对比 特攻(spAtk) / 特防(spDef)
 * - 宝可能量差值 (attacker.energy / defender.energy) 与星级差距提供真实实力压制，杜绝 2★/3★ 一击秒杀 5★/6★
 * - 速度(spd)高于对手触发先手压制加成 (+10%)
 */
export function computePlayerDamage(params: {
  attacker: TagDef;
  defender: BattleUnit;
  rouletteBonus: number;
  /** 大招 AD QTE 完成度 0~1（触发大招时最高额外 +30% 增威） */
  ultimateQteRatio?: number;
  useSpecialBurst: boolean;
  /** 起死回生残血增伤比例 0 ~ 0.30 */
  reviveHpBonus?: number;
  /** 起死回生 AD QTE 伤害提升比例 0 ~ 0.20 */
  reviveQteBonus?: number;
}): DamageResult & { officialLabel: string; speedAdvantage: boolean } {
  const {
    attacker,
    defender,
    rouletteBonus,
    ultimateQteRatio = 0,
    useSpecialBurst,
    reviveHpBonus = 0,
    reviveQteBonus = 0,
  } = params;
  const move = attacker.move;
  const atkStat = move.category === 'Physical' ? attacker.atk : attacker.spAtk;
  const defStat = move.category === 'Physical' ? defender.tag.def : defender.tag.spDef;

  const officialMult = getOfficialTypeMultiplier(move.type, defender.tag.types);
  const effectiveness = getTypeEffectiveness(move.type, defender.tag.types);
  const officialLabel = getOfficialTypeLabel(move.type, defender.tag.types);

  const stab = attacker.types.includes(move.type) ? 1.2 : 1.0;

  const energyRatio = attacker.energy / Math.max(40, defender.tag.energy);
  const energyFactor = Math.min(1.38, Math.max(0.42, Math.pow(energyRatio, 0.85)));

  const speedAdvantage = attacker.spd > defender.tag.spd;
  const speedMult = speedAdvantage ? 1.1 : 1.0;

  const rouletteMult = 1 + rouletteBonus / 100;
  // 大招基础 +25% + AD 连打 QTE 最高 +30%
  const specialMult = useSpecialBurst ? 1.25 + Math.min(1, Math.max(0, ultimateQteRatio)) * 0.3 : 1.0;
  // 起死回生：残血比例增伤(最高+30%) + AD QTE 伤害提升(最高+20%)
  const reviveMult = 1 + Math.min(0.3, Math.max(0, reviveHpBonus)) + Math.min(0.2, Math.max(0, reviveQteBonus));
  const isCrit = rouletteBonus >= 45 || (speedAdvantage && Math.random() < 0.18);
  const critMult = isCrit ? 1.18 : 1.0;
  const rand = 0.95 + Math.random() * 0.08;

  const statRatio = atkStat / Math.max(45, defStat);

  let raw =
    (move.power * 0.56 * statRatio + 16) *
    stab *
    energyFactor *
    speedMult *
    effectiveness *
    rouletteMult *
    specialMult *
    reviveMult *
    critMult *
    rand;

  // 防秒杀保护（保留大招/起死回生高燃爆发空间，同时杜绝低星无脑秒高星）
  const rarityDiff = defender.tag.rarity - attacker.rarity;
  const hasHighBurst = useSpecialBurst || reviveHpBonus > 0 || reviveQteBonus > 0;
  if (rarityDiff >= 3) {
    raw = Math.min(raw, defender.maxHp * (hasHighBurst ? 0.36 : 0.26));
  } else if (rarityDiff === 2) {
    raw = Math.min(raw, defender.maxHp * (hasHighBurst ? 0.54 : 0.42));
  } else if (rarityDiff === 1) {
    raw = Math.min(raw, defender.maxHp * (hasHighBurst ? 0.74 : 0.62));
  } else if (defender.isBoss && officialMult < 4 && !hasHighBurst) {
    raw = Math.min(raw, defender.maxHp * 0.78);
  }

  const damage = Math.max(8, Math.round(raw));
  const hpRatio = damage / Math.max(1, defender.maxHp);
  const gaugeGain = Math.min(100, Math.round(hpRatio * 105));

  let effectivenessLabel: DamageResult['effectivenessLabel'] = '普通';
  if (officialMult >= 2) effectivenessLabel = '效果拔群!';
  else if (officialMult < 1) effectivenessLabel = '效果不好...';

  return {
    damage,
    effectiveness,
    effectivenessLabel,
    officialLabel,
    speedAdvantage,
    isCrit,
    gaugeGain,
  };
}

/** 计算敌方反击伤害（同样完整融入攻防、宝可能量、官方属性克制与我方防守轮盘减伤） */
export function computeEnemyDamage(params: {
  attacker: TagDef;
  defender: TagDef;
  guardRatio: number; // 0 ~ 0.65 来自左侧防御轮盘停针减伤
}): { damage: number; effectiveness: number; officialLabel: string } {
  const { attacker, defender, guardRatio } = params;
  const move = attacker.move;
  const atkStat = move.category === 'Physical' ? attacker.atk : attacker.spAtk;
  const defStat = move.category === 'Physical' ? defender.def : defender.spDef;

  const effectiveness = getTypeEffectiveness(move.type, defender.types);
  const officialLabel = getOfficialTypeLabel(move.type, defender.types);
  const energyFactor = Math.min(1.35, Math.max(0.55, Math.pow(attacker.energy / Math.max(40, defender.energy), 0.7)));
  const speedPenalty = defender.spd > attacker.spd ? 0.9 : 1.0; // 我方速度更快更容易卸力
  const guardMult = 1 - Math.min(0.68, Math.max(0, guardRatio));
  const rand = 0.92 + Math.random() * 0.14;

  const raw =
    (move.power * 0.4 * (atkStat / Math.max(45, defStat)) + 12) *
    energyFactor *
    speedPenalty *
    effectiveness *
    guardMult *
    rand;

  return {
    damage: Math.max(6, Math.round(raw)),
    effectiveness,
    officialLabel,
  };
}

/** 宝可梦官方标准捕获度（Catch Rate） */
export const OFFICIAL_CATCH_RATE: Record<TagRarity, number> = {
  2: 190,
  3: 120,
  4: 75,
  5: 45,
  6: 22,
};

/** 宝可梦官方正作捕获概率公式 */
export function computeOfficialCatchProbability(params: {
  rarity: TagRarity;
  ball: BallType;
  hpRatio?: number;
  isGrassQuickCatch?: boolean;
}): number {
  const { rarity, ball, hpRatio = 0.05, isGrassQuickCatch = false } = params;
  if (ball === 'master-ball') return 1.0;

  const catchRate = OFFICIAL_CATCH_RATE[rarity];
  const ballMult = BALL_CATALOG[ball].multiplier;
  const effectiveHpRatio = isGrassQuickCatch ? 0.35 : Math.max(0.02, Math.min(1, hpRatio));
  const hpFactor = (3 - 2 * effectiveHpRatio) / 3;

  const a = hpFactor * catchRate * ballMult;
  return Math.min(0.98, Math.max(0.05, a / 255));
}

export function computeCatchProbability(params: {
  target: BattleUnit;
  ball: BallType;
  pityCounter: number;
  throwBoostRatio: number;
}): number {
  const { target, ball } = params;
  const hpRatio = target.fainted ? 0.02 : target.currentHp / Math.max(1, target.maxHp);
  return computeOfficialCatchProbability({
    rarity: target.tag.rarity,
    ball,
    hpRatio,
    isGrassQuickCatch: false,
  });
}

export function rollCatchOutcome(probability: number): { caught: boolean; shakes: 1 | 2 | 3 } {
  const caught = Math.random() < probability;
  if (caught) return { caught: true, shakes: 3 };
  const shakes: 1 | 2 | 3 = probability > 0.45 ? 2 : Math.random() < 0.45 ? 2 : 1;
  return { caught: false, shakes };
}
