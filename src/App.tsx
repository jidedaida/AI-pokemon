import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, Coins, Flame, Sparkles, Star, Swords, Trees, X } from 'lucide-react';
import { AREA_CATALOG, SIX_STAR_TAGS, TAG_BY_ID, TAG_CATALOG } from './data/tags';
import { assetUrl } from './utils/assetUrl';
import { subscribeArcadeButton } from './engine/arcadeBus';
import { soundEngine } from './engine/sound';
import { createInitialSave, createOwnedTag, loadSave, saveTrainer } from './engine/storage';
import type { AreaDef, GameScreen, OwnedTag, TagDef, TrainerSave } from './types/game';
import { ArcadeCabinetShell } from './components/ArcadeCabinetShell';
import { AreaSelectAndTeam } from './components/AreaSelectAndTeam';
import { BattleStage, type CabinetBattleSignal } from './components/BattleStage';
import { GRASS_EXPLORE_COST, GrassExploreStage } from './components/GrassExploreStage';
import { MezaTagCard } from './components/MezaTagCard';
import { StarterPackModal } from './components/StarterPackModal';
import { TagBinder } from './components/TagBinder';

const CHARIZARD_TAG_ID = 'PK-006';

export function App() {
  const [screen, setScreen] = useState<GameScreen>('title');
  const [save, setSave] = useState<TrainerSave>(() => loadSave());
  const [activeArea, setActiveArea] = useState<AreaDef>(AREA_CATALOG[0]);
  const [activeTeam, setActiveTeam] = useState<TagDef[]>([]);
  const [forcedBossTagId, setForcedBossTagId] = useState<string | undefined>(undefined);
  const [previewCardTag, setPreviewCardTag] = useState<TagDef | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [cabinetSignal, setCabinetSignal] = useState<CabinetBattleSignal | {
    ledMode: 'idle' | 'battle' | 'fever';
    buttonsHot: boolean;
    dispenserGlowing: boolean;
    deckPrompt: string;
  }>({
    ledMode: 'battle',
    buttonsHot: false,
    dispenserGlowing: false,
    deckPrompt: '对战进行中！',
  });

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  };

  const updateSave = (updater: (prev: TrainerSave) => TrainerSave) => {
    setSave((prev) => {
      const next = updater(prev);
      saveTrainer(next);
      return next;
    });
  };

  // 待机主界面响应游艺机实体大圆盘按键：左大键进野外战斗、右大键进野外探草
  useEffect(() => {
    if (screen !== 'title' || save.starterClaimed === false) return;
    return subscribeArcadeButton((btn) => {
      if (btn === 'BTN_A') {
        soundEngine.playCoinInsert();
        setScreen('area_select');
      } else if (btn === 'BTN_B') {
        soundEngine.playClick();
        setScreen('grass_explore');
      }
    });
  }, [screen, save.starterClaimed]);

  const handleRecordCatch = (owned: OwnedTag, tag: TagDef) => {
    updateSave((prev) => {
      const discovered = prev.discoveredTagIds.includes(tag.tagId)
        ? prev.discoveredTagIds
        : [...prev.discoveredTagIds, tag.tagId];
      const nextExp = prev.exp + tag.rarity * 25;
      const levelUp = Math.floor(nextExp / 100);
      return {
        ...prev,
        totalBattles: prev.totalBattles + 1,
        totalCatches: prev.totalCatches + 1,
        pityCounter: tag.rarity >= 5 ? 0 : prev.pityCounter,
        level: prev.level + levelUp,
        exp: nextExp % 100,
        ownedTags: [...prev.ownedTags, owned],
        discoveredTagIds: discovered,
      };
    });
  };

  /** 野外战斗抓宠失败：补偿获得 +1 游戏币 */
  const handleRecordBattleEscape = (targetRarity: number) => {
    updateSave((prev) => ({
      ...prev,
      coins: prev.coins + 1,
      totalBattles: prev.totalBattles + 1,
      pityCounter: targetRarity >= 5 ? prev.pityCounter + 1 : prev.pityCounter,
    }));
    showToast('抓宠失败！获得补偿 +1 游戏币！');
  };

  /** 野外探草扣除 8 游戏币 */
  const handleSpendCoins = (amount: number) => {
    updateSave((prev) => ({
      ...prev,
      coins: Math.max(0, prev.coins - amount),
    }));
  };

  const handleGrantTrialPack = () => {
    const shuffled = [...SIX_STAR_TAGS].sort(() => Math.random() - 0.5).slice(0, 3);
    updateSave((prev) => {
      const newOwned = shuffled.map((t) => createOwnedTag(t.tagId, t.rarity, 'master-ball'));
      const discovered = Array.from(new Set([...prev.discoveredTagIds, ...shuffled.map((t) => t.tagId)]));
      return {
        ...prev,
        ownedTags: [...prev.ownedTags, ...newOwned],
        discoveredTagIds: discovered,
      };
    });
    soundEngine.playCatchSuccess(true);
    showToast(`已发放体验 6★ 黑盘：${shuffled.map((t) => t.name).join(' / ')}`);
  };

  const handleResetSave = () => {
    const fresh = createInitialSave();
    saveTrainer(fresh);
    setSave(fresh);
    setScreen('title');
    showToast('已重置！重新随机发放 4★ + 3★ + 2★ 初始星盘与 8 游戏币');
  };

  const handleClaimStarter = () => {
    updateSave((prev) => ({ ...prev, starterClaimed: true }));
    showToast('初始 4★/3★/2★ 星盘与 8 游戏币已入袋！');
  };

  const handleInsertCoin = () => {
    if (screen === 'battle' || screen === 'grass_explore') return;
    setScreen('area_select');
  };

  const handleOpenBinder = () => {
    if (screen === 'battle' || screen === 'grass_explore') return;
    setScreen(screen === 'binder' ? 'title' : 'binder');
  };

  /** 方案 2：一键进入喷火龙 3D 预览实战（我方 1 号位喷火龙 3D 背面 + 敌方 Boss 喷火龙 3D 正面） */
  const handleStartCharizard3dBattle = () => {
    const charizard = TAG_BY_ID[CHARIZARD_TAG_ID];
    if (!charizard) return;
    const teammates = previewTop3.filter((t) => t.tagId !== CHARIZARD_TAG_ID).slice(0, 2);
    const fallbacks = [TAG_BY_ID['PK-003'], TAG_BY_ID['PK-009'], TAG_BY_ID['PK-012']].filter(
      (t): t is TagDef => Boolean(t) && t.tagId !== CHARIZARD_TAG_ID
    );
    const fullTeam = [charizard, ...teammates, ...fallbacks].slice(0, 3);
    soundEngine.playCoinInsert();
    setActiveArea(AREA_CATALOG[0]);
    setActiveTeam(fullTeam);
    setForcedBossTagId(CHARIZARD_TAG_ID);
    setScreen('battle');
    showToast('已进入喷火龙 3D 方案实战预览（3D 正/背面动图 + HOME 3D 卡面）');
  };

  /** 方案 2：一键打开喷火龙 3D HOME 高清立绘 360° 星盘预览 */
  const handlePreviewCharizard3dCard = () => {
    const charizard = TAG_BY_ID[CHARIZARD_TAG_ID];
    if (!charizard) return;
    soundEngine.playClick();
    setPreviewCardTag(charizard);
  };

  const previewTop3 = useMemo(() => {
    return [...save.ownedTags]
      .sort((a, b) => (TAG_BY_ID[b.tagId]?.energy ?? 0) - (TAG_BY_ID[a.tagId]?.energy ?? 0))
      .slice(0, 3)
      .map((o) => TAG_BY_ID[o.tagId])
      .filter((t): t is TagDef => Boolean(t));
  }, [save.ownedTags]);

  const isStarterOpen = save.starterClaimed === false;
  const isActionMode = screen === 'battle' || screen === 'grass_explore';

  const shellLedMode: 'idle' | 'battle' | 'fever' = isStarterOpen
    ? 'fever'
    : isActionMode
    ? cabinetSignal.ledMode
    : 'idle';

  const shellButtonsHot = isActionMode ? cabinetSignal.buttonsHot : screen === 'title' && !isStarterOpen;
  const shellDispenserGlowing = isStarterOpen || (isActionMode && cabinetSignal.dispenserGlowing);

  const shellDeckPrompt = isStarterOpen
    ? '★ 出卡口赠送初始 4★/3★/2★ ★'
    : isActionMode
    ? cabinetSignal.deckPrompt
    : screen === 'area_select'
    ? '选择探索区域与 3 枚出战星盘'
    : screen === 'binder'
    ? '点击任意星盘 360° 自由旋转'
    : '左:野外战斗 · 右:探草';

  return (
    <ArcadeCabinetShell
      screen={screen}
      save={save}
      ledMode={shellLedMode}
      buttonsHot={shellButtonsHot}
      dispenserGlowing={shellDispenserGlowing}
      deckPrompt={shellDeckPrompt}
      onInsertCoin={handleInsertCoin}
      onOpenBinder={handleOpenBinder}
    >
      {screen === 'area_select' && (
        <AreaSelectAndTeam
          save={save}
          onBack={() => setScreen('title')}
          onStartBattle={(area, team) => {
            setActiveArea(area);
            setActiveTeam(team);
            setForcedBossTagId(undefined);
            setScreen('battle');
          }}
        />
      )}

      {screen === 'battle' && (
        <BattleStage
          area={activeArea}
          teamTags={activeTeam}
          pityCounter={save.pityCounter}
          discoveredTagIds={save.discoveredTagIds}
          forcedBossTagId={forcedBossTagId}
          onRecordCatch={handleRecordCatch}
          onRecordEscape={handleRecordBattleEscape}
          onCabinetSignal={setCabinetSignal}
          onExit={() => {
            setForcedBossTagId(undefined);
            setScreen('title');
          }}
        />
      )}

      {screen === 'grass_explore' && (
        <GrassExploreStage
          coins={save.coins}
          discoveredTagIds={save.discoveredTagIds}
          onSpendCoins={handleSpendCoins}
          onRecordCatch={handleRecordCatch}
          onCabinetSignal={setCabinetSignal}
          onBack={() => setScreen('title')}
        />
      )}

      {screen === 'binder' && (
        <TagBinder
          save={save}
          onBack={() => setScreen('title')}
          onGrantTrialPack={handleGrantTrialPack}
          onResetSave={handleResetSave}
        />
      )}

      {/* ==================== 游艺机主屏：晴空绿地双模式选择主界面 ==================== */}
      {screen === 'title' && (
        <div
          className="relative h-full w-full flex flex-col items-center justify-between overflow-y-auto overflow-x-hidden px-3 py-2.5"
          style={{
            background: 'linear-gradient(180deg, #0284c7 0%, #38bdf8 46%, #7dd3fc 66%, #22c55e 100%)',
          }}
        >
          <div className="pointer-events-none absolute inset-0 crt-scanlines" />
          {/* 碧绿弧形草地舞台 */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[48%] bg-gradient-to-b from-lime-400 via-emerald-500 to-green-700 rounded-t-[45%] scale-x-125 shadow-[0_-6px_20px_rgba(255,255,255,0.35)]" />

          {/* 上半实拍同款：晴空蓝卡 + 游戏币余额 */}
          <div className="relative z-10 w-full rounded-2xl bg-gradient-to-br from-sky-300 via-cyan-200 to-sky-400 border-[2.5px] border-neutral-900 shadow-[0_4px_0_rgba(15,23,42,0.35)] px-3 py-2 flex items-center justify-between overflow-hidden">
            <div className="pointer-events-none absolute inset-0 meza-halftone opacity-40" />
            <div className="relative z-10 text-left">
              <div className="flex items-center gap-1.5">
                <span className="px-1.5 py-0.5 rounded bg-yellow-300 border border-neutral-900 text-[9px] font-black text-neutral-950">
                  图鉴 {save.discoveredTagIds.length}/{TAG_CATALOG.length}
                </span>
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-900 text-amber-300 text-[9px] font-black">
                  <Coins className="w-2.5 h-2.5" />
                  游戏币 {save.coins}
                </span>
              </div>
              <div className="text-sm font-black text-neutral-950 leading-tight mt-1 drop-shadow-[0_1px_0_#ffffff]">
                选择模式 · 开始冒险！
              </div>
              <div className="text-[9px] font-bold text-slate-900/80">
                战斗失败抓宠 +1 币 · 探草 {GRASS_EXPLORE_COST} 币直接抓
              </div>
            </div>
            <img
              src={assetUrl('/assets/artwork/25.png')}
              alt="皮卡丘"
              draggable={false}
              className="relative z-10 w-14 h-14 object-contain meza-sticker-outline-sm shrink-0"
            />
          </div>

          {/* 中央：当前 3 只主力动态像素精灵站台 */}
          <div className="relative z-10 flex items-end justify-center gap-3 my-auto py-1">
            {previewTop3.map((tag, idx) => (
              <div
                key={`${tag.tagId}_${idx}`}
                className={`flex flex-col items-center ${idx === 0 ? 'scale-110 z-10' : 'scale-95 opacity-95'}`}
              >
                <img
                  src={tag.frontSprite}
                  alt={tag.name}
                  draggable={false}
                  className={`${
                    tag.frontSprite.includes('/sprites-3d/')
                      ? 'h-20 sm:h-22 sprite-3d'
                      : 'h-16 sm:h-18 pixel-art'
                  } object-contain drop-shadow-[0_6px_8px_rgba(0,0,0,0.45)]`}
                />
                <span className="mt-0.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-slate-950/85 border border-amber-300/70 text-[9px] font-black text-amber-200">
                  {tag.name}
                  <Star className="w-2.5 h-2.5 fill-amber-300 text-amber-300" />
                </span>
              </div>
            ))}
          </div>

          {/* 底部两大核心模式选择：野外战斗 & 野外探草（8游戏币）+ 图鉴 */}
          <div className="relative z-10 w-full space-y-1.5">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playCoinInsert();
                  setScreen('area_select');
                }}
                className="arcade-btn py-2.5 px-2 rounded-2xl bg-gradient-to-b from-rose-400 via-pink-500 to-rose-600 border-2 border-white text-white shadow-[0_5px_14px_rgba(244,63,94,0.55)] flex flex-col items-center justify-center cursor-pointer"
              >
                <span className="flex items-center gap-1 text-sm font-black tracking-wide">
                  <Swords className="w-4 h-4" />
                  野外战斗
                </span>
                <span className="text-[9px] font-bold text-pink-100 mt-0.5">
                  胜后抓宠 · 失败 +1 币
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setScreen('grass_explore');
                }}
                className="arcade-btn py-2.5 px-2 rounded-2xl bg-gradient-to-b from-amber-300 via-yellow-400 to-orange-500 border-2 border-white text-slate-950 shadow-[0_5px_14px_rgba(245,158,11,0.5)] flex flex-col items-center justify-center cursor-pointer"
              >
                <span className="flex items-center gap-1 text-sm font-black tracking-wide">
                  <Trees className="w-4 h-4" />
                  野外探草
                </span>
                <span className="text-[9px] font-black text-amber-950 mt-0.5">
                  花 {GRASS_EXPLORE_COST} 游戏币随机抓宠
                </span>
              </button>
            </div>

            {/* 方案 2 实机预览快捷入口：喷火龙 3D 动图实战 & HOME 3D 星盘 */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={handleStartCharizard3dBattle}
                className="arcade-btn py-1.5 px-2 rounded-xl font-black text-[11px] text-white bg-gradient-to-r from-orange-600 via-red-500 to-amber-500 border border-amber-200/80 shadow-[0_3px_10px_rgba(249,115,22,0.5)] flex items-center justify-center gap-1 cursor-pointer"
              >
                <Flame className="w-3.5 h-3.5 text-yellow-200 shrink-0" />
                喷火龙 3D 实战预览
              </button>
              <button
                type="button"
                onClick={handlePreviewCharizard3dCard}
                className="arcade-btn py-1.5 px-2 rounded-xl font-black text-[11px] text-amber-100 bg-gradient-to-r from-slate-900 via-zinc-800 to-slate-900 border border-amber-300/70 shadow-[0_3px_10px_rgba(15,23,42,0.5)] flex items-center justify-center gap-1 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                喷火龙 3D 星盘
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setScreen('binder');
              }}
              className="arcade-btn w-full py-1.5 rounded-xl font-black text-xs text-white bg-slate-950/85 hover:bg-slate-900 border border-white/60 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-cyan-300" />
              200 宠正态图鉴 & 实体星盘册 ({save.discoveredTagIds.length}/{TAG_CATALOG.length})
            </button>
          </div>
        </div>
      )}

      {/* 开始游戏必得：4★ + 3★ + 2★ 随机星盘欢迎弹窗 */}
      {isStarterOpen && (
        <StarterPackModal starterOwned={save.ownedTags} onClaim={handleClaimStarter} />
      )}

      {/* 喷火龙方案 2：HOME 3D 高清立绘 360° 实体星盘预览弹窗 */}
      {previewCardTag &&
        createPortal(
          <div
            className="fixed inset-0 z-[999] flex flex-col items-center justify-center bg-slate-950/92 backdrop-blur-md p-4"
            onClick={() => setPreviewCardTag(null)}
          >
            <div
              className="relative flex flex-col items-center gap-3 max-w-md w-full"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-full flex items-center justify-between px-2">
                <div className="flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-full bg-orange-500/20 border border-orange-400/60 text-[11px] font-black text-orange-200">
                    方案 2 · HOME 3D 高清星盘
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewCardTag(null)}
                  className="p-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
                  aria-label="关闭预览"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <MezaTagCard tag={previewCardTag} mode="showcase" serialNo="3D-PREVIEW" />

              <button
                type="button"
                onClick={() => {
                  setPreviewCardTag(null);
                  handleStartCharizard3dBattle();
                }}
                className="arcade-btn px-5 py-2 rounded-2xl bg-gradient-to-r from-orange-500 via-red-500 to-amber-500 border-2 border-white text-xs font-black text-white shadow-xl flex items-center gap-1.5 cursor-pointer"
              >
                <Flame className="w-4 h-4" />
                立刻进入喷火龙 3D 实战舞台 →
              </button>
            </div>
          </div>,
          document.body
        )}

      {/* 顶部 Toast 提示 */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-slate-950/95 border-2 border-amber-400 text-xs font-black text-amber-200 shadow-2xl whitespace-nowrap max-w-[92vw] truncate">
          {toast}
        </div>
      )}
    </ArcadeCabinetShell>
  );
}

export default App;
