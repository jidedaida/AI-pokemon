import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, OrbitControls, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import type { ArcadeButtonId } from '../engine/arcadeBus';
import { ClassicArcadeHallDecor } from './ClassicArcadeHallDecor';

export type CabinetCameraMode = 'front' | 'angled' | 'orbit';

/** 逻辑游戏屏幕固定像素尺寸（与 3D 屏幕玻璃 2.18 : 3.24 严格同比例） */
export const CABINET_SCREEN_LOGICAL_W = 370;
export const CABINET_SCREEN_LOGICAL_H = 550;

const SCREEN_WORLD_W = 2.18;
const SCREEN_WORLD_H = 3.24;

export interface ArcadeCabinet3DSceneProps {
  cameraMode: CabinetCameraMode;
  ledMode: 'idle' | 'battle' | 'fever';
  buttonsHot: boolean;
  dispenserGlowing: boolean;
  pressedBtn: ArcadeButtonId | null;
  coins: number;
  discoveredCount: number;
  totalCatalog: number;
  deckPrompt: string;
  /** 机台后背幸运硬币是否尚在（未拾起） */
  luckyCoinVisible: boolean;
  /** 玩家是否正手持幸运硬币等待投入投币口 */
  hasLuckyCoin: boolean;
  /** 指向实时可游玩游戏屏幕容器，由 useFrame 直接写入精确 4 点 CSS matrix3d 投影（零重渲染） */
  screenOverlayRef: React.RefObject<HTMLDivElement | null>;
  onTriggerButton: (btn: ArcadeButtonId) => void;
  onInsertCoin: () => void;
  onPickupLuckyCoin: () => void;
  onOpenBinder: () => void;
}

/** 精确闭式 4 点单应性矩阵：将 (0,0)-(W,H) 矩形严格贴合至 3D 屏幕玻璃投影后的 4 个屏幕像素角点 */
function computeQuadMatrix3d(
  w: number,
  h: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number
): string | null {
  // 顺时针背面剔除检查
  const cross = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
  if (cross <= 20) return null;

  const dx1 = x1 - x3;
  const dx2 = x2 - x3;
  const dx3 = x0 - x1 + x3 - x2;
  const dy1 = y1 - y3;
  const dy2 = y2 - y3;
  const dy3 = y0 - y1 + y3 - y2;
  const det = dx1 * dy2 - dx2 * dy1;
  if (Math.abs(det) < 1e-5) return null;

  const g = (dx3 * dy2 - dx2 * dy3) / det;
  const hVal = (dx1 * dy3 - dx3 * dy1) / det;

  const a = x1 - x0 + g * x1;
  const b = x2 - x0 + hVal * x2;
  const c = x0;
  const d = y1 - y0 + g * y1;
  const e = y2 - y0 + hVal * y2;
  const f = y0;

  const h00 = a / w;
  const h10 = d / w;
  const h20 = g / w;
  const h01 = b / h;
  const h11 = e / h;
  const h21 = hVal / h;

  const n = (v: number) => (Math.abs(v) < 1e-10 ? '0' : v.toFixed(8));
  return `matrix3d(${n(h00)},${n(h10)},0,${n(h20)},${n(h01)},${n(h11)},0,${n(h21)},0,0,1,0,${n(c)},${n(f)},0,1)`;
}

/** 生成纯 CanvasTexture（零 <Html> 嵌套 React Root） */
function useCanvasTexture(
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  width: number,
  height: number,
  deps: React.DependencyList
): THREE.CanvasTexture {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) draw(ctx, width, height);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  return texture;
}

/** 3D 倒角金属五角星（招牌两侧装饰） */
const FloatingStar: React.FC<{ position: [number, number, number]; scale?: number; speed?: number }> = ({
  position,
  scale = 0.13,
  speed = 1.4,
}) => {
  const ref = useRef<THREE.Mesh>(null);
  const shape = useMemo(() => {
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 1 : 0.45;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    }
    s.closePath();
    return s;
  }, []);

  useFrame((state, delta) => {
    if (!ref.current) return;
    ref.current.rotation.y += delta * speed;
    ref.current.position.y = position[1] + Math.sin(state.clock.elapsedTime * 2.1 + position[0]) * 0.032;
  });

  return (
    <mesh ref={ref} position={position} scale={scale} castShadow>
      <extrudeGeometry args={[shape, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05 }]} />
      <meshPhysicalMaterial
        color="#fde047"
        emissive="#f59e0b"
        emissiveIntensity={0.55}
        metalness={0.7}
        roughness={0.18}
        clearcoat={1}
      />
    </mesh>
  );
};

