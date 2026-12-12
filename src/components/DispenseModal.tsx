import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles } from 'lucide-react';
import { BALL_CATALOG } from '../data/tags';
import { soundEngine } from '../engine/sound';
import { handlePokemonImgError } from '../utils/imageFallback';
import type { OwnedTag, TagDef } from '../types/game';
import { MezaTagCard } from './MezaTagCard';

interface DispenseModalProps {
  tag: TagDef;
  owned: OwnedTag;
  isNew: boolean;
  discoveredCount: number;
  totalCatalogCount: number;
  customDropBanner?: string;
  onConfirm: () => void;
}

/**
 * 捕获成功专属两阶段演出：
 * Phase A (0 ~ 1.5s)：游艺机底部金属透明翻盖「出卡口」特写 -> 翻盖顶开 -> 实体胶囊星盘掉落弹跳进接卡槽！
 * Phase B (1.5s 后)：实体星盘升起放大 -> 完整 360° 自由旋转具体卡牌展示台 + 图鉴收录提示！
 */
export const DispenseModal: React.FC<DispenseModalProps> = ({
  tag,
  owned,
  isNew,
  discoveredCount,
  totalCatalogCount,
  customDropBanner,
  onConfirm,
}) => {
  const [stage, setStage] = useState<'dropping' | 'showcase'>('dropping');

  useEffect(() => {
    soundEngine.playDispenseTag();
    const dropImpact = window.setTimeout(() => {
      soundEngine.playClick();
    }, 780);
    const revealTimer = window.setTimeout(() => {
      setStage('showcase');
      soundEngine.playCry(tag.cry);
    }, 1550);
    return () => {
      window.clearTimeout(dropImpact);
      window.clearTimeout(revealTimer);
    };
  }, [tag]);

  useEffect(() => {
    if (stage !== 'showcase') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onConfirm();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stage, onConfirm]);

  const isSuperstar = tag.rarity >= 6;
  const ballDef = BALL_CATALOG[owned.obtainedBall];

  return createPortal(
    <div className="fixed inset-0 z-[999] flex flex-col items-center justify-center bg-slate-950/94 backdrop-blur-md p-4 overflow-y-auto">
      {stage === 'dropping' ? (
        /* ==================== 阶段 1：出卡口翻盖顶开 + 卡牌掉落动画 ==================== */
        <div className="flex flex-col items-center justify-center w-full max-w-sm">
          <div className="mb-3 px-4 py-1 rounded-full bg-gradient-to-r from-amber-300 via-fuchsia-400 to-cyan-300 text-slate-950 text-xs font-black tracking-widest shadow-[0_0_24px_rgba(250,204,21,0.85)] animate-pulse">
            {customDropBanner ?? '★ 捕获成功！出卡口正在掉落实体星盘 ★'}
          </div>

          {/* 仿真游艺机白色下机身出卡口特写 */}
          <div className="relative w-80 rounded-3xl bg-gradient-to-b from-white via-slate-100 to-slate-200 border-4 border-slate-300 shadow-[0_24px_60px_rgba(0,0,0,0.85)] p-5 flex flex-col items-center overflow-hidden">
            {/* 顶部出货霓虹指示灯条 */}
            <div className="w-full h-2.5 rounded-full bg-gradient-to-r from-rose-500 via-amber-300 to-cyan-400 shadow-[0_0_16px_rgba(250,204,21,0.9)] animate-pulse mb-3" />

            {/* 深黑出卡口狭缝 + 可顶开的透明亚克力翻盖 */}
            <div className="relative w-56 h-44 rounded-2xl bg-gradient-to-b from-black via-neutral-950 to-zinc-900 border-4 border-slate-400 shadow-[inset_0_10px_28px_rgba(0,0,0,0.95)] flex items-center justify-center overflow-hidden">
              {/* 内部七彩出货光柱 */}
              <div
                className={`pointer-events-none absolute inset-0 opacity-60 ${
                  isSuperstar
                    ? 'bg-[radial-gradient(circle_at_50%_20%,rgba(250,204,21,0.85),rgba(217,70,239,0.45),transparent_75%)]'
                    : 'bg-[radial-gradient(circle_at_50%_20%,rgba(56,189,248,0.8),transparent_75%)]'
                }`}
              />

              {/* 从狭缝掉落并弹跳的实体胶囊星盘 */}
              <div className="relative z-10 animate-tag-chute-drop scale-[0.72]">
                <MezaTagCard tag={tag} mode="picker" />
              </div>

              {/* 前方半透明塑料挡板（被掉落的星盘向外顶开！） */}
              <div className="pointer-events-none absolute inset-x-2 top-2 h-24 rounded-lg bg-gradient-to-b from-white/35 via-cyan-100/15 to-white/5 border border-white/40 backdrop-blur-[1px] z-20 animate-chute-flap flex items-end justify-center pb-1.5">
                <span className="text-[9px] font-black tracking-[0.22em] text-white/80">
                  PUSH · 取卡挡板
                </span>
              </div>
            </div>

            {/* 底部金属接卡托盘 */}
            <div className="mt-3 w-64 h-4 rounded-full bg-gradient-to-b from-slate-400 to-slate-600 border border-slate-300 shadow-inner" />
            <div className="mt-2 text-xs font-black text-slate-600 animate-bounce">
              哐当—！实体星盘已落入取卡口...
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setStage('showcase');
              soundEngine.playCry(tag.cry);
            }}
            className="mt-4 text-xs font-bold text-slate-400 hover:text-white underline cursor-pointer"
          >
            直接查看具体卡牌 →
          </button>
        </div>
      ) : (
        /* ==================== 阶段 2：具体 360° 实体胶囊星盘展示台 ==================== */
        <div className="flex flex-col items-center">
          <div className="text-center mb-2">
            <div
              className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-black tracking-wider ${
                isSuperstar
                  ? 'bg-gradient-to-r from-amber-300 via-fuchsia-500 to-cyan-400 text-slate-950 shadow-[0_0_24px_rgba(251,191,36,0.8)]'
                  : 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/60'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {isSuperstar
                ? `SUPERSTAR 6★ 传说黑盘【${tag.name}】出货!!`
                : `成功获得 ${tag.rarity}★【${tag.name}】实体星盘!`}
            </div>

            <div className="mt-1.5 flex items-center justify-center gap-3 text-[11px] text-slate-300">
              <span className="inline-flex items-center gap-1">
                <img
                  src={ballDef.icon}
                  alt={ballDef.name}
                  decoding="async"
                  onError={(e) => handlePokemonImgError(e, 0, 'ball')}
                  className="w-4 h-4 pixel-art"
                />
                {ballDef.name}收服
              </span>
              <span>·</span>
              <span className="font-mono text-amber-300">
                图鉴进度 {discoveredCount}/{totalCatalogCount}
              </span>
            </div>
          </div>

          {/* 360° 自由旋转 1:1 实拍胶囊星盘 */}
          <div className="animate-dispense-drop">
            <MezaTagCard tag={tag} mode="showcase" serialNo={owned.serialNo} isNew={isNew} />
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onConfirm();
            }}
            className="arcade-btn mt-4 px-10 py-3 rounded-xl font-black text-base tracking-wider text-slate-950 bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-400 border-2 border-yellow-100 cursor-pointer"
          >
            收入星盘收藏册！
          </button>
        </div>
      )}
    </div>,
    document.body
  );
};
