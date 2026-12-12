import React, { useMemo, useState } from 'react';
import { ArrowLeft, Radar, Sparkles, Star, Swords } from 'lucide-react';
import { AREA_CATALOG, TAG_BY_ID } from '../data/tags';
import { soundEngine } from '../engine/sound';
import type { AreaDef, TagDef, TrainerSave } from '../types/game';
import { MezaTagCard } from './MezaTagCard';

interface AreaSelectAndTeamProps {
  save: TrainerSave;
  onBack: () => void;
  onStartBattle: (area: AreaDef, teamTags: TagDef[]) => void;
}

export const AreaSelectAndTeam: React.FC<AreaSelectAndTeamProps> = ({
  save,
  onBack,
  onStartBattle,
}) => {
  const [selectedAreaId, setSelectedAreaId] = useState<string>(AREA_CATALOG[0].id);

  // 去重展示玩家拥有的不同星盘（同一 tagId 按库存数量也可多次编入，此处以 unique instanceId 选 3 张）
  const sortedOwned = useMemo(() => {
    return [...save.ownedTags].sort((a, b) => {
      const ta = TAG_BY_ID[a.tagId];
      const tb = TAG_BY_ID[b.tagId];
      if (!ta || !tb) return 0;
      if (tb.rarity !== ta.rarity) return tb.rarity - ta.rarity;
      return tb.energy - ta.energy;
    });
  }, [save.ownedTags]);

  const [selectedInstanceIds, setSelectedInstanceIds] = useState<string[]>(() => {
    // 自动预选战力最高的 3 张星盘
    return sortedOwned.slice(0, 3).map((o) => o.instanceId);
  });

  const selectedArea = AREA_CATALOG.find((a) => a.id === selectedAreaId) ?? AREA_CATALOG[0];

  const toggleTag = (instanceId: string) => {
    soundEngine.playClick();
    setSelectedInstanceIds((prev) => {
      if (prev.includes(instanceId)) {
        if (prev.length <= 1) return prev; // 至少保留 1 张
        return prev.filter((id) => id !== instanceId);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), instanceId];
      }
      return [...prev, instanceId];
    });
  };

  const handleAutoBestTeam = () => {
    soundEngine.playClick();
    setSelectedInstanceIds(sortedOwned.slice(0, 3).map((o) => o.instanceId));
  };

  const selectedTags: TagDef[] = selectedInstanceIds
    .map((id) => save.ownedTags.find((o) => o.instanceId === id))
    .filter(Boolean)
    .map((o) => TAG_BY_ID[o!.tagId])
    .filter(Boolean);

  return (
    <div className="h-full w-full flex flex-col bg-gradient-to-b from-slate-900 via-slate-950 to-black overflow-hidden">
      {/* 顶部 */}
      <div className="flex items-center justify-between px-4 py-3 bg-slate-950/85 border-b border-white/10">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onBack();
          }}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs sm:text-sm font-bold text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          返回
        </button>
        <div className="text-sm sm:text-base font-black text-white flex items-center gap-1.5">
          <Radar className="w-4 h-4 text-cyan-400 animate-spin" />
          选择探索区域 & 放置出战星盘
        </div>
        <button
          type="button"
          onClick={handleAutoBestTeam}
          className="px-2.5 py-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400/50 text-xs font-black text-cyan-200 hover:bg-cyan-500/30 cursor-pointer"
        >
          一键最强编队
        </button>
      </div>

      {/* 中间滚动区 */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-5 max-w-4xl w-full mx-auto">
        {/* 1. 区域雷达选择 */}
        <section>
          <div className="text-xs font-black tracking-widest text-cyan-300 uppercase mb-2">
            STEP 1 · 雷达扫描选择冒险区域
          </div>
          <div className="grid grid-cols-1 gap-2">
            {AREA_CATALOG.map((area) => {
              const active = area.id === selectedAreaId;
              return (
                <button
                  key={area.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setSelectedAreaId(area.id);
                  }}
                  className={`relative overflow-hidden text-left p-3 rounded-2xl border-2 bg-gradient-to-r ${area.themeGradient} transition-all cursor-pointer ${
                    active
                      ? 'border-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.32)] scale-[1.01]'
                      : 'border-white/10 opacity-80 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-base font-black text-white">{area.name}</div>
                      <div className="text-[11px] text-slate-300 mt-0.5">{area.subtitle}</div>
                    </div>
                    <div className="flex -space-x-3">
                      {area.bossPool.slice(0, 3).map((bossId) => {
                        const t = TAG_BY_ID[bossId];
                        return (
                          <img
                            key={bossId}
                            src={t.artwork}
                            alt={t.name}
                            className="w-11 h-11 object-contain drop-shadow-[0_4px_6px_rgba(0,0,0,0.8)]"
                          />
                        );
                      })}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 2. 放置 3 张星盘编队 */}
        <section>
          <div className="flex items-center justify-between mb-3.5">
            <div className="text-xs font-black tracking-widest text-amber-300 uppercase">
              STEP 2 · 将最多 3 张星盘放入机台卡槽 ({selectedTags.length}/3)
            </div>
            <div className="text-xs font-mono text-slate-400">
              总战力: <span className="text-amber-300 font-black">{selectedTags.reduce((s, t) => s + t.energy, 0)}</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 pt-2">
            {sortedOwned.map((owned) => {
              const tag = TAG_BY_ID[owned.tagId];
              if (!tag) return null;
              const isSelected = selectedInstanceIds.includes(owned.instanceId);
              return (
                <MezaTagCard
                  key={owned.instanceId}
                  tag={tag}
                  mode="picker"
                  selected={isSelected}
                  onClick={() => toggleTag(owned.instanceId)}
                />
              );
            })}
          </div>
        </section>
      </div>

      {/* 底部确认开战条 */}
      <div className="p-3 sm:p-4 bg-slate-950/95 border-t border-white/15">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <div className="hidden sm:flex items-center gap-2">
            {selectedTags.map((t, i) => (
              <div
                key={`${t.tagId}_${i}`}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-900 border border-white/15"
              >
                <img src={t.artwork} alt={t.name} className="w-7 h-7 object-contain" />
                <div>
                  <div className="text-xs font-black text-white leading-none">{t.name}</div>
                  <div className="text-[10px] text-amber-300 flex items-center mt-0.5">
                    {t.rarity}
                    <Star className="w-2.5 h-2.5 fill-amber-300 ml-0.5" />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playRouletteStop(true);
              onStartBattle(selectedArea, selectedTags);
            }}
            disabled={selectedTags.length === 0}
            className="arcade-btn flex-1 sm:flex-none sm:px-10 py-3.5 rounded-xl font-black text-base sm:text-lg tracking-wider text-slate-950 bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400 border-2 border-yellow-100 flex items-center justify-center gap-2 cursor-pointer"
          >
            <Swords className="w-5 h-5" />
            <span>投入硬币 · 战斗收服！</span>
            <Sparkles className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
