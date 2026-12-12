import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

function useEnvTexture(
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  width: number,
  height: number,
  options?: { repeatX?: number; repeatY?: number }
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
    if (options?.repeatX || options?.repeatY) {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1);
    }
    t.needsUpdate = true;
    return t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      tex.dispose();
    };
  }, [tex]);

  return tex;
}

/** 经典 90 年代电玩城霓虹几何图案地毯贴图（深紫黑底 + 荧光粉/金/青几何星点与波浪） */
function drawArcadeCarpet(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#120c21';
  ctx.fillRect(0, 0, w, h);

  // 细微地毯编织质感横纵暗纹
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let y = 0; y < h; y += 6) {
    ctx.fillRect(0, y, w, 1);
  }
  for (let x = 0; x < w; x += 6) {
    ctx.fillRect(x, 0, 1, h);
  }

  // 经典复古街机厅地毯几何图案（低饱和度不过度抢眼，同时一秒定调“电玩城”）
  const motifs = [
    { x: 64, y: 72, kind: 'tri', color: '#ec4899', r: 16, rot: 0.4 },
    { x: 210, y: 120, kind: 'ring', color: '#38bdf8', r: 15, rot: 0 },
    { x: 380, y: 88, kind: 'star', color: '#facc15', r: 14, rot: 0.2 },
    { x: 130, y: 260, kind: 'zig', color: '#a855f7', r: 22, rot: -0.3 },
    { x: 310, y: 290, kind: 'tri', color: '#22d3ee', r: 15, rot: 1.1 },
    { x: 455, y: 225, kind: 'ring', color: '#fb7185', r: 14, rot: 0 },
    { x: 78, y: 420, kind: 'star', color: '#f59e0b', r: 13, rot: 0.5 },
    { x: 245, y: 440, kind: 'zig', color: '#f43f5e', r: 20, rot: 0.2 },
    { x: 425, y: 410, kind: 'tri', color: '#c084fc', r: 15, rot: 2.1 },
  ];

  ctx.globalAlpha = 0.42;
  for (const m of motifs) {
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(m.rot);
    ctx.strokeStyle = m.color;
    ctx.fillStyle = m.color;
    ctx.lineWidth = 4;

    if (m.kind === 'tri') {
      ctx.beginPath();
      ctx.moveTo(0, -m.r);
      ctx.lineTo(m.r * 0.9, m.r * 0.8);
      ctx.lineTo(-m.r * 0.9, m.r * 0.8);
      ctx.closePath();
      ctx.stroke();
    } else if (m.kind === 'ring') {
      ctx.beginPath();
      ctx.arc(0, 0, m.r, 0, Math.PI * 2);
      ctx.stroke();
    } else if (m.kind === 'star') {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? m.r : m.r * 0.45;
        const a = (i * Math.PI) / 5;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(-m.r, -6);
      ctx.lineTo(-m.r * 0.35, 8);
      ctx.lineTo(m.r * 0.35, -8);
      ctx.lineTo(m.r, 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 散落霓虹小彩点
  const dots = ['#f472b6', '#fbbf24', '#38bdf8', '#c084fc', '#34d399'];
  for (let i = 0; i < 36; i++) {
    const dx = (i * 137 + 29) % w;
    const dy = (i * 97 + 43) % h;
    ctx.fillStyle = dots[i % dots.length];
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.arc(dx, dy, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** 电玩城复古深色文化砖墙与吸音板墙面贴图 */
function drawBrickWall(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#181124';
  ctx.fillRect(0, 0, w, h);

  const brickH = 26;
  const brickW = 64;
  for (let row = 0; row * brickH < h; row++) {
    const y = row * brickH;
    const offset = (row % 2) * (brickW / 2);
    for (let col = -1; col * brickW < w + brickW; col++) {
      const x = col * brickW + offset;
      const shade = ((row * 7 + col * 13) & 7) * 2.2;
      ctx.fillStyle = `rgb(${26 + shade}, ${19 + shade * 0.8}, ${39 + shade * 1.1})`;
      ctx.fillRect(x + 2, y + 2, brickW - 4, brickH - 4);
    }
  }

  // 墙面柔和暖暗角
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(9, 6, 18, 0.52)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0)');
  grad.addColorStop(1, 'rgba(8, 5, 14, 0.65)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

/** 绘制电玩城顶部主霓虹招牌 & 分区吊牌贴图 */
function drawNeonSign(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  title: string,
  sub: string,
  primary: string,
  secondary: string
) {
  ctx.fillStyle = '#120a1f';
  ctx.fillRect(0, 0, w, h);

  // 外圈双霓虹灯管边框
  ctx.strokeStyle = primary;
  ctx.lineWidth = 10;
  ctx.shadowColor = primary;
  ctx.shadowBlur = 18;
  ctx.strokeRect(12, 12, w - 24, h - 24);

  ctx.strokeStyle = secondary;
  ctx.lineWidth = 4;
  ctx.shadowColor = secondary;
  ctx.shadowBlur = 12;
  ctx.strokeRect(24, 24, w - 48, h - 48);

  // 主霓虹大字
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = primary;
  ctx.shadowBlur = 22;
  ctx.font = '900 58px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, w / 2, h * 0.42);

  // 副标题霓虹字
  ctx.fillStyle = secondary;
  ctx.shadowColor = secondary;
  ctx.shadowBlur = 14;
  ctx.font = '900 24px monospace';
  ctx.fillText(sub, w / 2, h * 0.76);
  ctx.shadowBlur = 0;
}

/** 绘制墙面复古发光海报贴图 */
function drawArcadePoster(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  variant: 'tournament' | 'ranking' | 'token' | 'retro'
) {
  const palettes = {
    tournament: ['#4c0519', '#be123c', '#fde047', '格斗大赛', 'VS TOURNAMENT', '100¥ / PLAY'],
    ranking: ['#1e1b4b', '#6d28d9', '#38bdf8', '高分风云榜', 'HIGH SCORES', '1ST  998,400'],
    token: ['#422006', '#d97706', '#fef08a', '欢乐游戏厅', 'GAME CENTER', 'OPEN 24H'],
    retro: ['#064e3b', '#059669', '#a7f3d0', '经典街机区', 'CLASSIC ARCADE', 'INSERT COIN'],
  } as const;

  const [bgA, bgB, accent, cn, en, foot] = palettes[variant];
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, bgA);
  g.addColorStop(0.55, bgB);
  g.addColorStop(1, '#09090b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // 放射舞台光束
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(w / 2, h * 0.48);
    ctx.lineTo((i * w) / 5 - 30, 0);
    ctx.lineTo((i * w) / 5 + 15, 0);
    ctx.closePath();
    ctx.fill();
  }

  // 中心几何徽章
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(w / 2, h * 0.48, w * 0.28, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 38px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(cn, w / 2, h * 0.22);

  ctx.fillStyle = accent;
  ctx.font = '900 22px monospace';
  ctx.fillText(en, w / 2, h * 0.5);

  ctx.fillStyle = '#fef9c3';
  ctx.font = '900 20px monospace';
  ctx.fillText(foot, w / 2, h * 0.84);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 8, w - 16, h - 16);
}

/** 背景装饰：日式粉白抓娃娃机（UFO Catcher） */
const ClawMachineDecor: React.FC<{ position: [number, number, number]; rotationY?: number }> = ({
  position,
  rotationY = 0,
}) => {
  const headerTex = useEnvTexture(
    (ctx, w, h) => drawNeonSign(ctx, w, h, '抓娃娃机', 'UFO CATCHER', '#f472b6', '#fde047'),
    384,
    128
  );

  const plushColors = ['#f472b6', '#facc15', '#38bdf8', '#fb923c', '#a78bfa', '#4ade80'];

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* 下柜粉色主体 */}
      <RoundedBox args={[2.3, 2.2, 1.85]} radius={0.08} smoothness={3} position={[0, 1.1, 0]}>
        <meshPhysicalMaterial color="#ec4899" roughness={0.22} clearcoat={0.85} />
      </RoundedBox>
      {/* 下柜白色前饰板 + 取物口 */}
      <RoundedBox args={[2.0, 1.5, 0.08]} radius={0.04} smoothness={2} position={[0, 1.05, 0.92]}>
        <meshStandardMaterial color="#fdf2f8" roughness={0.25} />
      </RoundedBox>
      <RoundedBox args={[0.85, 0.72, 0.14]} radius={0.03} smoothness={2} position={[-0.45, 0.75, 0.94]}>
        <meshStandardMaterial color="#0f172a" roughness={0.5} />
      </RoundedBox>

      {/* 上半高亮玻璃展示橱窗（四根白立柱 + 顶盖 + 内部娃娃堆与金属爪） */}
      {[
        [-1.08, -0.84],
        [1.08, -0.84],
        [-1.08, 0.84],
        [1.08, 0.84],
      ].map(([px, pz], i) => (
        <mesh key={i} position={[px, 3.35, pz]}>
          <boxGeometry args={[0.12, 2.35, 0.12]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.2} />
        </mesh>
      ))}
      {/* 橱窗内部发光背板 */}
      <mesh position={[0, 3.35, -0.82]}>
        <planeGeometry args={[2.1, 2.25]} />
        <meshStandardMaterial color="#fce7f3" emissive="#f472b6" emissiveIntensity={0.45} />
      </mesh>
      {/* 内部毛绒玩偶与精灵球堆 */}
      {plushColors.map((c, idx) => (
        <mesh
          key={idx}
          position={[-0.72 + (idx % 3) * 0.62, 2.48 + Math.floor(idx / 3) * 0.36, -0.25 + (idx % 2) * 0.45]}
        >
          <sphereGeometry args={[0.28, 16, 16]} />
          <meshStandardMaterial color={c} roughness={0.55} />
        </mesh>
      ))}
      {/* 金属天车与三爪 */}
      <mesh position={[0.15, 4.12, 0.05]}>
        <boxGeometry args={[2.0, 0.08, 0.12]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
      </mesh>
      <mesh position={[0.15, 3.72, 0.05]}>
        <cylinderGeometry args={[0.04, 0.04, 0.75, 10]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.18} />
      </mesh>
      <mesh position={[0.15, 3.32, 0.05]}>
        <coneGeometry args={[0.2, 0.25, 6, 1, true]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.2} wireframe />
      </mesh>
      {/* 前玻璃 */}
      <mesh position={[0, 3.35, 0.86]}>
        <planeGeometry args={[2.06, 2.25]} />
        <meshPhysicalMaterial color="#ffffff" transparent opacity={0.14} roughness={0.06} clearcoat={1} />
      </mesh>

      {/* 顶部发光灯箱 */}
      <RoundedBox args={[2.36, 0.78, 1.9]} radius={0.08} smoothness={3} position={[0, 4.88, 0]}>
        <meshStandardMaterial color="#be185d" roughness={0.25} />
      </RoundedBox>
      <mesh position={[0, 4.88, 0.96]}>
        <planeGeometry args={[2.12, 0.62]} />
        <meshBasicMaterial map={headerTex} toneMapped={false} />
      </mesh>
    </group>
  );
};

/** 背景装饰：经典电玩城兑币机（Token Changer） */
const TokenChangerDecor: React.FC<{ position: [number, number, number]; rotationY?: number }> = ({
  position,
  rotationY = 0,
}) => {
  const headerTex = useEnvTexture(
    (ctx, w, h) => drawNeonSign(ctx, w, h, '自助兑币机', 'COIN EXCHANGE · 10元=10币', '#facc15', '#38bdf8'),
    384,
    128
  );

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <RoundedBox args={[1.9, 4.6, 1.45]} radius={0.08} smoothness={3} position={[0, 2.3, 0]}>
        <meshPhysicalMaterial color="#1e3a8a" roughness={0.24} clearcoat={0.75} />
      </RoundedBox>
      {/* 亮黄前装饰门 */}
      <RoundedBox args={[1.66, 3.4, 0.08]} radius={0.04} smoothness={2} position={[0, 1.95, 0.72]}>
        <meshPhysicalMaterial color="#eab308" roughness={0.24} clearcoat={0.8} />
      </RoundedBox>
      {/* 电子屏与扫码面板 */}
      <mesh position={[0, 2.75, 0.77]}>
        <planeGeometry args={[1.28, 0.82]} />
        <meshStandardMaterial color="#0f172a" emissive="#0ea5e9" emissiveIntensity={0.65} />
      </mesh>
      {/* 出币不锈钢托盘 */}
      <RoundedBox args={[0.92, 0.56, 0.16]} radius={0.03} smoothness={2} position={[0, 1.15, 0.75]}>
        <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.22} />
      </RoundedBox>
      {/* 顶部发光招牌 */}
      <mesh position={[0, 4.18, 0.74]}>
        <planeGeometry args={[1.7, 0.56]} />
        <meshBasicMaterial map={headerTex} toneMapped={false} />
      </mesh>
    </group>
  );
};

/** 背景装饰：经典日式电玩城发光饮料贩卖机 */
const VendingMachineDecor: React.FC<{ position: [number, number, number] }> = ({ position }) => {
  const drinkTex = useEnvTexture((ctx, w, h) => {
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(0, 0, w, h);
    const colors = ['#ef4444', '#f97316', '#22c55e', '#38bdf8', '#eab308', '#a855f7', '#ec4899'];
    for (let r = 0; r < 3; r++) {
      const y = 18 + r * 82;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(10, y + 54, w - 20, 12);
      for (let c = 0; c < 6; c++) {
        ctx.fillStyle = colors[(r * 3 + c) % colors.length];
        ctx.fillRect(18 + c * 38, y + 6, 26, 46);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillRect(22 + c * 38, y + 12, 8, 34);
      }
    }
  }, 256, 260);

  return (
    <group position={position}>
      <RoundedBox args={[1.85, 4.3, 1.3]} radius={0.07} smoothness={3} position={[0, 2.15, 0]}>
        <meshPhysicalMaterial color="#dc2626" roughness={0.25} clearcoat={0.75} />
      </RoundedBox>
      {/* 发光饮料橱窗 */}
      <mesh position={[0, 2.85, 0.67]}>
        <planeGeometry args={[1.52, 1.72]} />
        <meshBasicMaterial map={drinkTex} toneMapped={false} />
      </mesh>
      {/* 底部取饮口 */}
      <RoundedBox args={[1.38, 0.58, 0.1]} radius={0.03} smoothness={2} position={[0, 0.85, 0.64]}>
        <meshStandardMaterial color="#111827" roughness={0.45} />
      </RoundedBox>
    </group>
  );
};

/** 背景装饰：双层日式彩色扭蛋机塔（Gashapon） */
const GashaponTowerDecor: React.FC<{ position: [number, number, number] }> = ({ position }) => {
  const capColors = ['#ef4444', '#facc15', '#38bdf8', '#f472b6', '#4ade80', '#ffffff'];
  return (
    <group position={position}>
      {[0, 1.15].map((dx, col) => (
        <group key={col} position={[dx - 0.58, 0, 0]}>
          {/* 底座 */}
          <RoundedBox args={[1.05, 0.65, 0.95]} radius={0.04} smoothness={2} position={[0, 0.33, 0]}>
            <meshStandardMaterial color="#f8fafc" roughness={0.28} />
          </RoundedBox>
          {/* 上下两层透明球仓 */}
          {[1.32, 2.72].map((cy, tier) => (
            <group key={tier} position={[0, cy, 0]}>
              <RoundedBox args={[1.02, 1.28, 0.92]} radius={0.05} smoothness={2}>
                <meshPhysicalMaterial color={tier === 0 ? '#ef4444' : '#3b82f6'} roughness={0.25} clearcoat={0.8} />
              </RoundedBox>
              {/* 透明前窗与内部彩色扭蛋 */}
              <mesh position={[0, 0.15, 0.47]}>
                <planeGeometry args={[0.84, 0.72]} />
                <meshStandardMaterial color="#f8fafc" emissive="#e2e8f0" emissiveIntensity={0.35} />
              </mesh>
              {[0, 1, 2, 3, 4, 5].map((k) => (
                <mesh key={k} position={[-0.25 + (k % 3) * 0.25, 0.0 + Math.floor(k / 3) * 0.26, 0.48]}>
                  <sphereGeometry args={[0.11, 10, 10]} />
                  <meshStandardMaterial color={capColors[(k + col + tier) % capColors.length]} roughness={0.2} />
                </mesh>
              ))}
              {/* 旋钮 */}
              <mesh position={[0, -0.38, 0.5]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.12, 0.12, 0.08, 16]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.8} roughness={0.2} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
    </group>
  );
};

/** 悬挂式电玩城分区霓虹灯牌 */
const HangingZoneSign: React.FC<{
  position: [number, number, number];
  title: string;
  sub: string;
  primary: string;
  secondary: string;
}> = ({ position, title, sub, primary, secondary }) => {
  const tex = useEnvTexture(
    (ctx, w, h) => drawNeonSign(ctx, w, h, title, sub, primary, secondary),
    512,
    160
  );

  return (
    <group position={position}>
      {/* 两根吊顶金属杆 */}
      {[-1.15, 1.15].map((rx, i) => (
        <mesh key={i} position={[rx, 1.25, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 1.8, 8]} />
          <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.3} />
        </mesh>
      ))}
      <RoundedBox args={[3.2, 1.0, 0.18]} radius={0.06} smoothness={3}>
        <meshStandardMaterial color="#0f172a" metalness={0.65} roughness={0.35} />
      </RoundedBox>
      <mesh position={[0, 0, 0.1]}>
        <planeGeometry args={[3.04, 0.86]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, -0.1]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[3.04, 0.86]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
};

/**
 * 沉浸式 3D 电玩城（Game Center）室内背景环境（纯装饰，无交互）
 * - 复古霓虹几何地毯取代冷色调科技蓝网格
 * - 深色复古文化砖墙 + 暖粉/琥珀双色霓虹灯槽（内向单面 FrontSide，360° 绕后查看幸运硬币时零遮挡）
 * - 主霓虹招牌「★ 欢乐电玩城 · GAME CENTER ★」+ 吊顶分区灯牌（格斗专区 / 动作清版）
 * - 后排电玩城经典设施：抓娃娃机、自助兑币机、饮料贩卖机、双层扭蛋机塔与发光壁画海报
 * - 工业钢梁吊顶与暖色霓虹灯管矩阵，彻底营造热闹怀旧的真实街机厅氛围
 */
export const ArcadeHallEnvironment: React.FC = () => {
  const neonPulseRef = useRef<THREE.MeshStandardMaterial>(null);

  const carpetTex = useEnvTexture(drawArcadeCarpet, 512, 512, { repeatX: 7, repeatY: 7 });
  const brickTex = useEnvTexture(drawBrickWall, 512, 512, { repeatX: 6, repeatY: 3 });
  const mainSignTex = useEnvTexture(
    (ctx, w, h) => drawNeonSign(ctx, w, h, '★ 欢乐电玩城 ★', 'RETRO ARCADE · GAME CENTER', '#f472b6', '#fde047'),
    768,
    200
  );
  const poster1Tex = useEnvTexture((ctx, w, h) => drawArcadePoster(ctx, w, h, 'tournament'), 256, 360);
  const poster2Tex = useEnvTexture((ctx, w, h) => drawArcadePoster(ctx, w, h, 'ranking'), 256, 360);
  const poster3Tex = useEnvTexture((ctx, w, h) => drawArcadePoster(ctx, w, h, 'token'), 256, 360);
  const poster4Tex = useEnvTexture((ctx, w, h) => drawArcadePoster(ctx, w, h, 'retro'), 256, 360);

  useFrame((state) => {
    if (!neonPulseRef.current) return;
    neonPulseRef.current.emissiveIntensity = 1.45 + Math.sin(state.clock.elapsedTime * 2.2) * 0.25;
  });

  return (
    <group name="arcade-hall-interior-env">
      {/* ==================== 1. 90 年代经典电玩城霓虹几何地毯地板 ==================== */}
      <mesh position={[0, -3.45, -0.8]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[34, 28]} />
        <meshStandardMaterial map={carpetTex} roughness={0.68} metalness={0.14} />
      </mesh>

      {/* 过道发光暖粉/琥珀导引地毯边条 */}
      {[-4.2, 2.8].map((rz, idx) => (
        <mesh key={idx} position={[0, -3.438, rz]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[24, 0.14]} />
          <meshStandardMaterial
            color={idx === 0 ? '#ec4899' : '#f59e0b'}
            emissive={idx === 0 ? '#ec4899' : '#f59e0b'}
            emissiveIntensity={0.85}
            roughness={0.35}
          />
        </mesh>
      ))}

      {/* ==================== 2. 室内砖墙围护（单面内向 FrontSide，360° 绕后时自动剔除不挡镜头） ==================== */}
      {/* 后墙 */}
      <mesh position={[0, 1.95, -7.8]} receiveShadow>
        <planeGeometry args={[30, 10.8]} />
        <meshStandardMaterial map={brickTex} roughness={0.82} metalness={0.08} />
      </mesh>
      {/* 左墙 */}
      <mesh position={[-13.5, 1.95, 0.2]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[20, 10.8]} />
        <meshStandardMaterial map={brickTex} roughness={0.82} metalness={0.08} />
      </mesh>
      {/* 右墙 */}
      <mesh position={[13.5, 1.95, 0.2]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[20, 10.8]} />
        <meshStandardMaterial map={brickTex} roughness={0.82} metalness={0.08} />
      </mesh>

      {/* 后墙横贯霓虹氛围灯带（上沿暖粉 + 腰线金橙） */}
      <mesh position={[0, 6.2, -7.72]}>
        <boxGeometry args={[28, 0.11, 0.08]} />
        <meshStandardMaterial ref={neonPulseRef} color="#f472b6" emissive="#ec4899" emissiveIntensity={1.6} />
      </mesh>
      <mesh position={[0, 1.35, -7.72]}>
        <boxGeometry args={[28, 0.08, 0.06]} />
        <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={1.25} />
      </mesh>
      <mesh position={[0, -3.28, -7.72]}>
        <boxGeometry args={[28, 0.34, 0.12]} />
        <meshStandardMaterial color="#1f1630" roughness={0.6} />
      </mesh>

      {/* 后墙工业结构立柱 */}
      {[-9.8, -4.6, 4.6, 9.8].map((px, i) => (
        <mesh key={i} position={[px, 1.95, -7.62]}>
          <boxGeometry args={[0.42, 10.8, 0.36]} />
          <meshStandardMaterial color="#231936" roughness={0.55} metalness={0.35} />
        </mesh>
      ))}

      {/* ==================== 3. 电玩城核心主霓虹大招牌 + 复古壁挂海报 ==================== */}
      <group position={[0, 4.62, -7.58]}>
        <RoundedBox args={[7.4, 1.88, 0.24]} radius={0.1} smoothness={3}>
          <meshStandardMaterial color="#1e1033" metalness={0.6} roughness={0.3} />
        </RoundedBox>
        <mesh position={[0, 0, 0.13]}>
          <planeGeometry args={[7.1, 1.66]} />
          <meshBasicMaterial map={mainSignTex} toneMapped={false} />
        </mesh>
      </group>

      {/* 后墙 4 幅发光复古电玩壁画框 */}
      {[
        { x: -10.8, y: 3.25, tex: poster1Tex },
        { x: -6.1, y: 3.6, tex: poster2Tex },
        { x: 6.1, y: 3.6, tex: poster3Tex },
        { x: 10.8, y: 3.25, tex: poster4Tex },
      ].map((p, idx) => (
        <group key={idx} position={[p.x, p.y, -7.66]}>
          <mesh>
            <boxGeometry args={[1.82, 2.52, 0.08]} />
            <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0, 0.05]}>
            <planeGeometry args={[1.64, 2.34]} />
            <meshBasicMaterial map={p.tex} toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* ==================== 4. 后排电玩城经典设施（距离机台后方幸运硬币留足 4.5m 宽敞过道） ==================== */}
      {/* 左后：抓娃娃机 */}
      <ClawMachineDecor position={[-8.6, -3.45, -6.3]} rotationY={0.18} />
      {/* 左中后：经典发光饮料贩卖机 */}
      <VendingMachineDecor position={[-2.9, -3.45, -6.55]} />
      {/* 右中后：双层彩色扭蛋机塔 */}
      <GashaponTowerDecor position={[2.9, -3.45, -6.65]} />
      {/* 右后：自助兑币机 */}
      <TokenChangerDecor position={[8.6, -3.45, -6.3]} rotationY={-0.18} />

      {/* ==================== 5. 电玩城天花板钢梁、吊顶分区招牌与暖色霓虹灯管 ==================== */}
      <HangingZoneSign
        position={[-4.9, 4.95, -3.9]}
        title="格斗专区"
        sub="FIGHTING ARENA"
        primary="#f43f5e"
        secondary="#fde047"
      />
      <HangingZoneSign
        position={[4.9, 4.95, -3.9]}
        title="动作清版"
        sub="CLASSIC ACTION"
        primary="#10b981"
        secondary="#fde047"
      />

      {/* 吊顶深色钢梁与发光灯管 */}
      {[-6.2, -2.4, 1.4].map((bz, idx) => (
        <group key={idx} position={[0, 6.75, bz]}>
          <mesh>
            <boxGeometry args={[28, 0.32, 0.28]} />
            <meshStandardMaterial color="#161024" metalness={0.6} roughness={0.45} />
          </mesh>
          {/* 暖金 / 霓虹粉吊顶 LED 灯管 */}
          {[-7.5, -2.5, 2.5, 7.5].map((lx, li) => (
            <mesh key={li} position={[lx, -0.2, 0]}>
              <boxGeometry args={[2.8, 0.06, 0.08]} />
              <meshStandardMaterial
                color={li % 2 === 0 ? '#fef3c7' : '#f9a8d4'}
                emissive={li % 2 === 0 ? '#fbbf24' : '#ec4899'}
                emissiveIntensity={1.65}
              />
            </mesh>
          ))}
        </group>
      ))}

      {/* 电玩城暖调空间漫反射补光（去除冰冷科技蓝，营造热闹电玩城温暖霓虹光影） */}
      <pointLight position={[0, 4.4, -5.8]} intensity={2.1} color="#f472b6" distance={15} />
      <pointLight position={[-7.5, 2.4, -4.8]} intensity={1.5} color="#fb923c" distance={13} />
      <pointLight position={[7.5, 2.4, -4.8]} intensity={1.5} color="#fbbf24" distance={13} />
    </group>
  );
};