/** 实体 3D 半透明亚克力发光大圆盘「决定」按键（铬金属外圈 + 放射轮盘贴图 + 物理下陷反馈） */
const PhysicalDomeButton: React.FC<{
  position: [number, number, number];
  label: string;
  subLabel: string;
  ringColor: string;
  accentColor: string;
  pressed: boolean;
  hot: boolean;
  onClick: () => void;
}> = ({ position, label, subLabel, ringColor, accentColor, pressed, hot, onClick }) => {
  const capRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);

  const capTexture = useCanvasTexture(
    (ctx, w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      // 放射街机圆盘底纹
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, w * 0.48, (i * Math.PI) / 4, ((i + 0.5) * Math.PI) / 4);
        ctx.closePath();
        ctx.fillStyle = i % 2 === 0 ? ringColor : accentColor;
        ctx.globalAlpha = 0.24;
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 外发光双环
      ctx.beginPath();
      ctx.arc(cx, cy, w * 0.44, 0, Math.PI * 2);
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 18;
      ctx.stroke();

      // 中心立体白胶囊底
      ctx.beginPath();
      ctx.arc(cx, cy, w * 0.31, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#cbd5e1';
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.font = '900 50px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, cy - 14);

      ctx.fillStyle = accentColor;
      ctx.font = '900 34px monospace';
      ctx.fillText(`(${subLabel})`, cx, cy + 36);
    },
    256,
    256,
    [label, subLabel, ringColor, accentColor]
  );

  useFrame((state, delta) => {
    if (!capRef.current) return;
    const targetY = pressed ? -0.05 : hovered ? 0.012 : 0;
    capRef.current.position.y = THREE.MathUtils.lerp(capRef.current.position.y, targetY, Math.min(delta * 26, 1));
    if (hot && !pressed) {
      const pulse = 1 + Math.sin(state.clock.elapsedTime * 7.5) * 0.022;
      capRef.current.scale.set(pulse, 1, pulse);
    } else {
      capRef.current.scale.set(1, 1, 1);
    }
  });

  return (
    <group position={position}>
      {/* 拉丝铬金属外环底座 */}
      <mesh position={[0, 0.012, 0]} castShadow>
        <cylinderGeometry args={[0.315, 0.35, 0.065, 36]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.22} metalness={0.85} />
      </mesh>
      {/* LED 内光环 */}
      <mesh position={[0, 0.046, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.265, 0.305, 36]} />
        <meshStandardMaterial
          color={ringColor}
          emissive={ringColor}
          emissiveIntensity={pressed ? 2.2 : hot ? 1.45 : hovered ? 1.15 : 0.45}
        />
      </mesh>

      {/* 可按压高亮清漆键帽 */}
      <group
        ref={capRef}
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = 'auto';
        }}
      >
        <mesh position={[0, 0.058, 0]} castShadow>
          <cylinderGeometry args={[0.255, 0.275, 0.085, 36]} />
          <meshPhysicalMaterial
            color="#ffffff"
            emissive={hot || hovered ? ringColor : '#38bdf8'}
            emissiveIntensity={pressed ? 0.7 : hot ? 0.35 : hovered ? 0.28 : 0.08}
            roughness={0.1}
            clearcoat={1}
            clearcoatRoughness={0.05}
          />
        </mesh>
        <mesh position={[0, 0.102, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.248, 36]} />
          <meshPhysicalMaterial map={capTexture} roughness={0.14} clearcoat={1} clearcoatRoughness={0.06} />
        </mesh>
      </group>
    </group>
  );
};

/** 实体 3D 下沉式发光星盘蓝槽（1 / 2 / 3 卡槽，带导轨棱边与底部光带） */
const TagSlot3D: React.FC<{
  position: [number, number, number];
  index: number;
  pressed: boolean;
  onClick: () => void;
}> = ({ position, index, pressed, onClick }) => {
  const [hovered, setHovered] = useState(false);

  const slotTex = useCanvasTexture(
    (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#7dd3fc');
      grad.addColorStop(0.4, '#0ea5e9');
      grad.addColorStop(1, '#0369a1');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, w - 8, h - 8);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 54px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(index), w / 2, h / 2);
    },
    128,
    72,
    [index]
  );

  return (
    <group
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      {/* 槽口金属凹框 */}
      <RoundedBox args={[0.41, 0.028, 0.22]} radius={0.01} smoothness={3} position={[0, -0.008, 0]}>
        <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.3} />
      </RoundedBox>
      {/* 发光亚克力槽道 */}
      <RoundedBox args={[0.36, 0.036, 0.18]} radius={0.014} smoothness={3} position={[0, pressed ? -0.006 : 0.004, 0]}>
        <meshPhysicalMaterial
          color="#0ea5e9"
          emissive="#38bdf8"
          emissiveIntensity={pressed ? 1.9 : hovered ? 1.45 : 0.9}
          roughness={0.12}
          clearcoat={1}
        />
      </RoundedBox>
      <mesh position={[0, pressed ? 0.014 : 0.024, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.31, 0.14]} />
        <meshBasicMaterial map={slotTex} />
      </mesh>
    </group>
  );
};

/** 平躺在游戏机背面地面上的 3D 幸运硬币（如同不小心掉在机台后方无人问津，点击可拾起） */
const LuckyCoin3D: React.FC<{
  position: [number, number, number];
  onPickup: () => void;
}> = ({ position, onPickup }) => {
  const coinRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);

  const coinFaceTex = useCanvasTexture(
    (ctx, w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      const grad = ctx.createRadialGradient(cx * 0.78, cy * 0.72, 10, cx, cy, w * 0.52);
      grad.addColorStop(0, '#fef3c7');
      grad.addColorStop(0.58, '#eab308');
      grad.addColorStop(1, '#92400e');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // 硬币外圈压边
      ctx.beginPath();
      ctx.arc(cx, cy, w * 0.43, 0, Math.PI * 2);
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 8;
      ctx.stroke();

      // 中央五角星浮雕
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? w * 0.24 : w * 0.105;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = '#fef9c3';
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 4;
      ctx.stroke();
    },
    256,
    256,
    []
  );

  useFrame((_, delta) => {
    if (!coinRef.current) return;
    // 平时静静平躺在地面上；鼠标悬停时微微抬起产生“准备拾起”的手感
    const targetY = position[1] + (hovered ? 0.032 : 0);
    coinRef.current.position.y = THREE.MathUtils.lerp(coinRef.current.position.y, targetY, Math.min(delta * 12, 1));
    const targetScale = hovered ? 1.12 : 1.0;
    const curScale = THREE.MathUtils.lerp(coinRef.current.scale.x, targetScale, Math.min(delta * 12, 1));
    coinRef.current.scale.set(curScale, curScale, curScale);
  });

  return (
    <group>
      {/* 贴地柔和硬币投影 */}
      <mesh position={[position[0], position[1] - 0.015, position[2]]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.2, 24]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.48} />
      </mesh>

      <group
        ref={coinRef}
        position={position}
        rotation={[0, 0.42, 0]}
        onClick={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'auto';
          onPickup();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = 'auto';
        }}
      >
        {/* 扩大一点隐形拾取热区，方便在地面视角精准点到 */}
        <mesh position={[0, 0.02, 0]} visible={false}>
          <cylinderGeometry args={[0.28, 0.28, 0.08, 16]} />
          <meshBasicMaterial />
        </mesh>

        {/* 平躺的金属金币主体 */}
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[0.165, 0.165, 0.028, 36]} />
          <meshPhysicalMaterial
            color="#eab308"
            emissive="#b45309"
            emissiveIntensity={hovered ? 0.65 : 0.18}
            metalness={0.9}
            roughness={0.22}
            clearcoat={0.85}
          />
        </mesh>
        {/* 朝上的硬币浮雕顶面 */}
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.158, 36]} />
          <meshStandardMaterial map={coinFaceTex} metalness={0.72} roughness={0.26} />
        </mesh>
      </group>
    </group>
  );
};

