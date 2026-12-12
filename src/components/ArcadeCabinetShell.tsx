import React, { useEffect, useState } from 'react';
import { Coins, QrCode, Volume2, VolumeX } from 'lucide-react';
import { emitArcadeButton, type ArcadeButtonId } from '../engine/arcadeBus';
import { soundEngine } from '../engine/sound';
import { TAG_CATALOG } from '../data/tags';
import { assetUrl } from '../utils/assetUrl';
import type { GameScreen, TrainerSave } from '../types/game';

interface ArcadeCabinetShellProps {
  screen: GameScreen;
  save: TrainerSave;
  ledMode?: 'idle' | 'battle' | 'fever';
  deckPrompt?: string;
  buttonsHot?: boolean;
  dispenserGlowing?: boolean;
  onInsertCoin: () => void;
  onOpenBinder: () => void;
  children: React.ReactNode;
}

/**
 * 3D 透视正视视角《宝可梦》立式游艺机（伪 3D 纵深立体结构）：
 * - 上段：高耸竖立的顶部异形招牌 + 红白黑精灵球立式大屏（带两侧立体厚度侧翼）
 * - 中下段：真正向前伸出、CSS 3D `rotateX(32deg)` 前倾透视的立体实体控制台
 *          （里窄外宽近大远小：红甲板 3 蓝槽 -> 深灰 Pokémon 横梁 -> 宽大饱满的双放射圆盘「决定」按键 + 前唇厚度边 + 向下阴影）
 * - 最底段：退在控制台阴影之下的垂直纯白下机身（游戏币投币器 + 亮蓝二维码小屏 + 金属出卡口）
 */
