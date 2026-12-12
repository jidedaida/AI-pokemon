import React, { useMemo, useState } from 'react';
import { ArrowLeft, Radar, Sparkles, Swords } from 'lucide-react';
import { AREA_CATALOG, TAG_BY_ID } from '../data/tags';
import { soundEngine } from '../engine/sound';
import { handlePokemonImgError } from '../utils/imageFallback';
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
  const [visibleOwnedCount, setVisibleOwnedCount] = useState<number>(24);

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
      {/* 统一多屏顶部导航栏（ScreenBench 规范） */}
      <div className="meza-screen-topbar shrink-0 flex items-center justify-between px-2.5 gap-2">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onBack();
          }}
          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-white/10 text-xs font-bold text-slate-100 cursor-pointer shrink-0 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          返回
        </button>
        <div className="text-xs font-black text-white flex items-center gap-1.5 truncate">
          <Radar className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <span>区域与编队</span>
        </div>
        <button
          type="button"
          onClick={handleAutoBestTeam}
          className="px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-400/50 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/25 cursor-pointer shrink-0 transition-colors"
        >
          一键最强
        </button>
      </div>

      {/* 中间滚动区（滚动触底渐进续载，防止 203 张星盘瞬时并发请求） */}
      <div
        className="flex-1 overflow-y-auto px-3 py-2.5 space-y-4 w-full"
        onScroll={(e) => {
          const el = e.currentTarget;
          if (visibleOwnedCount < sortedOwned.length && el.scrollTop + el.clientHeight >= el.scrollHeight - 260) {
            setVisibleOwnedCount((prev) => Math.min(sortedOwned.length, prev + 24));
          }
        }}
      >
        {/* 1. 紧凑 2 列区域选择（一屏尽览 6 大区域） */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-cyan-300">
              1. 选择探索区域
            </span>
            <span className="text-[11px] text-slate-400 truncate max-w-[180px]">
              {selectedArea.name}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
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
                  className={`relative overflow-hidden text-left p-2 rounded-xl border bg-gradient-to-br ${area.themeGradient} cursor-pointer transition-transform ${
                    active
                      ? 'border-amber-400 ring-1 ring-amber-300/70 shadow-[0_4px_14px_rgba(251,191,36,0.28)] scale-[1.01]'
                      : 'border-white/10 opacity-80 hover:opacity-100'
                  }`}
                >
                  <div className="text-xs font-black text-white truncate">{area.name}</div>
                  <div className="flex items-center justify-between mt-1.5">
                    <span className="text-[9.5px] text-slate-300 truncate max-w-[82px]">
                      {area.subtitle.split('·')[0].trim()}
                    </span>
                    <div className="flex -space-x-2 shrink-0">
                      {area.bossPool.slice(0, 2).map((bossId) => {
                        const t = TAG_BY_ID[bossId];
                        return (
                          <img
                            key={bossId}
                            src={t.artwork}
                            alt={t.name}
                            decoding="async"
                            onError={(e) => handlePokemonImgError(e, t.speciesId, 'artwork')}
                            className="w-7 h-7 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]"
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
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-bold text-amber-300">
              2. 出战星盘 ({selectedTags.length}/3)
            </span>
            <span className="text-[11px] font-mono text-slate-300 tabular-nums">
              总能量 <strong className="text-amber-300 font-black">{selectedTags.reduce((s, t) => s + t.energy, 0)}</strong>
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1">
            {sortedOwned.slice(0, visibleOwnedCount).map((owned) => {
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
          {visibleOwnedCount < sortedOwned.length && (
            <div className="mt-2.5 flex justify-center">
              <button
                type="button"
                onClick={() => setVisibleOwnedCount((prev) => Math.min(sortedOwned.length, prev + 30))}
                className="px-4 py-1.5 rounded-full bg-slate-800/90 hover:bg-slate-700 border border-white/15 text-[11px] font-bold text-cyan-200 cursor-pointer"
              >
                已显示 {visibleOwnedCount}/{sortedOwned.length} · 点击加载更多
              </button>
            </div>
          )}
        </section>
      </div>

      {/* 底部确认开战条（含当前编队缩略头像 + 醒目开战 CTA） */}
      <div className="px-3 py-2.5 bg-slate-950/95 border-t border-white/15 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center -space-x-1.5 shrink-0">
            {selectedTags.map((t, i) => (
              <div
                key={`${t.tagId}_${i}`}
                title={`${t.name} (${t.rarity}★)`}
                className="w-9 h-9 rounded-full bg-slate-900 border border-amber-300/60 flex items-center justify-center shadow"
              >
                <img
                  src={t.artwork}
                  alt={t.name}
                  decoding="async"
                  onError={(e) => handlePokemonImgError(e, t.speciesId, 'artwork')}
                  className="w-7 h-7 object-contain"
                />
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
            className="arcade-btn flex-1 min-h-[42px] py-2 px-4 rounded-xl font-black text-sm tracking-wide text-slate-950 bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400 border border-yellow-100 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <Swords className="w-4 h-4" />
            <span>立即出战</span>
            <Sparkles className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
