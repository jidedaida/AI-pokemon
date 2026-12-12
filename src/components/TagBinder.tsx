import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, BookOpen, Box, Layers, RotateCcw, Search, Sparkles, Star, X } from 'lucide-react';
import { MEZASTAR_SUPERSTAR_TAGS, TAG_BY_ID, TAG_CATALOG } from '../data/tags';
import { soundEngine } from '../engine/sound';
import { handlePokemonImgError } from '../utils/imageFallback';
import type { OwnedTag, TagDef, TagRarity, TrainerSave } from '../types/game';
import { MezaTagCard } from './MezaTagCard';
import { Pokemon3DViewer } from './Pokemon3DViewer';

interface TagBinderProps {
  save: TrainerSave;
  onBack: () => void;
  onResetSave: () => void;
}

type RarityFilter = 'all' | 'superstar' | 'owned' | TagRarity;

export const TagBinder: React.FC<TagBinderProps> = ({
  save,
  onBack,
  onResetSave,
}) => {
  const [tab, setTab] = useState<'inventory' | 'pokedex'>('pokedex');
  const [query, setQuery] = useState('');
  const [rarityFilter, setRarityFilter] = useState<RarityFilter>('superstar');
  const [visibleCount, setVisibleCount] = useState<number>(30);
  const [inspectItem, setInspectItem] = useState<{ tag: TagDef; owned?: OwnedTag } | null>(null);
  const [inspectMode, setInspectMode] = useState<'card' | 'glb'>('card');

  // 切换页签、筛选或搜索关键词时重置分批加载上限，避免一次性并发 203 个图片请求导致弱网/Pages 限流断连
  useEffect(() => {
    setVisibleCount(30);
  }, [tab, rarityFilter, query]);

  useEffect(() => {
    if (!inspectItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setInspectItem(null);
        setInspectMode('card');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inspectItem]);

  const discoveredSet = useMemo(() => new Set(save.discoveredTagIds), [save.discoveredTagIds]);

  const sortedOwned = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...save.ownedTags]
      .filter((o) => {
        const t = TAG_BY_ID[o.tagId];
        if (!t) return false;
        if (rarityFilter === 'superstar' && !t.isOfficialSuperstar) return false;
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
    const source = rarityFilter === 'superstar' ? MEZASTAR_SUPERSTAR_TAGS : TAG_CATALOG;
    return source.filter((t) => {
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
      {/* 统一多屏顶部导航栏 */}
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

        <div className="text-center min-w-0">
          <div className="text-xs font-black text-white truncate">宝可梦星盘图鉴</div>
          <div className="text-[10px] text-amber-300 font-mono tabular-nums leading-none mt-0.5">
            {save.discoveredTagIds.length}/{TAG_CATALOG.length} · 库存 {save.ownedTags.length}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (window.confirm('重置存档并重新随机领取【4★ + 3★ + 2★ 初始星盘与 8 游戏币】吗？')) {
                onResetSave();
              }
            }}
            className="p-1.5 rounded-lg bg-slate-800/90 hover:bg-rose-600/80 border border-white/10 text-slate-200 cursor-pointer transition-colors"
            title="重置存档"
            aria-label="重置存档"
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
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索名称或编号（喷火龙、超梦、150）"
              className="w-full pl-8 pr-8 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-400"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-slate-400 hover:text-white cursor-pointer"
                aria-label="清空搜索"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            {(
              [
                { id: 'superstar' as const, label: `★明星宝可梦(${MEZASTAR_SUPERSTAR_TAGS.length})` },
                { id: 'all' as const, label: `全部(${TAG_CATALOG.length})` },
                { id: 6 as const, label: `6★(${TAG_CATALOG.filter((t) => t.rarity === 6).length})` },
                { id: 5 as const, label: `5★(${TAG_CATALOG.filter((t) => t.rarity === 5).length})` },
                { id: 4 as const, label: `4★(${TAG_CATALOG.filter((t) => t.rarity === 4).length})` },
                { id: 3 as const, label: `3★(${TAG_CATALOG.filter((t) => t.rarity === 3).length})` },
                { id: 2 as const, label: `2★(${TAG_CATALOG.filter((t) => t.rarity === 2).length})` },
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

      {/* 内容网格（分批渐进渲染 + 滚动触底自动续载，彻底规避弱网 203 并发裂图） */}
      <div
        className="flex-1 overflow-y-auto px-3 py-3"
        onScroll={(e) => {
          const el = e.currentTarget;
          const total = tab === 'inventory' ? sortedOwned.length : filteredPokedex.length;
          if (visibleCount < total && el.scrollTop + el.clientHeight >= el.scrollHeight - 280) {
            setVisibleCount((prev) => Math.min(total, prev + 24));
          }
        }}
      >
        {tab === 'inventory' ? (
          sortedOwned.length > 0 ? (
            <>
              <div className="grid grid-cols-3 gap-2.5">
                {sortedOwned.slice(0, visibleCount).map((owned) => {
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
              {visibleCount < sortedOwned.length && (
                <div className="mt-3 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => Math.min(sortedOwned.length, prev + 30))}
                    className="px-4 py-1.5 rounded-full bg-slate-800/90 hover:bg-slate-700 border border-white/15 text-[11px] font-bold text-cyan-200 cursor-pointer"
                  >
                    已显示 {visibleCount}/{sortedOwned.length} · 点击加载更多
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="h-40 flex items-center justify-center text-xs text-slate-500">
              当前筛选条件下暂无已拥有星盘
            </div>
          )
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2.5">
              {filteredPokedex.slice(0, visibleCount).map((tag) => {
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
                    className="relative h-[206px] w-full max-w-[132px] mx-auto rounded-full border-2 border-dashed border-slate-600/85 hover:border-amber-300/70 bg-slate-900/80 py-4 px-2 flex flex-col items-center justify-between text-center cursor-pointer transition-colors overflow-hidden"
                  >
                    {tag.illustration && (
                      <img
                        src={tag.illustration}
                        alt={tag.name}
                        decoding="async"
                        onError={(e) => handlePokemonImgError(e, tag.speciesId, 'illustration')}
                        style={{ objectPosition: tag.illustrationFocus ?? '50% 42%' }}
                        className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-35 grayscale-[55%]"
                      />
                    )}
                    <div className="relative z-10 flex items-center gap-0.5">
                      {Array.from({ length: tag.rarity }).map((_, i) => (
                        <Star key={i} className="w-2.5 h-2.5 text-slate-400" />
                      ))}
                    </div>
                    {!tag.illustration ? (
                      <img
                        src={tag.artwork}
                        alt={tag.name}
                        decoding="async"
                        onError={(e) => handlePokemonImgError(e, tag.speciesId, 'artwork')}
                        className="relative z-10 w-18 h-18 object-contain opacity-65 grayscale-[65%] brightness-90"
                      />
                    ) : (
                      <div className="relative z-10 px-2 py-0.5 rounded-full bg-slate-950/75 border border-amber-300/40 text-[9px] font-black text-amber-200">
                        ★ 明星宝可梦
                      </div>
                    )}
                    <div className="relative z-10 bg-slate-950/75 px-2 py-0.5 rounded-xl">
                      <div className="text-[11px] font-black text-slate-100 truncate max-w-[92px]">
                        {tag.name}
                      </div>
                      <div className="text-[9px] font-mono text-slate-300">
                        #{String(tag.speciesId).padStart(3, '0')} · 未收服
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            {visibleCount < filteredPokedex.length && (
              <div className="mt-3 flex justify-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => Math.min(filteredPokedex.length, prev + 30))}
                  className="px-4 py-1.5 rounded-full bg-slate-800/90 hover:bg-slate-700 border border-white/15 text-[11px] font-bold text-cyan-200 cursor-pointer"
                >
                  已显示 {visibleCount}/{filteredPokedex.length} · 下滑或点击加载更多
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* 3D 全息星盘 & 真 3D (.glb) 自由旋转赏玩弹窗 */}
      {inspectItem &&
        createPortal(
          <div
            className="fixed inset-0 z-[999] flex flex-col items-center justify-center bg-slate-950/92 backdrop-blur-md p-4 overflow-y-auto"
            onClick={() => {
              setInspectItem(null);
              setInspectMode('card');
            }}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setInspectItem(null);
                setInspectMode('card');
              }}
              className="fixed top-4 right-4 z-[1000] flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-slate-800/95 hover:bg-slate-700 border border-white/15 text-xs font-bold text-white cursor-pointer shadow-lg"
            >
              <X className="w-4 h-4" />
              关闭展示
            </button>
            <div
              className="relative flex flex-col items-center gap-3 w-full max-w-md"
              onClick={(e) => e.stopPropagation()}
            >
              {inspectItem.tag.model3d && (
                <div className="flex items-center gap-1 bg-slate-900/95 p-1 rounded-xl border border-white/15">
                  <button
                    type="button"
                    onClick={() => setInspectMode('card')}
                    className={`px-3 py-1 rounded-lg text-xs font-black flex items-center gap-1 cursor-pointer ${
                      inspectMode === 'card' ? 'bg-amber-400 text-slate-950' : 'text-slate-300'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    官方 360° 星盘
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectMode('glb')}
                    className={`px-3 py-1 rounded-lg text-xs font-black flex items-center gap-1 cursor-pointer ${
                      inspectMode === 'glb' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300'
                    }`}
                  >
                    <Box className="w-3.5 h-3.5" />
                    真 3D 模型 (.glb)
                  </button>
                </div>
              )}

              {inspectMode === 'glb' && inspectItem.tag.model3d ? (
                <div className="w-full h-[340px] rounded-3xl bg-gradient-to-b from-slate-900 to-black border-2 border-cyan-400/50 overflow-hidden p-2">
                  <Pokemon3DViewer
                    modelUrl={inspectItem.tag.model3d}
                    preset="showcase"
                    interactive
                    autoRotate
                    className="w-full h-full cursor-grab active:cursor-grabbing"
                  />
                </div>
              ) : (
                <MezaTagCard
                  tag={inspectItem.tag}
                  mode="showcase"
                  serialNo={inspectItem.owned?.serialNo}
                />
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
