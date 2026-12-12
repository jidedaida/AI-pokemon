import React, { useMemo } from 'react';
import { SideArcRoulette, type ArcRouletteSlice } from './SideArcRoulette';

interface DefenseRouletteProps {
  enemyName: string;
  moveName: string;
  onResult: (guardRatio: number) => void;
}

const GUARD_RING: { label: string; sub: string; ratio: number; bg: string; jackpot?: boolean }[] = [
  { label: '0%', sub: '受击', ratio: 0.0, bg: '#64748b' },
  { label: '-20%', sub: '防御', ratio: 0.2, bg: '#0ea5e9' },
  { label: '-40%', sub: '铁壁', ratio: 0.4, bg: '#10b981' },
  { label: '-65%', sub: '完美', ratio: 0.65, bg: '#d946ef', jackpot: true },
  { label: '0%', sub: '受击', ratio: 0.0, bg: '#64748b' },
  { label: '-20%', sub: '防御', ratio: 0.2, bg: '#0ea5e9' },
  { label: '-40%', sub: '铁壁', ratio: 0.4, bg: '#10b981' },
  { label: '-20%', sub: '防御', ratio: 0.2, bg: '#0ea5e9' },
];

/** 敌方反击时的左侧半圆弧形防御判定轮盘 */
export const DefenseRoulette: React.FC<DefenseRouletteProps> = ({
  enemyName,
  moveName,
  onResult,
}) => {
  const slices: ArcRouletteSlice[] = useMemo(
    () =>
      GUARD_RING.map((g, idx) => ({
        id: `def-${idx}`,
        label: g.label,
        subLabel: g.sub,
        bgColor: g.bg,
        borderColor: g.jackpot ? '#fde047' : '#ffffff',
        isJackpot: g.jackpot,
      })),
    []
  );

  return (
    <SideArcRoulette
      title="防御格挡轮盘"
      subtitle={`${enemyName} 使出 ${moveName}！停在高减伤区！`}
      slices={slices}
      speedDegPerSec={250}
      onStop={(idx) => onResult(GUARD_RING[idx].ratio)}
    />
  );
};
