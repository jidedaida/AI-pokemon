import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronUp,
  Crosshair,
  LogOut,
  RefreshCw,
  Sparkles,
  Star,
} from 'lucide-react';
import { BALL_CATALOG, TAG_BY_ID, TAG_CATALOG } from '../data/tags';
import {
  getEffectivenessHint,
  getOfficialTypeLabel,
  TYPE_STYLES,
} from '../data/typeChart';
import { subscribeArcadeButton } from '../engine/arcadeBus';
import {
  computeBattleMaxHp,
  computeCatchProbability,
  computeEnemyDamage,
  computePlayerDamage,
  rollCatchOutcome,
} from '../engine/battleMath';
import { soundEngine } from '../engine/sound';
import { createOwnedTag } from '../engine/storage';
import { handlePokemonImgError } from '../utils/imageFallback';
import type {
  AreaDef,
  BallType,
  BattlePhase,
  BattleUnit,
  OwnedTag,
  TagDef,
} from '../types/game';
import { AttackRoulette } from './AttackRoulette';
import { BallRoulette } from './BallRoulette';
import { DefenseRoulette } from './DefenseRoulette';
import { DispenseModal } from './DispenseModal';
import { MashGauge } from './MashGauge';
import { MezaTagCard } from './MezaTagCard';
import { ParticleCanvas, type VfxBurst } from './ParticleCanvas';
import { GalarBattleArena3D } from './GalarBattleArena3D';
import { Pokemon3DViewer } from './Pokemon3DViewer';

export interface CabinetBattleSignal {
  ledMode: 'battle' | 'fever';
  buttonsHot: boolean;
  dispenserGlowing: boolean;
  deckPrompt: string;
}

interface BattleStageProps {
  area: AreaDef;
  teamTags: TagDef[];
  pityCounter: number;
  discoveredTagIds: string[];
  forcedBossTagId?: string;
  initialUse3dModel?: boolean;
  onRecordCatch: (owned: OwnedTag, tag: TagDef) => void;
  onRecordEscape: (targetRarity: number) => void;
  onCabinetSignal?: (signal: CabinetBattleSignal) => void;
  onExit: () => void;
}

interface FloatingText {
  id: number;
  text: string;
  subText?: string;
  x: string;
  y: string;
  colorClass: string;
}

