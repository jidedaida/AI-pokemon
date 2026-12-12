import React, { useMemo } from 'react';
import { TYPE_STYLES } from '../data/typeChart';
import type { PokemonType, SpecialMechanic, TagRarity, TagShellType } from '../types/game';

/** 实拍同款：粗黑外框 + 白色内框 + 属性底色 + 白色符号的圆角方形属性徽章 */
export const SquareTypeBadge: React.FC<{
  type: PokemonType;
  size?: 'xs' | 'sm' | 'md';
}> = ({ type, size = 'sm' }) => {
  const style = TYPE_STYLES[type];
  const outer =
    size === 'xs'
      ? 'w-[18px] h-[18px] rounded-[4px] p-[1.5px]'
      : size === 'md'
      ? 'w-7 h-7 rounded-[7px] p-[2px]'
      : 'w-5 h-5 rounded-[5px] p-[1.5px]';
  const iconDim = size === 'xs' ? 'w-2.5 h-2.5' : size === 'md' ? 'w-4 h-4' : 'w-3 h-3';

  const renderGlyph = () => {
    switch (type) {
      case 'Fire':
        return <path d="M12 2c1.5 3.2 4.5 5 4.5 9.2A5.5 5.5 0 0 1 11 17a4.5 4.5 0 0 1-4.5-4.5c0-2.4 1.3-4.6 3-6.2.1 1.7.9 2.7 1.8 2.9-.4-2.2.2-5 1.7-7.2z" />;
      case 'Water':
        return <path d="M12 2.5C8.5 7.5 6 10.7 6 14a6 6 0 0 0 12 0c0-3.3-2.5-6.5-6-11.5zm-2 12.2a2.5 2.5 0 0 1-1.5-2.3c0-.5.2-1 .4-1.4.2 1.2 1 2 2.1 2.4-.3.6-.6 1-1 1.3z" />;
      case 'Electric':
        return <path d="M13.5 2L5 13h5.5L9.5 22 19 10.5h-5.5L13.5 2z" />;
      case 'Psychic':
        return <path d="M12 5C6.5 5 2.5 9.5 2 12c.5 2.5 4.5 7 10 7s9.5-4.5 10-7c-.5-2.5-4.5-7-10-7zm0 10.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7zm0-5.2a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4z" />;
      case 'Dragon':
        return <path d="M4 17c2-6 5-11 12-13-1 3-1 5 2 7-3 1-5 2-6 4 2 0 4 .5 6 2-5 2-10 2-14 0z" />;
      case 'Flying':
        return <path d="M3 16c4-1 7-4 10-11 2 3 4 5 8 6-4 2-6 4-8 8-2-2-5-3-10-3z" />;
      case 'Fighting':
        return <path d="M7 9a2 2 0 0 1 2-2h6a3 3 0 0 1 3 3v4a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5V9zm2 1v3h2v-3H9zm3 0v3h2v-3h-2z" />;
      case 'Steel':
        return <path d="M12 2l8.5 5v10L12 22l-8.5-5V7L12 2zm0 5.5A4.5 4.5 0 1 0 12 16.5a4.5 4.5 0 0 0 0-9z" />;
      case 'Ghost':
        return <path d="M12 3a7 7 0 0 0-7 7v9l2.5-2 2.2 2 2.3-2 2.3 2 2.2-2L19 19v-9a7 7 0 0 0-7-7zm-2.3 7.5a1.3 1.3 0 1 1 0-2.6 1.3 1.3 0 0 1 0 2.6zm4.6 0a1.3 1.3 0 1 1 0-2.6 1.3 1.3 0 0 1 0 2.6z" />;
      case 'Poison':
        return <path d="M12 4a6 6 0 0 0-6 6c0 2.3 1.3 4.3 3.2 5.3L8.5 19h7l-.7-3.7A6 6 0 0 0 18 10a6 6 0 0 0-6-6zm-2 6a1.4 1.4 0 1 1 0-2.8A1.4 1.4 0 0 1 10 10zm4 0a1.4 1.4 0 1 1 0-2.8A1.4 1.4 0 0 1 14 10z" />;
      case 'Dark':
        return <path d="M15.5 3.5A8.5 8.5 0 1 0 20.5 16a7 7 0 0 1-5-12.5z" />;
      case 'Grass':
        return <path d="M19 4C11 4 5 9 5 17c0 1.2.2 2.2.5 3l3.2-3.2c2.5 1.1 5.6.9 8.1-1.6C20 12 20 7 19 4zm-9.5 11.5c1.5-2.5 3.8-4.5 6.8-6-2.5 2-4.4 4.1-5.6 6.7l-1.2-.7z" />;
      case 'Ice':
        return <path d="M12 2l2.2 5.2L19.5 5l-2.2 5.3L22 12l-4.7 1.7 2.2 5.3-5.3-2.2L12 22l-2.2-5.2L4.5 19l2.2-5.3L2 12l4.7-1.7L4.5 5l5.3 2.2L12 2z" />;
      case 'Ground':
        return <path d="M3 18h18l-3-7-4 3-3-8-4 7-4 5z" />;
      case 'Rock':
        return <path d="M7 5l7-2 6 5-2 9-7 4-7-4-2-7 5-5z" />;
      case 'Bug':
        return <path d="M12 5a4 4 0 0 0-4 4v5a4 4 0 0 0 8 0V9a4 4 0 0 0-4-4zm-6 4H3m3 4H3m18-4h-3m3 4h-3M9 4L7 2m8 2l2-2" stroke="white" strokeWidth="1.6" />;
      case 'Fairy':
        return <path d="M12 2l2.5 6.5L21 11l-6.5 2.5L12 20l-2.5-6.5L3 11l6.5-2.5L12 2z" />;
      default:
        return <circle cx="12" cy="12" r="6" />;
    }
  };

  return (
    <span
      title={style.zh}
      className={`${outer} inline-flex items-center justify-center bg-white border-[2px] border-neutral-900 shadow-[0_1.5px_3px_rgba(0,0,0,0.45)] shrink-0`}
    >
      <span
        style={{ backgroundColor: style.hex }}
        className="w-full h-full rounded-[3px] flex items-center justify-center"
      >
        <svg viewBox="0 0 24 24" className={`${iconDim} fill-white drop-shadow-[0_1px_0_rgba(0,0,0,0.35)]`}>
          {renderGlyph()}
        </svg>
      </span>
    </span>
  );
};

