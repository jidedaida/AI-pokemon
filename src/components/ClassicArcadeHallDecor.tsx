import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

type ClassicTheme = 'kof97' | 'sangokushi' | 'sf2' | 'metalslug';

function useDecorTexture(
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  width: number,
  height: number,
  deps: React.DependencyList
): THREE.CanvasTexture {
  const tex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) draw(ctx, width, height);
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    return () => {
      tex.dispose();
    };
  }, [tex]);

  return tex;
}

/** 绘制 4 款经典街机顶部发光灯箱招牌贴图 */
function drawMarquee(ctx: CanvasRenderingContext2D, w: number, h: number, theme: ClassicTheme) {
  if (theme === 'kof97') {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#7f1d1d');
    g.addColorStop(0.45, '#dc2626');
    g.addColorStop(0.75, '#ea580c');
    g.addColorStop(1, '#450a0a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // 火焰斜纹
    ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
    for (let x = -40; x < w; x += 68) {
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.lineTo(x + 30, 0);
      ctx.lineTo(x + 52, 0);
      ctx.lineTo(x + 22, h);
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.fillStyle = '#fef08a';
    ctx.font = '900 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#000000';
    ctx.shadowBlur = 12;
    ctx.fillText("拳皇 '97", w / 2, h * 0.42);
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 22px monospace';
    ctx.fillText("THE KING OF FIGHTERS '97 · NEO·GEO MVS", w / 2, h * 0.78);
  } else if (theme === 'sangokushi') {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#064e3b');
    g.addColorStop(0.35, '#991b1b');
    g.addColorStop(0.7, '#b45309');
    g.addColorStop(1, '#064e3b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // 金边云纹双框
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 3;
    ctx.strokeRect(20, 20, w - 40, h - 40);

    ctx.fillStyle = '#fef08a';
    ctx.font = '900 50px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#000000';
    ctx.shadowBlur = 14;
    ctx.fillText('三国志Ⅱ · 赤壁之战', w / 2, h * 0.43);
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#d1fae5';
    ctx.font = '900 20px monospace';
    ctx.fillText('WARRIORS OF FATE · ASTRO CITY', w / 2, h * 0.79);
  } else if (theme === 'sf2') {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, '#1e3a8a');
    g.addColorStop(0.5, '#2563eb');
    g.addColorStop(1, '#1d4ed8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.fillStyle = '#fde047';
    ctx.font = '900 48px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#b91c1c';
    ctx.shadowBlur = 10;
    ctx.fillText('STREET FIGHTER II', w / 2, h * 0.43);
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#e0f2fe';
    ctx.font = '900 22px sans-serif';
    ctx.fillText('街头霸王 · CHAMPION EDITION', w / 2, h * 0.78);
  } else {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#1c1917');
    g.addColorStop(0.5, '#713f12');
    g.addColorStop(1, '#1c1917');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // 军事黄黑警戒斜条边
    ctx.fillStyle = '#eab308';
    for (let x = 0; x < w; x += 36) {
      ctx.fillRect(x, 0, 18, 12);
      ctx.fillRect(x, h - 12, 18, 12);
    }

    ctx.fillStyle = '#fef08a';
    ctx.font = '900 50px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#dc2626';
    ctx.shadowBlur = 12;
    ctx.fillText('METAL SLUG', w / 2, h * 0.44);
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#fed7aa';
    ctx.font = '900 22px sans-serif';
    ctx.fillText('合金弹头 · SUPER VEHICLE-001', w / 2, h * 0.78);
  }
}

/** 绘制 4 款经典街机 4:3 CRT 演示画面（带像素血条、角色剪影与扫描线） */
function drawCrtScreen(ctx: CanvasRenderingContext2D, w: number, h: number, theme: ClassicTheme) {
  if (theme === 'kof97') {
    // 夕阳格斗场背景
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#1e1b4b');
    bg.addColorStop(0.52, '#9a3412');
    bg.addColorStop(0.7, '#f59e0b');
    bg.addColorStop(0.71, '#334155');
    bg.addColorStop(1, '#0f172a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // 顶部经典 KOF 双人血条 + 97 计时
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(24, 24, 170, 22);
    ctx.fillRect(w - 194, 24, 170, 22);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(28, 28, 138, 14);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(w - 166, 28, 138, 14);

    ctx.fillStyle = '#fde047';
    ctx.font = '900 32px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('60', w / 2, 46);

    // 左侧草薙京风格格斗家 + 火焰特效
    ctx.fillStyle = '#111827';
    ctx.fillRect(105, 168, 42, 118);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(112, 175, 28, 36);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(114, 152, 24, 8);
    const fire = ctx.createRadialGradient(178, 200, 6, 178, 200, 44);
    fire.addColorStop(0, '#fef08a');
    fire.addColorStop(0.45, '#f97316');
    fire.addColorStop(1, 'rgba(239,68,68,0)');
    ctx.fillStyle = fire;
    ctx.beginPath();
    ctx.arc(178, 200, 44, 0, Math.PI * 2);
    ctx.fill();

    // 右侧八神庵风格格斗家 + 苍炎特效
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(w - 155, 164, 44, 122);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(w - 148, 142, 30, 18);
    const purpleFlame = ctx.createRadialGradient(w - 186, 204, 6, w - 186, 204, 46);
    purpleFlame.addColorStop(0, '#f5d0fe');
    purpleFlame.addColorStop(0.45, '#a855f7');
    purpleFlame.addColorStop(1, 'rgba(168,85,247,0)');
    ctx.fillStyle = purpleFlame;
    ctx.beginPath();
    ctx.arc(w - 186, 204, 46, 0, Math.PI * 2);
    ctx.fill();

    // 底部能量槽 + INSERT COIN
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(36, h - 54, 110, 10);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(w - 146, h - 54, 110, 10);
    ctx.fillStyle = '#fef08a';
    ctx.font = '900 22px monospace';
    ctx.fillText('INSERT COIN · CREDIT 02', w / 2, h - 18);
  } else if (theme === 'sangokushi') {
    // 赤壁火烧连营清版过关背景
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#450a0a');
    bg.addColorStop(0.42, '#c2410c');
    bg.addColorStop(0.62, '#fbbf24');
    bg.addColorStop(0.63, '#78350f');
    bg.addColorStop(1, '#451a03');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // 远景战船与城楼剪影
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(40, 130, 90, 95);
    ctx.fillRect(340, 148, 115, 78);

    // 1P 关羽武将绿袍青龙偃月刀剪影
    ctx.fillStyle = '#15803d';
    ctx.fillRect(118, 182, 48, 102);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(126, 160, 32, 22);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(110, 250);
    ctx.lineTo(222, 168);
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(224, 164, 18, -0.5, 1.5);
    ctx.fill();

    // 敌方大将与士兵
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(325, 188, 52, 96);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(334, 164, 34, 24);

    // 顶部经典 CAPCOM 清版 UI
    ctx.fillStyle = '#fef08a';
    ctx.font = '900 22px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('1P 关羽  SCORE 128400', 22, 36);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(22, 46, 172, 16);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(25, 49, 148, 10);

    ctx.fillStyle = '#fde68a';
    ctx.textAlign = 'center';
    ctx.font = '900 24px serif';
    ctx.fillText('STAGE 1 · 博望坡之战', w / 2, h - 54);
    ctx.font = '900 20px monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('PRESS 1P OR 2P START', w / 2, h - 20);
  } else if (theme === 'sf2') {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0284c7');
    bg.addColorStop(0.55, '#38bdf8');
    bg.addColorStop(0.56, '#b45309');
    bg.addColorStop(1, '#78350f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // 经典黄红血条
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(24, 26, 180, 18);
    ctx.fillRect(w - 204, 26, 180, 18);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(24, 26, 150, 18);
    ctx.fillRect(w - 174, 26, 150, 18);

    // 波动拳蓝光
    const hadou = ctx.createRadialGradient(w * 0.5, 200, 10, w * 0.5, 200, 62);
    hadou.addColorStop(0, '#ffffff');
    hadou.addColorStop(0.45, '#38bdf8');
    hadou.addColorStop(1, 'rgba(37,99,235,0)');
    ctx.fillStyle = hadou;
    ctx.beginPath();
    ctx.arc(w * 0.5, 200, 62, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(92, 165, 48, 120);
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(w - 140, 165, 48, 120);

    ctx.fillStyle = '#fde047';
    ctx.font = '900 32px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ROUND 1 · FIGHT!', w / 2, h - 28);
  } else {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0f172a');
    bg.addColorStop(0.5, '#334155');
    bg.addColorStop(0.68, '#78716c');
    bg.addColorStop(1, '#292524');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // 经典像素 SV-001 战车剪影
    ctx.fillStyle = '#d6d3d1';
    ctx.fillRect(150, 196, 130, 62);
    ctx.fillStyle = '#78716c';
    ctx.fillRect(138, 250, 156, 32);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(274, 208, 72, 14);

    // 爆炸火球
    const boom = ctx.createRadialGradient(382, 206, 8, 382, 206, 54);
    boom.addColorStop(0, '#fef08a');
    boom.addColorStop(0.5, '#f97316');
    boom.addColorStop(1, 'rgba(239,68,68,0)');
    ctx.fillStyle = boom;
    ctx.beginPath();
    ctx.arc(382, 206, 54, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fef08a';
    ctx.font = '900 28px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('MISSION 1 START!', w / 2, 74);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '900 20px monospace';
    ctx.fillText('HEAVY MACHINE GUN! · CREDIT 04', w / 2, h - 22);
  }

  // CRT 复古扫描线与四角暗角
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let y = 0; y < h; y += 6) {
    ctx.fillRect(0, y, w, 2);
  }
  const vig = ctx.createRadialGradient(w / 2, h / 2, h * 0.28, w / 2, h / 2, w * 0.65);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.52)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
}

/** 通用经典街机 2P 摇杆与按键组（纯装饰，无交互事件） */
const ArcadeJoystick: React.FC<{ position: [number, number, number]; ballColor: string }> = ({
  position,
  ballColor,
}) => (
  <group position={position}>
    {/* 防尘垫片 */}
    <mesh position={[0, 0.01, 0]}>
      <cylinderGeometry args={[0.105, 0.115, 0.02, 20]} />
      <meshStandardMaterial color="#09090b" roughness={0.65} />
    </mesh>
    {/* 镀铬金属摇杆杆身 */}
    <mesh position={[0, 0.11, 0]}>
      <cylinderGeometry args={[0.022, 0.024, 0.2, 14]} />
      <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.14} />
    </mesh>
    {/* 三和风格高光圆头球 */}
    <mesh position={[0, 0.23, 0]}>
      <sphereGeometry args={[0.078, 20, 20]} />
      <meshPhysicalMaterial color={ballColor} roughness={0.12} clearcoat={1} clearcoatRoughness={0.05} />
    </mesh>
  </group>
);

const ArcadePushButton: React.FC<{ position: [number, number, number]; color: string }> = ({ position, color }) => (
  <group position={position}>
    <mesh position={[0, 0.012, 0]}>
      <cylinderGeometry args={[0.06, 0.066, 0.024, 18]} />
      <meshStandardMaterial color="#18181b" roughness={0.5} />
    </mesh>
    <mesh position={[0, 0.028, 0]}>
      <cylinderGeometry args={[0.048, 0.052, 0.026, 18]} />
      <meshPhysicalMaterial color={color} roughness={0.18} clearcoat={0.9} />
    </mesh>
  </group>
);

/** 经典街机电玩圆凳（放于框体前侧，增加真实街机厅生活气息） */
const ArcadeStool: React.FC<{ position: [number, number, number]; cushionColor: string }> = ({
  position,
  cushionColor,
}) => (
  <group position={position}>
    {/* 软包圆座垫 */}
    <mesh position={[0, 1.15, 0]} castShadow>
      <cylinderGeometry args={[0.42, 0.44, 0.18, 24]} />
      <meshPhysicalMaterial color={cushionColor} roughness={0.42} clearcoat={0.35} />
    </mesh>
    {/* 镀铬包边 */}
    <mesh position={[0, 1.07, 0]}>
      <cylinderGeometry args={[0.445, 0.445, 0.04, 24]} />
      <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.2} />
    </mesh>
    {/* 四根镀铬钢管腿 */}
    {[
      [-0.24, -0.24],
      [0.24, -0.24],
      [-0.24, 0.24],
      [0.24, 0.24],
    ].map(([lx, lz], i) => (
      <mesh
        key={i}
        position={[lx, 0.54, lz]}
        rotation={[lz > 0 ? 0.08 : -0.08, 0, lx > 0 ? -0.08 : 0.08]}
      >
        <cylinderGeometry args={[0.032, 0.032, 1.08, 12]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.18} />
      </mesh>
    ))}
    {/* 脚踏钢环 */}
    <mesh position={[0, 0.34, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[0.31, 0.022, 10, 24]} />
      <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.18} />
    </mesh>
  </group>
);

/**
 * 经典欧美/SNK 直立式格斗框体（拳皇 '97 Neo Geo MVS / 街头霸王 II / 合金弹头）
 * 纯装饰，不挂载任何点击或悬停事件
 */
const UprightClassicCabinet: React.FC<{
  theme: 'kof97' | 'sf2' | 'metalslug';
  position: [number, number, number];
  rotationY: number;
  withStool?: boolean;
}> = ({ theme, position, rotationY, withStool = false }) => {
  const screenMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const spec = useMemo(() => {
    if (theme === 'kof97') {
      return {
        bodyColor: '#b91c1c',
        stripeColor: '#ffffff',
        accentColor: '#facc15',
        trimColor: '#09090b',
        panelColor: '#18181b',
        stickA: '#ef4444',
        stickB: '#3b82f6',
        buttons: ['#ef4444', '#facc15', '#22c55e', '#3b82f6'],
        stoolColor: '#991b1b',
        glowColor: '#ef4444',
      };
    }
    if (theme === 'sf2') {
      return {
        bodyColor: '#1d4ed8',
        stripeColor: '#facc15',
        accentColor: '#f97316',
        trimColor: '#0f172a',
        panelColor: '#1e293b',
        stickA: '#facc15',
        stickB: '#ef4444',
        buttons: ['#ef4444', '#f8fafc', '#3b82f6', '#ef4444', '#f8fafc', '#3b82f6'],
        stoolColor: '#1e3a8a',
        glowColor: '#38bdf8',
      };
    }
    return {
      bodyColor: '#292524',
      stripeColor: '#eab308',
      accentColor: '#f97316',
      trimColor: '#eab308',
      panelColor: '#1c1917',
      stickA: '#facc15',
      stickB: '#ef4444',
      buttons: ['#ef4444', '#facc15', '#22c55e', '#f97316'],
      stoolColor: '#44403c',
      glowColor: '#f59e0b',
    };
  }, [theme]);

  const marqueeTex = useDecorTexture((ctx, w, h) => drawMarquee(ctx, w, h, theme), 512, 160, [theme]);
  const screenTex = useDecorTexture((ctx, w, h) => drawCrtScreen(ctx, w, h, theme), 512, 384, [theme]);

  useFrame((state) => {
    if (!screenMatRef.current) return;
    // 微妙 CRT 屏幕荧光呼吸闪烁
    const flicker = 0.94 + Math.sin(state.clock.elapsedTime * 3.1 + position[0]) * 0.06;
    screenMatRef.current.color.setScalar(flicker);
  });

  const isSixBtn = spec.buttons.length === 6;

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* 下机身与主立柱 */}
      <RoundedBox args={[2.12, 2.75, 1.56]} radius={0.05} smoothness={3} position={[0, 1.38, -0.08]} castShadow receiveShadow>
        <meshPhysicalMaterial color={spec.bodyColor} roughness={0.34} clearcoat={0.55} />
      </RoundedBox>

      {/* 上机身显示舱（后缩留出真实凹陷 CRT 屏幕空间，避免斜屏穿模） */}
      <RoundedBox args={[2.12, 2.32, 1.12]} radius={0.05} smoothness={3} position={[0, 3.85, -0.32]} castShadow receiveShadow>
        <meshPhysicalMaterial color={spec.bodyColor} roughness={0.34} clearcoat={0.55} />
      </RoundedBox>

      {/* 两侧经典街机彩绘条纹 + 黑色橡胶 T-Molding 封边 */}
      {[-1.07, 1.07].map((sx, idx) => (
        <group key={idx}>
          <mesh position={[sx, 2.9, -0.14]} rotation={[0, idx === 0 ? -Math.PI / 2 : Math.PI / 2, 0]}>
            <planeGeometry args={[1.22, 4.7]} />
            <meshStandardMaterial color={spec.bodyColor} roughness={0.32} />
          </mesh>
          <mesh position={[sx + (idx === 0 ? -0.008 : 0.008), 3.1, -0.14]} rotation={[0, idx === 0 ? -Math.PI / 2 : Math.PI / 2, 0]}>
            <planeGeometry args={[0.24, 4.4]} />
            <meshStandardMaterial color={spec.stripeColor} roughness={0.28} />
          </mesh>
          <mesh position={[sx + (idx === 0 ? -0.01 : 0.01), 3.1, 0.08]} rotation={[0, idx === 0 ? -Math.PI / 2 : Math.PI / 2, 0]}>
            <planeGeometry args={[0.09, 4.4]} />
            <meshStandardMaterial color={spec.accentColor} roughness={0.25} />
          </mesh>
          {/* 前沿 T-Molding 黑色橡胶封边 */}
          <RoundedBox args={[0.045, 5.55, 0.055]} radius={0.015} smoothness={2} position={[sx * 0.99, 2.8, 0.52]}>
            <meshStandardMaterial color={spec.trimColor} roughness={0.5} />
          </RoundedBox>
        </group>
      ))}

      {/* 顶部斜出背光灯箱 Marquee */}
      <group position={[0, 5.26, 0.16]} rotation={[0.16, 0, 0]}>
        <RoundedBox args={[2.16, 0.72, 0.92]} radius={0.04} smoothness={3} castShadow>
          <meshStandardMaterial color={spec.trimColor} roughness={0.36} metalness={0.35} />
        </RoundedBox>
        <mesh position={[0, 0, 0.468]}>
          <planeGeometry args={[1.96, 0.58]} />
          <meshBasicMaterial map={marqueeTex} toneMapped={false} />
        </mesh>
      </group>

      {/* 灯箱下沿双扬声器开槽 */}
      <mesh position={[0, 4.78, 0.46]} rotation={[0.25, 0, 0]}>
        <boxGeometry args={[1.92, 0.22, 0.08]} />
        <meshStandardMaterial color="#09090b" roughness={0.7} />
      </mesh>

      {/* 凹陷式 4:3 CRT 玻璃显示器 + 经典黑框 */}
      <group position={[0, 3.74, 0.44]} rotation={[-0.18, 0, 0]}>
        <RoundedBox args={[1.96, 1.54, 0.14]} radius={0.03} smoothness={3}>
          <meshStandardMaterial color="#09090b" roughness={0.4} metalness={0.3} />
        </RoundedBox>
        <mesh position={[0, 0, 0.076]}>
          <planeGeometry args={[1.68, 1.26]} />
          <meshBasicMaterial ref={screenMatRef} map={screenTex} toneMapped={false} />
        </mesh>
        {/* 弧面 CRT 反光玻璃膜 */}
        <mesh position={[0, 0, 0.085]}>
          <planeGeometry args={[1.7, 1.28]} />
          <meshPhysicalMaterial color="#ffffff" transparent opacity={0.09} roughness={0.06} clearcoat={1} />
        </mesh>
      </group>

      {/* 2P 格斗摇杆操控台 */}
      <group position={[0, 2.74, 0.88]} rotation={[0.14, 0, 0]}>
        <RoundedBox args={[2.16, 0.22, 0.94]} radius={0.04} smoothness={3} castShadow>
          <meshStandardMaterial color={spec.panelColor} roughness={0.32} metalness={0.4} />
        </RoundedBox>

        {/* 1P 摇杆与按键 */}
        <ArcadeJoystick position={[-0.78, 0.11, 0.05]} ballColor={spec.stickA} />
        {spec.buttons.map((c, bi) => {
          const row = isSixBtn ? Math.floor(bi / 3) : 0;
          const col = isSixBtn ? bi % 3 : bi;
          const bx = isSixBtn ? -0.46 + col * 0.15 : -0.54 + col * 0.145;
          const bz = isSixBtn ? -0.05 + row * 0.16 : 0.04 - Math.sin((col / 3) * Math.PI) * 0.07;
          return <ArcadePushButton key={`1p-${bi}`} position={[bx, 0.11, bz]} color={c} />;
        })}

        {/* 2P 摇杆与按键 */}
        <ArcadeJoystick position={[0.16, 0.11, 0.05]} ballColor={spec.stickB} />
        {spec.buttons.map((c, bi) => {
          const row = isSixBtn ? Math.floor(bi / 3) : 0;
          const col = isSixBtn ? bi % 3 : bi;
          const bx = isSixBtn ? 0.48 + col * 0.15 : 0.42 + col * 0.145;
          const bz = isSixBtn ? -0.05 + row * 0.16 : 0.04 - Math.sin((col / 3) * Math.PI) * 0.07;
          return <ArcadePushButton key={`2p-${bi}`} position={[bx, 0.11, bz]} color={c} />;
        })}

        {/* 1P / 2P 开始键 */}
        <ArcadePushButton position={[-0.25, 0.11, -0.32]} color="#f8fafc" />
        <ArcadePushButton position={[0.25, 0.11, -0.32]} color="#f8fafc" />
      </group>

      {/* 经典黑色铸铁双投币门（带发光红色退币键） */}
      <group position={[0, 1.38, 0.72]}>
        <RoundedBox args={[0.98, 1.18, 0.08]} radius={0.02} smoothness={2}>
          <meshStandardMaterial color="#111827" metalness={0.75} roughness={0.42} />
        </RoundedBox>
        {/* 发光 25¢ / 100¥ 投币口 */}
        {[-0.22, 0.22].map((cx, i) => (
          <group key={i} position={[cx, 0.24, 0.045]}>
            <mesh>
              <boxGeometry args={[0.16, 0.22, 0.025]} />
              <meshStandardMaterial
                color="#ef4444"
                emissive="#ef4444"
                emissiveIntensity={1.45}
                roughness={0.2}
              />
            </mesh>
            <mesh position={[0, -0.45, 0]}>
              <boxGeometry args={[0.18, 0.2, 0.03]} />
              <meshStandardMaterial color="#020617" metalness={0.8} roughness={0.35} />
            </mesh>
          </group>
        ))}
      </group>

      {/* 底部不锈钢踢脚护板 */}
      <RoundedBox args={[2.14, 0.24, 1.6]} radius={0.02} smoothness={2} position={[0, 0.12, -0.06]}>
        <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.38} />
      </RoundedBox>

      {withStool && <ArcadeStool position={[0.05, 0, 1.85]} cushionColor={spec.stoolColor} />}
    </group>
  );
};

