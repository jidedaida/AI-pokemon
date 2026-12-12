import React, { useEffect, useRef, useState } from 'react';
import { Coins, Compass, Gamepad2, Orbit, Volume2, VolumeX } from 'lucide-react';
import { emitArcadeButton, type ArcadeButtonId } from '../engine/arcadeBus';
import { soundEngine } from '../engine/sound';
import { TAG_CATALOG } from '../data/tags';
import type { GameScreen, TrainerSave } from '../types/game';
import {
  ArcadeCabinet3DScene,
  CABINET_SCREEN_LOGICAL_H,
  CABINET_SCREEN_LOGICAL_W,
  type CabinetCameraMode,
} from './ArcadeCabinet3DScene';
import { ShinyText, SpotlightDock } from './ReactBitsEffects';

interface ArcadeCabinetShellProps {
  screen: GameScreen;
  save: TrainerSave;
  ledMode?: 'idle' | 'battle' | 'fever';
  deckPrompt?: string;
  buttonsHot?: boolean;
  dispenserGlowing?: boolean;
  luckyCoinVisible?: boolean;
  hasLuckyCoin?: boolean;
  luckySubtitle?: string | null;
  onPickupLuckyCoin?: () => void;
  onInsertCoin: () => void;
  onOpenBinder: () => void;
  children: React.ReactNode;
}

/**
 * 统一 React Three Fiber 真 3D 可直接游玩游艺机外壳：
 * - 底层全屏渲染高真实度 PBR 3D 宝可梦街机机台（清漆外壳、拉丝铝边、立体扬声器、彩绘侧板、3D 实体按键/卡槽/投币门/翻盖出卡口）
 * - 实时可游玩游戏画面通过 60FPS 闭式 4 点单应性 matrix3d 严丝合缝投射在 3D 显示器玻璃框内
 * - 无论正视游玩、3D 斜角游玩还是 360° 自由旋转视角，屏幕内容与下方 3D 实体按键均直接可点击游玩
 */
