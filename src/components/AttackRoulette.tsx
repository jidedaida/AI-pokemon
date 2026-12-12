import React, { useMemo } from 'react';
import { SideArcRoulette, type ArcRouletteSlice } from './SideArcRoulette';

interface AttackRouletteProps {
  slots: [number, number, number, number, number, number];
  moveName: string;
  effectivenessLabel?: string;
  /** 本波大招是否尚可觉醒（为 true 时在 MAX 格标明「大招」提示） */
  ultimateAvailable?: boolean;
  onResult: (bonus: number, isMaxSlot: boolean) => void;
}

function getSlotStyle(val: number, maxVal: number) {
  if (val >= maxVal) {
    return { bgColor: '#e11d48', borderColor: '#fde047', isJackpot: true };
  }
  if (val >= 30) {
    return { bgColor: '#ec4899', borderColor: '#fbcfe8', isJackpot: false };
  }
  if (val >= 20) {
    return { bgColor: '#f59e0b', borderColor: '#fef08a', isJackpot: false };
  }
  return { bgColor: '#38bdf8', borderColor: '#e0f2fe', isJackpot: false };
}

/** 左侧半圆弧形攻击轮盘（1:1 复刻实拍左侧半露大转盘） */
export const AttackRoulette: React.FC<AttackRouletteProps> = ({
  slots,
  moveName,
  effectivenessLabel,
  ultimateAvailable = false,
  onResult,
}) => {
  const maxBonus = Math.max(...slots);

  // 将 6 格扩展为均匀饱满的 8 格圆周排布
  const wheelValues = useMemo(() => {
    return [slots[0], slots[1], slots[2], slots[3], slots[4], slots[5], slots[1], slots[2]];
  }, [slots]);

  const slices: ArcRouletteSlice[] = useMemo(
    () =>
      wheelValues.map((val, idx) => {
        const st = getSlotStyle(val, maxBonus);
        const isMax = val === maxBonus;
        return {
          id: `atk-${idx}-${val}`,
          label: String(val),
          subLabel: isMax ? (ultimateAvailable ? 'MAX大招' : 'MAX') : undefined,
          bgColor: st.bgColor,
          borderColor: st.borderColor,
          isJackpot: st.isJackpot,
        };
      }),
    [wheelValues, maxBonus, ultimateAvailable]
  );

  const subText = [
    effectivenessLabel ? `属性：${effectivenessLabel}` : null,
    ultimateAvailable ? '停中 MAX 必觉醒大招!' : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <SideArcRoulette
      title={`攻击轮盘 · ${moveName}`}
      subtitle={subText || '看准高分圆泡按下停针！'}
      slices={slices}
      speedDegPerSec={255}
      onStop={(idx) => {
        const chosenVal = wheelValues[idx];
        onResult(chosenVal, chosenVal >= maxBonus);
      }}
    />
  );
};
