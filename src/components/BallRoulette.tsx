import React, { useMemo } from 'react';
import { BALL_CATALOG, BALL_ROULETTE_RING, BALL_ROULETTE_RING_PITY } from '../data/tags';
import type { BallType } from '../types/game';
import { SideArcRoulette, type ArcRouletteSlice } from './SideArcRoulette';

interface BallRouletteProps {
  pityUpgraded: boolean;
  targetName?: string;
  onSelectBall: (ball: BallType) => void;
}

/** 左侧半圆弧形精灵球轮盘（覆盖抓宠判定全环节） */
export const BallRoulette: React.FC<BallRouletteProps> = ({
  pityUpgraded,
  targetName,
  onSelectBall,
}) => {
  const ring = pityUpgraded ? BALL_ROULETTE_RING_PITY : BALL_ROULETTE_RING;

  const slices: ArcRouletteSlice[] = useMemo(
    () =>
      ring.map((ballId, idx) => {
        const def = BALL_CATALOG[ballId];
        const shortMult =
          ballId === 'master-ball'
            ? '必中'
            : ballId === 'ultra-ball'
            ? '2.0x'
            : ballId === 'great-ball'
            ? '1.5x'
            : '1.0x';
        return {
          id: `ball-${idx}-${ballId}`,
          label: def.name.split(' ')[0],
          subLabel: shortMult,
          iconUrl: def.icon,
          bgColor:
            ballId === 'master-ball'
              ? '#7e22ce'
              : ballId === 'ultra-ball'
              ? '#ca8a04'
              : ballId === 'great-ball'
              ? '#2563eb'
              : '#dc2626',
          borderColor: ballId === 'master-ball' ? '#fde047' : '#ffffff',
          isJackpot: ballId === 'master-ball' || ballId === 'ultra-ball',
        };
      }),
    [ring]
  );

  return (
    <SideArcRoulette
      title={pityUpgraded ? '★ 幸运精灵球轮盘 ★' : '抓宠判定 · 精灵球轮盘'}
      subtitle={targetName ? `捕获目标：${targetName}` : '瞄准高级球 / 大师球停下！'}
      slices={slices}
      speedDegPerSec={265}
      onStop={(idx) => onSelectBall(ring[idx])}
    />
  );
};