/**
 * 经典日式 Sega Astro City 风格糖果框体（《三国志Ⅱ · 赤壁之战》）
 * 圆润珠光白玻璃钢外壳 + 标志性翡翠绿侧条 + 顶部弯弧音响招牌 + 29寸大屏 + 6键格斗面板
 */
const AstroCandyCabinet: React.FC<{
  position: [number, number, number];
  rotationY: number;
  withStool?: boolean;
}> = ({ position, rotationY, withStool = true }) => {
  const screenMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const marqueeTex = useDecorTexture((ctx, w, h) => drawMarquee(ctx, w, h, 'sangokushi'), 512, 160, []);
  const screenTex = useDecorTexture((ctx, w, h) => drawCrtScreen(ctx, w, h, 'sangokushi'), 512, 384, []);

  useFrame((state) => {
    if (!screenMatRef.current) return;
    const flicker = 0.94 + Math.sin(state.clock.elapsedTime * 2.8 + 1.4) * 0.06;
    screenMatRef.current.color.setScalar(flicker);
  });

  const btnColors = ['#10b981', '#facc15', '#ef4444', '#10b981', '#facc15', '#ef4444'];

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* 下半圆润白色玻璃钢底座 */}
      <RoundedBox args={[2.24, 2.38, 1.72]} radius={0.14} smoothness={4} position={[0, 1.2, -0.05]} castShadow receiveShadow>
        <meshPhysicalMaterial color="#f1f5f9" roughness={0.18} clearcoat={0.9} clearcoatRoughness={0.08} />
      </RoundedBox>

      {/* 上半后倾白色显示器一体壳（后缩留出 29 寸 CRT 显示空间） */}
      <RoundedBox args={[2.22, 2.28, 1.16]} radius={0.16} smoothness={4} position={[0, 3.45, -0.34]} castShadow receiveShadow>
        <meshPhysicalMaterial color="#f8fafc" roughness={0.16} clearcoat={0.92} clearcoatRoughness={0.08} />
      </RoundedBox>

      {/* Astro City 标志性侧边翡翠绿 + 亮金拉花条 */}
      {[-1.13, 1.13].map((sx, idx) => (
        <group key={idx}>
          <mesh
            position={[sx, 2.45, -0.06]}
            rotation={[0, idx === 0 ? -Math.PI / 2 : Math.PI / 2, 0]}
          >
            <planeGeometry args={[0.38, 3.8]} />
            <meshStandardMaterial color="#10b981" roughness={0.24} />
          </mesh>
          <mesh
            position={[sx + (idx === 0 ? -0.006 : 0.006), 2.45, 0.22]}
            rotation={[0, idx === 0 ? -Math.PI / 2 : Math.PI / 2, 0]}
          >
            <planeGeometry args={[0.1, 3.8]} />
            <meshStandardMaterial color="#f59e0b" roughness={0.25} />
          </mesh>
        </group>
      ))}

      {/* 顶部经典圆弧音响顶冠 + 《三国志Ⅱ · 赤壁之战》背光灯箱 */}
      <group position={[0, 4.86, 0.06]}>
        <RoundedBox args={[2.16, 0.66, 0.98]} radius={0.18} smoothness={4} castShadow>
          <meshPhysicalMaterial color="#e2e8f0" roughness={0.22} clearcoat={0.85} />
        </RoundedBox>
        {/* 翡翠绿顶冠饰条 */}
        <RoundedBox args={[2.2, 0.12, 0.56]} radius={0.04} smoothness={2} position={[0, 0.28, 0.12]}>
          <meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={0.45} roughness={0.25} />
        </RoundedBox>
        {/* 招牌发光灯牌 */}
        <mesh position={[0, -0.02, 0.5]}>
          <planeGeometry args={[1.88, 0.5]} />
          <meshBasicMaterial map={marqueeTex} toneMapped={false} />
        </mesh>
      </group>

      {/* 29 寸大曲率 CRT 屏幕（经典深灰内衬 + 亮屏） */}
      <group position={[0, 3.44, 0.46]} rotation={[-0.2, 0, 0]}>
        <RoundedBox args={[2.0, 1.58, 0.16]} radius={0.08} smoothness={3}>
          <meshStandardMaterial color="#1e293b" roughness={0.38} />
        </RoundedBox>
        <mesh position={[0, 0, 0.088]}>
          <planeGeometry args={[1.74, 1.3]} />
          <meshBasicMaterial ref={screenMatRef} map={screenTex} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0, 0.098]}>
          <planeGeometry args={[1.76, 1.32]} />
          <meshPhysicalMaterial color="#ffffff" transparent opacity={0.1} roughness={0.05} clearcoat={1} />
        </mesh>
      </group>

      {/* Astro City 宽体白色 2P 操控台（双摇杆 + Capcom 6 键排布） */}
      <group position={[0, 2.38, 0.96]} rotation={[0.1, 0, 0]}>
        <RoundedBox args={[2.26, 0.24, 0.96]} radius={0.08} smoothness={4} castShadow>
          <meshPhysicalMaterial color="#f8fafc" roughness={0.18} clearcoat={0.88} />
        </RoundedBox>
        {/* 操控台面翡翠绿街机贴纸 */}
        <mesh position={[0, 0.124, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.04, 0.78]} />
          <meshStandardMaterial color="#ecfdf5" roughness={0.28} />
        </mesh>
        <mesh position={[0, 0.126, -0.32]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.04, 0.12]} />
          <meshStandardMaterial color="#10b981" roughness={0.25} />
        </mesh>

        {/* 1P 摇杆与 6 键 */}
        <ArcadeJoystick position={[-0.82, 0.125, 0.06]} ballColor="#10b981" />
        {btnColors.map((c, bi) => {
          const row = Math.floor(bi / 3);
          const col = bi % 3;
          return (
            <ArcadePushButton
              key={`a1-${bi}`}
              position={[-0.5 + col * 0.155, 0.125, -0.04 + row * 0.17]}
              color={c}
            />
          );
        })}

        {/* 2P 摇杆与 6 键 */}
        <ArcadeJoystick position={[0.16, 0.125, 0.06]} ballColor="#f59e0b" />
        {btnColors.map((c, bi) => {
          const row = Math.floor(bi / 3);
          const col = bi % 3;
          return (
            <ArcadePushButton
              key={`a2-${bi}`}
              position={[0.48 + col * 0.155, 0.125, -0.04 + row * 0.17]}
              color={c}
            />
          );
        })}

        {/* 1P / 2P 开始键 */}
        <ArcadePushButton position={[-0.22, 0.125, -0.3]} color="#f8fafc" />
        <ArcadePushButton position={[0.22, 0.125, -0.3]} color="#f8fafc" />
      </group>

      {/* 日式投币箱与发光 100¥ 投币口 */}
      <group position={[0.48, 1.32, 0.84]}>
        <RoundedBox args={[0.72, 1.15, 0.08]} radius={0.03} smoothness={2}>
          <meshStandardMaterial color="#cbd5e1" metalness={0.62} roughness={0.32} />
        </RoundedBox>
        <mesh position={[0, 0.34, 0.05]}>
          <boxGeometry args={[0.16, 0.18, 0.025]} />
          <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={1.35} />
        </mesh>
      </group>

      {/* 底座灰色橡胶防踢脚垫 */}
      <RoundedBox args={[2.26, 0.22, 1.74]} radius={0.06} smoothness={3} position={[0, 0.11, -0.04]}>
        <meshStandardMaterial color="#334155" roughness={0.62} />
      </RoundedBox>

      {withStool && <ArcadeStool position={[-0.08, 0, 1.88]} cushionColor="#065f46" />}
    </group>
  );
};

