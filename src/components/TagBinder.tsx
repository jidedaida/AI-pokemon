import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, BookOpen, Gift, Layers, RotateCcw, Search, Star, X } from 'lucide-react';
import { TAG_BY_ID, TAG_CATALOG } from '../data/tags';
import { soundEngine } from '../engine/sound';
import type { OwnedTag, TagDef, TagRarity, TrainerSave } from '../types/game';
import { MezaTagCard } from './MezaTagCard';

interface TagBinderProps {
  save: TrainerSave;
  onBack: () => void;
  onGrantTrialPack: () => void;
  onResetSave: () => void;
}

type RarityFilter = 'all' | 'owned' | TagRarity;

export const TagBinder: React.FC<TagBinderProps> = ({
  save,
  onBack,
  onGrantTrialPack,
  onResetSave,
}) => {
  const [tab, setTab] = useState<'inventory' | 'pokedex'>('pokedex');
  const [query, setQuery] = useState('');
  const [rarityFilter, setRarityFilter] = useState<RarityFilter>('all');
  const [inspectItem, setInspectItem] = useState<{ tag: TagDef; owned?: OwnedTag } | null>(null);

  const discoveredSet = useMemo(() => new Set(save.discoveredTagIds), [save.discoveredTagIds]);

  const sortedOwned = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...save.ownedTags]
      .filter((o) => {
        const t = TAG_BY_ID[o.tagId];
        if (!t) return false;
        if (typeof rarityFilter === 'number' && t.rarity !== rarityFilter) return false;
        if (q) {
          return (
            t.name.toLowerCase().includes(q) ||
            t.enName.toLowerCase().includes(q) ||
            t.arcadeCode.toLowerCase().includes(q) ||
            t.move.name.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        const ta = TAG_BY_ID[a.tagId];
        const tb = TAG_BY_ID[b.tagId];
        if (!ta || !tb) return 0;
        if (tb.rarity !== ta.rarity) return tb.rarity - ta.rarity;
        if (tb.energy !== ta.energy) return tb.energy - ta.energy;
        return b.obtainedAt - a.obtainedAt;
      });
  }, [save.ownedTags, query, rarityFilter]);

  const filteredPokedex = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TAG_CATALOG.filter((t) => {
      if (rarityFilter === 'owned' && !discoveredSet.has(t.tagId)) return false;
      if (typeof rarityFilter === 'number' && t.rarity !== rarityFilter) return false;
      if (q) {
        return (
          t.name.toLowerCase().includes(q) ||
          t.enName.toLowerCase().includes(q) ||
          t.arcadeCode.toLowerCase().includes(q) ||
          String(t.speciesId).includes(q)
        );
      }
      return true;
    });
  }, [query, rarityFilter, discoveredSet]);

  return (
    <div className="h-full w-full flex flex-col bg-gradient-to-b from-slate-900 via-slate-950 to-black overflow-hidden">
      {/* 顶部栏 */}
      <div className="flex items-center justify-between px-3 py-2 bg-slate-950/85 border-b border-white/10 gap-2">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onBack();
          }}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          返回
        </button>

        <div className="text-center min-w-0">
          <div className="text-xs sm:text-sm font-black text-white truncate">
            宝可梦星盘图鉴 & 收纳册（共 {TAG_CATALOG.length} 只热门宝可梦）
          </div>
          <div className="text-[10px] text-amber-300 font-mono">
            已收录 {save.discoveredTagIds.length}/{TAG_CATALOG.length} · 库存 {save.ownedTags.length} 枚
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundEngine.playDispenseTag();
              onGrantTrialPack();
            }}
            className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-fuchsia-500 text-slate-950 text-[11px] font-black cursor-pointer"
            title="领取 6★ 传说黑盘体验包"
          >
            <Gift className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">6★体验包</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('重置存档并重新随机领取【4★ + 3★ + 2★ 初始星盘与 8 游戏币】吗？')) {
                onResetSave();
              }
            }}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-rose-600/80 text-slate-300 cursor-pointer"
            title="重置并重新随机领取 4★ + 3★ + 2★ 初始星盘"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Tab + 搜索 + 星级筛选 */}
      <div className="px-3 pt-2 pb-1.5 space-y-2 border-b border-white/10 bg-slate-950/60">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setTab('pokedex');
            }}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-xl font-black text-xs border transition-all cursor-pointer ${
              tab === 'pokedex'
                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                : 'bg-slate-900 border-slate-800 text-slate-400'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            {TAG_CATALOG.length} 宠全图鉴 ({save.discoveredTagIds.length}/{TAG_CATALOG.length})
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setTab('inventory');
            }}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-xl font-black text-xs border transition-all cursor-pointer ${
              tab === 'inventory'
                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                : 'bg-slate-900 border-slate-800 text-slate-400'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            我的实体库存 ({save.ownedTags.length})
          </button>
        </div>

        {/* 搜索框 + 筛选胶囊（修长竖屏上下双行更宽敞） */}
        <div className="flex flex-col gap-1.5">
          <div className="relative w-full">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索宝可梦名称 / 编号（如 喷火龙、庞岩怪、故勒顿）..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            {(
              [
                { id: 'all', label: `全部(${TAG_CATALOG.length})` },
                { id: 6, label: '6★(24)' },
                { id: 5, label: '5★(48)' },
                { id: 4, label: '4★(56)' },
                { id: 3, label: '3★(48)' },
                { id: 2, label: '2★(24)' },
                ...(tab === 'pokedex' ? [{ id: 'owned' as const, label: '已拥有' }] : []),
              ] as { id: RarityFilter; label: string }[]
            ).map((opt) => (
              <button
                key={String(opt.id)}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setRarityFilter(opt.id);
                }}
                className={`px-2 py-1 rounded-lg text-[10px] font-black border shrink-0 cursor-pointer transition-colors ${
                  rarityFilter === opt.id
                    ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 内容网格 */}
      <div className="flex-1 overflow-y-auto px-3 py-3">
        {tab === 'inventory' ? (
          sortedOwned.length > 0 ? (
            <div className="grid grid-cols-3 gap-2.5">
              {sortedOwned.map((owned) => {
                const tag = TAG_BY_ID[owned.tagId];
                if (!tag) return null;
                return (
                  <MezaTagCard
                    key={owned.instanceId}
                    tag={tag}
                    mode="picker"
                    onClick={() => {
                      soundEngine.playClick();
                      soundEngine.playCry(tag.cry);
                      setInspectItem({ tag, owned });
                    }}
                  />
                );
              })}
            </div>
          ) : (
            <div className="h-40 flex items-center justify-center text-xs text-slate-500">
              当前筛选条件下暂无已拥有星盘
            </div>
          )
        ) : (
          <div className="grid grid-cols-3 gap-2.5">
            {filteredPokedex.map((tag) => {
              const unlocked = discoveredSet.has(tag.tagId);
              if (unlocked) {
                return (
                  <MezaTagCard
                    key={tag.tagId}
                    tag={tag}
                    mode="picker"
                    onClick={() => {
                      soundEngine.playClick();
                      soundEngine.playCry(tag.cry);
                      setInspectItem({ tag });
                    }}
                  />
                );
              }
              return (
                <div
                  key={tag.tagId}
                  onClick={() => {
                    soundEngine.playClick();
                    setInspectItem({ tag });
                  }}
                  title="未收服（点击仍可预览图鉴星盘）"
                  className="h-[206px] w-full max-w-[132px] mx-auto rounded-full border-2 border-dashed border-slate-700/85 hover:border-slate-500 bg-slate-900/65 py-4 px-2 flex flex-col items-center justify-between text-center cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: tag.rarity }).map((_, i) => (
                      <Star key={i} className="w-2.5 h-2.5 text-slate-600" />
                    ))}
                  </div>
                  <img
                    src={tag.artwork}
                    alt={tag.name}
                    loading="lazy"
                    className="w-16 h-16 object-contain brightness-0 opacity-40"
                  />
                  <div>
                    <div className="text-[11px] font-black text-slate-400 truncate max-w-[92px]">
                      {tag.name}
                    </div>
                    <div className="text-[9px] font-mono text-slate-500">
                      #{String(tag.speciesId).padStart(3, '0')} · 未收服
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 3D 全息星盘 360° 自由旋转赏玩弹窗（Portal 渲染至顶层，永不被机身遮挡） */}
      {inspectItem &&
        createPortal(
          <div className="fixed inset-0 z-[999] flex flex-col items-center justify-center bg-slate-950/92 backdrop-blur-md p-4 overflow-y-auto">
            <button
              type="button"
              onClick={() => setInspectItem(null)}
              className="fixed top-4 right-4 z-[1000] flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-slate-800/95 hover:bg-slate-700 border border-white/15 text-xs font-bold text-white cursor-pointer shadow-lg"
            >
              <X className="w-4 h-4" />
              关闭展示
            </button>
            <div className="relative flex flex-col items-center">
              <MezaTagCard
                tag={inspectItem.tag}
                mode="showcase"
                serialNo={inspectItem.owned?.serialNo}
              />
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
