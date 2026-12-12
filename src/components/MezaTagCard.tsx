import React, { useEffect, useRef, useState } from 'react';
import { Orbit, Play, Pause, RotateCcw, Eye } from 'lucide-react';
import { TYPE_STYLES } from '../data/typeChart';
import { assetUrl } from '../utils/assetUrl';
import type { TagDef } from '../types/game';
import {
  MechanicMedal,
  MezaBackPokeballTrack,
  MezaPopStarburstBg,
  MezaRealQrCode,
  MezaStarRow,
  SquareTypeBadge,
} from './MezaTagGraphics';

interface MezaTagCardProps {
  tag: TagDef;
  mode?: 'compact' | 'showcase' | 'picker';
  serialNo?: string;
  selected?: boolean;
  disabled?: boolean;
  cooldownLabel?: string;
  fainted?: boolean;
  hp?: number;
  maxHp?: number;
  effectivenessHint?: 'super' | 'not_very' | 'neutral';
  onSlideUp?: () => void;
  onClick?: () => void;
  isNew?: boolean;
}

function getShellSpec(tag: TagDef) {
  const { shellType, rarity } = tag;
  if (shellType === 'black') {
    return {
      shellClass: 'meza-shell-black',
      sliceColor: '#151519',
      sliceEdgeColor: '#27272d',
      embossClass: 'meza-emboss-dark',
      foilClass: 'meza-glitter-black',
      backStickerBg: 'linear-gradient(135deg, #27272a 0%, #111114 55%, #27272a 100%)',
      spineLowerBg: '#27272a',
      spineCircleBg: '#f59e0b',
      isDarkShell: true,
      energyColor: '#facc15',
    };
  }
  if (shellType === 'legacy') {
    return {
      shellClass: 'meza-shell-legacy',
      sliceColor: '#581c87',
      sliceEdgeColor: '#7e22ce',
      embossClass: 'meza-emboss-dark',
      foilClass: 'meza-glitter-black',
      backStickerBg: 'linear-gradient(135deg, #7e22ce 0%, #4c1d95 55%, #6b21a8 100%)',
      spineLowerBg: '#f3e8ff',
      spineCircleBg: '#d946ef',
      isDarkShell: true,
      energyColor: '#fde047',
    };
  }
  if (shellType === 'star') {
    return {
      shellClass: 'meza-shell-star',
      sliceColor: '#1d4ed8',
      sliceEdgeColor: '#38bdf8',
      embossClass: 'meza-emboss-dark',
      foilClass: 'holo-gradient-5',
      backStickerBg: 'linear-gradient(135deg, #2563eb 0%, #1e40af 55%, #0284c7 100%)',
      spineLowerBg: '#e0f2fe',
      spineCircleBg: '#f97316',
      isDarkShell: true,
      energyColor: '#f43f5e',
    };
  }
  // 2~4★ 经典乳白胶囊星盘（严格对齐实拍：乳白侧壁 + 橙圆编号 + 黑V书脊 + 底部白贴纸）
  const backStickerBg =
    rarity === 4
      ? 'linear-gradient(135deg, #c9ad58 0%, #b3923e 55%, #ccb262 100%)'
      : rarity === 3
      ? 'linear-gradient(135deg, #38bdf8 0%, #0284c7 55%, #0ea5e9 100%)'
      : 'linear-gradient(135deg, #d85a7f 0%, #c84b70 55%, #dc6388 100%)';

  return {
    shellClass: 'meza-shell-white',
    sliceColor: '#e5e9ef',
    sliceEdgeColor: '#f8fafc',
    embossClass: 'meza-emboss-light',
    foilClass: '',
    backStickerBg,
    spineLowerBg: '#ffffff',
    spineCircleBg: '#f5821f',
    isDarkShell: false,
    energyColor: '#e11d48',
  };
}

/** 卡片图片多级容错回退，彻底杜绝任何环境下卡面破图或空白 */
function handleCardImgError(e: React.SyntheticEvent<HTMLImageElement>, speciesId: number) {
  const img = e.currentTarget;
  const step = Number(img.dataset.fbStep || '0');
  if (step === 0) {
    img.dataset.fbStep = '1';
    img.src = assetUrl(`/assets/artwork/${speciesId}.png`);
  } else if (step === 1) {
    img.dataset.fbStep = '2';
    img.src = `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/official-artwork/${speciesId}.png`;
  }
}

/** 提取实拍侧边橙色圆形编号（如 1-1-007 SC -> 07, LEG-001 -> 01） */
function extractSpineNumber(arcadeCode: string): string {
  const m = arcadeCode.match(/(\d+)\s*(?:SC)?$/i);
  if (!m) return '01';
  const num = parseInt(m[1], 10);
  return num < 10 ? `0${num}` : String(num);
}

