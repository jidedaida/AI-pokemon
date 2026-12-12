import React, { useEffect, useRef, useState } from 'react';
import { subscribeArcadeButton } from '../engine/arcadeBus';
import { soundEngine } from '../engine/sound';
import { handlePokemonImgError } from '../utils/imageFallback';

export interface ArcRouletteSlice {
  id: string;
  label: string;
  subLabel?: string;
  bgColor: string;
  textColor?: string;
  borderColor?: string;
  iconUrl?: string;
  isJackpot?: boolean;
}

interface SideArcRouletteProps {
  title: string;
  subtitle?: string;
  slices: ArcRouletteSlice[];
  /** 旋转速度（度/秒），默认 250 */
  speedDegPerSec?: number;
  /** 自动停针毫秒数，防止挂机卡死 */
  autoStopMs?: number;
  onStop: (selectedIndex: number, slice: ArcRouletteSlice) => void;
}

/**
 * 1:1 复刻实拍游艺机【左侧半圆露出弧形大轮盘 + 右中 3 点钟方向发光指针框】
 * - 圆心在屏幕左侧外沿，右侧半圆环优雅铺在画面左侧，完全不遮挡中央宝可梦！
 * - 玩家可点击底部「停下！」按钮、按空格键、或拍击机台下方实体「决定」圆盘刹车停针！
 */