/**
 * 经典电玩厅两侧纯装饰性街机矩阵（无需交互，不遮挡中央宝可梦游艺机与机台后方地面幸运硬币）
 * - 左内侧：拳皇 '97（SNK Neo Geo MVS 大红立式格斗框体 + 街机圆凳）
 * - 右内侧：三国志Ⅱ · 赤壁之战（Sega Astro City 经典白绿日式糖果框体 + 圆凳）
 * - 左外侧：街头霸王 II（经典蓝黄立式框体）
 * - 右外侧：合金弹头（黄黑军事涂装框体）
 */
export const ClassicArcadeHallDecor: React.FC = () => {
  return (
    <group name="classic-arcade-hall-decor">
      {/* 左内侧：拳皇 '97 Neo Geo MVS */}
      <UprightClassicCabinet theme="kof97" position={[-3.35, -3.45, -0.45]} rotationY={0.14} withStool />

      {/* 右内侧：三国志Ⅱ 赤壁之战 Astro City 糖果框体 */}
      <AstroCandyCabinet position={[3.35, -3.45, -0.45]} rotationY={-0.14} withStool />

      {/* 左外侧：街头霸王 II 经典蓝黄立式框体 */}
      <UprightClassicCabinet theme="sf2" position={[-6.05, -3.45, -1.25]} rotationY={0.28} />

      {/* 右外侧：合金弹头 经典迷彩黄黑框体 */}
      <UprightClassicCabinet theme="metalslug" position={[6.05, -3.45, -1.25]} rotationY={-0.28} />

      {/* 两侧经典机台专属柔光霓虹补光（照亮机身倒角并在反光电玩厅地板投射红/绿氛围光晕） */}
      <pointLight position={[-3.4, 1.6, 1.9]} intensity={1.35} color="#fb7185" distance={9} />
      <pointLight position={[3.4, 1.6, 1.9]} intensity={1.35} color="#34d399" distance={9} />
      <pointLight position={[-6.0, 1.4, 1.4]} intensity={0.95} color="#60a5fa" distance={8} />
      <pointLight position={[6.0, 1.4, 1.4]} intensity={0.95} color="#fbbf24" distance={8} />
    </group>
  );
};