// 3D 实心胶囊展示台的精确物理尺寸（px）
const CARD_W = 240;
const CARD_H = 412;
const CARD_D = 28; // 实拍厚实注塑塑料厚度
const HALF_D = CARD_D / 2;
const SPINE_TOP = 112;
const SPINE_H = 188;
// 13 层内部实心塑料切片，构造任意 360° 视角下无破面、密闭饱满的胶囊圆弧厚度
const SOLID_SLICE_ZS = [-12, -10, -8, -6, -4, -2, 0, 2, 4, 6, 8, 10, 12];

type PresetView = 'front' | 'spine' | 'back' | 'landscape';

export const MezaTagCard: React.FC<MezaTagCardProps> = ({
  tag,
  mode = 'compact',
  serialNo,
  selected = false,
  disabled = false,
  cooldownLabel,
  fainted = false,
  hp,
  maxHp,
  effectivenessHint = 'neutral',
  onSlideUp,
  onClick,
  isNew = false,
}) => {
  const spec = getShellSpec(tag);
  const moveStyle = TYPE_STYLES[tag.move.type];
  const spineNo = extractSpineNumber(tag.arcadeCode);

  // ==================== SHOWCASE：360° 自由旋转物理状态 ====================
  const [rot, setRot] = useState({ x: 6, y: -18, z: 0 });
  const [autoSpin, setAutoSpin] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [activePreset, setActivePreset] = useState<PresetView | null>('front');

  const rotRef = useRef(rot);
  rotRef.current = rot;
  const draggingRef = useRef(false);
  const lastPtrRef = useRef({ x: 0, y: 0 });
  const velRef = useRef({ vx: 0, vy: 0 });
  const autoSpinRef = useRef(autoSpin);
  autoSpinRef.current = autoSpin;

  // 惯性滑行 + 自动 360° 展台旋转动画循环
  useEffect(() => {
    if (mode !== 'showcase') return;
    let raf = 0;
    const tick = () => {
      if (!draggingRef.current) {
        if (autoSpinRef.current) {
          setRot((prev) => ({ ...prev, y: prev.y + 0.65 }));
        } else if (Math.abs(velRef.current.vx) > 0.04 || Math.abs(velRef.current.vy) > 0.04) {
          const { vx, vy } = velRef.current;
          velRef.current = { vx: vx * 0.93, vy: vy * 0.93 };
          setRot((prev) => ({
            ...prev,
            x: prev.x + vx,
            y: prev.y + vy,
          }));
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [mode]);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode !== 'showcase') return;
    e.stopPropagation();
    draggingRef.current = true;
    setIsDragging(true);
    setAutoSpin(false);
    setActivePreset(null);
    velRef.current = { vx: 0, vy: 0 };
    lastPtrRef.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode !== 'showcase' || !draggingRef.current) return;
    e.stopPropagation();
    const dx = e.clientX - lastPtrRef.current.x;
    const dy = e.clientY - lastPtrRef.current.y;
    lastPtrRef.current = { x: e.clientX, y: e.clientY };

    const dRotY = dx * 0.72;
    const dRotX = -dy * 0.65;
    velRef.current = { vx: dRotX * 0.65, vy: dRotY * 0.65 };

    setRot((prev) => ({
      ...prev,
      x: prev.x + dRotX,
      y: prev.y + dRotY,
    }));
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode !== 'showcase' || !draggingRef.current) return;
    e.stopPropagation();
    draggingRef.current = false;
    setIsDragging(false);
  };

  const jumpToPreset = (preset: PresetView) => {
    setAutoSpin(false);
    velRef.current = { vx: 0, vy: 0 };
    setActivePreset(preset);
    if (preset === 'front') setRot({ x: 4, y: -12, z: 0 });
    else if (preset === 'spine') setRot({ x: 0, y: -88, z: 0 }); // 右侧书脊正对镜头！
    else if (preset === 'back') setRot({ x: 0, y: 180, z: 0 });
    else if (preset === 'landscape') setRot({ x: 0, y: 180, z: -90 });
  };

  // Compact 对战滑盘手势追踪
  const touchStartY = useRef<number | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);

  const handleTouchStartCompact = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode !== 'compact' || disabled || fainted) return;
    touchStartY.current = e.clientY;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handleTouchMoveCompact = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode !== 'compact' || touchStartY.current === null || disabled || fainted) return;
    const dy = e.clientY - touchStartY.current;
    if (dy < 0) setDragOffsetY(Math.max(-48, dy));
  };

  const handleTouchEndCompact = () => {
    if (mode !== 'compact' || touchStartY.current === null) return;
    const pushed = dragOffsetY <= -22;
    touchStartY.current = null;
    setDragOffsetY(0);
    if (pushed && onSlideUp && !disabled && !fainted) {
      onSlideUp();
    }
  };

  // ==================== SHOWCASE：360° 自由旋转 1:1 实心厚塑料胶囊星盘 ====================
  if (mode === 'showcase') {
    const isPhysical = tag.move.category === 'Physical';
    // 根据实时旋转角计算镜面反光坐标
    const sheenX = 50 + Math.sin((rot.y * Math.PI) / 180) * 45;
    const sheenY = 50 - Math.sin((rot.x * Math.PI) / 180) * 45;

    return (
      <div className="flex flex-col items-center select-none">
        {/* 360° 自由拖拽交互舞台 */}
        <div
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onPointerCancel={handleStagePointerUp}
          className={`perspective-1000 relative flex items-center justify-center touch-none ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          style={{
            width: activePreset === 'landscape' ? '440px' : '320px',
            maxWidth: '92vw',
            height: '440px',
          }}
        >
          {/* 3D 实体星盘根容器 */}
          <div
            className={`relative preserve-3d ${
              isDragging || autoSpin ? '' : 'transition-transform duration-500 ease-out'
            }`}
            style={{
              width: `${CARD_W}px`,
              height: `${CARD_H}px`,
              transform: `rotateZ(${rot.z}deg) rotateX(${rot.x}deg) rotateY(${rot.y}deg)`,
            }}
          >
            {/* 1. 内部实心塑料厚度切片（13 层密闭排布，构造真实 28px 胶囊注塑厚度） */}
            {SOLID_SLICE_ZS.map((zVal, idx) => {
              const isEdge = idx === 0 || idx === SOLID_SLICE_ZS.length - 1;
              return (
                <div
                  key={zVal}
                  className="pointer-events-none absolute inset-0 rounded-full"
                  style={{
                    backgroundColor: isEdge ? spec.sliceEdgeColor : spec.sliceColor,
                    border: spec.isDarkShell ? '1px solid rgba(255,255,255,0.06)' : '1px solid rgba(148,163,184,0.22)',
                    transform: `translateZ(${zVal}px)`,
                  }}
                />
              );
            })}

            {/* 2. 左侧直壁光滑塑料侧边（x = -CARD_W/2, 朝 -X） */}
            <div
              className="pointer-events-none absolute left-1/2"
              style={{
                top: `${SPINE_TOP}px`,
                width: `${CARD_D}px`,
                height: `${SPINE_H}px`,
                marginLeft: `${-HALF_D}px`,
                background: spec.isDarkShell
                  ? `linear-gradient(90deg, ${spec.sliceEdgeColor}, ${spec.sliceColor}, ${spec.sliceEdgeColor})`
                  : 'linear-gradient(90deg, #f8fafc, #e2e8f0, #f8fafc)',
                transform: `translateX(${-CARD_W / 2 - 0.3}px) rotateY(-90deg)`,
              }}
            />

            {/* 3. ★ 右侧直壁：1:1 复刻用户实拍「侧边索引书脊」 ★（x = +CARD_W/2, 朝 +X） */}
            <div
              className="pointer-events-none absolute left-1/2 overflow-hidden flex flex-col justify-between"
              style={{
                top: `${SPINE_TOP}px`,
                width: `${CARD_D}px`,
                height: `${SPINE_H}px`,
                marginLeft: `${-HALF_D}px`,
                backgroundColor: spec.spineLowerBg,
                borderTop: '1.5px solid rgba(0,0,0,0.35)',
                borderBottom: '1.5px solid rgba(0,0,0,0.35)',
                boxShadow: 'inset 0 0 4px rgba(0,0,0,0.28)',
                transform: `translateX(${CARD_W / 2 + 0.4}px) rotateY(90deg)`,
              }}
            >
              {/* 上半经典纯黑书脊条（底部带实拍同款向下 V 型尖角！） */}
              <div
                className="relative w-full flex flex-col items-center pt-2 pb-5 bg-neutral-950"
                style={{
                  height: '77%',
                  clipPath: 'polygon(0 0, 100% 0, 100% 88%, 50% 100%, 0 88%)',
                }}
              >
                {/* 顶部橙色圆形编号徽章（如 35 / 60 / 07） */}
                <div
                  style={{ backgroundColor: spec.spineCircleBg }}
                  className="w-[21px] h-[21px] rounded-full flex items-center justify-center text-[11px] font-black text-white leading-none shadow-sm shrink-0"
                >
                  {spineNo}
                </div>

                {/* 竖排粗白体宝可梦名称（完全还原实拍书脊排布！） */}
                <div
                  className="mt-2 flex-1 flex items-start justify-center text-white font-black tracking-[0.06em] leading-none"
                  style={{
                    writingMode: 'vertical-rl',
                    textOrientation: 'upright',
                    fontSize: tag.name.length > 4 ? '12px' : '15px',
                  }}
                >
                  {tag.name.replace(/【|】/g, '')}
                </div>
              </div>

              {/* V 尖角下方的留白区（实拍书脊下段纯白贴纸） */}
              <div className="flex-1 w-full" />
            </div>

            {/* 4. ========== 正面：实拍 1:1 胶囊跑道形正面（translateZ +14.2px） ========== */}
            <div
              className={`absolute inset-0 rounded-full backface-hidden overflow-hidden ${spec.shellClass}`}
              style={{
                boxShadow: 'inset 0 2px 4px rgba(255,255,255,0.6), inset 0 -2px 4px rgba(0,0,0,0.2)',
                transform: `translateZ(${HALF_D + 0.2}px)`,
              }}
            >
              {/* 内部粗黑边贴纸轮廓 */}
              <div className="absolute top-[5.2%] bottom-[9.2%] left-[7.2%] right-[6.2%] rounded-t-[999px] rounded-b-[46px] bg-neutral-950 p-[4.5px] shadow-inner overflow-visible">
                {/* 右侧塑料包边延伸黑条（与 3D 书脊严丝合缝衔接！） */}
                <div
                  className="pointer-events-none absolute -right-[17px] w-[19px] bg-neutral-950 z-10"
                  style={{ top: '90px', height: '148px' }}
                />

                {/* 贴纸画面容器 */}
                <div className="relative w-full h-full rounded-t-[999px] rounded-b-[42px] overflow-hidden flex flex-col justify-between">
                  {tag.illustration ? (
                    <>
                      {/* 明星宝可梦专属全幅手绘插画卡面 */}
                      <img
                        src={tag.illustration}
                        alt={tag.name}
                        draggable={false}
                        decoding="async"
                        onError={(e) => handleCardImgError(e, tag.speciesId)}
                        className="pointer-events-none absolute inset-x-0 top-0 h-[76%] w-full object-cover object-center"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/15 via-transparent 55% to-neutral-950/90" />
                    </>
                  ) : (
                    <MezaPopStarburstBg rarity={tag.rarity} shellType={tag.shellType} />
                  )}

                  {spec.foilClass && (
                    <div
                      className={`pointer-events-none absolute inset-0 mix-blend-screen ${
                        tag.illustration ? 'opacity-45' : 'opacity-75'
                      } ${spec.foilClass}`}
                    />
                  )}

                  {/* 随 360° 角度实时移动的塑料镜面高光 */}
                  <div
                    className="pointer-events-none absolute inset-0 opacity-45"
                    style={{
                      background: `radial-gradient(circle at ${sheenX}% ${sheenY}%, rgba(255,255,255,0.78), transparent 55%)`,
                    }}
                  />

                  {tag.isOfficialSuperstar && tag.officialSeriesVol && (
                    <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-neutral-950 via-amber-950 to-neutral-950 border border-amber-300/90 shadow-[0_2px_8px_rgba(251,191,36,0.55)] flex items-center gap-1 whitespace-nowrap">
                      <span className="text-[8.5px] font-black tracking-wider text-amber-300">
                        ★ 星光第{tag.officialSeriesVol}弹
                      </span>
                    </div>
                  )}

                  {tag.mechanic && (
                    <div className="absolute top-8 right-3.5 z-20 flex flex-col items-end gap-0.5">
                      <MechanicMedal mechanic={tag.mechanic} />
                      {tag.mechanicLabel && (
                        <span className="px-1.5 py-0.5 rounded bg-neutral-950/90 border border-amber-300/70 text-[8px] font-black text-amber-200 whitespace-nowrap shadow">
                          {tag.mechanicLabel}
                        </span>
                      )}
                    </div>
                  )}

                  {isNew && (
                    <div className="absolute top-6 left-4 z-20 px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black shadow-lg animate-bounce">
                      NEW!
                    </div>
                  )}

                  {/* 普通星盘：中央带白边立绘；插画明星卡面：留出通透视野展示完整插画 */}
                  <div className="relative z-10 flex-1 flex items-center justify-center pt-5 pb-1 px-2">
                    {!tag.illustration && (
                      <img
                        src={tag.artwork}
                        alt={tag.name}
                        draggable={false}
                        decoding="async"
                        onError={(e) => handleCardImgError(e, tag.speciesId)}
                        className="w-42 h-42 object-contain meza-sticker-outline scale-105"
                      />
                    )}
                  </div>

                  {/* 下半部实拍 1:1 闪电斜切铭牌 + 宝可能量区 */}
                  <div className="relative z-20 h-[110px] shrink-0">
                    <div className="absolute inset-x-0 bottom-0 h-[34px] bg-gradient-to-r from-rose-700/90 via-rose-600/85 to-rose-700/90" />

                    <div
                      className="absolute right-0 bottom-4 w-[52%] h-[72px] bg-neutral-950"
                      style={{ clipPath: 'polygon(12% 16%, 100% 0%, 100% 78%, 0% 100%)' }}
                    />

                    <div
                      className="absolute left-0 bottom-5 w-[64%] h-[56px] bg-white shadow-md"
                      style={{ clipPath: 'polygon(0% 24%, 100% 0%, 92% 76%, 0% 100%)' }}
                    />

                    <div className="absolute left-2 top-[11px] z-30">
                      <MezaStarRow rarity={tag.rarity} size="md" slanted />
                    </div>

                    <div
                      className="absolute left-3 top-[42px] z-30 max-w-[54%] text-base font-black text-neutral-950 tracking-tight truncate"
                      style={{ transform: 'rotate(-8deg)' }}
                    >
                      {tag.name}
                    </div>

                    <div className="absolute left-[46%] -translate-x-1/2 bottom-[13px] z-30 flex items-center gap-1">
                      {tag.types.map((t) => (
                        <SquareTypeBadge key={t} type={t} size="md" />
                      ))}
                    </div>

                    <div
                      className="absolute right-2.5 top-[15px] z-30 flex flex-col items-end"
                      style={{ transform: 'rotate(-7deg)' }}
                    >
                      <span className="px-2 py-[1px] bg-yellow-300 text-neutral-950 text-[10px] font-black tracking-wider leading-tight shadow-sm">
                        宝可能量
                      </span>
                      <span
                        style={{ color: spec.energyColor }}
                        className="meza-energy-num text-[32px] font-black italic leading-none tracking-tighter mt-0.5"
                      >
                        {tag.energy}
                      </span>
                    </div>

                    <div className="absolute right-3.5 bottom-[3px] z-30 text-[9.5px] font-mono font-black text-neutral-950/90">
                      {tag.arcadeCode}
                    </div>
                  </div>
                </div>
              </div>

              {/* 右侧上下塑料凸耳 */}
              <div
                className="pointer-events-none absolute top-0 right-0 w-[18px] rounded-tr-full"
                style={{ height: `${SPINE_TOP}px`, backgroundColor: spec.sliceEdgeColor }}
              />
              <div
                className="pointer-events-none absolute bottom-0 right-0 w-[18px] rounded-br-full"
                style={{ height: `${CARD_H - SPINE_TOP - SPINE_H}px`, backgroundColor: spec.sliceEdgeColor }}
              />

              {/* 底部塑料半圆凹印浮雕 Pokémon 字样 */}
              <div
                className={`pointer-events-none absolute inset-x-0 bottom-[10px] text-center text-sm font-black tracking-[0.14em] ${spec.embossClass}`}
              >
                Pokémon
              </div>
            </div>

            {/* 5. ========== 背面：1:1 实拍胶囊跑道形背面（translateZ -14.2px rotateY 180deg） ========== */}
            <div
              className={`absolute inset-0 rounded-full backface-hidden overflow-hidden ${spec.shellClass}`}
              style={{
                boxShadow: 'inset 0 2px 4px rgba(255,255,255,0.5), inset 0 -2px 4px rgba(0,0,0,0.2)',
                transform: `rotateY(180deg) translateZ(${HALF_D + 0.2}px)`,
              }}
            >
              <div className="absolute top-[5.2%] bottom-[6.2%] left-[6.2%] right-[7.2%] rounded-full overflow-hidden flex flex-col bg-white shadow-inner">
                {/* 顶部白底半圆弧：简洁黑白 QR 码 + 左侧竖排声明 */}
                <div className="relative h-[27%] bg-white flex items-center justify-center gap-2 pt-3 pb-1 px-4 shrink-0 border-b border-neutral-200">
                  <div
                    className="text-[6.5px] leading-[1.25] text-neutral-600 font-semibold select-none flex flex-col gap-0.5"
                    style={{ writingMode: 'vertical-rl' }}
                  >
                    <span>©Pokémon</span>
                    <span>{tag.isOfficialSuperstar ? `星光第${tag.officialSeriesVol}弹` : 'ARCADE H5'}</span>
                    <span>{tag.isOfficialSuperstar ? 'SUPERSTAR 6★' : 'FAN-MADE'}</span>
                  </div>
                  <MezaRealQrCode seed={`${tag.tagId}-${serialNo ?? tag.arcadeCode}`} size={54} />
                </div>

                {/* 背面主贴纸区 */}
                <div
                  className="relative flex-1 w-full overflow-hidden"
                  style={{ background: spec.backStickerBg }}
                >
                  <div
                    className="absolute left-1/2 flex flex-col justify-between p-1.5"
                    style={{
                      top: '45%',
                      width: '234px',
                      height: '188px',
                      transform: 'translate(-50%, -50%) rotate(90deg)',
                    }}
                  >
                    <div className="flex items-center justify-between px-1.5">
                      <div className="flex items-center gap-1">
                        <MezaStarRow rarity={tag.rarity} size="sm" slanted={false} />
                        <span className="text-[8.5px] font-mono font-black text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]">
                          {tag.arcadeCode}
                        </span>
                      </div>
                      <span className="text-sm font-black text-white drop-shadow-[0_1.5px_2px_rgba(0,0,0,0.95)] tracking-wide pr-1">
                        {tag.name}
                      </span>
                    </div>

                    <div className="flex-1 mt-1 rounded-lg bg-neutral-950/92 p-1.5 flex items-stretch gap-2 border border-black/80">
                      <div className="flex-[1.1] flex flex-col justify-between gap-1.5 relative pr-2">
                        <div
                          className="flex-1 rounded-md p-[2px] border border-white/60 flex items-center"
                          style={{ backgroundColor: `${moveStyle.hex}44` }}
                        >
                          <div className="w-full h-full rounded-[4px] bg-white/85 border border-neutral-800/70 px-1.5 flex items-center justify-between">
                            <span className="text-xs font-black text-neutral-900 truncate">
                              {tag.move.name}
                            </span>
                            <SquareTypeBadge type={tag.move.type} size="sm" />
                          </div>
                        </div>

                        <div className="h-[32px]">
                          <MezaBackPokeballTrack />
                        </div>

                        <svg
                          viewBox="0 0 24 100"
                          className="pointer-events-none absolute right-[-6px] top-0 h-full w-4 overflow-visible"
                        >
                          <path
                            d={isPhysical ? 'M 0 26 L 10 26 L 10 42 L 22 42' : 'M 0 26 L 10 26 L 10 66 L 22 66'}
                            fill="none"
                            stroke={isPhysical ? '#f43f5e' : '#60a5fa'}
                            strokeWidth="2.4"
                            strokeLinecap="round"
                          />
                          <circle
                            cx="22"
                            cy={isPhysical ? 42 : 66}
                            r="3.2"
                            fill={isPhysical ? '#f43f5e' : '#60a5fa'}
                          />
                        </svg>
                      </div>

                      <div className="flex-1 flex flex-col justify-between gap-1">
                        <div className="flex-1 rounded-[4px] bg-gradient-to-r from-lime-600 via-lime-400 to-yellow-300 px-1.5 flex items-center justify-between border border-lime-200/60">
                          <span className="text-[9.5px] font-black text-neutral-950">体力</span>
                          <span className="meza-stat-num text-base font-black text-white font-mono leading-none">
                            {tag.hp}
                          </span>
                        </div>

                        <div className="flex-1 rounded-[4px] bg-gradient-to-r from-rose-700 via-rose-500 to-pink-500 px-1 grid grid-cols-2 items-center border border-rose-300/60">
                          <div className="flex items-center justify-between pr-1 border-r border-black/30">
                            <span className="text-[8.5px] font-black text-white/95">攻击</span>
                            <span className="meza-stat-num text-xs font-black text-white font-mono leading-none">
                              {tag.atk}
                            </span>
                          </div>
                          <div className="flex items-center justify-between pl-1">
                            <span className="text-[8.5px] font-black text-white/95">防御</span>
                            <span className="meza-stat-num text-xs font-black text-white font-mono leading-none">
                              {tag.def}
                            </span>
                          </div>
                        </div>

                        <div className="flex-1 rounded-[4px] bg-gradient-to-r from-blue-800 via-blue-600 to-sky-500 px-1 grid grid-cols-2 items-center border border-sky-300/60">
                          <div className="flex items-center justify-between pr-1 border-r border-black/30">
                            <span className="text-[8.5px] font-black text-white/95">特攻</span>
                            <span className="meza-stat-num text-xs font-black text-white font-mono leading-none">
                              {tag.spAtk}
                            </span>
                          </div>
                          <div className="flex items-center justify-between pl-1">
                            <span className="text-[8.5px] font-black text-white/95">特防</span>
                            <span className="meza-stat-num text-xs font-black text-white font-mono leading-none">
                              {tag.spDef}
                            </span>
                          </div>
                        </div>

                        <div className="flex-1 rounded-[4px] bg-gradient-to-r from-teal-700 via-emerald-500 to-teal-400 px-1.5 flex items-center justify-between border border-emerald-200/60">
                          <span className="text-[9.5px] font-black text-neutral-950">速度</span>
                          <span className="meza-stat-num text-base font-black text-white font-mono leading-none">
                            {tag.spd}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 背面左侧贴纸包边延伸色带 */}
              <div
                className="pointer-events-none absolute left-0 w-[16px]"
                style={{ top: `${SPINE_TOP}px`, height: `${SPINE_H}px`, background: spec.backStickerBg }}
              />
            </div>
          </div>
        </div>

        {/* 360° 自由旋转提示 & 快捷视角控制条 */}
        <div className="flex items-center gap-1.5 text-[11px] text-cyan-300/90 font-bold mb-2">
          <Orbit className="w-3.5 h-3.5" />
          <span>按住任意方向 360° 自由旋转星盘（带实体塑料厚度与侧边书脊）</span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {[
            { id: 'front' as const, label: '正面' },
            { id: 'spine' as const, label: '侧边书脊' },
            { id: 'back' as const, label: '背面 QR' },
            { id: 'landscape' as const, label: '横持 90°' },
          ].map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                jumpToPreset(btn.id);
              }}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full border text-xs font-bold cursor-pointer transition-colors ${
                activePreset === btn.id
                  ? 'bg-amber-400 text-slate-950 border-yellow-200 shadow'
                  : 'bg-slate-800/90 hover:bg-slate-700 text-slate-100 border-white/15'
              }`}
            >
              {btn.id === 'landscape' ? <RotateCcw className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
              {btn.label}
            </button>
          ))}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setActivePreset(null);
              setAutoSpin((v) => !v);
            }}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full border text-xs font-bold cursor-pointer transition-colors ${
              autoSpin
                ? 'bg-cyan-400 text-slate-950 border-cyan-100 shadow'
                : 'bg-slate-800/90 hover:bg-slate-700 text-cyan-300 border-cyan-400/40'
            }`}
          >
            {autoSpin ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            {autoSpin ? '暂停旋转' : '360° 自转'}
          </button>
        </div>
      </div>
    );
  }

  // ==================== COMPACT / PICKER：实拍 1:1 迷你胶囊实体星盘 ====================
  const hpPct = hp !== undefined && maxHp ? Math.max(0, Math.min(100, (hp / maxHp) * 100)) : 100;

  return (
    <div
      role="button"
      tabIndex={disabled || fainted ? -1 : 0}
      onPointerDown={handleTouchStartCompact}
      onPointerMove={handleTouchMoveCompact}
      onPointerUp={handleTouchEndCompact}
      onPointerCancel={handleTouchEndCompact}
      onClick={() => {
        if (!disabled && !fainted && onClick) onClick();
      }}
      style={{
        transform: `translateY(${dragOffsetY}px) ${selected ? 'translateY(-8px) scale(1.04)' : ''}`,
      }}
      className={`relative rounded-full overflow-hidden transition-all duration-150 select-none mx-auto ${spec.shellClass} ${
        mode === 'compact'
          ? 'w-[82px] sm:w-[90px] h-[126px] sm:h-[138px]'
          : 'w-full max-w-[126px] h-[196px]'
      } ${
        selected ? 'ring-3 ring-cyan-300 shadow-[0_0_24px_rgba(34,211,238,0.8)]' : ''
      } ${
        fainted
          ? 'opacity-40 grayscale cursor-not-allowed'
          : disabled
          ? 'opacity-70 cursor-default'
          : 'cursor-pointer hover:-translate-y-1'
      }`}
    >
      <div className="absolute top-[5%] bottom-[9.5%] left-[7.5%] right-[6.5%] rounded-t-[999px] rounded-b-[28px] bg-neutral-950 p-[2.5px] overflow-hidden">
        <div className="relative w-full h-full rounded-t-[999px] rounded-b-[26px] overflow-hidden flex flex-col justify-between">
          {tag.illustration ? (
            <>
              <img
                src={tag.illustration}
                alt={tag.name}
                draggable={false}
                decoding="async"
                onError={(e) => handleCardImgError(e, tag.speciesId)}
                className="pointer-events-none absolute inset-x-0 top-0 h-[76%] w-full object-cover object-center"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/15 via-transparent 58% to-neutral-950/90" />
            </>
          ) : (
            <MezaPopStarburstBg rarity={tag.rarity} shellType={tag.shellType} />
          )}

          {spec.foilClass && (
            <div
              className={`pointer-events-none absolute inset-0 mix-blend-screen ${
                tag.illustration ? 'opacity-40' : 'opacity-65'
              } ${spec.foilClass}`}
            />
          )}

          {tag.isOfficialSuperstar && tag.officialSeriesVol && (
            <div className="absolute top-1 left-1/2 -translate-x-1/2 z-20 px-1.5 py-[1px] rounded-full bg-neutral-950/90 border border-amber-300/80 text-[6.5px] font-black text-amber-300 whitespace-nowrap shadow">
              星光第{tag.officialSeriesVol}弹
            </div>
          )}

          {tag.mechanic && (
            <div className="absolute top-3.5 right-2 z-20">
              <MechanicMedal mechanic={tag.mechanic} compact />
            </div>
          )}

          {mode === 'compact' && !fainted && !cooldownLabel && effectivenessHint !== 'neutral' && (
            <div
              className={`absolute top-2.5 left-2 z-20 px-1 py-[1px] rounded text-[7.5px] font-black shadow ${
                effectivenessHint === 'super'
                  ? 'bg-emerald-400 text-slate-950'
                  : 'bg-slate-900/90 text-slate-200'
              }`}
            >
              {effectivenessHint === 'super' ? '↑克制' : '↓微弱'}
            </div>
          )}

          {mode === 'compact' && cooldownLabel && !fainted && (
            <div className="absolute inset-0 z-30 bg-slate-950/60 flex items-center justify-center p-1">
              <span className="px-1.5 py-0.5 rounded bg-slate-900/95 border border-amber-400/70 text-[8.5px] font-black text-amber-200 text-center leading-tight shadow">
                {cooldownLabel}
              </span>
            </div>
          )}

          <div className="relative z-10 flex-1 min-h-0 flex items-center justify-center pt-1.5 px-1">
            {!tag.illustration && (
              <img
                src={tag.artwork}
                alt={tag.name}
                draggable={false}
                decoding="async"
                onError={(e) => handleCardImgError(e, tag.speciesId)}
                className={`${
                  mode === 'compact' ? 'max-h-[46px] sm:max-h-[54px]' : 'max-h-[82px]'
                } w-auto object-contain meza-sticker-outline-sm`}
              />
            )}
          </div>

          <div className="relative z-20 h-[48px] sm:h-[52px] shrink-0">
            <div className="absolute inset-x-0 bottom-0 h-[16px] bg-rose-700/90" />

            <div
              className="absolute right-0 bottom-2 w-[54%] h-[38px] bg-neutral-950"
              style={{ clipPath: 'polygon(14% 18%, 100% 0%, 100% 78%, 0% 100%)' }}
            />

            <div
              className="absolute left-0 bottom-2.5 w-[65%] h-[32px] bg-white"
              style={{ clipPath: 'polygon(0% 24%, 100% 0%, 92% 76%, 0% 100%)' }}
            />

            <div className="absolute left-1 top-[3px] z-30">
              <MezaStarRow rarity={tag.rarity} size="xs" slanted />
            </div>

            <div
              className={`absolute left-1.5 top-[20px] z-30 max-w-[60%] font-black text-neutral-950 truncate leading-none ${
                tag.name.length > 4 ? 'text-[8.5px] sm:text-[9px]' : 'text-[10px] sm:text-[11px]'
              }`}
              style={{ transform: 'rotate(-7deg)' }}
            >
              {tag.name}
            </div>

            <div className="absolute left-[46%] -translate-x-1/2 bottom-[5px] z-30">
              <SquareTypeBadge type={tag.types[0]} size="xs" />
            </div>

            <div
              className="absolute right-1.5 top-[6px] z-30 flex flex-col items-end"
              style={{ transform: 'rotate(-7deg)' }}
            >
              <span className="px-1 bg-yellow-300 text-neutral-950 text-[6px] font-black leading-tight">
                宝可能量
              </span>
              <span
                style={{ color: spec.energyColor }}
                className="meza-energy-num-sm text-base sm:text-lg font-black italic leading-none tracking-tighter"
              >
                {tag.energy}
              </span>
            </div>

            {hp !== undefined && maxHp !== undefined && (
              <div className="absolute inset-x-2 bottom-[1px] z-30 h-1.5 bg-slate-900/90 rounded-full overflow-hidden border border-white/25">
                <div
                  className={`h-full transition-all duration-300 ${
                    hpPct > 50 ? 'bg-emerald-400' : hpPct > 22 ? 'bg-amber-400' : 'bg-rose-500'
                  }`}
                  style={{ width: `${hpPct}%` }}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      <div
        className={`pointer-events-none absolute inset-x-0 bottom-[3px] text-center text-[8px] font-black tracking-[0.12em] ${spec.embossClass}`}
      >
        Pokémon
      </div>
    </div>
  );
};