/** 实拍同款：带粗黑描边 + 白色外轮廓 + 金黄渐变的微倾立体星排 */
export const MezaStarRow: React.FC<{
  rarity: TagRarity;
  size?: 'xs' | 'sm' | 'md';
  slanted?: boolean;
}> = ({ rarity, size = 'md', slanted = true }) => {
  const starPx = size === 'xs' ? 12 : size === 'sm' ? 15 : 22;
  const overlap = size === 'xs' ? '-space-x-0.5' : size === 'sm' ? '-space-x-0.5' : '-space-x-1';

  return (
    <div
      className={`inline-flex items-center ${overlap}`}
      style={slanted ? { transform: 'rotate(-8deg)' } : undefined}
    >
      {Array.from({ length: rarity }).map((_, idx) => (
        <svg
          key={idx}
          width={starPx}
          height={starPx}
          viewBox="0 0 28 28"
          className="drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)]"
        >
          <defs>
            <linearGradient id={`mezaStarGrad-${size}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="55%" stopColor="#facc15" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
          </defs>
          {/* 外白边 */}
          <path
            d="M14 2.2l3.4 6.9 7.6 1.1-5.5 5.3 1.3 7.6L14 19.5l-6.8 3.6 1.3-7.6-5.5-5.3 7.6-1.1L14 2.2z"
            fill="#ffffff"
            stroke="#ffffff"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          {/* 粗黑内框 + 金黄填充 */}
          <path
            d="M14 2.2l3.4 6.9 7.6 1.1-5.5 5.3 1.3 7.6L14 19.5l-6.8 3.6 1.3-7.6-5.5-5.3 7.6-1.1L14 2.2z"
            fill={`url(#mezaStarGrad-${size})`}
            stroke="#111827"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
        </svg>
      ))}
    </div>
  );
};

/** 实拍同款贴纸动态波普星芒背景（按星级/盘体区分：2★玫红、3★天青、4★橙金荧光绿、5★炫蓝、6★黑彩、经典紫金） */
export const MezaPopStarburstBg: React.FC<{
  rarity: TagRarity;
  shellType: TagShellType;
}> = ({ rarity, shellType }) => {
  const palette = useMemo(() => {
    if (shellType === 'black') {
      return { base: '#14131c', burst: '#fde047', accent: '#c084fc', ring: '#38bdf8' };
    }
    if (shellType === 'legacy') {
      return { base: '#4a1275', burst: '#f0abfc', accent: '#fde047', ring: '#c084fc' };
    }
    if (shellType === 'star' || rarity === 5) {
      return { base: '#0c4a9e', burst: '#7dd3fc', accent: '#fde047', ring: '#38bdf8' };
    }
    if (rarity === 4) {
      // 实拍 4★ 庞岩怪同款：暖橙底 + 亮黄/荧光绿电光星芒
      return { base: '#e2842c', burst: '#fef08a', accent: '#bef264', ring: '#fde047' };
    }
    if (rarity === 3) {
      return { base: '#0284c7', burst: '#bae6fd', accent: '#38bdf8', ring: '#7dd3fc' };
    }
    // 实拍 2★ 呱呱泡蛙同款：玫红底 + 浅粉锯齿大星星爆炸纹
    return { base: '#d94873', burst: '#f9a8d4', accent: '#be185d', ring: '#fbcfe8' };
  }, [rarity, shellType]);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" style={{ backgroundColor: palette.base }}>
      {/* 波普网点斜纹 */}
      <div className="absolute inset-0 meza-halftone opacity-75" />
      <svg
        viewBox="0 0 220 340"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full"
      >
        {/* 实拍同款锯齿大爆炸星芒 */}
        <polygon
          points="110,48 130,108 192,72 156,134 214,154 152,174 186,232 126,198 110,256 90,198 30,228 66,170 6,148 68,128 36,68 92,106"
          fill={palette.burst}
          fillOpacity={shellType === 'black' ? 0.24 : 0.72}
          stroke={palette.ring}
          strokeWidth="2.5"
          strokeOpacity="0.65"
        />
        {/* 4★/5★/6★ 外圈疾风闪电弧 */}
        {rarity >= 4 && (
          <>
            <path
              d="M28 96 Q60 22 152 38 Q106 46 66 94 Z"
              fill={palette.accent}
              fillOpacity={shellType === 'black' ? 0.42 : 0.85}
            />
            <path
              d="M192 212 Q165 268 78 262 Q132 246 168 196 Z"
              fill={palette.accent}
              fillOpacity={shellType === 'black' ? 0.42 : 0.82}
            />
          </>
        )}
        {/* 角落装饰小星星 */}
        <polygon points="48,46 53,56 64,58 55,66 57,77 48,71 39,77 41,66 32,58 43,56" fill={palette.accent} fillOpacity="0.35" />
        <polygon points="172,104 176,112 185,113 178,119 180,128 172,123 164,128 166,119 159,113 168,112" fill={palette.accent} fillOpacity="0.32" />
      </svg>
    </div>
  );
};

/** 特殊机制小徽章（5★/6★/经典盘右上角点缀） */
export const MechanicMedal: React.FC<{ mechanic: SpecialMechanic; compact?: boolean }> = ({
  mechanic,
  compact = false,
}) => {
  if (!mechanic) return null;
  const size = compact ? 'w-5 h-5 text-[8px]' : 'w-7 h-7 text-[10px]';

  if (mechanic === 'DYNAMAX') {
    return (
      <div
        title="极巨化星盘"
        className={`${size} rounded-full bg-gradient-to-br from-rose-500 via-fuchsia-600 to-purple-900 border-2 border-white flex items-center justify-center font-black text-white shadow-md`}
      >
        极巨
      </div>
    );
  }
  if (mechanic === 'MEGA') {
    return (
      <div
        title="超级进化星盘"
        className={`${size} rounded-full bg-gradient-to-tr from-cyan-400 via-fuchsia-500 to-amber-300 border-2 border-white flex items-center justify-center font-black text-slate-950 shadow-md`}
      >
        M
      </div>
    );
  }
  if (mechanic === 'Z_MOVE') {
    return (
      <div
        title="Z招式星盘"
        className={`${size} rounded-full bg-gradient-to-br from-amber-300 via-yellow-400 to-orange-500 border-2 border-white flex items-center justify-center font-black text-slate-950 shadow-md`}
      >
        Z
      </div>
    );
  }
  return (
    <div
      title="羁绊变身星盘"
      className={`${size} rounded-full bg-gradient-to-br from-sky-400 via-blue-600 to-indigo-800 border-2 border-white flex items-center justify-center font-black text-white shadow-md`}
    >
      绊
    </div>
  );
};

/** 实拍同款背面顶部简洁高对比度 11×11 黑白机台数据码 */
export const MezaRealQrCode: React.FC<{ seed: string; size?: number }> = ({
  seed,
  size = 56,
}) => {
  const matrix = useMemo(() => {
    const N = 11;
    const grid: boolean[][] = Array.from({ length: N }, () => Array(N).fill(false));

    let hash = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const nextBit = () => {
      hash ^= hash << 13;
      hash ^= hash >>> 17;
      hash ^= hash << 5;
      return (hash >>> 0) % 100 < 52;
    };

    // 实拍同款右上大回字定位框（4x4）+ 左上/左下小标
    const drawBlock = (r0: number, c0: number, w: number) => {
      for (let r = 0; r < w; r++) {
        for (let c = 0; c < w; c++) {
          const border = r === 0 || r === w - 1 || c === 0 || c === w - 1;
          const center = w >= 4 && r >= 2 && r <= w - 3 && c >= 2 && c <= w - 3;
          grid[r0 + r][c0 + c] = border || center || (w === 4 && r === 2 && c === 2);
        }
      }
    };

    // 左上、右上、左下标准寻像块
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const isBorder = r === 0 || r === 3 || c === 0 || c === 3;
        grid[r][N - 4 + c] = isBorder;
      }
    }
    grid[1][N - 3] = false;
    grid[2][N - 2] = false;
    grid[1][N - 2] = false;
    grid[2][N - 3] = true;

    drawBlock(0, 0, 3);
    drawBlock(N - 3, 0, 3);

    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const inTR = r < 5 && c >= N - 5;
        const inTL = r < 4 && c < 4;
        const inBL = r >= N - 4 && c < 4;
        if (inTR || inTL || inBL) continue;
        grid[r][c] = nextBit();
      }
    }
    return grid;
  }, [seed]);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 11 11"
      className="pixel-art shrink-0"
    >
      {matrix.map((row, r) =>
        row.map((cell, c) =>
          cell ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#111827" /> : null
        )
      )}
    </svg>
  );
};

/** 实拍背面精灵球装饰暗纹条 */
export const MezaBackPokeballTrack: React.FC = () => (
  <div className="relative h-full w-full rounded-[4px] bg-neutral-800/95 border border-neutral-500/70 overflow-hidden flex items-center justify-around px-1">
    {Array.from({ length: 5 }).map((_, i) => (
      <svg key={i} viewBox="0 0 24 24" className="w-5 h-5 opacity-45 shrink-0">
        <circle cx="12" cy="12" r="9.5" fill="none" stroke="#d4d4d8" strokeWidth="2.2" />
        <line x1="2.5" y1="12" x2="21.5" y2="12" stroke="#d4d4d8" strokeWidth="2.2" />
        <circle cx="12" cy="12" r="3.2" fill="#262626" stroke="#d4d4d8" strokeWidth="2" />
      </svg>
    ))}
  </div>
);