interface PendingQteState {
  mode: 'ultimate' | 'revive';
  rouletteBonus: number;
  reviveHpBonus: number; // 0 ~ 0.30
  /** 方案 D 触发来源标注：轮盘精准命中 MAX 或 25% 幸运自然觉醒 */
  ultTriggerSource?: 'max_slot' | 'lucky_proc';
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * 战斗默认选敌规则：先打低星普通宠，最后打 BOSS（玩家可手动点击或按 ◀/▶ 更改顺序）
 */
function pickDefaultEnemyIndex(enemies: BattleUnit[]): number {
  const ranked = enemies
    .map((e, idx) => ({ e, idx }))
    .filter(({ e }) => !e.fainted)
    .sort((a, b) => {
      if (Boolean(a.e.isBoss) !== Boolean(b.e.isBoss)) {
        return a.e.isBoss ? 1 : -1;
      }
      if (a.e.tag.rarity !== b.e.tag.rarity) {
        return a.e.tag.rarity - b.e.tag.rarity;
      }
      return a.e.tag.energy - b.e.tag.energy;
    });
  return ranked.length > 0 ? ranked[0].idx : 0;
}

/** 返回每个敌方单位在「先打低星、最后打 BOSS」规则下的推荐顺位（1/2/3） */
function getEnemyPriorityMap(enemies: BattleUnit[]): Record<number, number> {
  const ranked = enemies
    .map((e, idx) => ({ e, idx }))
    .sort((a, b) => {
      if (Boolean(a.e.isBoss) !== Boolean(b.e.isBoss)) {
        return a.e.isBoss ? 1 : -1;
      }
      if (a.e.tag.rarity !== b.e.tag.rarity) {
        return a.e.tag.rarity - b.e.tag.rarity;
      }
      return a.e.tag.energy - b.e.tag.energy;
    });
  const map: Record<number, number> = {};
  ranked.forEach((item, rank) => {
    map[item.idx] = rank + 1;
  });
  return map;
}

function generateEnemyWave(area: AreaDef, forcedBossTagId?: string): BattleUnit[] {
  const bossId =
    forcedBossTagId && TAG_BY_ID[forcedBossTagId]
      ? forcedBossTagId
      : pickRandom(area.bossPool);
  const bossTag = TAG_BY_ID[bossId];

  const minionCandidates = area.minionPool.filter((id) => id !== bossId);
  const m1Id = pickRandom(minionCandidates.length ? minionCandidates : area.minionPool);
  const m2Pool = minionCandidates.filter((id) => id !== m1Id);
  const m2Id = pickRandom(m2Pool.length ? m2Pool : area.minionPool);

  const rawList: { tag: TagDef; isBoss: boolean }[] = [
    { tag: TAG_BY_ID[m1Id], isBoss: false },
    { tag: bossTag, isBoss: true },
    { tag: TAG_BY_ID[m2Id], isBoss: false },
  ];

  return rawList.map((item, idx) => {
    const maxHp = computeBattleMaxHp(item.tag, item.isBoss ? 'boss' : 'minion');
    return {
      uid: `enemy_${idx}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      tag: item.tag,
      currentHp: maxHp,
      maxHp,
      catchGauge: 0,
      fainted: false,
      isBoss: item.isBoss,
    };
  });
}

function createPlayerUnits(tags: TagDef[]): BattleUnit[] {
  return tags.slice(0, 3).map((tag, idx) => {
    const maxHp = computeBattleMaxHp(tag, 'player');
    return {
      uid: `player_${idx}_${tag.tagId}`,
      tag,
      currentHp: maxHp,
      maxHp,
      catchGauge: 0,
      fainted: false,
    };
  });
}

export const BattleStage: React.FC<BattleStageProps> = ({
  area,
  teamTags,
  pityCounter,
  discoveredTagIds,
  forcedBossTagId,
  initialUse3dModel = true,
  onRecordCatch,
  onRecordEscape,
  onCabinetSignal,
  onExit,
}) => {
  const [wave, setWave] = useState(1);
  const [turn, setTurn] = useState(1);
  const [use3dModel, setUse3dModel] = useState(initialUse3dModel);
  const MAX_TURNS = 4;

  const [players, setPlayers] = useState<BattleUnit[]>(() => createPlayerUnits(teamTags));
  const [enemies, setEnemies] = useState<BattleUnit[]>(() =>
    generateEnemyWave(area, forcedBossTagId)
  );

  const [phase, setPhase] = useState<BattlePhase>('intro');
  const [selectedAttackerIdx, setSelectedAttackerIdx] = useState<number>(0);
  const [targetEnemyIdx, setTargetEnemyIdx] = useState<number>(() =>
    pickDefaultEnemyIndex(enemies)
  );

  // 轮换出战机制状态：记录本轮换周期内已出战的宝可梦 UID 与上一回合出战者
  const [usedInCycleUids, setUsedInCycleUids] = useState<string[]>([]);
  const [lastAttackerUid, setLastAttackerUid] = useState<string | null>(null);

  // 本波大招是否已触发（非必定触发，每波最多 1 次）
  const [specialUsed, setSpecialUsed] = useState(false);
  // 20s / 15次 AD QTE 状态（大招增威 或 队友阵亡触发起死回生）
  const [pendingQte, setPendingQte] = useState<PendingQteState | null>(null);

  const [banner, setBanner] = useState<{ title: string; subtitle?: string; accent?: string } | null>(null);
  const [shaking, setShaking] = useState(false);
  const [hitEnemyIdx, setHitEnemyIdx] = useState<number | null>(null);
  const [hitPlayerIdx, setHitPlayerIdx] = useState<number | null>(null);
  const [lungePlayerIdx, setLungePlayerIdx] = useState<number | null>(null);
  const [lungeEnemyIdx, setLungeEnemyIdx] = useState<number | null>(null);
  const [vfxBurst, setVfxBurst] = useState<VfxBurst | null>(null);
  const [floatText, setFloatText] = useState<FloatingText | null>(null);

  // 捕获流程状态
  const [catchTargetIdx, setCatchTargetIdx] = useState<number>(1);
  const [selectedBall, setSelectedBall] = useState<BallType>('poke-ball');
  const [catchStageText, setCatchStageText] = useState<string>('');
  const [ballShaking, setBallShaking] = useState(false);
  const [dispensedResult, setDispensedResult] = useState<{
    tag: TagDef;
    owned: OwnedTag;
    isNew: boolean;
  } | null>(null);
  const [waveOutcomeText, setWaveOutcomeText] = useState<string>('');

  const vfxIdRef = useRef(1);
  const bossUnit = enemies[1];
  const hasAny3dModel = useMemo(
    () =>
      enemies.some((e) => Boolean(e.tag.model3d)) ||
      players.some((p) => Boolean(p.tag.model3d)),
    [enemies, players]
  );

  /**
   * 轮换出战可用性判定：
   * - 必须轮遍手中全部存活宝可梦，同一只不可连续出战（除非仅剩 1 只存活）
   */
  const eligiblePlayerUids = useMemo(() => {
    const alive = players.filter((p) => !p.fainted);
    if (alive.length <= 1) {
      return new Set(alive.map((p) => p.uid));
    }
    const remainingInCycle = alive.filter((p) => !usedInCycleUids.includes(p.uid));
    if (remainingInCycle.length > 0) {
      return new Set(remainingInCycle.map((p) => p.uid));
    }
    // 刚轮完一轮重置：避免跨轮边界同一只连续出战
    const nonConsecutive = alive.filter((p) => p.uid !== lastAttackerUid);
    return new Set((nonConsecutive.length > 0 ? nonConsecutive : alive).map((p) => p.uid));
  }, [players, usedInCycleUids, lastAttackerUid]);

  // 上报实时灯效与底座按键提示给 3D 仿真游艺机外壳
  useEffect(() => {
    if (!onCabinetSignal) return;
    const isFever =
      phase === 'mash_attack' ||
      phase === 'catch_prompt' ||
      phase === 'ball_roulette' ||
      phase === 'catch_anim' ||
      phase === 'tag_dispense';
    const buttonsHot =
      phase === 'attack_roulette' ||
      phase === 'mash_attack' ||
      phase === 'enemy_attack' ||
      phase === 'ball_roulette';
    const promptMap: Record<BattlePhase, string> = {
      intro: '野生宝可梦来袭！',
      select_attacker: '选可出战星盘 · ◀/▶切目标',
      select_target: '选择攻击目标！',
      attack_roulette: '攻击轮盘！按 A/D 停针',
      mash_attack: '连打 A / D 15次爆发增伤!',
      player_anim: '招式发射中！',
      enemy_attack: '防御轮盘！按 A/D 减伤',
      catch_prompt: 'GET TIME！选目标投球',
      ball_roulette: '精灵球轮盘！按 A/D 停球',
      catch_anim: '官方精灵球判定中…',
      tag_dispense: '★ 出卡口掉落实体星盘 ★',
      battle_end: '本波结束 · 按 A/D 继续',
    };
    onCabinetSignal({
      ledMode: isFever ? 'fever' : 'battle',
      buttonsHot,
      dispenserGlowing: phase === 'tag_dispense',
      deckPrompt: promptMap[phase],
    });
  }, [phase, onCabinetSignal]);

  // 监听仿真游艺机底座实体按钮 & 键盘 A/D 快捷键
  useEffect(() => {
    return subscribeArcadeButton((btn) => {
      if (phase === 'select_attacker') {
        if (btn === 'LEFT' || btn === 'RIGHT') {
          const alive = enemies.map((e, i) => (!e.fainted ? i : -1)).filter((i) => i >= 0);
          if (alive.length > 0) {
            soundEngine.playClick();
            const curPos = alive.indexOf(targetEnemyIdx);
            const nextPos =
              btn === 'LEFT'
                ? (curPos - 1 + alive.length) % alive.length
                : (curPos + 1) % alive.length;
            setTargetEnemyIdx(alive[nextPos]);
          }
        } else if (btn === 'SLOT_1') {
          handleSelectAttacker(0);
        } else if (btn === 'SLOT_2') {
          handleSelectAttacker(1);
        } else if (btn === 'SLOT_3') {
          handleSelectAttacker(2);
        } else if (btn === 'BTN_A' || btn === 'BTN_B') {
          const firstEligible = players.findIndex((p) => !p.fainted && eligiblePlayerUids.has(p.uid));
          if (firstEligible >= 0) handleSelectAttacker(firstEligible);
        }
      } else if (phase === 'catch_prompt') {
        if (btn === 'LEFT') {
          soundEngine.playClick();
          setCatchTargetIdx((i) => (i + 2) % 3);
        } else if (btn === 'RIGHT') {
          soundEngine.playClick();
          setCatchTargetIdx((i) => (i + 1) % 3);
        } else if (btn === 'BTN_A' || btn === 'BTN_B') {
          soundEngine.playClick();
          setPhase('ball_roulette');
        }
      } else if (phase === 'battle_end') {
        if (btn === 'BTN_A' || btn === 'BTN_B') {
          handleNextWave();
        }
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, enemies, players, targetEnemyIdx, eligiblePlayerUids]);

  // 开场动画
  useEffect(() => {
    if (phase !== 'intro') return;
    setBanner({
      title: `野生 ${bossUnit.tag.name} (${bossUnit.tag.rarity}★) 出现了！`,
      subtitle: `${area.name} · 第 ${wave} 波探索`,
      accent: bossUnit.tag.rarity >= 6 ? 'from-amber-400 via-fuchsia-500 to-cyan-400' : 'from-cyan-400 to-blue-500',
    });
    soundEngine.playCry(bossUnit.tag.cry);
    const t = window.setTimeout(() => {
      setBanner(null);
      setPhase('select_attacker');
    }, 1350);
    return () => window.clearTimeout(t);
  }, [phase, bossUnit, area.name, wave]);

  const aliveEnemyIndices = useMemo(
    () => enemies.map((e, i) => (!e.fainted ? i : -1)).filter((i) => i >= 0),
    [enemies]
  );

  useEffect(() => {
    if (enemies[targetEnemyIdx]?.fainted && aliveEnemyIndices.length > 0) {
      setTargetEnemyIdx(pickDefaultEnemyIndex(enemies));
    }
  }, [enemies, targetEnemyIdx, aliveEnemyIndices]);

  const triggerShake = () => {
    setShaking(true);
    window.setTimeout(() => setShaking(false), 380);
  };

  const emitVfx = (kind: VfxBurst['kind'], x: number, y: number) => {
    vfxIdRef.current += 1;
    setVfxBurst({ id: vfxIdRef.current, kind, x, y });
  };

  const showFloating = (text: string, subText: string | undefined, x: string, y: string, colorClass: string) => {
    setFloatText({ id: Date.now(), text, subText, x, y, colorClass });
    window.setTimeout(() => setFloatText(null), 1100);
  };

  // === 选择出战宝可梦（严格校验轮换冷却，不可连续出战） ===
  const handleSelectAttacker = (idx: number) => {
    if (phase !== 'select_attacker') return;
    const unit = players[idx];
    if (!unit || unit.fainted || !eligiblePlayerUids.has(unit.uid)) return;

    soundEngine.playSlideDisk();
    soundEngine.playCry(unit.tag.cry);
    setSelectedAttackerIdx(idx);

    // 更新本轮换周期记录
    const alive = players.filter((p) => !p.fainted);
    const remainingBefore = alive.filter((p) => !usedInCycleUids.includes(p.uid));
    if (remainingBefore.length === 0 || remainingBefore.length === 1) {
      // 刚刚完成一整轮，下一回合开启新周期（配合 lastAttackerUid 保证不连发）
      setUsedInCycleUids([]);
    } else {
      setUsedInCycleUids((prev) => [...prev, unit.uid]);
    }
    setLastAttackerUid(unit.uid);

    setBanner({
      title: `${unit.tag.name} 前推出战！`,
      subtitle: `锁定目标：${enemies[targetEnemyIdx].tag.name}`,
      accent: 'from-cyan-400 to-sky-500',
    });

    window.setTimeout(() => {
      setBanner(null);
      setPhase('attack_roulette');
    }, 480);
  };

  // === 攻击轮盘停针 -> 判定【起死回生】或【方案 D 双重触发大招觉醒 AD QTE】 ===
  const handleRouletteResult = (bonus: number, isMaxSlot: boolean) => {
    const attackerUnit = players[selectedAttackerIdx];
    const faintedCount = players.filter((p) => p.fainted).length;

    // 1. 当有宝可梦阵亡时：概率触发【起死回生】（阵亡1只45%、阵亡2只75%）
    if (faintedCount > 0) {
      const reviveChance = faintedCount >= 2 ? 0.75 : 0.45;
      if (Math.random() < reviveChance) {
        const missingRatio = Math.max(0, Math.min(1, 1 - attackerUnit.currentHp / Math.max(1, attackerUnit.maxHp)));
        const reviveHpBonus = missingRatio * 0.3; // 按已损血量比例最高 +30%
        soundEngine.playRouletteStop(true);
        setPendingQte({
          mode: 'revive',
          rouletteBonus: bonus,
          reviveHpBonus,
        });
        setPhase('mash_attack');
        return;
      }
    }

    // 2. 方案 D 双重触发大招觉醒（每波限 1 次）：
    //    - 攻击轮盘精准停中 MAX 格 => 100% 必定觉醒大招！
    //    - 未停中 MAX 格 => 25% 基础小概率自然觉醒！
    if (!specialUsed) {
      const triggeredByMax = isMaxSlot;
      const triggeredByLuck = !isMaxSlot && Math.random() < 0.25;
      if (triggeredByMax || triggeredByLuck) {
        soundEngine.playRouletteStop(true);
        setSpecialUsed(true);
        setPendingQte({
          mode: 'ultimate',
          rouletteBonus: bonus,
          reviveHpBonus: 0,
          ultTriggerSource: triggeredByMax ? 'max_slot' : 'lucky_proc',
        });
        setPhase('mash_attack');
        return;
      }
    }

    // 3. 常规出招直接结算
    executePlayerAttack({
      bonusVal: bonus,
      useSpecial: false,
      ultimateQteRatio: 0,
      reviveHpBonus: 0,
      reviveQteBonus: 0,
    });
  };

  // === 20s / 15次 AD QTE 完成后结算最终攻击 ===
  const handleQteComplete = (completionRatio: number) => {
    if (!pendingQte) return;
    const { mode, rouletteBonus, reviveHpBonus } = pendingQte;
    setPendingQte(null);

    if (mode === 'revive') {
      executePlayerAttack({
        bonusVal: rouletteBonus,
        useSpecial: false,
        ultimateQteRatio: 0,
        reviveHpBonus,
        reviveQteBonus: completionRatio * 0.2, // 按完成度最大 +20%
      });
    } else {
      executePlayerAttack({
        bonusVal: rouletteBonus,
        useSpecial: true,
        ultimateQteRatio: completionRatio,
        reviveHpBonus: 0,
        reviveQteBonus: 0,
      });
    }
  };

  // === 执行我方攻击动画与深度六维+官方克制结算 ===
  const executePlayerAttack = (opts: {
    bonusVal: number;
    useSpecial: boolean;
    ultimateQteRatio: number;
    reviveHpBonus: number;
    reviveQteBonus: number;
  }) => {
    const { bonusVal, useSpecial, ultimateQteRatio, reviveHpBonus, reviveQteBonus } = opts;
    setPhase('player_anim');
    const attackerUnit = players[selectedAttackerIdx];
    const defenderUnit = enemies[targetEnemyIdx];

    const result = computePlayerDamage({
      attacker: attackerUnit.tag,
      defender: defenderUnit,
      rouletteBonus: bonusVal,
      ultimateQteRatio,
      useSpecialBurst: useSpecial,
      reviveHpBonus,
      reviveQteBonus,
    });

    const isRevive = reviveHpBonus > 0 || reviveQteBonus > 0;
    const moveLabel =
      useSpecial && attackerUnit.tag.mechanicLabel
        ? `【${attackerUnit.tag.mechanicLabel}】`
        : attackerUnit.tag.move.name;

    let subtitle = `${result.officialLabel} · 轮盘 +${bonusVal}${result.speedAdvantage ? ' · 先攻!' : ''}`;
    if (isRevive) {
      subtitle = `★ 起死回生!! 残血+${Math.round(reviveHpBonus * 100)}% · AD连打+${Math.round(reviveQteBonus * 100)}% · ${result.officialLabel}`;
    } else if (useSpecial) {
      subtitle = `★ 大招爆发!! AD增威+${Math.round(ultimateQteRatio * 30)}% · ${result.officialLabel}`;
    }

    setBanner({
      title: `${attackerUnit.tag.name} 使出 ${moveLabel}！`,
      subtitle,
      accent: isRevive
        ? 'from-rose-500 via-amber-400 to-fuchsia-500'
        : useSpecial
        ? 'from-fuchsia-500 via-amber-400 to-rose-500'
        : result.effectiveness > 1.1
        ? 'from-emerald-400 to-amber-400'
        : 'from-amber-400 to-orange-500',
    });
    setLungePlayerIdx(selectedAttackerIdx);

    window.setTimeout(() => {
      setLungePlayerIdx(null);
      const targetX = targetEnemyIdx === 0 ? 0.22 : targetEnemyIdx === 1 ? 0.5 : 0.78;
      emitVfx(attackerUnit.tag.move.vfx, targetX, 0.34);
      soundEngine.playAttackHit(result.effectiveness > 1.1 || result.isCrit || isRevive || useSpecial);
      triggerShake();
      setHitEnemyIdx(targetEnemyIdx);

      showFloating(
        `-${result.damage}`,
        `${result.isCrit ? '暴击!! ' : ''}${result.officialLabel}`,
        `${targetX * 100}%`,
        '30%',
        isRevive || useSpecial || result.effectiveness > 1.1
          ? 'text-amber-300'
          : result.effectiveness < 0.9
          ? 'text-slate-300'
          : 'text-white'
      );

      const updatedEnemies = enemies.map((enemy, idx) => {
        if (idx !== targetEnemyIdx) return enemy;
        const nextHp = Math.max(0, enemy.currentHp - result.damage);
        const fainted = nextHp <= 0;
        const nextGauge = fainted ? 100 : Math.min(99, enemy.catchGauge + result.gaugeGain);
        return {
          ...enemy,
          currentHp: nextHp,
          catchGauge: nextGauge,
          fainted,
        };
      });
      setEnemies(updatedEnemies);

      window.setTimeout(() => {
        setHitEnemyIdx(null);
        setBanner(null);

        const justFainted = updatedEnemies[targetEnemyIdx].fainted;
        const allEnemiesDown = updatedEnemies.every((e) => e.fainted);

        if (allEnemiesDown || justFainted) {
          setCatchTargetIdx(targetEnemyIdx);
          setBanner({
            title: 'GET CHANCE!! 捕获条 100%!',
            subtitle: `准备投掷精灵球收服 ${updatedEnemies[targetEnemyIdx].tag.name}！`,
            accent: 'from-amber-300 via-rose-500 to-fuchsia-500',
          });
          soundEngine.playRouletteStop(true);
          window.setTimeout(() => {
            setBanner(null);
            setPhase('catch_prompt');
          }, 1050);
          return;
        }

        setPhase('enemy_attack');
      }, 950);
    }, 420);
  };

  // === 敌方反击结算 ===
  const handleDefendResult = (guardRatio: number) => {
    const aliveEnemies = enemies
      .map((e, idx) => ({ e, idx }))
      .filter(({ e }) => !e.fainted);

    if (aliveEnemies.length === 0) {
      setPhase('catch_prompt');
      return;
    }

    const attackerEntry = aliveEnemies.find((item) => item.e.isBoss) ?? aliveEnemies[0];
    const targetPlayerIdx = players[selectedAttackerIdx]?.fainted
      ? players.findIndex((p) => !p.fainted)
      : selectedAttackerIdx;

    if (targetPlayerIdx < 0) {
      soundEngine.playCatchFail();
      setWaveOutcomeText('我方全员失去战斗能力，野外战斗遗憾战败！');
      setPhase('battle_end');
      return;
    }

    const res = computeEnemyDamage({
      attacker: attackerEntry.e.tag,
      defender: players[targetPlayerIdx].tag,
      guardRatio,
    });

    setBanner({
      title: `野生 ${attackerEntry.e.tag.name} 反击：${attackerEntry.e.tag.move.name}！`,
      subtitle: `${res.officialLabel} · 防御轮盘减伤 ${Math.round(guardRatio * 100)}%`,
      accent: 'from-rose-500 to-purple-600',
    });
    setLungeEnemyIdx(attackerEntry.idx);
    soundEngine.playCry(attackerEntry.e.tag.cry);

    window.setTimeout(() => {
      setLungeEnemyIdx(null);
      const px = targetPlayerIdx === 0 ? 0.24 : targetPlayerIdx === 1 ? 0.5 : 0.76;
      emitVfx(attackerEntry.e.tag.move.vfx, px, 0.72);
      soundEngine.playAttackHit(false);
      triggerShake();
      setHitPlayerIdx(targetPlayerIdx);

      showFloating(
        `-${res.damage}`,
        guardRatio >= 0.4 ? `防御 -${Math.round(guardRatio * 100)}%` : res.officialLabel,
        `${px * 100}%`,
        '66%',
        'text-rose-400'
      );

      const nextPlayers = players.map((p, idx) => {
        if (idx !== targetPlayerIdx) return p;
        const hp = Math.max(0, p.currentHp - res.damage);
        return { ...p, currentHp: hp, fainted: hp <= 0 };
      });
      setPlayers(nextPlayers);

      window.setTimeout(() => {
        setHitPlayerIdx(null);
        setBanner(null);

        const allPlayersFainted = nextPlayers.every((p) => p.fainted);
        if (allPlayersFainted) {
          soundEngine.playCatchFail();
          setWaveOutcomeText('我方星盘全员失去战斗能力，本波野外战斗遗憾战败！');
          setPhase('battle_end');
        } else if (turn >= MAX_TURNS) {
          enterFinalCatch();
        } else {
          setTurn((t) => t + 1);
          setPhase('select_attacker');
        }
      }, 950);
    }, 420);
  };

  const enterFinalCatch = () => {
    let bestIdx = 1;
    let bestScore = -1;
    enemies.forEach((e, idx) => {
      const score = e.catchGauge + (e.isBoss ? 15 : 0);
      if (score > bestScore) {
        bestScore = score;
        bestIdx = idx;
      }
    });
    setCatchTargetIdx(bestIdx);
    setBanner({
      title: 'FINAL GET TIME · 胜利抓宠机会！',
      subtitle: '选择你要收服的目标宝可梦！',
      accent: 'from-fuchsia-500 via-amber-400 to-cyan-400',
    });
    window.setTimeout(() => {
      setBanner(null);
      setPhase('catch_prompt');
    }, 1000);
  };

  // === 精灵球轮盘结果 -> 投球判定 ===
  const handleSelectBall = (ball: BallType) => {
    setSelectedBall(ball);
    setPhase('catch_anim');

    const target = enemies[catchTargetIdx];
    const prob = computeCatchProbability({
      target,
      ball,
      pityCounter,
      throwBoostRatio: 0.5,
    });
    const outcome = rollCatchOutcome(prob);

    setCatchStageText(`投出【${BALL_CATALOG[ball].name}】！官方判定约 ${Math.round(prob * 100)}%`);
    setBallShaking(true);

    const shakeIntervalMs = 700;
    for (let s = 1; s <= outcome.shakes; s++) {
      window.setTimeout(() => {
        soundEngine.playBallShake();
        setCatchStageText(`摇晃中... ${s} / 3`);
      }, s * shakeIntervalMs);
    }

    const resolveAt = (outcome.shakes + 1) * shakeIntervalMs + 180;
    window.setTimeout(() => {
      setBallShaking(false);
      if (outcome.caught) {
        emitVfx('catch_burst', 0.5, 0.44);
        soundEngine.playCatchSuccess(target.tag.rarity >= 6);
        setCatchStageText(`★ 恭喜收服 ${target.tag.name} (${target.tag.rarity}★)!! ★`);

        const owned = createOwnedTag(target.tag.tagId, target.tag.rarity, ball);
        const isNew = !discoveredTagIds.includes(target.tag.tagId);
        onRecordCatch(owned, target.tag);

        window.setTimeout(() => {
          setDispensedResult({ tag: target.tag, owned, isNew });
          setPhase('tag_dispense');
        }, 850);
      } else {
        soundEngine.playCatchFail();
        soundEngine.playCoinInsert();
        onRecordEscape(target.tag.rarity);
        setCatchStageText(`捕获失败！${target.tag.name} 逃跑了，补偿 +1 游戏币！`);
        setWaveOutcomeText(
          `捕获 ${target.tag.name} (${target.tag.rarity}★) 失败（官方判定约 ${Math.round(prob * 100)}%），补偿获得【+1 游戏币】！`
        );
        window.setTimeout(() => {
          setPhase('battle_end');
        }, 1350);
      }
    }, resolveAt);
  };

  const handleConfirmDispense = () => {
    const caughtName = dispensedResult?.tag.name ?? '';
    setDispensedResult(null);
    setWaveOutcomeText(`已成功将【${caughtName}】收录至实体星盘册！`);
    setPhase('battle_end');
  };

  const handleNextWave = () => {
    soundEngine.playClick();
    setWave((w) => w + 1);
    setTurn(1);
    setSpecialUsed(false);
    setPendingQte(null);
    setUsedInCycleUids([]);
    setLastAttackerUid(null);
    setPlayers((prev) =>
      prev.map((p) => ({
        ...p,
        currentHp: Math.min(p.maxHp, Math.max(Math.round(p.maxHp * 0.65), p.currentHp + Math.round(p.maxHp * 0.45))),
        fainted: false,
      }))
    );
    const nextWaveEnemies = generateEnemyWave(area, forcedBossTagId);
    setEnemies(nextWaveEnemies);
    setTargetEnemyIdx(pickDefaultEnemyIndex(nextWaveEnemies));
    setPhase('intro');
  };

  const currentLockedEnemy = enemies[targetEnemyIdx];
  const currentActivePlayer = players[selectedAttackerIdx] ?? players[0];
  const enemyPriorityMap = useMemo(() => getEnemyPriorityMap(enemies), [enemies]);
  const isCombatDuel =
    phase === 'attack_roulette' ||
    phase === 'mash_attack' ||
    phase === 'player_anim' ||
    phase === 'enemy_attack';
  const aliveCount = players.filter((p) => !p.fainted).length;
  const faintedCount = players.length - aliveCount;

  return (
    <div
      className={`relative h-full w-full flex flex-col overflow-hidden bg-slate-950 ${
        shaking ? 'animate-screen-shake' : ''
      }`}
    >
      {/* ==================== 上半部：剑盾伽勒尔 3D 超级竞技场对战主屏 (58%，分层无遮挡) ==================== */}
      <div
        className="relative flex-[58] min-h-0 flex flex-col justify-between overflow-hidden border-b-2 border-cyan-500/40 crt-scanlines"
        style={{ background: area.arenaBg }}
      >
        <GalarBattleArena3D
          areaId={area.id}
          intensity={
            phase === 'mash_attack' || phase === 'catch_prompt' || phase === 'ball_roulette'
              ? 'fever'
              : isCombatDuel
              ? 'duel'
              : 'idle'
          }
        />
        <div className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-b from-slate-950/35 via-transparent 42% to-slate-950/45" />
        <ParticleCanvas burst={vfxBurst} />

        {/* 顶部 HUD（统一玻璃栏 + tabular-nums） */}
        <div className="meza-screen-topbar relative z-20 !h-[36px] shrink-0 flex items-center justify-between px-2.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-black text-[10px] shrink-0 tabular-nums">
              第{wave}波
            </span>
            <span className="text-[11px] font-black text-white truncate">{area.name}</span>
            <span className="text-[10px] font-mono text-cyan-200 bg-cyan-950/90 px-1.5 py-0.5 rounded border border-cyan-400/35 shrink-0 tabular-nums">
              回合 {turn}/{MAX_TURNS}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {hasAny3dModel && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setUse3dModel((prev) => !prev);
                }}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-black border cursor-pointer transition-all ${
                  use3dModel
                    ? 'bg-cyan-500/25 border-cyan-300/80 text-cyan-200 shadow-[0_0_8px_rgba(34,211,238,0.4)]'
                    : 'bg-orange-500/25 border-orange-300/80 text-orange-200'
                }`}
                title="一键实时对比方案 1（真 3D .glb）与方案 2（3D 动图）"
              >
                {use3dModel ? '方案1 · 真3D(.glb)' : '方案2 · 3D动图'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onExit();
              }}
              className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-800/90 hover:bg-rose-600/80 text-[10px] font-bold text-slate-200 cursor-pointer shrink-0"
            >
              <LogOut className="w-3 h-3" />
              返回
            </button>
          </div>
        </div>

        {/* ==================== 战斗舞台主视觉：选战前展示三只宠，进入战斗后 1v1 聚焦选中敌怪与出场宝可梦 ==================== */}
        {isCombatDuel && currentLockedEnemy && currentActivePlayer ? (
          <div
            className={`relative z-10 flex-1 min-h-0 flex flex-col justify-between px-3 pt-2 pb-2 transition-all duration-300 ${
              phase === 'attack_roulette' || phase === 'enemy_attack' ? 'pl-[34%]' : ''
            }`}
          >
            {/* 1v1 对决顶右：当前选中的敌方目标（正面真 3D .glb 或 3D 精灵） */}
            <div className="flex items-start justify-between gap-2">
              <div className="w-[48%] rounded-xl px-2.5 py-1.5 backdrop-blur-md bg-slate-950/85 border border-cyan-400/70 shadow-[0_0_16px_rgba(34,211,238,0.3)]">
                <div className="flex items-center justify-between gap-1">
                  <span className="px-1.5 py-0.5 rounded bg-rose-500/25 border border-rose-400/60 text-[8.5px] font-black text-rose-200">
                    {currentLockedEnemy.isBoss ? 'BOSS 决战' : `目标 · 顺位${enemyPriorityMap[targetEnemyIdx]}`}
                  </span>
                  <span className="flex items-center text-[10px] font-black text-amber-300">
                    {currentLockedEnemy.tag.rarity}
                    <Star className="w-2.5 h-2.5 fill-amber-300 ml-0.5" />
                  </span>
                </div>
                <div className="text-xs font-black text-white mt-0.5 truncate">
                  {currentLockedEnemy.tag.name}
                </div>
                <div className="mt-1 h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      currentLockedEnemy.currentHp / currentLockedEnemy.maxHp > 0.45
                        ? 'bg-emerald-400'
                        : currentLockedEnemy.currentHp / currentLockedEnemy.maxHp > 0.2
                        ? 'bg-amber-400'
                        : 'bg-rose-500'
                    }`}
                    style={{ width: `${(currentLockedEnemy.currentHp / currentLockedEnemy.maxHp) * 100}%` }}
                  />
                </div>
                <div className="mt-1 flex items-center gap-1.5">
                  <span className="text-[8.5px] font-black text-amber-300 shrink-0">
                    {currentLockedEnemy.catchGauge >= 100 ? 'GET!' : '捕获槽'}
                  </span>
                  <div className="flex-1 h-1.5 bg-slate-900 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-orange-400 to-amber-300 transition-all duration-300"
                      style={{ width: `${currentLockedEnemy.catchGauge}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* 敌方正面 3D 展示台 */}
              <div className="relative flex-1 h-28 sm:h-32 flex items-center justify-center">
                <div
                  className={`absolute bottom-1 w-28 h-5 rounded-full blur-md ${
                    currentLockedEnemy.isBoss ? 'bg-amber-400/45' : 'bg-cyan-400/30'
                  }`}
                />
                {use3dModel && currentLockedEnemy.tag.model3d ? (
                  <div
                    className={`relative z-10 w-36 h-28 sm:w-44 sm:h-34 flex items-center justify-center transition-all ${
                      hitEnemyIdx === targetEnemyIdx ? 'animate-hit-flash' : ''
                    } ${lungeEnemyIdx === targetEnemyIdx ? 'animate-lunge-down' : ''} ${
                      currentLockedEnemy.fainted ? 'opacity-40 grayscale-[45%]' : ''
                    }`}
                  >
                    <Pokemon3DViewer
                      key={`enemy-3d-${currentLockedEnemy.uid}`}
                      modelUrl={currentLockedEnemy.tag.model3d}
                      preset="front"
                      className="w-full h-full drop-shadow-[0_10px_14px_rgba(0,0,0,0.85)]"
                    />
                  </div>
                ) : (
                  <img
                    src={currentLockedEnemy.tag.frontSprite}
                    alt={currentLockedEnemy.tag.name}
                    draggable={false}
                    decoding="async"
                    onError={(e) => handlePokemonImgError(e, currentLockedEnemy.tag.speciesId, 'front')}
                    className={`relative z-10 ${
                      currentLockedEnemy.tag.frontSprite.includes('/sprites-3d/')
                        ? 'sprite-3d h-26 sm:h-30'
                        : 'pixel-art h-22 sm:h-26'
                    } object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.85)] transition-all ${
                      hitEnemyIdx === targetEnemyIdx ? 'animate-hit-flash' : ''
                    } ${lungeEnemyIdx === targetEnemyIdx ? 'animate-lunge-down' : ''} ${
                      currentLockedEnemy.fainted ? 'opacity-40 grayscale-[45%]' : ''
                    }`}
                  />
                )}
              </div>
            </div>

            {/* 1v1 对决底左：我方当前出战宝可梦（背面 3/4 真 3D .glb 或 3D 精灵） */}
            <div className="flex items-end justify-between gap-2">
              <div className="relative flex-1 h-28 sm:h-32 flex items-end justify-center">
                <div className="absolute bottom-0 w-28 h-4 rounded-full bg-cyan-400/40 blur-md" />
                {use3dModel && currentActivePlayer.tag.model3d ? (
                  <div
                    className={`relative z-10 w-36 h-28 sm:w-42 sm:h-32 flex items-end justify-center transition-all ${
                      lungePlayerIdx === selectedAttackerIdx ? 'animate-lunge-up' : ''
                    } ${hitPlayerIdx === selectedAttackerIdx ? 'animate-hit-flash' : ''} ${
                      currentActivePlayer.fainted ? 'opacity-25 grayscale' : ''
                    }`}
                  >
                    <Pokemon3DViewer
                      key={`player-3d-${currentActivePlayer.uid}`}
                      modelUrl={currentActivePlayer.tag.model3d}
                      preset="back"
                      className="w-full h-full drop-shadow-[0_8px_14px_rgba(0,0,0,0.9)]"
                    />
                  </div>
                ) : (
                  <img
                    src={currentActivePlayer.tag.backSprite}
                    alt={currentActivePlayer.tag.name}
                    draggable={false}
                    decoding="async"
                    onError={(e) => handlePokemonImgError(e, currentActivePlayer.tag.speciesId, 'back')}
                    className={`relative z-10 ${
                      currentActivePlayer.tag.backSprite.includes('/sprites-3d/')
                        ? 'sprite-3d h-26 sm:h-30'
                        : 'pixel-art h-20 sm:h-24'
                    } object-contain object-bottom drop-shadow-[0_8px_12px_rgba(0,0,0,0.85)] transition-all ${
                      lungePlayerIdx === selectedAttackerIdx ? 'animate-lunge-up' : ''
                    } ${hitPlayerIdx === selectedAttackerIdx ? 'animate-hit-flash' : ''} ${
                      currentActivePlayer.fainted ? 'opacity-25 grayscale' : ''
                    }`}
                  />
                )}
              </div>

              {/* 我方出战状态卡 */}
              <div className="w-[46%] rounded-xl px-2.5 py-1.5 backdrop-blur-md bg-slate-950/85 border border-amber-300/60 shadow-lg mb-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[9px] font-black text-cyan-300">我方出战</span>
                  <span className="text-[9px] font-mono font-black text-amber-300">
                    {currentActivePlayer.currentHp}/{currentActivePlayer.maxHp}
                  </span>
                </div>
                <div className="text-xs font-black text-white truncate mt-0.5">
                  {currentActivePlayer.tag.name}
                </div>
                <div className="mt-1 h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-300"
                    style={{
                      width: `${Math.max(0, (currentActivePlayer.currentHp / currentActivePlayer.maxHp) * 100)}%`,
                    }}
                  />
                </div>
                <div className="mt-1 text-[9px] font-bold text-amber-200 truncate">
                  招式：{currentActivePlayer.tag.move.name}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* 选战前：展示全部 3 只野生宝可梦（默认先打低星宠、最后打 BOSS，点击可自由切换顺序） */}
            <div className="relative z-10 grid grid-cols-3 items-start px-2 pt-2.5 gap-1.5 w-full mx-auto">
              {enemies.map((enemy, idx) => {
                const isTarget = idx === targetEnemyIdx && !enemy.fainted;
                const isCatchFocus = phase === 'catch_prompt' && idx === catchTargetIdx;
                const hpPct = (enemy.currentHp / enemy.maxHp) * 100;
                const isGetChance = enemy.catchGauge >= 100;
                const priorityRank = enemyPriorityMap[idx];

                return (
                  <div
                    key={enemy.uid}
                    onClick={() => {
                      if (phase === 'select_attacker' && !enemy.fainted) {
                        soundEngine.playClick();
                        setTargetEnemyIdx(idx);
                      } else if (phase === 'catch_prompt') {
                        soundEngine.playClick();
                        setCatchTargetIdx(idx);
                      }
                    }}
                    className="relative flex flex-col items-center cursor-pointer"
                  >
                    {/* 信息面板（含推荐攻打顺序与手动点击切换提示） */}
                    <div
                      className={`w-full rounded-lg px-1.5 py-1 backdrop-blur-md border transition-all ${
                        isGetChance
                          ? 'bg-amber-950/90 border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.65)]'
                          : isTarget || isCatchFocus
                          ? 'bg-slate-950/95 border-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.6)] scale-[1.03]'
                          : 'bg-slate-950/75 border-white/15 hover:border-white/35'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-0.5 mb-0.5">
                        <span
                          className={`px-1 py-[0.5px] rounded text-[7.5px] font-black leading-none ${
                            enemy.fainted
                              ? 'bg-slate-800 text-slate-400'
                              : enemy.isBoss
                              ? 'bg-amber-500/30 text-amber-200 border border-amber-400/50'
                              : 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/40'
                          }`}
                        >
                          {enemy.fainted
                            ? '已击倒'
                            : enemy.isBoss
                            ? '最终BOSS'
                            : `优先${priorityRank}`}
                        </span>
                        <span className="flex items-center text-[9px] font-black text-amber-300 shrink-0">
                          {enemy.tag.rarity}
                          <Star className="w-2.5 h-2.5 fill-amber-300 ml-0.5" />
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-0.5">
                        <span className="text-[10px] font-black text-white truncate">{enemy.tag.name}</span>
                        {(isTarget || isCatchFocus) && (
                          <Crosshair className="w-3 h-3 text-cyan-300 shrink-0" />
                        )}
                      </div>

                      {/* HP 血条 */}
                      <div className="mt-0.5 h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            hpPct > 45 ? 'bg-emerald-400' : hpPct > 20 ? 'bg-amber-400' : 'bg-rose-500'
                          }`}
                          style={{ width: `${hpPct}%` }}
                        />
                      </div>

                      {/* 捕获条 */}
                      <div className="mt-0.5 flex items-center gap-1">
                        <span className="text-[7.5px] font-black text-amber-300 shrink-0">
                          {isGetChance ? 'GET!' : '捕获'}
                        </span>
                        <div className="flex-1 h-1 bg-slate-900 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-orange-400 to-amber-300 transition-all duration-300"
                            style={{ width: `${enemy.catchGauge}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* 选战前阵型精灵展示（锁定目标高亮，支持 3D 标签提示） */}
                    <div className="relative h-14 sm:h-16 flex items-center justify-center mt-0.5">
                      <div
                        className={`absolute bottom-0 w-14 h-3 rounded-full blur-sm ${
                          isTarget
                            ? 'bg-cyan-400/55'
                            : enemy.isBoss
                            ? 'bg-amber-400/35'
                            : 'bg-cyan-400/20'
                        }`}
                      />
                      <img
                        src={enemy.tag.frontSprite}
                        alt={enemy.tag.name}
                        draggable={false}
                        decoding="async"
                        onError={(e) => handlePokemonImgError(e, enemy.tag.speciesId, 'front')}
                        className={`relative z-10 ${
                          enemy.tag.frontSprite.includes('/sprites-3d/')
                            ? enemy.isBoss
                              ? 'sprite-3d h-18 sm:h-20'
                              : 'sprite-3d h-14 sm:h-16'
                            : enemy.isBoss
                            ? 'pixel-art h-14 sm:h-16'
                            : 'pixel-art h-12 sm:h-14'
                        } object-contain drop-shadow-[0_6px_8px_rgba(0,0,0,0.8)] transition-all ${
                          isTarget ? 'scale-110' : 'opacity-85'
                        } ${enemy.fainted ? 'opacity-35 grayscale-[60%]' : ''}`}
                      />
                      {enemy.tag.model3d && !enemy.fainted && (
                        <span className="absolute -bottom-1 right-0 z-20 px-1 py-[0.5px] rounded bg-cyan-500/90 text-[7px] font-black text-slate-950 shadow">
                          3D
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 选战前：我方 3 只待命宝可梦阵型 */}
            <div className="relative z-10 grid grid-cols-3 items-end px-4 pb-2 gap-2 w-full mx-auto">
              {players.map((unit, idx) => {
                const isEligible = eligiblePlayerUids.has(unit.uid) && !unit.fainted;
                return (
                  <div key={unit.uid} className="relative flex flex-col items-center">
                    <div className="relative h-14 sm:h-16 flex items-end justify-center">
                      <div
                        className={`absolute bottom-0 w-12 h-2.5 rounded-full blur-sm ${
                          isEligible ? 'bg-cyan-400/45' : 'bg-slate-400/20'
                        }`}
                      />
                      <img
                        src={unit.tag.backSprite}
                        alt={unit.tag.name}
                        draggable={false}
                        decoding="async"
                        onError={(e) => handlePokemonImgError(e, unit.tag.speciesId, 'back')}
                        className={`relative z-10 ${
                          unit.tag.backSprite.includes('/sprites-3d/')
                            ? 'sprite-3d h-18 sm:h-20'
                            : 'pixel-art h-12 sm:h-14'
                        } object-contain object-bottom drop-shadow-[0_5px_8px_rgba(0,0,0,0.85)] transition-all ${
                          isEligible ? 'scale-100' : 'scale-90 opacity-65'
                        } ${unit.fainted ? 'opacity-25 grayscale' : ''}`}
                      />
                      {unit.tag.model3d && !unit.fainted && (
                        <span className="absolute bottom-0 right-0 z-20 px-1 py-[0.5px] rounded bg-cyan-500/90 text-[7px] font-black text-slate-950 shadow">
                          3D
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* 伤害浮动大字 */}
        {floatText && (
          <div
            key={floatText.id}
            style={{ left: floatText.x, top: floatText.y }}
            className="pointer-events-none absolute z-40 animate-float-damage text-center"
          >
            <div className={`text-2xl sm:text-3xl font-black drop-shadow-[0_4px_10px_rgba(0,0,0,0.95)] ${floatText.colorClass}`}>
              {floatText.text}
            </div>
            {floatText.subText && (
              <div className="text-[10px] font-black text-white bg-slate-950/90 px-2 py-0.5 rounded-full border border-amber-400/60 mt-0.5 whitespace-nowrap">
                {floatText.subText}
              </div>
            )}
          </div>
        )}

        {/* 紧凑过场横幅（位于底沿上方不压住敌方血条） */}
        {banner && (
          <div className="pointer-events-none absolute inset-x-2 bottom-2 z-40 flex justify-center">
            <div
              className={`px-3 py-1.5 rounded-xl bg-gradient-to-r ${
                banner.accent ?? 'from-cyan-500 to-blue-600'
              } p-[1.5px] shadow-[0_6px_24px_rgba(0,0,0,0.9)] max-w-full`}
            >
              <div className="rounded-[10px] bg-slate-950/94 px-3.5 py-1.5 text-center">
                <div className="text-xs sm:text-sm font-black tracking-wide text-white leading-tight">
                  {banner.title}
                </div>
                {banner.subtitle && (
                  <div className="text-[10px] font-bold text-amber-300 mt-0.5 leading-tight">
                    {banner.subtitle}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 投球悬念演出覆盖层 */}
        {phase === 'catch_anim' && (
          <div className="absolute inset-x-0 top-[32px] bottom-0 z-35 flex flex-col items-center justify-center bg-slate-950/70 backdrop-blur-xs">
            <div className="relative flex flex-col items-center">
              <div
                className="w-24 h-24 rounded-full flex items-center justify-center"
                style={{ boxShadow: `0 0 42px ${BALL_CATALOG[selectedBall].glow}` }}
              >
                <img
                  src={BALL_CATALOG[selectedBall].icon}
                  alt={BALL_CATALOG[selectedBall].name}
                  decoding="async"
                  onError={(e) => handlePokemonImgError(e, 0, 'ball')}
                  className={`w-16 h-16 pixel-art ${ballShaking ? 'animate-ball-wobble' : 'scale-115'}`}
                />
              </div>
              <div className="mt-3 px-4 py-1.5 rounded-full bg-slate-950/92 border-2 border-amber-400/80 text-xs font-black text-amber-200 shadow-xl">
                {catchStageText}
              </div>
            </div>
          </div>
        )}

        {/* ==================== 左侧半圆弧形大轮盘覆盖层（位于 HUD 下方，绝不遮挡顶栏） ==================== */}
        {phase === 'attack_roulette' && (
          <AttackRoulette
            slots={players[selectedAttackerIdx].tag.rouletteSlots}
            moveName={players[selectedAttackerIdx].tag.move.name}
            effectivenessLabel={getOfficialTypeLabel(
              players[selectedAttackerIdx].tag.move.type,
              enemies[targetEnemyIdx].tag.types
            )}
            ultimateAvailable={!specialUsed}
            onResult={handleRouletteResult}
          />
        )}

        {phase === 'enemy_attack' && (
          <DefenseRoulette
            enemyName={(enemies.find((e) => !e.fainted && e.isBoss) ?? enemies.find((e) => !e.fainted) ?? enemies[1]).tag.name}
            moveName={(enemies.find((e) => !e.fainted && e.isBoss) ?? enemies.find((e) => !e.fainted) ?? enemies[1]).tag.move.name}
            onResult={handleDefendResult}
          />
        )}

        {phase === 'ball_roulette' && (
          <BallRoulette
            pityUpgraded={pityCounter >= 2}
            targetName={`${enemies[catchTargetIdx].tag.name} (${enemies[catchTargetIdx].tag.rarity}★)`}
            onSelectBall={handleSelectBall}
          />
        )}
      </div>

      {/* ==================== 下半部：模拟街机实体卡槽 & AD QTE 操作台 (42%) ==================== */}
      <div className="relative flex-[42] min-h-0 flex flex-col items-center justify-center bg-gradient-to-b from-slate-900 via-slate-950 to-black px-2 py-1.5 overflow-hidden">
        <div className="pointer-events-none absolute inset-0 opacity-20 bg-[radial-gradient(#38bdf8_1px,transparent_1px)] [background-size:16px_16px]" />

        {/* 阶段：滑盘选择出战宝可梦（严格轮换冷却提示 + 阵亡起死回生提示） */}
        {phase === 'select_attacker' && (
          <div className="relative z-10 w-full flex flex-col items-center justify-between h-full">
            <div className="w-full flex items-center justify-between gap-1 px-1">
              <div className="flex items-center gap-1 text-[10px] font-black text-cyan-300 truncate">
                <ChevronUp className="w-3.5 h-3.5 animate-bounce shrink-0" />
                <span className="truncate">
                  {aliveCount > 1 ? `轮换出战（不可连发，需轮遍${aliveCount}只存活宠）` : '孤胆出战！'}
                </span>
              </div>
              {faintedCount > 0 && (
                <span className="shrink-0 px-1.5 py-0.5 rounded-full bg-rose-500/25 border border-rose-400/70 text-[9px] font-black text-rose-200 animate-pulse">
                  起死回生就绪
                </span>
              )}
            </div>

            <div className="flex items-center justify-center gap-2 my-auto">
              {players.map((unit, idx) => {
                const isEligible = !unit.fainted && eligiblePlayerUids.has(unit.uid);
                const hint = currentLockedEnemy
                  ? getEffectivenessHint(unit.tag.move.type, currentLockedEnemy.tag.types)
                  : 'neutral';
                return (
                  <div
                    key={unit.uid}
                    className={`relative flex flex-col items-center px-1.5 pt-2 pb-1 rounded-[36px] border transition-all overflow-hidden ${
                      isEligible
                        ? 'bg-slate-950/85 border-cyan-500/45 shadow-[inset_0_0_14px_rgba(6,182,212,0.18)]'
                        : 'bg-slate-950/50 border-slate-800 opacity-75'
                    }`}
                  >
                    <MezaTagCard
                      tag={unit.tag}
                      mode="compact"
                      hp={unit.currentHp}
                      maxHp={unit.maxHp}
                      fainted={unit.fainted}
                      disabled={!isEligible}
                      cooldownLabel={!unit.fainted && !isEligible ? '轮换休整' : undefined}
                      effectivenessHint={hint}
                      onSlideUp={() => handleSelectAttacker(idx)}
                      onClick={() => handleSelectAttacker(idx)}
                    />
                    <span className="mt-0.5 text-[9px] font-bold text-slate-400 max-w-[82px] truncate">
                      {unit.fainted ? '已阵亡' : !isEligible ? '等待轮换' : `蓝槽 ${idx + 1} 可出战`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 阶段：20 秒 / 15 次 AD 连打 QTE（大招增威 或 起死回生增伤） */}
        {phase === 'mash_attack' && pendingQte && (
          <MashGauge
            variant={pendingQte.mode}
            durationMs={20000}
            targetHits={15}
            maxBonusPct={pendingQte.mode === 'revive' ? 20 : 30}
            title={
              pendingQte.mode === 'revive'
                ? '★ 起死回生发动！AD 连打伤害提升 ★'
                : pendingQte.ultTriggerSource === 'max_slot'
                ? `★ 轮盘 MAX 命中！必杀大招觉醒 ★`
                : `★ 幸运自然觉醒！大招爆发 ★`
            }
            subtitle={
              pendingQte.mode === 'revive'
                ? `已触发残血增伤 +${Math.round(pendingQte.reviveHpBonus * 100)}%（上限30%），20秒内按满 15 次 A/D 再提 +20%！`
                : `${players[selectedAttackerIdx].tag.mechanicLabel ?? players[selectedAttackerIdx].tag.move.name} · 20秒内按满 15 次 A/D 拉满大招增威 +30%！`
            }
            onComplete={handleQteComplete}
          />
        )}

        {/* 阶段：左侧弧形轮盘判定中 -> 下方实时展示攻防六维数值与官方属性克制对照面板 */}
        {(phase === 'attack_roulette' || phase === 'enemy_attack' || phase === 'ball_roulette') && (
          <div className="relative z-10 w-full rounded-xl bg-slate-950/92 border border-cyan-400/50 p-2 text-center space-y-1.5 shadow-xl">
            <div className="text-[10.5px] font-black text-amber-300">
              {phase === 'attack_roulette'
                ? '攻击轮盘判定中！按 A / D 或拍【决定】圆盘停针'
                : phase === 'enemy_attack'
                ? '防御轮盘判定中！停在高减伤圆泡减轻伤害'
                : '精灵球轮盘判定中！瞄准高级球(2.0x) / 大师球停针'}
            </div>
            {currentLockedEnemy && players[selectedAttackerIdx] && (
              <div className="grid grid-cols-2 gap-1.5 text-[9.5px] bg-slate-900/90 rounded-lg p-1.5 border border-white/10">
                <div className="text-left">
                  <div className="font-black text-cyan-300 truncate">
                    我方：{players[selectedAttackerIdx].tag.name} ({players[selectedAttackerIdx].tag.rarity}★)
                  </div>
                  <div className="font-mono text-[9px] text-slate-300 mt-0.5 whitespace-nowrap">
                    能{players[selectedAttackerIdx].tag.energy} 攻{players[selectedAttackerIdx].tag.atk}/{players[selectedAttackerIdx].tag.spAtk} 速{players[selectedAttackerIdx].tag.spd}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-black text-rose-300 truncate">
                    敌方：{currentLockedEnemy.tag.name} ({currentLockedEnemy.tag.rarity}★)
                  </div>
                  <div className="font-mono text-[9px] text-slate-300 mt-0.5 whitespace-nowrap">
                    能{currentLockedEnemy.tag.energy} 防{currentLockedEnemy.tag.def}/{currentLockedEnemy.tag.spDef} 速{currentLockedEnemy.tag.spd}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 阶段：捕获目标确认（Get Time） */}
        {phase === 'catch_prompt' && (
          <div className="relative z-10 w-full flex flex-col items-center gap-2 p-2.5 rounded-xl bg-slate-950/92 border-2 border-amber-400/80 shadow-xl">
            <div className="text-center">
              <div className="text-[10px] font-black tracking-[0.2em] text-amber-300">GET TIME · 胜利抓宠</div>
              <div className="text-xs font-black text-white">
                目标：{enemies[catchTargetIdx].tag.name} ({enemies[catchTargetIdx].tag.rarity}★) · 捕获条 {enemies[catchTargetIdx].catchGauge}%
              </div>
            </div>

            <div className="flex items-center gap-1.5 w-full">
              {enemies.map((e, i) => (
                <button
                  key={e.uid}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setCatchTargetIdx(i);
                  }}
                  className={`flex-1 py-1.5 px-1 rounded-lg border text-[10px] font-black transition-all cursor-pointer ${
                    i === catchTargetIdx
                      ? 'bg-amber-400/20 border-amber-300 text-amber-200'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}
                >
                  <div className="truncate">{e.tag.name}</div>
                  <div className="text-[9px] font-mono text-amber-300">
                    {e.tag.rarity}★ · {e.catchGauge}%
                  </div>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setPhase('ball_roulette');
              }}
              className="arcade-btn w-full py-2 rounded-xl font-black text-sm text-slate-950 bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400 border-2 border-yellow-100 cursor-pointer"
            >
              启动左侧精灵球轮盘!! (按 A/D)
            </button>
          </div>
        )}

        {/* 阶段：演出中 */}
        {(phase === 'intro' || phase === 'player_anim' || phase === 'catch_anim') && (
          <div className="relative z-10 text-center space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900/90 border border-cyan-500/40 text-xs font-black text-cyan-300">
              <Sparkles className="w-3.5 h-3.5 animate-spin" />
              <span>
                {phase === 'intro'
                  ? '雷达锁定野生宝可梦...'
                  : phase === 'player_anim'
                  ? '全力招式演出中!!'
                  : '官方精灵球判定中...'}
              </span>
            </div>
            <div className="flex items-center justify-center gap-1.5 flex-wrap">
              {players.map((p) => (
                <span
                  key={p.uid}
                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                    TYPE_STYLES[p.tag.types[0]].bg
                  } ${TYPE_STYLES[p.tag.types[0]].border} ${TYPE_STYLES[p.tag.types[0]].text}`}
                >
                  {p.tag.name} {p.currentHp}/{p.maxHp}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* 阶段：本波结算 */}
        {phase === 'battle_end' && (
          <div className="relative z-10 w-full flex flex-col items-center gap-2 p-3 rounded-xl bg-slate-950/92 border-2 border-cyan-400/70 shadow-2xl text-center">
            <div className="text-sm font-black text-white">第 {wave} 波探索结束！</div>
            <p className="text-[11px] text-slate-300 leading-snug">{waveOutcomeText}</p>
            <div className="grid grid-cols-2 gap-2 w-full">
              <button
                type="button"
                onClick={handleNextWave}
                className="arcade-btn flex items-center justify-center gap-1 py-2.5 rounded-xl font-black text-xs text-slate-950 bg-gradient-to-r from-amber-300 to-orange-400 border-2 border-yellow-100 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                挑战下一波
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onExit();
                }}
                className="arcade-btn py-2.5 rounded-xl font-black text-xs text-white bg-slate-800 border-2 border-slate-600 hover:bg-slate-700 cursor-pointer"
              >
                返回主界面
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 出卡口翻盖掉落卡牌物理动画 + 360° 具体卡牌展示 */}
      {phase === 'tag_dispense' && dispensedResult && (
        <DispenseModal
          tag={dispensedResult.tag}
          owned={dispensedResult.owned}
          isNew={dispensedResult.isNew}
          discoveredCount={discoveredTagIds.includes(dispensedResult.tag.tagId) ? discoveredTagIds.length : discoveredTagIds.length + 1}
          totalCatalogCount={TAG_CATALOG.length}
          onConfirm={handleConfirmDispense}
        />
      )}
    </div>
  );
};
