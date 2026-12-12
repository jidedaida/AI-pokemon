import React, { useEffect, useRef, useState } from 'react';
import { Flame, Sparkles, Zap } from 'lucide-react';
import { subscribeArcadeButton } from '../engine/arcadeBus';
import { soundEngine } from '../engine/sound';

interface MashGaugeProps {
  /** ultimate: 大招充能增威 QTE | revive: 队友阵亡触发「起死回生」伤害提升 QTE (最高 +20%) */
  variant: 'ultimate' | 'revive';
  title: string;
  subtitle?: string;
  /** 默认 20 秒 (20000ms) */
  durationMs?: number;
  /** 默认累计 15 次达 100% 满额 */
  targetHits?: number;
  /** 最大增伤百分比（如起死回生固定 20，大招可 35） */
  maxBonusPct: number;
  onComplete: (completionRatio: number, hits: number) => void;
}

/**
 * A / D 左右键连打 QTE 组件：
 * - 判定时长 20 秒，累计点击 15 次即 100% 完成并立即结算爆发
 * - 支持键盘 A / D 键、点击界面按钮、以及拍击游艺机下方左/右「决定」圆盘
 */
export const MashGauge: React.FC<MashGaugeProps> = ({
  variant,
  title,
  subtitle,
  durationMs = 20000,
  targetHits = 15,
  maxBonusPct,
  onComplete,
}) => {
  const [hits, setHits] = useState(0);
  const [timeLeftMs, setTimeLeftMs] = useState(durationMs);
  const [pressedSide, setPressedSide] = useState<'A' | 'D' | null>(null);

  const hitsRef = useRef(0);
  const finishedRef = useRef(false);

  const finish = (finalHits: number) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const ratio = Math.min(1, finalHits / targetHits);
    window.setTimeout(() => {
      onComplete(ratio, finalHits);
    }, 320);
  };

  const addHit = (side: 'A' | 'D') => {
    if (finishedRef.current) return;
    setPressedSide(side);
    window.setTimeout(() => setPressedSide(null), 85);

    const next = Math.min(targetHits, hitsRef.current + 1);
    hitsRef.current = next;
    setHits(next);
    soundEngine.playMashHit(next / targetHits);

    if (next >= targetHits) {
      soundEngine.playRouletteStop(true);
      finish(targetHits);
    }
  };

  useEffect(() => {
    const start = performance.now();
    const timer = window.setInterval(() => {
      const elapsed = performance.now() - start;
      const left = Math.max(0, durationMs - elapsed);
      setTimeLeftMs(left);
      if (left <= 0) {
        window.clearInterval(timer);
        finish(hitsRef.current);
      }
    }, 80);

    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
        e.preventDefault();
        addHit('A');
      } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
        e.preventDefault();
        addHit('D');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    const unsub = subscribeArcadeButton((btn) => {
      if (btn === 'BTN_A' || btn === 'LEFT') addHit('A');
      else if (btn === 'BTN_B' || btn === 'RIGHT') addHit('D');
    });
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      unsub();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pct = Math.min(100, (hits / targetHits) * 100);
  const currentBonusPct = Math.round((hits / targetHits) * maxBonusPct);
  const isRevive = variant === 'revive';
  const isMax = hits >= targetHits;

  return (
    <div
      className={`flex flex-col items-center gap-2 p-3 rounded-2xl bg-slate-950/94 border-2 backdrop-blur-md w-full max-w-[380px] shadow-2xl ${
        isRevive
          ? 'border-rose-400 shadow-[0_0_32px_rgba(244,63,94,0.5)]'
          : 'border-amber-400 shadow-[0_0_32px_rgba(250,204,21,0.45)]'
      }`}
    >
      <div className="flex items-center justify-between w-full gap-2">
        <div className="flex items-center gap-1.5 font-black text-xs sm:text-sm text-white truncate">
          {isRevive ? (
            <Flame className="w-4 h-4 text-rose-400 animate-pulse shrink-0" />
          ) : (
            <Sparkles className="w-4 h-4 text-amber-300 animate-pulse shrink-0" />
          )}
          <span className="truncate">{title}</span>
        </div>
        <span className="font-mono text-xs font-black text-amber-300 shrink-0">
          {(timeLeftMs / 1000).toFixed(1)}s
        </span>
      </div>

      {subtitle && <div className="text-[10px] font-bold text-slate-300 w-full text-left -mt-1">{subtitle}</div>}

      {/* 15 次计数能量条 */}
      <div className="relative w-full h-6 rounded-full bg-slate-900 border-2 border-white/25 overflow-hidden">
        <div
          className={`h-full transition-all duration-100 ${
            isMax
              ? 'bg-gradient-to-r from-amber-300 via-rose-500 to-fuchsia-500'
              : isRevive
              ? 'bg-gradient-to-r from-rose-500 via-orange-500 to-amber-300'
              : 'bg-gradient-to-r from-cyan-400 via-amber-400 to-orange-500'
          }`}
          style={{ width: `${pct}%` }}
        />
        <div className="absolute inset-0 flex items-center justify-between px-3 text-[10px] font-black text-white drop-shadow">
          <span>
            已拍 {hits} / {targetHits} 次
          </span>
          <span className="text-amber-200">
            {isMax ? `MAX +${maxBonusPct}%!!` : `当前增伤 +${currentBonusPct}% (最高+${maxBonusPct}%)`}
          </span>
        </div>
      </div>

      {/* 左右 A / D 拍击键 */}
      <div className="grid grid-cols-2 gap-2.5 w-full">
        <button
          type="button"
          onPointerDown={() => addHit('A')}
          className={`arcade-btn py-2.5 rounded-xl font-black text-sm text-white border-2 cursor-pointer flex items-center justify-center gap-1 ${
            pressedSide === 'A' ? 'is-pressed' : ''
          } bg-gradient-to-b from-sky-500 to-blue-700 border-sky-200`}
        >
          <Zap className="w-3.5 h-3.5" />
          左键连打 (A)
        </button>
        <button
          type="button"
          onPointerDown={() => addHit('D')}
          className={`arcade-btn py-2.5 rounded-xl font-black text-sm text-slate-950 border-2 cursor-pointer flex items-center justify-center gap-1 ${
            pressedSide === 'D' ? 'is-pressed' : ''
          } bg-gradient-to-b from-amber-300 to-orange-500 border-yellow-100`}
        >
          <Zap className="w-3.5 h-3.5" />
          右键连打 (D)
        </button>
      </div>
    </div>
  );
};
