import React, { useEffect, useState } from 'react';
import { ArrowLeft, Coins, Sparkles, Star, Trees } from 'lucide-react';
import { BALL_CATALOG, TAG_CATALOG } from '../data/tags';
import { subscribeArcadeButton } from '../engine/arcadeBus';
import { computeOfficialCatchProbability, rollCatchOutcome } from '../engine/battleMath';
import { soundEngine } from '../engine/sound';
import { createOwnedTag } from '../engine/storage';
import { handlePokemonImgError } from '../utils/imageFallback';
import type { BallType, OwnedTag, TagDef } from '../types/game';
import { BallRoulette } from './BallRoulette';
import { DispenseModal } from './DispenseModal';
import { ParticleCanvas, type VfxBurst } from './ParticleCanvas';

export const GRASS_EXPLORE_COST = 8;

interface GrassExploreStageProps {
  coins: number;
  discoveredTagIds: string[];
  onSpendCoins: (amount: number) => void;
  onRecordCatch: (owned: OwnedTag, tag: TagDef) => void;
  onCabinetSignal: (sig: {
    ledMode: 'idle' | 'battle' | 'fever';
    buttonsHot: boolean;
    dispenserGlowing: boolean;
    deckPrompt: string;
  }) => void;
  onBack: () => void;
}

type GrassPhase = 'choose_bush' | 'encounter' | 'ball_roulette' | 'catch_anim' | 'dispense' | 'escaped';

/**
 * 野外探草模式：花费 8 游戏币，从 3 处摇晃草丛随机遭遇 200 宠图鉴宝可梦，
 * 启动官方精灵球轮盘进行 1 次概率抓宠判定；成功则播放出卡口掉落卡牌动画！
 */
