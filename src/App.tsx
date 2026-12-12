import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, Coins, Star, Swords, Terminal, Trees } from 'lucide-react';
import { AREA_CATALOG, MEZASTAR_SUPERSTAR_TAGS, TAG_BY_ID, TAG_CATALOG } from './data/tags';
import { assetUrl } from './utils/assetUrl';
import { handlePokemonImgError } from './utils/imageFallback';
import { subscribeArcadeButton } from './engine/arcadeBus';
import { soundEngine } from './engine/sound';
import { createInitialSave, createOwnedTag, loadSave, saveTrainer } from './engine/storage';
import type { AreaDef, GameScreen, OwnedTag, TagDef, TrainerSave } from './types/game';
import { ArcadeCabinetShell } from './components/ArcadeCabinetShell';
import { AreaSelectAndTeam } from './components/AreaSelectAndTeam';
import { BattleStage, type CabinetBattleSignal } from './components/BattleStage';
import { DispenseModal } from './components/DispenseModal';
import { GRASS_EXPLORE_COST, GrassExploreStage } from './components/GrassExploreStage';
import { StarterPackModal } from './components/StarterPackModal';
import { TagBinder } from './components/TagBinder';

export function App() {
  const [screen, setScreen] = useState<GameScreen>('title');
  const [save, setSave] = useState<TrainerSave>(() => loadSave());
  const [activeArea, setActiveArea] = useState<AreaDef>(AREA_CATALOG[0]);
  const [activeTeam, setActiveTeam] = useState<TagDef[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  // 彩蛋：机台后背地面可交互幸运硬币（on_back -> holding -> used）
  const [luckyCoinState, setLuckyCoinState] = useState<'on_back' | 'holding' | 'used'>('on_back');
  const [luckySubtitle, setLuckySubtitle] = useState<string | null>(null);
  const [luckyDispense, setLuckyDispense] = useState<{
    tag: TagDef;
    owned: OwnedTag;
    isNew: boolean;
  } | null>(null);
  const subtitleTimerRef = useRef<number | null>(null);

  // 开发者后门指令台（按 Tab 呼出，输入 give me all 解锁全部图鉴与星盘）
  const [cheatOpen, setCheatOpen] = useState(false);
  const [cheatInput, setCheatInput] = useState('');
  const [cheatFeedback, setCheatFeedback] = useState<string | null>(null);
  const cheatInputRef = useRef<HTMLInputElement | null>(null);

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

  useEffect(() => {
    return () => {
      if (subtitleTimerRef.current !== null) {
        window.clearTimeout(subtitleTimerRef.current);
      }
    };
  }, []);

  // 全局 Tab 键呼出 / 关闭后门指令台，Esc 关闭
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        setCheatOpen((prev) => {
          const next = !prev;
          if (next) {
            setCheatFeedback(null);
            window.setTimeout(() => cheatInputRef.current?.focus(), 20);
          }
          return next;
        });
      } else if (e.key === 'Escape') {
        setCheatOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleCheatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = cheatInput.trim().toLowerCase();
    if (cmd === 'give me all') {
      updateSave((prev) => {
        const ownedSet = new Set(prev.ownedTags.map((o) => o.tagId));
        const missingOwned = TAG_CATALOG.filter((t) => !ownedSet.has(t.tagId)).map((t) =>
          createOwnedTag(t.tagId, t.rarity, 'master-ball')
        );
        return {
          ...prev,
          starterClaimed: true,
          ownedTags: [...prev.ownedTags, ...missingOwned],
          discoveredTagIds: TAG_CATALOG.map((t) => t.tagId),
        };
      });
      soundEngine.playCatchSuccess(true);
      setCheatInput('');
      setCheatFeedback(null);
      setCheatOpen(false);
      showToast(`后门已开启！全部 ${TAG_CATALOG.length}/${TAG_CATALOG.length} 图鉴与星盘已解锁！`);
    } else if (cmd) {
      setCheatFeedback(`未知指令：${cheatInput.trim()}`);
    }
  };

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

  const handleResetSave = () => {
    const fresh = createInitialSave();
    saveTrainer(fresh);
    setSave(fresh);
    setLuckyCoinState('on_back');
    setLuckySubtitle(null);
    setLuckyDispense(null);
    setScreen('title');
    showToast('已重置！重新随机发放 4★ + 3★ + 2★ 初始星盘与 8 游戏币');
  };

  const handleClaimStarter = () => {
    updateSave((prev) => ({ ...prev, starterClaimed: true }));
    showToast('初始 4★/3★/2★ 星盘与 8 游戏币已入袋！');
  };

  /** 拾起藏在机台后背的 3D 幸运硬币 */
  const handlePickupLuckyCoin = () => {
    if (luckyCoinState !== 'on_back') return;
    soundEngine.playCoinInsert();
    setLuckyCoinState('holding');
    setLuckySubtitle('难道今天是幸运日');
    if (subtitleTimerRef.current !== null) {
      window.clearTimeout(subtitleTimerRef.current);
    }
    subtitleTimerRef.current = window.setTimeout(() => {
      setLuckySubtitle(null);
    }, 4500);
  };

  /** 点击正面投币口：若正手持幸运硬币则直接从出卡机掉落一张 6★ 明星卡带！ */
  const handleInsertCoin = () => {
    if (luckyCoinState === 'holding') {
      setLuckyCoinState('used');
      setLuckySubtitle(null);

      const undiscovered = MEZASTAR_SUPERSTAR_TAGS.filter(
        (t) => !save.discoveredTagIds.includes(t.tagId)
      );
      const pool = undiscovered.length > 0 ? undiscovered : MEZASTAR_SUPERSTAR_TAGS;
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      if (!chosen) return;

      const owned = createOwnedTag(chosen.tagId, chosen.rarity, 'master-ball');
      const isNew = !save.discoveredTagIds.includes(chosen.tagId);
      updateSave((prev) => ({
        ...prev,
        totalCatches: prev.totalCatches + 1,
        ownedTags: [...prev.ownedTags, owned],
        discoveredTagIds: prev.discoveredTagIds.includes(chosen.tagId)
          ? prev.discoveredTagIds
          : [...prev.discoveredTagIds, chosen.tagId],
      }));
      soundEngine.playCatchSuccess(true);
      setLuckyDispense({ tag: chosen, owned, isNew });
      return;
    }

    if (screen === 'battle' || screen === 'grass_explore') return;
    setScreen('area_select');
  };

  const handleOpenBinder = () => {
    if (screen === 'battle' || screen === 'grass_explore') return;
    setScreen(screen === 'binder' ? 'title' : 'binder');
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

  const shellLedMode: 'idle' | 'battle' | 'fever' =
    isStarterOpen || Boolean(luckyDispense) || luckyCoinState === 'holding'
      ? 'fever'
      : isActionMode
      ? cabinetSignal.ledMode
      : 'idle';

  const shellButtonsHot = isActionMode ? cabinetSignal.buttonsHot : screen === 'title' && !isStarterOpen;
  const shellDispenserGlowing =
    isStarterOpen || Boolean(luckyDispense) || (isActionMode && cabinetSignal.dispenserGlowing);

  const shellDeckPrompt = luckyCoinState === 'holding'
    ? '★ 投入幸运硬币领取明星卡带 ★'
    : isStarterOpen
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
      luckyCoinVisible={luckyCoinState === 'on_back'}
      hasLuckyCoin={luckyCoinState === 'holding'}
      luckySubtitle={luckySubtitle}
      onPickupLuckyCoin={handlePickupLuckyCoin}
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
          initialUse3dModel
          onRecordCatch={handleRecordCatch}
          onRecordEscape={handleRecordBattleEscape}
          onCabinetSignal={setCabinetSignal}
          onExit={() => setScreen('title')}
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
          onResetSave={handleResetSave}
        />
      )}

      {/* ==================== 游艺机主屏：统一视觉系统的双模式主界面 ==================== */}
      {screen === 'title' && (
        <div
          className="relative h-full w-full flex flex-col items-center justify-between overflow-hidden px-3 py-3"
          style={{
            background:
              'radial-gradient(circle at 50% 24%, rgba(56, 189, 248, 0.42), rgba(14, 116, 144, 0.28) 38%, rgba(9, 14, 28, 0.98) 78%)',
          }}
        >
          <div className="pointer-events-none absolute inset-0 crt-scanlines opacity-55" />
          {/* 底部竞技场发光舞台圆台 */}
          <div
            className="pointer-events-none absolute inset-x-[-18%] bottom-[-6%] h-[46%] rounded-t-[50%] border-t border-cyan-300/30"
            style={{
              background:
                'radial-gradient(ellipse at 50% 18%, rgba(34, 197, 94, 0.48), rgba(6, 78, 59, 0.72) 55%, rgba(2, 6, 23, 0.98) 100%)',
            }}
          />

          {/* 顶部训练家状态卡片（统一黑曜石玻璃语言 + tabular-nums） */}
          <div className="relative z-10 w-full rounded-2xl meza-glass-card px-3 py-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0 text-left">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black tabular-nums">
                  图鉴 {save.discoveredTagIds.length}/{TAG_CATALOG.length}
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-800/95 border border-amber-300/40 text-amber-200 text-[10px] font-black tabular-nums">
                  <Coins className="w-3 h-3 text-amber-300" />
                  {save.coins} 币
                </span>
              </div>
              <h1 className="text-[15px] font-black text-white leading-snug mt-1.5 tracking-tight">
                选择模式，开启冒险对战
              </h1>
              <p className="text-[11px] text-slate-300 leading-tight mt-0.5">
                战败抓宠 +1 币，探草 {GRASS_EXPLORE_COST} 币直接捕获
              </p>
            </div>
            <img
              src={assetUrl('/assets/artwork-3d/25.png')}
              alt="皮卡丘"
              draggable={false}
              decoding="async"
              onError={(e) => handlePokemonImgError(e, 25, 'artwork')}
              className="w-14 h-14 object-contain drop-shadow-[0_6px_12px_rgba(250,204,21,0.35)] shrink-0"
            />
          </div>

          {/* 中央：当前 3 只主力宝可梦竞技台 */}
          <div className="relative z-10 flex items-end justify-center gap-3 my-auto py-2">
            <div className="pointer-events-none absolute bottom-1 w-56 h-7 rounded-full bg-cyan-400/20 blur-lg" />
            {previewTop3.map((tag, idx) => (
              <div
                key={`${tag.tagId}_${idx}`}
                className={`relative flex flex-col items-center ${idx === 0 ? 'scale-110 z-10' : 'scale-95 opacity-95'}`}
              >
                <img
                  src={tag.frontSprite}
                  alt={tag.name}
                  draggable={false}
                  decoding="async"
                  onError={(e) => handlePokemonImgError(e, tag.speciesId, 'front')}
                  className={`${
                    tag.frontSprite.includes('/sprites-3d/')
                      ? 'h-20 sprite-3d'
                      : 'h-16 pixel-art'
                  } object-contain drop-shadow-[0_8px_10px_rgba(0,0,0,0.65)]`}
                />
                <span className="mt-1 inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-slate-950/90 border border-white/20 text-[10px] font-bold text-slate-100 shadow">
                  <span className="max-w-[66px] truncate">{tag.name}</span>
                  <span className="text-amber-300 tabular-nums ml-0.5">{tag.rarity}</span>
                  <Star className="w-2.5 h-2.5 fill-amber-300 text-amber-300" />
                </span>
              </div>
            ))}
          </div>

          {/* 底部核心操作区（清晰主次层级 + 触控友好高度） */}
          <div className="relative z-10 w-full space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playCoinInsert();
                  setScreen('area_select');
                }}
                className="arcade-btn min-h-[58px] py-2.5 px-2.5 rounded-2xl bg-gradient-to-b from-rose-500 to-red-600 border border-rose-200/70 text-white shadow-[0_6px_18px_rgba(225,29,72,0.45)] flex flex-col items-center justify-center cursor-pointer"
              >
                <span className="flex items-center gap-1.5 text-sm font-black tracking-wide">
                  <Swords className="w-4 h-4" />
                  野外战斗
                </span>
                <span className="text-[10px] font-medium text-rose-100 mt-0.5">
                  胜后抓宠 · 失败 +1 币
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setScreen('grass_explore');
                }}
                className="arcade-btn min-h-[58px] py-2.5 px-2.5 rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 border border-yellow-100/80 text-slate-950 shadow-[0_6px_18px_rgba(245,158,11,0.4)] flex flex-col items-center justify-center cursor-pointer"
              >
                <span className="flex items-center gap-1.5 text-sm font-black tracking-wide">
                  <Trees className="w-4 h-4" />
                  野外探草
                </span>
                <span className="text-[10px] font-bold text-amber-950/90 mt-0.5">
                  {GRASS_EXPLORE_COST} 币随机捕获
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setScreen('binder');
              }}
              className="arcade-btn w-full min-h-[40px] py-2 px-3 rounded-xl font-bold text-xs text-slate-100 bg-slate-950/90 hover:bg-slate-900 border border-white/20 flex items-center justify-center gap-2 cursor-pointer tabular-nums"
            >
              <BookOpen className="w-4 h-4 text-cyan-300" />
              <span>明星图鉴 & 星盘册</span>
              <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-200 text-[10px] font-black">
                {save.discoveredTagIds.length}/{TAG_CATALOG.length}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* 开始游戏必得：4★ + 3★ + 2★ 随机星盘欢迎弹窗 */}
      {isStarterOpen && (
        <StarterPackModal starterOwned={save.ownedTags} onClaim={handleClaimStarter} />
      )}

      {/* 幸运硬币彩蛋：出卡机掉落 6★ 明星卡带演出弹窗 */}
      {luckyDispense && (
        <DispenseModal
          tag={luckyDispense.tag}
          owned={luckyDispense.owned}
          isNew={luckyDispense.isNew}
          discoveredCount={save.discoveredTagIds.length}
          totalCatalogCount={TAG_CATALOG.length}
          customDropBanner="★ 幸运硬币生效！出卡口正在掉落明星卡带 ★"
          onConfirm={() => {
            const name = luckyDispense.tag.name;
            setLuckyDispense(null);
            showToast(`已收下幸运明星卡带【${name} (6★)】！`);
          }}
        />
      )}

      {/* 按 Tab 呼出的隐藏后门指令台（输入 give me all 开启全部图鉴） */}
      {cheatOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[1000] flex items-start justify-center pt-16 bg-slate-950/60 backdrop-blur-xs px-4"
            onClick={() => setCheatOpen(false)}
          >
            <form
              onSubmit={handleCheatSubmit}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl bg-slate-950/96 border border-cyan-400/50 shadow-[0_20px_50px_rgba(0,0,0,0.85)] p-3 space-y-2"
            >
              <div className="flex items-center justify-between text-[11px] font-mono text-cyan-300">
                <span className="flex items-center gap-1.5 font-bold">
                  <Terminal className="w-3.5 h-3.5" />
                  DEV CONSOLE
                </span>
                <span className="text-slate-400">Enter 执行 · Tab / Esc 关闭</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={cheatInputRef}
                  type="text"
                  value={cheatInput}
                  onChange={(e) => {
                    setCheatInput(e.target.value);
                    if (cheatFeedback) setCheatFeedback(null);
                  }}
                  placeholder="输入控制台指令..."
                  autoComplete="off"
                  spellCheck={false}
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 font-mono text-sm text-emerald-300 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-black cursor-pointer transition-colors"
                >
                  执行
                </button>
              </div>
              {cheatFeedback && (
                <div className="text-[11px] font-mono text-rose-400 px-1">{cheatFeedback}</div>
              )}
            </form>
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