/** 重建模的高真实度 3D 宝可梦游艺机（PBR 车漆清漆 + 拉丝铝边 + 侧身彩绘 + 实时屏幕投影） */
const MezastarCabinetMesh: React.FC<ArcadeCabinet3DSceneProps> = ({
  cameraMode,
  ledMode,
  buttonsHot,
  dispenserGlowing,
  pressedBtn,
  coins,
  discoveredCount,
  totalCatalog,
  deckPrompt,
  luckyCoinVisible,
  hasLuckyCoin,
  screenOverlayRef,
  onTriggerButton,
  onInsertCoin,
  onPickupLuckyCoin,
  onOpenBinder,
}) => {
  const cabinetRef = useRef<THREE.Group>(null);
  const screenPlaneRef = useRef<THREE.Mesh>(null);
  const ledLeftMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const ledRightMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const scanBeamRef = useRef<THREE.Mesh>(null);
  const chuteFlapRef = useRef<THREE.Mesh>(null);
  const chuteMatRef = useRef<THREE.MeshStandardMaterial>(null);

  // 复用临时向量，避免每帧 GC
  const projVecs = useMemo(
    () => ({
      tl: new THREE.Vector3(),
      tr: new THREE.Vector3(),
      bl: new THREE.Vector3(),
      br: new THREE.Vector3(),
      center: new THREE.Vector3(),
      normal: new THREE.Vector3(),
      toCam: new THREE.Vector3(),
      quat: new THREE.Quaternion(),
    }),
    []
  );

  const ledColor = useMemo(() => {
    if (ledMode === 'fever') return new THREE.Color('#facc15');
    if (ledMode === 'battle') return new THREE.Color('#f97316');
    return new THREE.Color('#38bdf8');
  }, [ledMode]);

  // 1. 顶部灯箱招牌高清贴图
  const marqueeTexture = useCanvasTexture(
    (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(0.5, '#1e3a8a');
      grad.addColorStop(1, '#0f172a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // 斜向星芒高光
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.beginPath();
      ctx.moveTo(w * 0.18, 0);
      ctx.lineTo(w * 0.34, 0);
      ctx.lineTo(w * 0.22, h);
      ctx.lineTo(w * 0.06, h);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 9;
      ctx.strokeRect(7, 7, w - 14, h - 14);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 50px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('宝可梦 · 游艺机', w / 2, h * 0.44);

      ctx.fillStyle = '#fde047';
      ctx.font = '800 18px monospace';
      ctx.fillText('POKÉMON · 3D ARCADE', w / 2, h * 0.78);
    },
    512,
    144,
    []
  );

  // 2. 机台左右侧面彩绘涂装贴图（斜角/360° 观赏时展现真实电玩街机质感）
  const sideArtTexture = useCanvasTexture(
    (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#b91c1c');
      grad.addColorStop(0.44, '#991b1b');
      grad.addColorStop(0.46, '#09090b');
      grad.addColorStop(0.52, '#09090b');
      grad.addColorStop(0.54, '#e2e8f0');
      grad.addColorStop(1, '#cbd5e1');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // 赛车斜切金蓝条纹
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.14);
      ctx.lineTo(w, h * 0.06);
      ctx.lineTo(w, h * 0.11);
      ctx.lineTo(0, h * 0.19);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.62);
      ctx.lineTo(w, h * 0.56);
      ctx.lineTo(w, h * 0.64);
      ctx.lineTo(0, h * 0.7);
      ctx.closePath();
      ctx.fill();

      // 侧面精灵球圆徽
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.49, 54, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = '#09090b';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.49, 20, 0, Math.PI * 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
    },
    256,
    512,
    []
  );

  // 3. 立体扬声器打孔金属网贴图
  const speakerTexture = useCanvasTexture(
    (ctx, w, h) => {
      ctx.fillStyle = '#111827';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#020617';
      for (let y = 8; y < h; y += 10) {
        for (let x = 8; x < w; x += 10) {
          ctx.beginPath();
          ctx.arc(x, y, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 4;
      ctx.strokeRect(3, 3, w - 6, h - 6);
    },
    160,
    72,
    []
  );

  // 4. 左侧扫描窗贴图
  const scannerTexture = useCanvasTexture(
    (ctx, w, h) => {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 6;
      ctx.strokeRect(5, 5, w - 10, h - 10);
      ctx.fillStyle = '#0f172a';
      ctx.font = '900 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('星盘图鉴', w / 2, h * 0.36);
      ctx.fillStyle = '#0284c7';
      ctx.font = '900 30px monospace';
      ctx.fillText(`${discoveredCount}/${totalCatalog}`, w / 2, h * 0.72);
    },
    192,
    128,
    [discoveredCount, totalCatalog]
  );

  // 5. 右侧 QR 窗贴图
  const qrPadTexture = useCanvasTexture(
    (ctx, w, h) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = '#0f172a';
      const cells = 7;
      const cell = (w - 32) / cells;
      for (let r = 0; r < cells; r++) {
        for (let c = 0; c < cells; c++) {
          if ((r < 2 && c < 2) || (r < 2 && c > 4) || (r > 4 && c < 2) || (r + c) % 2 === 0) {
            ctx.fillRect(16 + c * cell, 16 + r * cell, cell - 2, cell - 2);
          }
        }
      }
    },
    128,
    128,
    []
  );

  // 6. 中央 L/R 方向键与状态提示条贴图
  const lrTex = useCanvasTexture(
    (ctx, w, h) => {
      const gradL = ctx.createLinearGradient(0, 0, 0, h);
      gradL.addColorStop(0, '#38bdf8');
      gradL.addColorStop(1, '#1d4ed8');
      ctx.fillStyle = gradL;
      ctx.fillRect(0, 0, w / 2 - 4, h);

      const gradR = ctx.createLinearGradient(0, 0, 0, h);
      gradR.addColorStop(0, '#fb7185');
      gradR.addColorStop(1, '#dc2626');
      ctx.fillStyle = gradR;
      ctx.fillRect(w / 2 + 4, 0, w / 2 - 4, h);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 40px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('◀ L', w * 0.25, h / 2);
      ctx.fillText('R ▶', w * 0.75, h / 2);
    },
    256,
    96,
    []
  );

  const promptStripTex = useCanvasTexture(
    (ctx, w, h) => {
      ctx.fillStyle = '#09090b';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      ctx.strokeRect(2, 2, w - 4, h - 4);
      ctx.fillStyle = '#fde047';
      ctx.font = '800 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(deckPrompt.slice(0, 22), w / 2, h / 2);
    },
    320,
    56,
    [deckPrompt]
  );

  // 7. 投币口与出卡口贴图（持有幸运硬币时高亮金色提示投入）
  const coinDoorTex = useCanvasTexture(
    (ctx, w, h) => {
      ctx.fillStyle = hasLuckyCoin ? '#451a03' : '#1e293b';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = hasLuckyCoin ? '#fde047' : '#94a3b8';
      ctx.lineWidth = hasLuckyCoin ? 7 : 5;
      ctx.strokeRect(4, 4, w - 8, h - 8);

      if (hasLuckyCoin) {
        ctx.fillStyle = '#fde047';
        ctx.font = '900 22px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★ 投入幸运币 ★', w / 2, 36);
        ctx.fillStyle = '#fef08a';
        ctx.font = '800 16px sans-serif';
        ctx.fillText('掉落 6★ 明星卡带', w / 2, h - 26);
      } else {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(16, 18, 56, 36);
        ctx.fillStyle = '#0f172a';
        ctx.font = '900 20px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('投币', 44, 36);

        ctx.fillStyle = '#fde047';
        ctx.font = '900 26px monospace';
        ctx.fillText(`${coins} 币`, w * 0.72, 36);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 15px monospace';
        ctx.fillText('INSERT COIN', w / 2, h - 22);
      }
    },
    192,
    112,
    [coins, hasLuckyCoin]
  );

  const dispenserTex = useCanvasTexture(
    (ctx, w, h) => {
      ctx.fillStyle = '#09090b';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = dispenserGlowing ? '#facc15' : '#38bdf8';
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = dispenserGlowing ? '#fde047' : '#bae6fd';
      ctx.font = '900 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(dispenserGlowing ? '★ 星盘掉落中 ★' : '出卡口 · DISPENSER', w / 2, h / 2);
    },
    256,
    96,
    [dispenserGlowing]
  );

  // 8. 背面散热百叶与铭牌贴图
  const backPanelTex = useCanvasTexture(
    (ctx, w, h) => {
      ctx.fillStyle = '#18181b';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#09090b';
      for (let i = 0; i < 14; i++) {
        ctx.fillRect(48, 60 + i * 18, w - 96, 8);
      }
      ctx.fillStyle = '#334155';
      ctx.fillRect(68, h - 120, w - 136, 72);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '800 18px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('MEZASTAR · MODEL MS-03', w / 2, h - 88);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 14px monospace';
      ctx.fillText('AC 100V-240V · 3D CABINET', w / 2, h - 64);
    },
    320,
    512,
    []
  );

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;

    // 1. 轻微鼠标 3D 视差（游玩视角下自然微倾，360° 自由旋转时交由 OrbitControls）
    if (cabinetRef.current) {
      const targetRotY = cameraMode === 'front' ? state.pointer.x * 0.045 : 0;
      const targetRotX = cameraMode === 'front' ? -state.pointer.y * 0.02 : 0;
      cabinetRef.current.rotation.y = THREE.MathUtils.lerp(cabinetRef.current.rotation.y, targetRotY, Math.min(delta * 6, 1));
      cabinetRef.current.rotation.x = THREE.MathUtils.lerp(cabinetRef.current.rotation.x, targetRotX, Math.min(delta * 6, 1));
    }

    // 2. 侧边 LED 灯带呼吸脉冲
    const ledIntensity = ledMode === 'fever' ? 1.65 + Math.sin(t * 8) * 0.6 : 1.05 + Math.sin(t * 2.8) * 0.25;
    if (ledLeftMatRef.current) {
      ledLeftMatRef.current.color.lerp(ledColor, delta * 6);
      ledLeftMatRef.current.emissive.lerp(ledColor, delta * 6);
      ledLeftMatRef.current.emissiveIntensity = ledIntensity;
    }
    if (ledRightMatRef.current) {
      ledRightMatRef.current.color.lerp(ledColor, delta * 6);
      ledRightMatRef.current.emissive.lerp(ledColor, delta * 6);
      ledRightMatRef.current.emissiveIntensity = ledIntensity;
    }

    // 3. 红外扫描窗激光扫线
    if (scanBeamRef.current) {
      scanBeamRef.current.position.z = -0.36 + Math.sin(t * 3.2) * 0.13;
    }

    // 4. 出卡口翻盖与发光反馈
    if (chuteFlapRef.current) {
      const targetFlapRot = dispenserGlowing ? -0.45 : 0;
      chuteFlapRef.current.rotation.x = THREE.MathUtils.lerp(chuteFlapRef.current.rotation.x, targetFlapRot, delta * 10);
    }
    if (chuteMatRef.current) {
      chuteMatRef.current.emissiveIntensity = dispenserGlowing ? 1.35 + Math.sin(t * 8) * 0.65 : 0.22;
    }

    // 5. 精确投影实时游戏屏幕容器到 3D 显示器玻璃的 4 个像素角点（零 React 重渲染，60FPS 严丝合缝）
    const overlay = screenOverlayRef.current;
    const plane = screenPlaneRef.current;
    if (overlay && plane) {
      plane.updateWorldMatrix(true, false);
      const { tl, tr, bl, br, center, normal, toCam, quat } = projVecs;
      const hw = SCREEN_WORLD_W / 2;
      const hh = SCREEN_WORLD_H / 2;

      center.set(0, 0, 0).applyMatrix4(plane.matrixWorld);
      plane.getWorldQuaternion(quat);
      normal.set(0, 0, 1).applyQuaternion(quat).normalize();
      toCam.copy(state.camera.position).sub(center).normalize();

      const facingDot = normal.dot(toCam);
      if (facingDot < 0.22) {
        overlay.style.opacity = '0';
        overlay.style.pointerEvents = 'none';
      } else {
        tl.set(-hw, hh, 0).applyMatrix4(plane.matrixWorld).project(state.camera);
        tr.set(hw, hh, 0).applyMatrix4(plane.matrixWorld).project(state.camera);
        bl.set(-hw, -hh, 0).applyMatrix4(plane.matrixWorld).project(state.camera);
        br.set(hw, -hh, 0).applyMatrix4(plane.matrixWorld).project(state.camera);

        const vw = state.size.width;
        const vh = state.size.height;
        const x0 = (tl.x * 0.5 + 0.5) * vw;
        const y0 = (-tl.y * 0.5 + 0.5) * vh;
        const x1 = (tr.x * 0.5 + 0.5) * vw;
        const y1 = (-tr.y * 0.5 + 0.5) * vh;
        const x2 = (bl.x * 0.5 + 0.5) * vw;
        const y2 = (-bl.y * 0.5 + 0.5) * vh;
        const x3 = (br.x * 0.5 + 0.5) * vw;
        const y3 = (-br.y * 0.5 + 0.5) * vh;

        const mat3d = computeQuadMatrix3d(
          CABINET_SCREEN_LOGICAL_W,
          CABINET_SCREEN_LOGICAL_H,
          x0,
          y0,
          x1,
          y1,
          x2,
          y2,
          x3,
          y3
        );
        if (mat3d) {
          overlay.style.transform = mat3d;
          overlay.style.opacity = '1';
          overlay.style.pointerEvents = 'auto';
        } else {
          overlay.style.opacity = '0';
          overlay.style.pointerEvents = 'none';
        }
      }
    }
  });

  return (
    <group ref={cabinetRef} position={[0, -0.05, 0]}>
      {/* ==================== 1. 立式主机箱结构（清漆车漆红/白外壳 + 彩绘侧板 + 铝边装饰） ==================== */}
      {/* 主机箱结构内核 */}
      <RoundedBox args={[2.56, 4.75, 1.44]} radius={0.1} smoothness={4} position={[0, 0.44, -0.68]} castShadow receiveShadow>
        <meshStandardMaterial color="#18181b" roughness={0.42} metalness={0.35} />
      </RoundedBox>

      {/* 左右侧面彩绘涂装板（让 3D 斜角与 360° 旋转极具街机工业美感） */}
      <mesh position={[-1.29, 0.44, -0.68]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[1.34, 4.55]} />
        <meshPhysicalMaterial map={sideArtTexture} roughness={0.22} clearcoat={0.85} clearcoatRoughness={0.12} />
      </mesh>
      <mesh position={[1.29, 0.44, -0.68]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[1.34, 4.55]} />
        <meshPhysicalMaterial map={sideArtTexture} roughness={0.22} clearcoat={0.85} clearcoatRoughness={0.12} />
      </mesh>

      {/* 背面散热百叶与型号铭牌 */}
      <mesh position={[0, 0.44, -1.406]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[2.36, 4.4]} />
        <meshStandardMaterial map={backPanelTex} roughness={0.5} metalness={0.35} />
      </mesh>

      {/* 平躺在机台背面地面上的幸运硬币（如同不小心掉在角落无人问津，360° 绕到机台后方可发现拾起） */}
      {luckyCoinVisible && (
        <LuckyCoin3D position={[0.46, -3.37, -1.68]} onPickup={onPickupLuckyCoin} />
      )}

      {/* 上半高亮车漆红精灵球面罩 */}
      <RoundedBox args={[2.68, 2.08, 0.28]} radius={0.09} smoothness={4} position={[0, 1.54, -0.02]} castShadow>
        <meshPhysicalMaterial color="#dc2626" roughness={0.16} metalness={0.12} clearcoat={1} clearcoatRoughness={0.06} />
      </RoundedBox>

      {/* 下半珍珠白注塑清漆面罩 */}
      <RoundedBox args={[2.68, 1.74, 0.28]} radius={0.09} smoothness={4} position={[0, -0.39, -0.02]} castShadow>
        <meshPhysicalMaterial color="#f8fafc" roughness={0.18} metalness={0.05} clearcoat={0.95} clearcoatRoughness={0.08} />
      </RoundedBox>

      {/* 左右独立黑腰带护甲（严格贴合机箱外侧，绝不横穿遮挡显示器玻璃） */}
      <RoundedBox args={[0.24, 0.16, 0.34]} radius={0.03} smoothness={3} position={[-1.24, 0.5, 0.01]} castShadow>
        <meshStandardMaterial color="#09090b" roughness={0.28} metalness={0.55} />
      </RoundedBox>
      <RoundedBox args={[0.24, 0.16, 0.34]} radius={0.03} smoothness={3} position={[1.24, 0.5, 0.01]} castShadow>
        <meshStandardMaterial color="#09090b" roughness={0.28} metalness={0.55} />
      </RoundedBox>

      {/* 左右拉丝铝 T-Molding 金属包边与嵌入式半透明 LED 灯带 */}
      <mesh position={[-1.35, 0.65, 0.02]}>
        <boxGeometry args={[0.04, 3.82, 0.14]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.2} />
      </mesh>
      <mesh position={[1.35, 0.65, 0.02]}>
        <boxGeometry args={[0.04, 3.82, 0.14]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.2} />
      </mesh>
      <mesh position={[-1.33, 0.65, 0.09]}>
        <boxGeometry args={[0.045, 3.68, 0.05]} />
        <meshStandardMaterial ref={ledLeftMatRef} color="#38bdf8" emissive="#38bdf8" emissiveIntensity={1.1} />
      </mesh>
      <mesh position={[1.33, 0.65, 0.09]}>
        <boxGeometry args={[0.045, 3.68, 0.05]} />
        <meshStandardMaterial ref={ledRightMatRef} color="#38bdf8" emissive="#38bdf8" emissiveIntensity={1.1} />
      </mesh>

      {/* 下沉式防眩光黑框屏幕罩 + 实时投影锚点玻璃面 */}
      <RoundedBox args={[2.32, 3.38, 0.12]} radius={0.06} smoothness={3} position={[0, 0.58, 0.085]}>
        <meshStandardMaterial color="#050811" roughness={0.22} metalness={0.45} />
      </RoundedBox>
      <mesh ref={screenPlaneRef} position={[0, 0.58, 0.148]}>
        <planeGeometry args={[SCREEN_WORLD_W, SCREEN_WORLD_H]} />
        <meshPhysicalMaterial color="#020617" roughness={0.08} metalness={0.1} clearcoat={1} />
      </mesh>

      {/* ==================== 2. 顶部异形灯箱招牌 + 精灵球皇冠 + 立体双扬声器 ==================== */}
      <group position={[0, 2.74, 0.02]}>
        {/* 流线型蓝色顶篷灯箱 */}
        <RoundedBox args={[2.86, 0.58, 0.64]} radius={0.12} smoothness={4} castShadow>
          <meshPhysicalMaterial
            color="#0284c7"
            emissive="#0ea5e9"
            emissiveIntensity={0.28}
            roughness={0.16}
            clearcoat={1}
            clearcoatRoughness={0.08}
          />
        </RoundedBox>
        {/* 顶篷铝金属上檐饰条 */}
        <RoundedBox args={[2.92, 0.06, 0.68]} radius={0.02} smoothness={3} position={[0, 0.29, 0.02]}>
          <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.18} />
        </RoundedBox>

        {/* 中央精灵球皇冠凸雕 */}
        <group position={[0, 0.34, 0.22]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.24, 0.24, 0.56, 24, 1, false, 0, Math.PI]} />
            <meshPhysicalMaterial color="#ef4444" roughness={0.14} clearcoat={1} />
          </mesh>
          <mesh position={[0, 0.05, 0.22]}>
            <sphereGeometry args={[0.075, 20, 20]} />
            <meshStandardMaterial color="#ffffff" emissive="#fef08a" emissiveIntensity={0.7} roughness={0.15} />
          </mesh>
        </group>

        {/* 正面金框铭牌 */}
        <RoundedBox args={[1.76, 0.44, 0.12]} radius={0.06} smoothness={3} position={[0, 0, 0.3]}>
          <meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={0.45} metalness={0.65} roughness={0.22} />
        </RoundedBox>
        <mesh position={[0, 0, 0.364]}>
          <planeGeometry args={[1.66, 0.38]} />
          <meshBasicMaterial map={marqueeTexture} />
        </mesh>

        {/* 招牌两侧 3D 旋转立体金星 */}
        <FloatingStar position={[-1.16, 0.04, 0.36]} scale={0.135} speed={1.5} />
        <FloatingStar position={[1.16, 0.04, 0.36]} scale={0.135} speed={-1.5} />

        {/* 顶篷下方斜倾立体声扬声器网罩 */}
        <group position={[-0.78, -0.34, 0.2]} rotation={[0.35, 0, 0]}>
          <mesh>
            <planeGeometry args={[0.64, 0.18]} />
            <meshStandardMaterial map={speakerTexture} roughness={0.4} metalness={0.6} />
          </mesh>
        </group>
        <group position={[0.78, -0.34, 0.2]} rotation={[0.35, 0, 0]}>
          <mesh>
            <planeGeometry args={[0.64, 0.18]} />
            <meshStandardMaterial map={speakerTexture} roughness={0.4} metalness={0.6} />
          </mesh>
        </group>
      </group>

      {/* ==================== 3. 前倾凸伸 3D 物理控制台（全实机可点击交互！） ==================== */}
      <group position={[0, -1.48, 0.56]} rotation={[0.40, 0, 0]}>
        {/* 控制台厚实外壳与两侧拉丝铝护翼 */}
        <RoundedBox args={[2.76, 0.3, 1.38]} radius={0.075} smoothness={4} position={[0, -0.09, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#18181b" roughness={0.32} metalness={0.45} />
        </RoundedBox>
        <RoundedBox args={[0.07, 0.31, 1.4]} radius={0.025} smoothness={3} position={[-1.38, -0.08, 0]}>
          <meshStandardMaterial color="#e2e8f0" metalness={0.88} roughness={0.22} />
        </RoundedBox>
        <RoundedBox args={[0.07, 0.31, 1.4]} radius={0.025} smoothness={3} position={[1.38, -0.08, 0]}>
          <meshStandardMaterial color="#e2e8f0" metalness={0.88} roughness={0.22} />
        </RoundedBox>

        {/* 上半亮红车漆星盘甲板 */}
        <RoundedBox args={[2.68, 0.06, 0.58]} radius={0.03} smoothness={3} position={[0, 0.07, -0.36]} castShadow>
          <meshPhysicalMaterial color="#dc2626" roughness={0.16} clearcoat={1} clearcoatRoughness={0.08} />
        </RoundedBox>

        {/* 左侧红外星盘扫描窗（可点击直接打开图鉴 + 动态扫描激光） */}
        <group
          position={[-0.98, 0.11, -0.36]}
          onClick={(e) => {
            e.stopPropagation();
            onOpenBinder();
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto';
          }}
        >
          <RoundedBox args={[0.5, 0.045, 0.38]} radius={0.02} smoothness={3}>
            <meshPhysicalMaterial color="#ffffff" roughness={0.1} clearcoat={1} />
          </RoundedBox>
          <mesh position={[0, 0.024, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.46, 0.34]} />
            <meshBasicMaterial map={scannerTexture} />
          </mesh>
        </group>
        {/* 扫描激光动态细线 */}
        <mesh ref={scanBeamRef} position={[-0.98, 0.137, -0.36]}>
          <boxGeometry args={[0.44, 0.005, 0.014]} />
          <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={2.2} transparent opacity={0.75} />
        </mesh>

        {/* 中央黑色卡槽槽座 + 3 条发光亮蓝槽道 */}
        <RoundedBox args={[1.38, 0.06, 0.38]} radius={0.03} smoothness={3} position={[0, 0.1, -0.36]}>
          <meshStandardMaterial color="#09090b" roughness={0.35} metalness={0.5} />
        </RoundedBox>
        {(['SLOT_1', 'SLOT_2', 'SLOT_3'] as const).map((slotId, i) => (
          <TagSlot3D
            key={slotId}
            position={[-0.44 + i * 0.44, 0.135, -0.36]}
            index={i + 1}
            pressed={pressedBtn === slotId}
            onClick={() => onTriggerButton(slotId)}
          />
        ))}

        {/* 右侧 QR 扫码窗 */}
        <group
          position={[0.98, 0.11, -0.36]}
          onClick={(e) => {
            e.stopPropagation();
            onOpenBinder();
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto';
          }}
        >
          <RoundedBox args={[0.42, 0.045, 0.38]} radius={0.02} smoothness={3}>
            <meshStandardMaterial color="#0f172a" roughness={0.25} metalness={0.4} />
          </RoundedBox>
          <mesh position={[0, 0.024, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.34, 0.34]} />
            <meshBasicMaterial map={qrPadTexture} />
          </mesh>
        </group>

        {/* 中央拉丝深灰掌托分隔条 */}
        <RoundedBox args={[2.68, 0.04, 0.09]} radius={0.015} smoothness={3} position={[0, 0.09, -0.04]}>
          <meshStandardMaterial color="#3f3f46" metalness={0.7} roughness={0.3} />
        </RoundedBox>

        {/* 下半哑光黑双圆盘「决定」操作台 */}
        <RoundedBox args={[2.68, 0.06, 0.7]} radius={0.03} smoothness={3} position={[0, 0.07, 0.31]}>
          <meshStandardMaterial color="#0f172a" roughness={0.32} metalness={0.35} />
        </RoundedBox>

        <PhysicalDomeButton
          position={[-0.86, 0.1, 0.31]}
          label="决定"
          subLabel="A"
          ringColor="#facc15"
          accentColor="#2563eb"
          pressed={pressedBtn === 'BTN_A'}
          hot={buttonsHot}
          onClick={() => onTriggerButton('BTN_A')}
        />

        <PhysicalDomeButton
          position={[0.86, 0.1, 0.31]}
          label="决定"
          subLabel="D"
          ringColor="#38bdf8"
          accentColor="#ea580c"
          pressed={pressedBtn === 'BTN_B'}
          hot={buttonsHot}
          onClick={() => onTriggerButton('BTN_B')}
        />

        {/* 中央 L / R 实体方向键 + 动态指令提示条 */}
        <group position={[0, 0.12, 0.24]}>
          <RoundedBox
            args={[0.36, 0.07, 0.24]}
            radius={0.02}
            smoothness={3}
            position={[-0.2, pressedBtn === 'LEFT' ? -0.025 : 0, 0]}
            onClick={(e) => {
              e.stopPropagation();
              onTriggerButton('LEFT');
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'auto';
            }}
          >
            <meshPhysicalMaterial color="#2563eb" emissive="#3b82f6" emissiveIntensity={0.45} roughness={0.18} clearcoat={0.9} />
          </RoundedBox>
          <RoundedBox
            args={[0.36, 0.07, 0.24]}
            radius={0.02}
            smoothness={3}
            position={[0.2, pressedBtn === 'RIGHT' ? -0.025 : 0, 0]}
            onClick={(e) => {
              e.stopPropagation();
              onTriggerButton('RIGHT');
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'auto';
            }}
          >
            <meshPhysicalMaterial color="#dc2626" emissive="#ef4444" emissiveIntensity={0.45} roughness={0.18} clearcoat={0.9} />
          </RoundedBox>
          <mesh position={[0, 0.038, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.72, 0.2]} />
            <meshBasicMaterial map={lrTex} />
          </mesh>
          {/* 实时操作指令小屏 */}
          <mesh position={[0, -0.015, 0.24]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.88, 0.15]} />
            <meshBasicMaterial map={promptStripTex} />
          </mesh>
        </group>

        {/* 前唇镀铬防撞条与底部氛围灯 */}
        <RoundedBox args={[2.72, 0.05, 0.06]} radius={0.02} smoothness={3} position={[0, -0.04, 0.69]}>
          <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
        </RoundedBox>
      </group>

      {/* ==================== 4. 底部纯白立式下机身（拉丝钢投币门 + 翻盖出卡口 + 金属踢脚板） ==================== */}
      <group position={[0, -2.52, -0.34]}>
        <RoundedBox args={[2.42, 1.56, 1.16]} radius={0.08} smoothness={4} castShadow receiveShadow>
          <meshPhysicalMaterial color="#f1f5f9" roughness={0.22} clearcoat={0.85} clearcoatRoughness={0.12} />
        </RoundedBox>

        {/* 左侧拉丝钢投币门（可点击直接投币进入野外战斗） */}
        <group
          position={[-0.72, 0.24, 0.59]}
          onClick={(e) => {
            e.stopPropagation();
            onInsertCoin();
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto';
          }}
        >
          <RoundedBox args={[0.72, 0.44, 0.07]} radius={0.02} smoothness={3}>
            <meshStandardMaterial
              color={hasLuckyCoin ? '#facc15' : '#334155'}
              emissive={hasLuckyCoin ? '#f59e0b' : '#000000'}
              emissiveIntensity={hasLuckyCoin ? 1.15 : 0}
              metalness={0.75}
              roughness={0.28}
            />
          </RoundedBox>
          <mesh position={[0, 0, 0.038]}>
            <planeGeometry args={[0.66, 0.38]} />
            <meshBasicMaterial map={coinDoorTex} />
          </mesh>
        </group>

        {/* 中右金属星盘出卡口（带透明亚克力翻盖动画） */}
        <group position={[0.38, 0.24, 0.58]}>
          <RoundedBox args={[1.04, 0.42, 0.12]} radius={0.03} smoothness={3}>
            <meshStandardMaterial
              ref={chuteMatRef}
              color="#0f172a"
              emissive={dispenserGlowing ? '#fbbf24' : '#38bdf8'}
              emissiveIntensity={0.25}
              metalness={0.75}
              roughness={0.22}
            />
          </RoundedBox>
          <mesh position={[0, 0, 0.064]}>
            <planeGeometry args={[0.92, 0.33]} />
            <meshBasicMaterial map={dispenserTex} />
          </mesh>
          {/* 透明亚克力出卡翻盖 */}
          <mesh ref={chuteFlapRef} position={[0, 0.15, 0.08]}>
            <boxGeometry args={[0.92, 0.26, 0.016]} />
            <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.28} roughness={0.08} clearcoat={1} />
          </mesh>
        </group>

        {/* 不锈钢防踢底板 + 4 只工业防滑橡胶机脚 */}
        <RoundedBox args={[2.46, 0.22, 1.2]} radius={0.02} smoothness={3} position={[0, -0.68, 0.02]}>
          <meshStandardMaterial color="#64748b" metalness={0.85} roughness={0.28} />
        </RoundedBox>
        {[
          [-1.0, -0.84, 0.42],
          [1.0, -0.84, 0.42],
          [-1.0, -0.84, -0.42],
          [1.0, -0.84, -0.42],
        ].map(([x, y, z], idx) => (
          <mesh key={idx} position={[x, y, z]}>
            <cylinderGeometry args={[0.12, 0.14, 0.12, 16]} />
            <meshStandardMaterial color="#09090b" roughness={0.7} />
          </mesh>
        ))}
      </group>
    </group>
  );
};