export const SideArcRoulette: React.FC<SideArcRouletteProps> = ({
  title,
  subtitle,
  slices,
  speedDegPerSec = 240,
  autoStopMs = 5500,
  onStop,
}) => {
  const count = slices.length;
  const stepDeg = 360 / count;

  const [angleDeg, setAngleDeg] = useState(0);
  const [stopped, setStopped] = useState(false);
  const [lockedIndex, setLockedIndex] = useState<number | null>(null);

  const angleRef = useRef(0);
  const stoppedRef = useRef(false);
  const lastTickIndexRef = useRef(-1);

  // 计算当前正对右中 3 点钟方向（0deg）的格子索引
  const getPointerIndex = (deg: number) => {
    const normalized = ((-deg % 360) + 360) % 360;
    return Math.round(normalized / stepDeg) % count;
  };

  const triggerStop = () => {
    if (stoppedRef.current) return;
    stoppedRef.current = true;
    setStopped(true);

    // 对齐吸附到最近的格心，视觉利落精准
    const idx = getPointerIndex(angleRef.current);
    const snappedAngle = -idx * stepDeg;
    // 找距离当前 angleRef 最近的同余角度平滑贴靠
    const turns = Math.round((angleRef.current - snappedAngle) / 360);
    const finalAngle = snappedAngle + turns * 360;

    angleRef.current = finalAngle;
    setAngleDeg(finalAngle);
    setLockedIndex(idx);

    const chosen = slices[idx];
    soundEngine.playRouletteStop(Boolean(chosen.isJackpot));

    window.setTimeout(() => {
      onStop(idx, chosen);
    }, 760);
  };

  useEffect(() => {
    let raf = 0;
    let lastTs = performance.now();

    const loop = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;

      if (!stoppedRef.current) {
        angleRef.current += speedDegPerSec * dt;
        setAngleDeg(angleRef.current);

        const curIdx = getPointerIndex(angleRef.current);
        if (curIdx !== lastTickIndexRef.current) {
          lastTickIndexRef.current = curIdx;
          soundEngine.playRouletteTick(Boolean(slices[curIdx]?.isJackpot));
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const autoTimer = window.setTimeout(() => {
      if (!stoppedRef.current) triggerStop();
    }, autoStopMs);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(autoTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyA' || e.code === 'KeyD') {
        e.preventDefault();
        triggerStop();
      }
    };
    window.addEventListener('keydown', onKey);
    const unsub = subscribeArcadeButton((btn) => {
      if (btn === 'BTN_A' || btn === 'BTN_B') triggerStop();
    });
    return () => {
      window.removeEventListener('keydown', onKey);
      unsub();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 轮盘几何尺寸（严格限制在顶部 HUD 下方，绝不遮挡顶栏与右侧宝可梦）
  const WHEEL_SIZE = 228;
  const RING_RADIUS = 84;
  const currentIdx = lockedIndex ?? getPointerIndex(angleDeg);
  const currentSlice = slices[currentIdx];

  return (
    <div className="pointer-events-auto absolute inset-x-0 top-[34px] bottom-0 z-30 overflow-hidden">
      {/* 顶部右侧简洁标题 */}
      <div className="pointer-events-none absolute top-1 right-2 z-30 text-right">
        <div className="inline-block px-2 py-0.5 rounded-full bg-slate-950/90 border border-amber-400/75 text-[10px] font-black tracking-wider text-amber-300 shadow-lg">
          {title}
        </div>
        {subtitle && (
          <div className="mt-0.5 text-[9.5px] font-bold text-white bg-slate-950/60 px-1.5 py-0.5 rounded inline-block">
            {subtitle}
          </div>
        )}
      </div>

      {/* ==================== 屏幕左侧露出半圆弧形巨轮盘 ==================== */}
      <div
        className="absolute top-[46%] -translate-y-1/2"
        style={{
          left: `${-WHEEL_SIZE / 2 + 8}px`,
          width: `${WHEEL_SIZE}px`,
          height: `${WHEEL_SIZE}px`,
        }}
      >
        {/* 旋转主轮盘体（深黑星辉双环轨道 + 彩色圆泡） */}
        <div
          className={`relative w-full h-full rounded-full border-[5px] border-neutral-900 shadow-[0_0_32px_rgba(0,0,0,0.85)] ${
            stopped ? 'transition-transform duration-200 ease-out' : ''
          }`}
          style={{
            transform: `rotate(${angleDeg}deg)`,
            background:
              'radial-gradient(circle, transparent 54%, rgba(9,9,11,0.92) 55%, rgba(24,24,32,0.95) 89%, rgba(251,191,36,0.9) 92%, rgba(9,9,11,0.95) 95%)',
          }}
        >
          {/* 轮盘外圈星星装饰点 */}
          <div className="pointer-events-none absolute inset-[6px] rounded-full border-2 border-dashed border-amber-300/45" />

          {/* 沿圆周排布的彩色圆形格子（外层定位，内层反向旋转保持文字永远水平正立！） */}
          {slices.map((slice, idx) => {
            const thetaDeg = idx * stepDeg;
            const thetaRad = (thetaDeg * Math.PI) / 180;
            const cx = WHEEL_SIZE / 2 + Math.cos(thetaRad) * RING_RADIUS;
            const cy = WHEEL_SIZE / 2 + Math.sin(thetaRad) * RING_RADIUS;
            const isHighlighted = idx === currentIdx;

            return (
              <div
                key={slice.id}
                style={{
                  left: `${cx}px`,
                  top: `${cy}px`,
                  transform: `translate(-50%, -50%) scale(${isHighlighted ? 1.14 : 0.95})`,
                  backgroundColor: slice.bgColor,
                  borderColor: slice.borderColor ?? '#ffffff',
                }}
                className={`absolute w-[42px] h-[42px] rounded-full border-[2.5px] flex items-center justify-center shadow-[0_3px_10px_rgba(0,0,0,0.75)] ${
                  slice.isJackpot ? 'ring-2 ring-amber-300' : ''
                }`}
              >
                <div
                  className="flex flex-col items-center justify-center"
                  style={{ transform: `rotate(${-angleDeg}deg)` }}
                >
                  {slice.iconUrl ? (
                    <img
                      src={slice.iconUrl}
                      alt={slice.label}
                      draggable={false}
                      decoding="async"
                      onError={(e) => handlePokemonImgError(e, 0, 'ball')}
                      className="w-6 h-6 pixel-art object-contain drop-shadow"
                    />
                  ) : (
                    <span
                      style={{ color: slice.textColor ?? '#ffffff' }}
                      className="text-xs font-black leading-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.75)]"
                    >
                      {slice.label}
                    </span>
                  )}
                  {slice.subLabel && (
                    <span className="text-[7px] font-black text-white/95 leading-none mt-0.5 drop-shadow">
                      {slice.subLabel}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* ==================== 实拍同款：正右中 3 点钟方向【发光方框 + 左右双尖指针】 ==================== */}
        <div
          className="pointer-events-none absolute top-1/2 -translate-y-1/2 z-20 flex items-center"
          style={{
            left: `${WHEEL_SIZE / 2 + RING_RADIUS - 27}px`,
          }}
        >
          <span className="w-0 h-0 border-y-[7px] border-y-transparent border-l-[9px] border-l-white drop-shadow-[0_0_6px_rgba(250,204,21,0.95)] -mr-0.5" />
          <div
            className={`w-[52px] h-[52px] rounded-xl border-[3px] transition-all ${
              stopped
                ? 'border-amber-300 bg-amber-300/20 shadow-[0_0_24px_rgba(250,204,21,0.95)] scale-108'
                : 'border-white bg-white/10 shadow-[0_0_16px_rgba(255,255,255,0.85)]'
            }`}
          />
          <span className="w-0 h-0 border-y-[7px] border-y-transparent border-r-[9px] border-r-white drop-shadow-[0_0_6px_rgba(250,204,21,0.95)] -ml-0.5" />
        </div>
      </div>

      {/* 右侧当前瞄准值实时反馈气泡 */}
      {currentSlice && (
        <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 z-20 flex flex-col items-end">
          <div
            className={`px-3 py-1.5 rounded-xl border-2 backdrop-blur-md text-right shadow-xl ${
              stopped
                ? 'bg-amber-400 text-slate-950 border-white scale-105'
                : 'bg-slate-950/82 text-white border-white/30'
            }`}
          >
            <div className="text-[9px] font-black opacity-80">
              {stopped ? '已锁定结果！' : '当前指针'}
            </div>
            <div className="text-base font-black leading-tight">
              {currentSlice.label}
              {currentSlice.subLabel ? ` ${currentSlice.subLabel}` : ''}
            </div>
          </div>
        </div>
      )}

      {/* 底部中央：实拍同款【停下！】大按钮（键盘 A / D / 空格 或拍下方实体「决定」圆盘） */}
      <div className="absolute inset-x-0 bottom-1.5 z-30 flex justify-center">
        <button
          type="button"
          onClick={triggerStop}
          disabled={stopped}
          className="arcade-btn px-6 py-1.5 rounded-xl bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-400 border-2 border-neutral-900 text-neutral-950 font-black text-xs tracking-wider shadow-[0_4px_16px_rgba(250,204,21,0.75)] disabled:opacity-75 cursor-pointer"
        >
          {stopped ? '结果锁定!!' : '停下！（按 A / D 或「决定」圆盘）'}
        </button>
      </div>
    </div>
  );
};