export const ArcadeCabinetShell: React.FC<ArcadeCabinetShellProps> = ({
  screen,
  save,
  ledMode = 'idle',
  deckPrompt = '左:野外战斗 · 右:探草',
  buttonsHot = false,
  dispenserGlowing = false,
  onInsertCoin,
  onOpenBinder,
  children,
}) => {
  const [muted, setMuted] = useState(soundEngine.isMuted());
  const [pressedBtn, setPressedBtn] = useState<ArcadeButtonId | null>(null);
  const [coinFlash, setCoinFlash] = useState(false);

  const toggleMute = () => {
    const next = !muted;
    soundEngine.setMuted(next);
    setMuted(next);
  };

  const triggerPhysicalButton = (btn: ArcadeButtonId) => {
    setPressedBtn(btn);
    window.setTimeout(() => setPressedBtn((cur) => (cur === btn ? null : cur)), 100);
    emitArcadeButton(btn);
  };

  // 全局键盘 A / D 按下时，下方实体左/右大圆盘同步产生下陷视觉反馈（输入搜索框时跳过）
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.repeat) return;
      if (e.code === 'KeyA') {
        setPressedBtn('BTN_A');
        window.setTimeout(() => setPressedBtn((cur) => (cur === 'BTN_A' ? null : cur)), 100);
      } else if (e.code === 'KeyD') {
        setPressedBtn('BTN_B');
        window.setTimeout(() => setPressedBtn((cur) => (cur === 'BTN_B' ? null : cur)), 100);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleCoinClick = () => {
    soundEngine.playCoinInsert();
    setCoinFlash(true);
    window.setTimeout(() => setCoinFlash(false), 380);
    onInsertCoin();
  };

  return (
    <div className="relative h-full w-full flex items-center justify-center overflow-hidden arcade-hall-bg sm:py-1.5 sm:px-3">
      {/* 模拟电玩城左右邻机红蓝条纹墙背景装饰（呼应实拍电玩厅氛围！） */}
      <div
        className="pointer-events-none hidden md:block absolute inset-y-0 left-0 w-24 opacity-20"
        style={{
          backgroundImage: 'repeating-linear-gradient(90deg, #dc2626 0 18px, #1d4ed8 18px 36px)',
        }}
      />
      <div
        className="pointer-events-none hidden md:block absolute inset-y-0 right-0 w-24 opacity-20"
        style={{
          backgroundImage: 'repeating-linear-gradient(90deg, #dc2626 0 18px, #1d4ed8 18px 36px)',
        }}
      />

      {/* ==================== 3D 透视正视游艺机主体 ==================== */}
      <div
        className="relative h-full w-full max-w-[446px] flex flex-col items-center justify-between"
        style={{ perspective: '1050px' }}
      >
        {/* ==================== A. 上半立式机箱（顶牌 + 红白精灵球竖屏，带左右立体侧壁） ==================== */}
        <div
          className="relative z-10 w-[94%] sm:w-[92%] flex-1 min-h-0 flex flex-col rounded-t-[24px] overflow-hidden shadow-[0_18px_50px_rgba(0,0,0,0.88)] border-x-[3px] border-neutral-900"
          style={{
            transform: 'rotateX(-1.5deg)',
            transformOrigin: 'bottom center',
          }}
        >
          {/* 1. 顶部异形灯箱招牌板（精准分层布局，素材零互相遮挡） */}
          <header className="relative z-20 shrink-0 h-[62px] cabinet-topper-bg border-b-[3px] border-neutral-900 overflow-hidden shadow-[inset_0_2px_6px_rgba(255,255,255,0.92)]">
            <svg
              viewBox="0 0 440 64"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 w-full h-full"
            >
              <polygon
                points="26,8 30,18 42,19 33,26 36,37 26,31 16,37 19,26 10,19 22,18"
                fill="#fde047"
                stroke="#ffffff"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <polygon
                points="60,6 64,14 73,15 66,20 68,29 60,24 52,29 54,20 47,15 56,14"
                fill="#facc15"
                stroke="#ffffff"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              <circle cx="366" cy="34" r="34" fill="rgba(255,255,255,0.28)" />
            </svg>

            {/* 左：伊布（避开上方双星与中间牌匾） */}
            <img
              src={assetUrl('/assets/artwork/133.png')}
              alt="伊布"
              draggable={false}
              className="pointer-events-none absolute left-1.5 bottom-0 w-10 h-10 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.35)]"
            />
            {/* 左中：皮卡丘（独立占位不压牌匾） */}
            <img
              src={assetUrl('/assets/artwork/25.png')}
              alt="皮卡丘"
              draggable={false}
              className="pointer-events-none absolute left-[64px] bottom-0 w-12 h-12 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.3)]"
            />
            {/* 右：可达鸭（避开最右静音按钮与中央牌匾） */}
            <img
              src={assetUrl('/assets/artwork/54.png')}
              alt="可达鸭"
              draggable={false}
              className="pointer-events-none absolute right-[46px] bottom-0 w-13 h-13 object-contain drop-shadow-[0_3px_5px_rgba(0,0,0,0.3)]"
            />

            <div className="relative z-10 h-full flex items-end justify-center pb-1.5 pt-2">
              <div className="relative flex flex-col items-center">
                <div className="w-12 h-2.5 rounded-t-full bg-gradient-to-b from-red-500 to-red-600 border-t-2 border-x-2 border-neutral-900 -mb-0.5 relative z-0 flex items-end justify-center">
                  <span className="w-2.5 h-1.5 rounded-t-full bg-white border-t border-x border-neutral-900" />
                </div>
                <div className="relative z-10 px-4 py-0.5 rounded-xl bg-gradient-to-b from-slate-900 via-blue-950 to-slate-950 border-[2.5px] border-yellow-300 shadow-[0_2px_0_#0f172a,0_0_14px_rgba(250,204,21,0.5)] flex items-center gap-1.5">
                  <span
                    className="text-lg font-black tracking-[0.15em] text-white leading-none"
                    style={{
                      WebkitTextStroke: '0.8px #0f172a',
                      textShadow: '0 2px 0 #1d4ed8',
                    }}
                  >
                    宝可梦
                  </span>
                  <span className="px-1 py-0.5 rounded bg-gradient-to-r from-amber-300 to-yellow-400 text-slate-950 text-[8px] font-black tracking-widest uppercase">
                    ARCADE
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={toggleMute}
              className="absolute top-1.5 right-2 z-20 p-1.5 rounded-full bg-slate-950/80 hover:bg-slate-900 border border-white/40 text-white cursor-pointer shadow"
              title={muted ? '开启游艺机音效' : '静音'}
            >
              {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-amber-300" />}
            </button>
          </header>

          {/* 2. 红上 / 黑腰 / 白下 精灵球立式大屏幕框 */}
          <div className="relative flex-1 min-h-0 flex flex-col">
            <div className="pointer-events-none absolute inset-0 flex flex-col">
              <div className="h-[50%] bg-gradient-to-b from-red-500 via-red-600 to-red-700 shadow-[inset_0_3px_8px_rgba(255,255,255,0.45)]" />
              <div className="h-[9px] bg-neutral-950 shrink-0" />
              <div className="flex-1 bg-gradient-to-b from-white via-slate-100 to-slate-200 shadow-[inset_0_-3px_6px_rgba(100,116,139,0.4)]" />
            </div>

            {ledMode === 'fever' && (
              <div className="pointer-events-none absolute inset-0 ring-4 ring-inset ring-amber-300/85 animate-pulse z-20" />
            )}

            <main className="relative z-10 flex-1 min-h-0 mx-3 mt-2 mb-2 rounded-[13px] bg-neutral-950 p-[3.5px] shadow-[inset_0_3px_10px_rgba(0,0,0,0.9),0_2px_4px_rgba(0,0,0,0.35)] flex flex-col overflow-hidden">
              <div className="relative flex-1 min-h-0 rounded-[9px] overflow-hidden bg-slate-950">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-5 bg-gradient-to-b from-white/[0.06] to-transparent z-30" />
                {children}
              </div>
            </main>
          </div>
        </div>

        {/* ==================== B. 3D 向前凸伸倾斜的物理控制台（rotateX 前倾透视，里窄外宽！） ==================== */}
        <div
          className="relative z-30 w-full shrink-0 -mt-1 select-none"
          style={{ perspective: '680px' }}
        >
          {/* 3D 前倾台面本体 */}
          <div
            className="relative w-[96%] mx-auto rounded-b-[18px] overflow-hidden shadow-[0_14px_24px_rgba(0,0,0,0.85)] border-x-[2px] border-neutral-900"
            style={{
              transform: 'rotateX(28deg)',
              transformOrigin: 'top center',
            }}
          >
            {/* 1) 红色卡盘甲板（左白扫描窗 + 中 1/2/3 三条发光亮蓝卡槽 + 右二维码） */}
            <div className="relative bg-gradient-to-b from-red-600 via-red-500 to-red-600 px-3.5 pt-2 pb-2 border-t-2 border-red-300/70 shadow-[inset_0_4px_10px_rgba(0,0,0,0.35)]">
              <div className="mx-auto w-28 h-[3px] rounded-full bg-neutral-950/75 mb-1.5" />

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onOpenBinder();
                  }}
                  title="扫描打开 200 宠图鉴"
                  className={`relative w-[62px] h-[44px] rounded-xl bg-white border-2 transition-all cursor-pointer flex flex-col items-center justify-center overflow-hidden shadow-[inset_0_0_10px_rgba(56,189,248,0.5),0_2px_4px_rgba(0,0,0,0.4)] ${
                    screen === 'binder' ? 'border-amber-300 ring-2 ring-amber-300' : 'border-slate-300'
                  }`}
                >
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-4 bg-cyan-400/20 animate-ir-scan" />
                  <span className="text-[8px] font-black text-slate-700 leading-none">星盘图鉴</span>
                  <span className="text-[10px] font-mono font-black text-sky-600 leading-tight mt-0.5">
                    {save.discoveredTagIds.length}/{TAG_CATALOG.length}
                  </span>
                </button>

                {/* 3 条标志性发光蓝槽 1 / 2 / 3 */}
                <div className="flex-1 rounded-2xl bg-gradient-to-b from-neutral-900 to-neutral-950 px-2.5 py-1.5 border border-neutral-700 shadow-[inset_0_4px_10px_rgba(0,0,0,0.92)]">
                  <div className="grid grid-cols-3 gap-2">
                    {(['SLOT_1', 'SLOT_2', 'SLOT_3'] as const).map((slotId, i) => (
                      <button
                        key={slotId}
                        type="button"
                        onPointerDown={() => triggerPhysicalButton(slotId)}
                        title={`蓝槽 ${i + 1}`}
                        className={`relative h-[38px] rounded-full cabinet-blue-lane flex flex-col items-center justify-start pt-1 cursor-pointer transition-transform ${
                          pressedBtn === slotId ? 'scale-95 brightness-125' : 'hover:brightness-110'
                        }`}
                      >
                        <span className="text-[10px] font-black text-white drop-shadow leading-none">
                          {i + 1}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onOpenBinder();
                  }}
                  title="星盘收纳册"
                  className="w-[42px] h-[44px] rounded-lg bg-white border-2 border-neutral-800 flex items-center justify-center cursor-pointer shadow"
                >
                  <QrCode className="w-5 h-5 text-neutral-900" />
                </button>
              </div>
            </div>

            {/* 2) 深灰 Pokémon 浮雕掌托条 */}
            <div className="relative h-[19px] bg-gradient-to-b from-zinc-700 via-zinc-800 to-zinc-900 border-y border-black/85 flex items-center justify-center">
              <span className="text-[11px] font-black tracking-[0.22em] text-zinc-400/80">Pokémon</span>
            </div>

            {/* 3) 黑色双超大放射圆盘「决定」按键（键盘映射 A / D） + 中央蓝L / 红R 倒梯形区 */}
            <div className="relative bg-gradient-to-b from-neutral-900 via-zinc-950 to-black px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onPointerDown={() => triggerPhysicalButton('BTN_A')}
                  title="左大圆盘「决定」键 (键盘 A)"
                  className={`cabinet-turntable-disc relative w-[124px] h-[66px] rounded-full border-[3px] border-neutral-950 flex items-center justify-center cursor-pointer shrink-0 ${
                    pressedBtn === 'BTN_A' ? 'is-pressed' : ''
                  } ${buttonsHot ? 'cabinet-turntable-hot' : ''}`}
                >
                  <span className="w-[54px] h-[28px] rounded-full bg-gradient-to-b from-white via-slate-100 to-slate-300 border-2 border-slate-500/80 shadow flex items-center justify-center gap-0.5 text-[11px] font-black text-slate-800">
                    决定<span className="text-[9px] text-blue-600">(A)</span>
                  </span>
                </button>

                <div className="flex-1 min-w-[106px] flex flex-col items-center justify-center bg-gradient-to-b from-white via-slate-100 to-slate-200 rounded-xl px-1.5 py-1.5 border-2 border-neutral-700 shadow-inner">
                  <div className="flex items-center justify-center gap-1.5 w-full">
                    <button
                      type="button"
                      onPointerDown={() => triggerPhysicalButton('LEFT')}
                      className={`arcade-btn flex-1 py-1.5 rounded-md bg-gradient-to-b from-sky-400 to-blue-600 border border-blue-200 text-white text-[10px] font-black leading-none cursor-pointer ${
                        pressedBtn === 'LEFT' ? 'is-pressed' : ''
                      }`}
                    >
                      ◀ L
                    </button>
                    <button
                      type="button"
                      onPointerDown={() => triggerPhysicalButton('RIGHT')}
                      className={`arcade-btn flex-1 py-1.5 rounded-md bg-gradient-to-b from-rose-400 to-red-600 border border-rose-200 text-white text-[10px] font-black leading-none cursor-pointer ${
                        pressedBtn === 'RIGHT' ? 'is-pressed' : ''
                      }`}
                    >
                      R ▶
                    </button>
                  </div>
                  <div className="mt-1 text-[8.5px] font-black text-slate-700 max-w-[116px] truncate text-center">
                    {deckPrompt}
                  </div>
                </div>

                <button
                  type="button"
                  onPointerDown={() => triggerPhysicalButton('BTN_B')}
                  title="右大圆盘「决定」键 (键盘 D)"
                  className={`cabinet-turntable-disc relative w-[124px] h-[66px] rounded-full border-[3px] border-neutral-950 flex items-center justify-center cursor-pointer shrink-0 ${
                    pressedBtn === 'BTN_B' ? 'is-pressed' : ''
                  } ${buttonsHot ? 'cabinet-turntable-hot' : ''}`}
                >
                  <span className="w-[54px] h-[28px] rounded-full bg-gradient-to-b from-white via-slate-100 to-slate-300 border-2 border-slate-500/80 shadow flex items-center justify-center gap-0.5 text-[11px] font-black text-slate-800">
                    决定<span className="text-[9px] text-orange-600">(D)</span>
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* 3D 控制台实体厚度前唇（强化凸出桌沿立体感！） */}
          <div className="relative z-20 w-full h-[10px] -mt-[14px] rounded-b-xl bg-gradient-to-b from-zinc-700 via-neutral-900 to-black border-t border-white/25 shadow-[0_6px_14px_rgba(0,0,0,0.8)]" />
        </div>

        {/* ==================== C. 退在控制台阴影之下的垂直纯白下机身前板 ==================== */}
        <div className="relative z-10 w-[94%] sm:w-[92%] shrink-0 bg-gradient-to-b from-slate-300 via-white to-slate-100 px-3.5 pt-2.5 pb-2 rounded-b-[20px] border-x-[3px] border-b-[3px] border-neutral-900 shadow-[inset_0_8px_12px_rgba(0,0,0,0.22)] flex items-center justify-between gap-2 select-none">
          {/* 左侧：游戏币余额标牌 + 金属投币器 */}
          <button
            type="button"
            onClick={handleCoinClick}
            title="投币进入野外战斗"
            className={`flex items-center gap-1.5 px-2 py-1 rounded-xl border transition-all cursor-pointer ${
              coinFlash
                ? 'bg-amber-300 border-amber-500 scale-95 shadow-[0_0_16px_rgba(250,204,21,0.9)]'
                : 'bg-slate-200/90 hover:bg-amber-100 border-slate-400'
            }`}
          >
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-yellow-400 border border-neutral-900 text-[10px] font-black text-neutral-950 leading-none">
              <Coins className="w-3 h-3" />
              {save.coins}
            </span>
            <span className="w-4 h-5 rounded-[3px] bg-gradient-to-b from-zinc-300 via-zinc-400 to-zinc-500 border border-zinc-600 flex items-center justify-center shadow-inner">
              <span className="w-[2.5px] h-3 rounded-full bg-neutral-950" />
            </span>
          </button>

          {/* 中央：蓝光二维码小屏 + 实体出卡口指示 */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenBinder();
              }}
              title="扫码进入 200 宠图鉴"
              className="p-1 rounded-lg bg-neutral-900 border-2 border-fuchsia-400/80 shadow-[0_0_10px_rgba(56,189,248,0.45)] cursor-pointer hover:scale-105 transition-transform"
            >
              <span className="w-5 h-5 rounded bg-sky-400 flex items-center justify-center">
                <QrCode className="w-3.5 h-3.5 text-slate-950" />
              </span>
            </button>

            <div
              className={`px-2.5 py-1 rounded-lg border-2 text-[9px] font-black tracking-wider transition-all ${
                dispenserGlowing
                  ? 'bg-gradient-to-r from-amber-300 via-fuchsia-400 to-cyan-300 text-slate-950 border-white shadow-[0_0_18px_rgba(250,204,21,0.95)] animate-pulse'
                  : 'bg-neutral-900 text-slate-300 border-slate-600 shadow-inner'
              }`}
            >
              {dispenserGlowing ? '★ 星盘掉落中 ★' : '出卡口 · DISPENSER'}
            </div>
          </div>

          {/* 右侧：等级与持有星盘数 */}
          <div className="flex flex-col items-end leading-tight">
            <span className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[8px] font-black">
              Lv.{save.level}
            </span>
            <span className="text-[8px] font-mono font-bold text-slate-500 mt-0.5">
              {save.ownedTags.length} 枚星盘
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