/** 丝滑相机视角控制器（支持正视游玩 / 3D 斜角游玩 / 360° 自由旋转） */
const CameraRig: React.FC<{ cameraMode: CabinetCameraMode }> = ({ cameraMode }) => {
  const prevMode = useRef<CabinetCameraMode>(cameraMode);
  const targetPos = useMemo(() => new THREE.Vector3(0, 0.18, 7.75), []);
  const targetLook = useMemo(() => new THREE.Vector3(0, 0.12, 0), []);

  useFrame((state, delta) => {
    const modeChanged = prevMode.current !== cameraMode;
    prevMode.current = cameraMode;

    if (cameraMode === 'front') {
      targetPos.set(0, 0.08, 8.6);
      targetLook.set(0, 0.06, 0);
      state.camera.position.lerp(targetPos, Math.min(delta * 6, 1));
      state.camera.lookAt(targetLook);
    } else if (cameraMode === 'angled') {
      targetPos.set(2.2, 0.34, 8.65);
      targetLook.set(0, 0.05, 0);
      state.camera.position.lerp(targetPos, Math.min(delta * 5.5, 1));
      state.camera.lookAt(targetLook);
    } else if (modeChanged && cameraMode === 'orbit') {
      state.camera.position.set(3.4, 0.65, 9.2);
      state.camera.lookAt(0, -0.05, 0);
    }
  });

  return null;
};

