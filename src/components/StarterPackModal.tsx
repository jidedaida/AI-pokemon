import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Gift, Sparkles } from 'lucide-react';
import { TAG_BY_ID } from '../data/tags';
import { soundEngine } from '../engine/sound';
import type { OwnedTag, TagDef } from '../types/game';
import { MezaTagCard } from './MezaTagCard';

interface StarterPackModalProps {
  starterOwned: OwnedTag[];
  onClaim: () => void;
}

/** 开始游戏初始礼：必给 1 张随机 4★、1 张随机 3★、1 张随机 2★ 实体星盘 */
export const StarterPackModal: React.FC<StarterPackModalProps> = ({ starterOwned, onClaim }) => {
  const [inspectIdx, setInspectIdx] = useState<number | null>(null);

  const starterItems = starterOwned
    .map((owned) => ({ owned, tag: TAG_BY_ID[owned.tagId] }))
    .filter((x): x is { owned: OwnedTag; tag: TagDef } => Boolean(x.tag));

  useEffect(() => {
    soundEngine.playDispenseTag();
    if (starterItems[0]) {
      const t = window.setTimeout(() => soundEngine.playCry(starterItems[0].tag.cry), 260);
      return () => window.clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (starterItems.length === 0) return null;

  const badgeLabels = ['★ 必得 4★ 领队', '★ 必得 3★ 搭档', '★ 必得 2★ 新秀'];

  return createPortal(
    <div className="fixed inset-0 z-[999] flex flex-col items-center justify-center bg-slate-950/92 backdrop-blur-md p-4 overflow-y-auto">
      {inspectIdx !== null && starterItems[inspectIdx] ? (
        <div className="flex flex-col items-center">
          <MezaTagCard
            tag={starterItems[inspectIdx].tag}
            mode="showcase"
            serialNo={starterItems[inspectIdx].owned.serialNo}
            isNew
          />
          <button
            type="button"
            onClick={() => setInspectIdx(null)}
            className="mt-4 px-6 py-2 rounded-full bg-slate-800 hover:bg-slate-700 border border-white/20 text-xs font-black text-white cursor-pointer"
          >
            返回查看全部 3 枚初始星盘
          </button>
        </div>
      ) : (
        <div className="w-full max-w-md rounded-3xl bg-gradient-to-b from-slate-900 via-slate-950 to-black border-2 border-amber-400/80 shadow-[0_0_50px_rgba(250,204,21,0.3)] p-4 sm:p-5 flex flex-col items-center text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-amber-300 to-sky-400 text-slate-950 text-xs font-black tracking-wider shadow">
            <Gift className="w-3.5 h-3.5" />
            开始游戏 · 出卡口赠送初始 3 枚实体星盘！
          </div>

          <h2 className="text-lg sm:text-xl font-black text-white mt-3">
            已随机抽取：4★ + 3★ + 2★ 初始搭档！
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            同步附赠 <span className="text-amber-300 font-black">8 游戏币</span>，点击任意星盘可 360° 旋转查看
          </p>

          <div className="mt-4 grid grid-cols-3 gap-2 w-full">
            {starterItems.map(({ owned, tag }, idx) => (
              <div key={owned.instanceId} className="flex flex-col items-center">
                <span
                  className={`mb-1.5 px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-black ${
                    idx === 0
                      ? 'bg-amber-400 text-slate-950 shadow'
                      : idx === 1
                      ? 'bg-sky-400 text-slate-950'
                      : 'bg-rose-400 text-slate-950'
                  }`}
                >
                  {badgeLabels[idx] ?? `${tag.rarity}★ 初始`}
                </span>
                <MezaTagCard
                  tag={tag}
                  mode="picker"
                  onClick={() => {
                    soundEngine.playClick();
                    soundEngine.playCry(tag.cry);
                    setInspectIdx(idx);
                  }}
                />
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playCatchSuccess(false);
              onClaim();
            }}
            className="arcade-btn mt-5 w-full py-3 rounded-2xl font-black text-base tracking-wider text-slate-950 bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400 border-2 border-yellow-100 flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-5 h-5" />
            收下星盘 · 进入游艺机主界面！
          </button>
        </div>
      )}
    </div>,
    document.body
  );
};