export const ArcadeCabinetShell: React.FC<ArcadeCabinetShellProps> = ({
  save,
  ledMode = 'idle',
  deckPrompt = '左:野外战斗 · 右:探草',
  buttonsHot = false,
  dispenserGlowing = false,
  luckyCoinVisible = false,
  hasLuckyCoin = false,
  luckySubtitle = null,
  onPickupLuckyCoin,
  onInsertCoin,
  onOpenBinder,
  children,
}) => {
  const [muted, setMuted] = useState(soundEngine.isMuted());
  const [pressedBtn, setPressedBtn] = useState<ArcadeButtonId | null>(null);
  const [cameraMode, setCameraMode] = useState<CabinetCameraMode>('angled');
  const screenOverlayRef = useRef<HTMLDivElement | null>(null);

  const toggleMute = () => {
    const next = !muted;
    soundEngine.setMuted(next);
    setMuted(next);
  };

  const triggerPhysicalButton = (btn: ArcadeButtonId) => {
    setPressedBtn(btn);
    window.setTimeout(() => setPressedBtn((cur) => (cur === btn ? null : cur)), 110);
    emitArcadeButton(btn);
  };

  // 全局键盘 A / D / 左 / 右 同步驱动 3D 实体按键物理下陷与指令分发
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.repeat) return;
      if (e.code === 'KeyA') {
        setPressedBtn('BTN_A');
        window.setTimeout(() => setPressedBtn((cur) => (cur === 'BTN_A' ? null : cur)), 110);
      } else if (e.code === 'KeyD') {
        setPressedBtn('BTN_B');
        window.setTimeout(() => setPressedBtn((cur) => (cur === 'BTN_B' ? null : cur)), 110);
      } else if (e.code === 'ArrowLeft') {
        triggerPhysicalButton('LEFT');
      } else if (e.code === 'ArrowRight') {
        triggerPhysicalButton('RIGHT');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleCoinClick = () => {
    soundEngine.playCoinInsert();
    onInsertCoin();
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0d0818]">
      {/* 背景暖调电玩厅霓虹暗角（取代冰冷科技蓝） */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 30%, rgba(236, 72, 153, 0.16), rgba(30, 16, 51, 0.72) 48%, rgba(10, 6, 20, 0.98) 88%)',
        }}
      />

      {/* ==================== 1. 全屏可交互 React Three Fiber 3D 游艺机主场景 ==================== */}
      <div className="absolute inset-0 z-10">
        <ArcadeCabinet3DScene
          cameraMode={cameraMode}
          ledMode={ledMode}
          buttonsHot={buttonsHot}
          dispenserGlowing={dispenserGlowing}
          pressedBtn={pressedBtn}
          coins={save.coins}
          discoveredCount={save.discoveredTagIds.length}
          totalCatalog={TAG_CATALOG.length}
          deckPrompt={deckPrompt}
          luckyCoinVisible={luckyCoinVisible}
          hasLuckyCoin={hasLuckyCoin}
          screenOverlayRef={screenOverlayRef}
          onTriggerButton={triggerPhysicalButton}
          onInsertCoin={handleCoinClick}
          onPickupLuckyCoin={() => onPickupLuckyCoin?.()}
          onOpenBinder={() => {
            soundEngine.playClick();
            onOpenBinder();
          }}
        />
      </div>

      {/* ==================== 2. 实时可游玩 3D 投影游戏屏幕（严格贴合 3D 机台玻璃框，支持直接点击操作） ==================== */}
      <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
        <div
          ref={screenOverlayRef}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: `${CABINET_SCREEN_LOGICAL_W}px`,
            height: `${CABINET_SCREEN_LOGICAL_H}px`,
            transformOrigin: '0 0',
            opacity: 0,
            willChange: 'transform',
          }}
          className={`pointer-events-auto rounded-[10px] overflow-hidden bg-slate-950 shadow-[inset_0_0_18px_rgba(0,0,0,0.65)] ${
            ledMode === 'fever' ? 'ring-2 ring-inset ring-amber-300/80' : ''
          }`}
        >
          {/* 防眩光屏幕微反光玻璃层 */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-white/[0.08] to-transparent z-30" />
          <div className="relative h-full w-full overflow-hidden">{children}</div>
        </div>
      </div>

      {/* ==================== 3. 左上角 React Bits 金属扫光机台标识（简洁克制） ==================== */}
      <div className="pointer-events-none fixed top-3 left-3.5 z-30 hidden sm:flex flex-col gap-0.5">
        <ShinyText
          text="宝可梦游艺机 3D 实机"
          className="text-sm font-black tracking-wide"
          speedSeconds={3.4}
        />
        <span className="text-[11px] text-slate-300/85 font-medium">
          屏幕与 3D 物理按键均可直接点击游玩
        </span>
      </div>

      {/* ==================== 4. 右上角 React Bits 追光视角控制坞 ==================== */}
      <SpotlightDock className="fixed top-3 right-3 z-30 rounded-full p-1 backdrop-blur-md shadow-2xl flex items-center gap-1">
        {(
          [
            { id: 'front', label: '正视游玩', icon: Gamepad2 },
            { id: 'angled', label: '3D 斜角', icon: Compass },
            { id: 'orbit', label: '360° 旋转', icon: Orbit },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = cameraMode === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setCameraMode(id);
              }}
              className={`relative z-10 flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                active
                  ? 'bg-amber-400 text-slate-950 shadow'
                  : 'text-slate-200 hover:bg-white/10'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={toggleMute}
          className="relative z-10 p-1.5 rounded-full text-slate-200 hover:bg-white/10 cursor-pointer transition-colors"
          title={muted ? '开启游艺机音效' : '静音'}
          aria-label={muted ? '开启音效' : '静音'}
        >
          {muted ? (
            <VolumeX className="w-3.5 h-3.5 text-rose-400" />
          ) : (
            <Volume2 className="w-3.5 h-3.5 text-amber-300" />
          )}
        </button>
      </SpotlightDock>

      {/* 拾起机台后背幸运硬币后的专属字幕 */}
      {luckySubtitle && (
        <div className="pointer-events-none fixed bottom-14 left-1/2 -translate-x-1/2 z-40 px-6 py-2.5 rounded-2xl bg-slate-950/92 border border-amber-300/75 shadow-[0_12px_36px_rgba(0,0,0,0.85)] backdrop-blur-md text-center">
          <span className="text-base sm:text-lg font-black tracking-[0.14em] text-amber-200 drop-shadow-[0_2px_8px_rgba(250,204,21,0.45)]">
            {luckySubtitle}
          </span>
        </div>
      )}

      {/* 持有幸运硬币状态条（引导回到机台正面点击投币口投入） */}
      {hasLuckyCoin && (
        <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-950/92 border border-amber-300/80 text-xs font-bold text-amber-100 shadow-2xl whitespace-nowrap">
          <Coins className="w-4 h-4 text-amber-300 shrink-0" />
          <span>已拾起幸运硬币，点击正面投币口投入</span>
          {cameraMode === 'orbit' && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setCameraMode('angled');
              }}
              className="ml-1 px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black cursor-pointer hover:bg-amber-300 transition-colors"
            >
              回到正面
            </button>
          )}
        </div>
      )}

      {/* 360° 自由旋转提示条 */}
      {cameraMode === 'orbit' && !hasLuckyCoin && (
        <div className="pointer-events-none fixed bottom-3 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 rounded-full bg-slate-950/90 border border-slate-700 text-[11px] font-medium text-slate-200 shadow-xl whitespace-nowrap">
          拖动背景 360° 旋转或滚轮缩放机台，正面朝向时屏幕与 3D 按键仍可直接游玩
        </div>
      )}
    </div>
  );
};