export const ArcadeCabinet3DScene: React.FC<ArcadeCabinet3DSceneProps> = (props) => {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [2.2, 0.34, 8.65], fov: 38 }}
      gl={{ antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.14 }}
      className="w-full h-full"
    >
      <CameraRig cameraMode={props.cameraMode} />

      {/* 纯离线程序化演播室环境贴图（为清漆车漆与拉丝铬金属提供真实高光反射） */}
      <Environment resolution={256}>
        <group rotation={[-Math.PI / 3, 0, 0]}>
          <Lightformer form="rect" intensity={3.2} position={[0, 5, 2]} scale={[10, 4, 1]} color="#f0f9ff" />
          <Lightformer form="rect" intensity={2.0} position={[-6, 2, 4]} rotation={[0, Math.PI / 3, 0]} scale={[6, 6, 1]} color="#38bdf8" />
          <Lightformer form="rect" intensity={2.2} position={[6, 2, 4]} rotation={[0, -Math.PI / 3, 0]} scale={[6, 6, 1]} color="#fef08a" />
          <Lightformer form="ring" intensity={1.4} position={[0, -4, 3]} scale={8} color="#fb7185" />
        </group>
      </Environment>

      {/* 精细三点棚拍光 + 霓虹电玩厅氛围补光 */}
      <ambientLight intensity={0.42} />
      <hemisphereLight args={['#e0f2fe', '#0f172a', 0.65]} />
      <directionalLight position={[4.5, 7.5, 6.5]} intensity={1.55} castShadow shadow-mapSize={[1024, 1024]} />
      <directionalLight position={[-5.5, 3, -4]} intensity={0.75} color="#38bdf8" />
      <pointLight position={[0, 3.3, 2.4]} intensity={1.2} color="#fde047" distance={9} />
      <pointLight position={[0, -1.6, 2.8]} intensity={0.95} color="#38bdf8" distance={7} />
      <pointLight position={[0.5, -2.1, -2.5]} intensity={1.15} color="#fef08a" distance={6.5} />

      <MezastarCabinetMesh {...props} />

      {/* 两侧经典街机厅纯装饰框体（拳皇 '97 / 三国志Ⅱ / 街头霸王 II / 合金弹头，无需交互） */}
      <ClassicArcadeHallDecor />

      {/* 暗色反光电玩厅地板 + 柔影 + 霓虹网格 */}
      <mesh position={[0, -3.45, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[22, 56]} />
        <meshStandardMaterial color="#070b14" roughness={0.28} metalness={0.55} />
      </mesh>
      <ContactShadows position={[0, -3.44, 0]} opacity={0.72} scale={20} blur={2.2} far={6} />
      <gridHelper args={[32, 36, '#1d4ed8', '#0f172a']} position={[0, -3.43, 0]} />

      {props.cameraMode === 'orbit' && (
        <OrbitControls
          enableDamping
          dampingFactor={0.07}
          minDistance={4.8}
          maxDistance={15.5}
          maxPolarAngle={Math.PI * 0.54}
          target={[0, -0.05, 0]}
        />
      )}
    </Canvas>
  );
};