export const GrassExploreStage: React.FC<GrassExploreStageProps> = ({
  coins,
  discoveredTagIds,
  onSpendCoins,
  onRecordCatch,
  onCabinetSignal,
  onBack,
}) => {
  const [phase, setPhase] = useState<GrassPhase>('choose_bush');
  const [selectedBushIdx, setSelectedBushIdx] = useState<number>(1);
  const [wildTag, setWildTag] = useState<TagDef | null>(null);
  const [selectedBall, setSelectedBall] = useState<BallType>('poke-ball');
  const [ballShaking, setBallShaking] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [lastProbPct, setLastProbPct] = useState(0);
  const [vfxBurst, setVfxBurst] = useState<VfxBurst | null>(null);
  const [dispensed, setDispensed] = useState<{ tag: TagDef; owned: OwnedTag; isNew: boolean } | null>(null);

  const canAfford = coins >= GRASS_EXPLORE_COST;

  useEffect(() => {
    const promptMap: Record<GrassPhase, string> = {
      choose_bush: canAfford ? `花费 ${GRASS_EXPLORE_COST} 币选择草丛探险!` : `游戏币不足(需${GRASS_EXPLORE_COST}币)`,
      encounter: '草丛中跳出了野生宝可梦！',
      ball_roulette: '拍下【决定】圆盘停精灵球！',
      catch_anim: '官方精灵球捕获判定中…',
      dispense: '★ 捕获成功！出卡口掉落中 ★',
      escaped: '宝可梦逃走了，可再次探草',
    };
    onCabinetSignal({
      ledMode: phase === 'dispense' || phase === 'ball_roulette' ? 'fever' : 'battle',
      buttonsHot: phase === 'ball_roulette' || (phase === 'choose_bush' && canAfford),
      dispenserGlowing: phase === 'dispense',
      deckPrompt: promptMap[phase],
    });
  }, [phase, canAfford, onCabinetSignal]);

  // 响应机台下方物理按键（◀ L / R ▶ 选草丛，大圆盘「决定」开始探草）
  useEffect(() => {
    return subscribeArcadeButton((btn) => {
      if (phase === 'choose_bush') {
        if (btn === 'LEFT') {
          soundEngine.playClick();
          setSelectedBushIdx((i) => (i + 2) % 3);
        } else if (btn === 'RIGHT') {
          soundEngine.playClick();
          setSelectedBushIdx((i) => (i + 1) % 3);
        } else if (btn === 'SLOT_1') {
          handleExploreBush(0);
        } else if (btn === 'SLOT_2') {
          handleExploreBush(1);
        } else if (btn === 'SLOT_3') {
          handleExploreBush(2);
        } else if ((btn === 'BTN_A' || btn === 'BTN_B') && canAfford) {
          handleExploreBush(selectedBushIdx);
        }
      } else if (phase === 'escaped' && (btn === 'BTN_A' || btn === 'BTN_B')) {
        setPhase('choose_bush');
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, canAfford, selectedBushIdx]);

  const handleExploreBush = (bushIdx: number) => {
    if (phase !== 'choose_bush') return;
    if (!canAfford) {
      soundEngine.playCatchFail();
      return;
    }

    soundEngine.playCoinInsert();
    onSpendCoins(GRASS_EXPLORE_COST);
    setSelectedBushIdx(bushIdx);

    // 按 200 只正态分布图鉴均匀抽选（自然服从 24/48/56/48/24 正态钟形概率！）
    const picked = TAG_CATALOG[Math.floor(Math.random() * TAG_CATALOG.length)];
    setWildTag(picked);
    setPhase('encounter');
    setVfxBurst({ id: Date.now(), kind: picked.rarity >= 5 ? 'catch_burst' : 'grass', x: 0.5, y: 0.45 });
    soundEngine.playCry(picked.cry);

    window.setTimeout(() => {
      setPhase('ball_roulette');
    }, 1300);
  };

  const handleSelectBall = (ball: BallType) => {
    if (!wildTag) return;
    setSelectedBall(ball);
    setPhase('catch_anim');

    const prob = computeOfficialCatchProbability({
      rarity: wildTag.rarity,
      ball,
      isGrassQuickCatch: true,
    });
    setLastProbPct(Math.round(prob * 100));
    const outcome = rollCatchOutcome(prob);

    setStatusText(`投出【${BALL_CATALOG[ball].name}】！捕获率约 ${Math.round(prob * 100)}%`);
    setBallShaking(true);

    const shakeInterval = 700;
    for (let s = 1; s <= outcome.shakes; s++) {
      window.setTimeout(() => {
        soundEngine.playBallShake();
        setStatusText(`精灵球摇晃中... ${s} / 3`);
      }, s * shakeInterval);
    }

    const resolveAt = (outcome.shakes + 1) * shakeInterval + 160;
    window.setTimeout(() => {
      setBallShaking(false);
      if (outcome.caught) {
        setVfxBurst({ id: Date.now(), kind: 'catch_burst', x: 0.5, y: 0.45 });
        soundEngine.playCatchSuccess(wildTag.rarity >= 5);
        setStatusText(`★ 恭喜收服 ${wildTag.name} (${wildTag.rarity}★)!! ★`);

        const owned = createOwnedTag(wildTag.tagId, wildTag.rarity, ball);
        const isNew = !discoveredTagIds.includes(wildTag.tagId);
        onRecordCatch(owned, wildTag);

        window.setTimeout(() => {
          setDispensed({ tag: wildTag, owned, isNew });
          setPhase('dispense');
        }, 900);
      } else {
        soundEngine.playCatchFail();
        setStatusText(`${wildTag.name} 挣脱精灵球钻回草丛了...`);
        setPhase('escaped');
      }
    }, resolveAt);
  };

  return (
    <div
      className="relative h-full w-full flex flex-col justify-between overflow-hidden"
      style={{
        background: 'linear-gradient(180deg, #0ea5e9 0%, #38bdf8 34%, #22c55e 66%, #14532d 100%)',
      }}
    >
      <ParticleCanvas burst={vfxBurst} />

      {/* 统一多屏顶部导航栏 */}
      <div className="meza-screen-topbar relative z-20 shrink-0 flex items-center justify-between px-2.5 gap-2">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onBack();
          }}
          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-white/10 text-xs font-bold text-slate-100 cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          返回
        </button>

        <div className="flex items-center gap-1.5 text-xs font-black text-emerald-300">
          <Trees className="w-3.5 h-3.5" />
          <span>野外探草</span>
        </div>

        <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black shadow tabular-nums">
          <Coins className="w-3 h-3" />
          <span>{coins} 币</span>
        </div>
      </div>

      {/* 主舞台 */}
      <div className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center px-3 py-2">
        {phase === 'choose_bush' && (
          <div className="w-full max-w-sm flex flex-col items-center text-center gap-3">
            <div className="px-3.5 py-2 rounded-2xl meza-glass-card">
              <div className="text-sm font-black text-white">
                花费 <span className="text-amber-300 tabular-nums">{GRASS_EXPLORE_COST} 游戏币</span> 探索神秘草丛
              </div>
              <div className="text-[11px] text-emerald-200 mt-0.5">
                {TAG_CATALOG.length} 只宝可梦随机现身（含 6★ 明星宝可梦）
              </div>
            </div>

            {/* 3 处摇晃草丛 */}
            <div className="grid grid-cols-3 gap-2.5 w-full mt-1">
              {[0, 1, 2].map((idx) => {
                const isSel = idx === selectedBushIdx;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!canAfford}
                    onClick={() => handleExploreBush(idx)}
                    className={`relative rounded-2xl p-3 flex flex-col items-center justify-center border-2 transition-all cursor-pointer ${
                      !canAfford
                        ? 'opacity-50 grayscale cursor-not-allowed bg-emerald-950/70 border-slate-600'
                        : isSel
                        ? 'bg-emerald-900/85 border-amber-300 shadow-[0_0_22px_rgba(250,204,21,0.6)] scale-105'
                        : 'bg-emerald-950/80 border-emerald-400/50 hover:border-amber-300 hover:scale-105'
                    }`}
                  >
                    <div className="text-3xl sm:text-4xl animate-grass-rustle select-none">🌿</div>
                    <div className="mt-1.5 text-[11px] font-black text-white">草丛 {idx + 1}</div>
                    <div className="text-[9px] font-bold text-amber-300 flex items-center gap-0.5 mt-0.5">
                      <Sparkles className="w-2.5 h-2.5" />
                      {GRASS_EXPLORE_COST} 币
                    </div>
                  </button>
                );
              })}
            </div>

            {!canAfford ? (
              <div className="px-3 py-2 rounded-xl bg-rose-950/90 border border-rose-400/70 text-[11px] font-bold text-rose-200">
                游戏币不足（当前 {coins}/{GRASS_EXPLORE_COST} 币）！去「野外战斗」抓宠失败每次可获 +1 游戏币！
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleExploreBush(selectedBushIdx)}
                className="arcade-btn w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400 border-2 border-yellow-100 text-slate-950 font-black text-sm cursor-pointer"
              >
                消耗 {GRASS_EXPLORE_COST} 游戏币 · 探索草丛 {selectedBushIdx + 1}！
              </button>
            )}
          </div>
        )}

        {phase === 'encounter' && wildTag && (
          <div className="flex flex-col items-center text-center">
            <div className="px-3 py-1 rounded-full bg-slate-950/90 border-2 border-amber-300 text-xs font-black text-amber-200 mb-2 animate-bounce">
              野生 {wildTag.name} ({wildTag.rarity}★) 跳出来了!!
            </div>
            <img
              src={wildTag.frontSprite}
              alt={wildTag.name}
              decoding="async"
              onError={(e) => handlePokemonImgError(e, wildTag.speciesId, 'front')}
              className={`h-28 ${
                wildTag.frontSprite.includes('/sprites-3d/') ? 'sprite-3d' : 'pixel-art'
              } object-contain drop-shadow-[0_12px_16px_rgba(0,0,0,0.65)] scale-115`}
            />
            <div className="mt-2 flex items-center gap-0.5">
              {Array.from({ length: wildTag.rarity }).map((_, i) => (
                <Star key={i} className="w-4 h-4 text-amber-300 fill-amber-300 drop-shadow" />
              ))}
            </div>
          </div>
        )}

        {phase === 'ball_roulette' && wildTag && (
          <div className="relative w-full h-full flex items-center justify-end pr-6">
            {/* 右侧清晰展示野生宝可梦，左侧露出半圆精灵球大轮盘 */}
            <div className="flex flex-col items-center">
              <img
                src={wildTag.frontSprite}
                alt={wildTag.name}
                decoding="async"
                onError={(e) => handlePokemonImgError(e, wildTag.speciesId, 'front')}
                className={`h-24 ${
                  wildTag.frontSprite.includes('/sprites-3d/') ? 'sprite-3d' : 'pixel-art'
                } object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.65)]`}
              />
              <span className="mt-1 px-2.5 py-0.5 rounded-full bg-slate-950/85 border border-amber-300/70 text-[10px] font-black text-amber-200">
                {wildTag.name} ({wildTag.rarity}★)
              </span>
            </div>
            <BallRoulette
              pityUpgraded={false}
              targetName={`${wildTag.name} (${wildTag.rarity}★)`}
              onSelectBall={handleSelectBall}
            />
          </div>
        )}

        {phase === 'catch_anim' && wildTag && (
          <div className="flex flex-col items-center text-center">
            <div
              className="w-24 h-24 rounded-full flex items-center justify-center bg-slate-950/50"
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
            <div className="mt-3 px-4 py-1.5 rounded-full bg-slate-950/90 border-2 border-amber-300 text-xs font-black text-amber-200 shadow-xl">
              {statusText}
            </div>
          </div>
        )}

        {phase === 'escaped' && wildTag && (
          <div className="w-full max-w-xs rounded-2xl bg-slate-950/90 border-2 border-slate-600 p-4 text-center space-y-2.5 shadow-2xl">
            <div className="text-sm font-black text-rose-300">{statusText}</div>
            <div className="text-[11px] text-slate-400">
              本次使用 {BALL_CATALOG[selectedBall].name}，官方判定成功率约 {lastProbPct}%
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={!canAfford}
                onClick={() => setPhase('choose_bush')}
                className="arcade-btn py-2.5 rounded-xl bg-gradient-to-r from-amber-300 to-orange-400 text-slate-950 font-black text-xs disabled:opacity-45 cursor-pointer"
              >
                再探一次 ({GRASS_EXPLORE_COST}币)
              </button>
              <button
                type="button"
                onClick={onBack}
                className="arcade-btn py-2.5 rounded-xl bg-slate-800 border border-slate-600 text-white font-black text-xs cursor-pointer"
              >
                返回主界面
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 捕获成功：出卡口掉落卡牌动画 + 360° 具体卡牌展示 */}
      {phase === 'dispense' && dispensed && (
        <DispenseModal
          tag={dispensed.tag}
          owned={dispensed.owned}
          isNew={dispensed.isNew}
          discoveredCount={discoveredTagIds.includes(dispensed.tag.tagId) ? discoveredTagIds.length : discoveredTagIds.length + 1}
          totalCatalogCount={TAG_CATALOG.length}
          onConfirm={() => {
            setDispensed(null);
            setPhase('choose_bush');
          }}
        />
      )}
    </div>
  );
};
