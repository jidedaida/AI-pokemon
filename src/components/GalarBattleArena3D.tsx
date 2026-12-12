import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

export interface GalarBattleArena3DProps {
  areaId: string;
  intensity?: 'idle' | 'duel' | 'fever';
}

interface ArenaPalette {
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  turfA: string;
  turfB: string;
  lineColor: string;
  ringAccent: string;
  ledColor: string;
  beamColor: string;
  fogColor: string;
}

const ARENA_PALETTES: Record<string, ArenaPalette> = {
  volcano: {
    skyTop: '#1c0a14',
    skyMid: '#5b1a18',
    skyHorizon: '#ea580c',
    turfA: '#3b241c',
    turfB: '#4a2c20',
    lineColor: '#fed7aa',
    ringAccent: '#f97316',
    ledColor: '#fb923c',
    beamColor: '#fdba74',
    fogColor: '#3a1514',
  },
  thunder_bay: {
    skyTop: '#061529',
    skyMid: '#0c355e',
    skyHorizon: '#0ea5e9',
    turfA: '#134e4a',
    turfB: '#0f5c52',
    lineColor: '#e0f2fe',
    ringAccent: '#38bdf8',
    ledColor: '#22d3ee',
    beamColor: '#7dd3fc',
    fogColor: '#0a2540',
  },
  emerald_forest: {
    skyTop: '#0b2239',
    skyMid: '#1d4ed8',
    skyHorizon: '#60a5fa',
    turfA: '#15803d',
    turfB: '#16a34a',
    lineColor: '#f8fafc',
    ringAccent: '#4ade80',
    ledColor: '#34d399',
    beamColor: '#bbf7d0',
    fogColor: '#13314c',
  },
  shadow_ruins: {
    skyTop: '#0f0620',
    skyMid: '#3b0764',
    skyHorizon: '#9333ea',
    turfA: '#24143c',
    turfB: '#2e1a4a',
    lineColor: '#f3e8ff',
    ringAccent: '#c084fc',
    ledColor: '#e879f9',
    beamColor: '#d8b4fe',
    fogColor: '#240b42',
  },
  steel_citadel: {
    skyTop: '#09111f',
    skyMid: '#1e293b',
    skyHorizon: '#64748b',
    turfA: '#1f3a4d',
    turfB: '#25465c',
    lineColor: '#e2e8f0',
    ringAccent: '#38bdf8',
    ledColor: '#94a3b8',
    beamColor: '#cbd5e1',
    fogColor: '#172536',
  },
  sky_pillar: {
    skyTop: '#0c1230',
    skyMid: '#312e81',
    skyHorizon: '#f59e0b',
    turfA: '#166534',
    turfB: '#15803d',
    lineColor: '#fef9c3',
    ringAccent: '#facc15',
    ledColor: '#fbbf24',
    beamColor: '#fde68a',
    fogColor: '#232054',
  },
};

function createPitchTexture(palette: ArenaPalette): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // 剑盾伽勒尔体育场经典条纹草坪 / 竞技场地
  const stripeCount = 12;
  const stripeH = canvas.height / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? palette.turfA : palette.turfB;
    ctx.fillRect(0, i * stripeH, canvas.width, stripeH + 1);
  }

  // 草坪微噪点与光泽感
  const rad = ctx.createRadialGradient(512, 512, 80, 512, 512, 520);
  rad.addColorStop(0, 'rgba(255,255,255,0.11)');
  rad.addColorStop(0.65, 'rgba(255,255,255,0.02)');
  rad.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 1024, 1024);

  // 场地白线外框
  ctx.strokeStyle = palette.lineColor;
  ctx.lineWidth = 10;
  ctx.globalAlpha = 0.85;
  ctx.strokeRect(110, 110, 804, 804);

  // 中线
  ctx.beginPath();
  ctx.moveTo(110, 512);
  ctx.lineTo(914, 512);
  ctx.stroke();

  // 中央经典精灵球场徽（剑盾宫门竞技场标志）
  ctx.save();
  ctx.translate(512, 512);
  ctx.beginPath();
  ctx.arc(0, 0, 145, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.fill();
  ctx.lineWidth = 14;
  ctx.strokeStyle = palette.lineColor;
  ctx.stroke();

  // 上半红弧高亮
  ctx.beginPath();
  ctx.arc(0, 0, 134, Math.PI, Math.PI * 2);
  ctx.fillStyle = `${palette.ringAccent}38`;
  ctx.fill();

  // 精灵球中间横杠与圆心
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(-142, 0);
  ctx.lineTo(-44, 0);
  ctx.moveTo(44, 0);
  ctx.lineTo(142, 0);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, Math.PI * 2);
  ctx.fillStyle = palette.turfA;
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fillStyle = palette.lineColor;
  ctx.fill();
  ctx.restore();

  // 敌我双侧站位标线框
  ctx.lineWidth = 7;
  ctx.strokeStyle = palette.ringAccent;
  ctx.globalAlpha = 0.72;
  ctx.strokeRect(320, 180, 384, 130);
  ctx.strokeRect(320, 714, 384, 130);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createCrowdStandsTexture(palette: ArenaPalette): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // 体育场阶梯看台深色底
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#090d1a');
  bg.addColorStop(0.5, '#131c31');
  bg.addColorStop(1, '#0b1120');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);

  // 看台分节立柱
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  for (let x = 0; x < 1024; x += 64) {
    ctx.fillRect(x, 0, 4, 256);
  }

  // 多排观众席光点与旗帜色块
  const seatColors = ['#f8fafc', '#38bdf8', '#facc15', '#fb7185', palette.ledColor, '#94a3b8'];
  for (let row = 0; row < 10; row++) {
    const y = 26 + row * 19;
    // 中层 LED 赛场电子广告带（第 5 排位置）
    if (row === 5) continue;
    for (let x = 4; x < 1020; x += 9) {
      if ((x * 7 + row * 13) % 5 === 0) continue;
      ctx.fillStyle = seatColors[(x + row * 3) % seatColors.length];
      ctx.globalAlpha = 0.25 + ((x * row) % 5) * 0.11;
      ctx.fillRect(x, y, 5, 8);
    }
  }
  ctx.globalAlpha = 1;

  // 伽勒尔宫门竞技场标志性中层发光 LED 电子围栏带
  const ledGrad = ctx.createLinearGradient(0, 114, 0, 146);
  ledGrad.addColorStop(0, '#0f172a');
  ledGrad.addColorStop(0.2, palette.ledColor);
  ledGrad.addColorStop(0.8, palette.ringAccent);
  ledGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = ledGrad;
  ctx.fillRect(0, 114, 1024, 32);

  // LED 带上的几何能量斜纹
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let x = 0; x < 1024; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 144);
    ctx.lineTo(x + 16, 116);
    ctx.lineTo(x + 28, 116);
    ctx.lineTo(x + 12, 144);
    ctx.closePath();
    ctx.fill();
  }

  // 底层护栏光边
  ctx.fillStyle = palette.lineColor;
  ctx.globalAlpha = 0.45;
  ctx.fillRect(0, 244, 1024, 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

function createSkyTexture(palette: ArenaPalette): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, palette.skyTop);
  grad.addColorStop(0.48, palette.skyMid);
  grad.addColorStop(0.76, palette.skyHorizon);
  grad.addColorStop(1, palette.fogColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 《宝可梦 剑/盾》伽勒尔宫门竞技场（Galar Wyndon Stadium）风格全 3D 实时对战舞台背景
 * - 3D 透视条纹草坪与中央精灵球场徽
 * - 环形双层体育场看台 + 流动发光 LED 围栏带 + 闪烁应援闪光灯海
 * - 6 座伽勒尔聚光灯塔 + 空中环状冠军穹顶灯环 + 动态体积光束
 * - 根据 6 大野外区域自动切换天穹色温与赛场霓虹配色
 */
export const GalarBattleArena3D: React.FC<GalarBattleArena3DProps> = ({
  areaId,
  intensity = 'idle',
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const intensityRef = useRef(intensity);
  intensityRef.current = intensity;

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    let disposed = false;
    let rafId = 0;

    const palette = ARENA_PALETTES[areaId] ?? ARENA_PALETTES.emerald_forest;
    const width = Math.max(container.clientWidth, 160);
    const height = Math.max(container.clientHeight, 120);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(palette.fogColor, 0.024);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 140);
    camera.position.set(0, 4.9, 12.6);
    camera.lookAt(0, 1.1, -2.5);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const disposables: { dispose: () => void }[] = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    // 灯光
    const hemi = new THREE.HemisphereLight('#f8fafc', palette.fogColor, 1.25);
    scene.add(hemi);
    const dirLight = new THREE.DirectionalLight('#fffbeb', 1.45);
    dirLight.position.set(8, 18, 10);
    scene.add(dirLight);
    const accentLight = new THREE.PointLight(palette.ledColor, 2.2, 40);
    accentLight.position.set(0, 9.5, -2);
    scene.add(accentLight);

    // 1. 穹顶渐变天空
    const skyTex = track(createSkyTexture(palette));
    const skyGeo = track(new THREE.SphereGeometry(58, 24, 16));
    const skyMat = track(new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }));
    scene.add(new THREE.Mesh(skyGeo, skyMat));

    // 2. 3D 体育场条纹草坪与精灵球中圈
    const pitchTex = track(createPitchTexture(palette));
    const pitchGeo = track(new THREE.PlaneGeometry(24, 24));
    const pitchMat = track(
      new THREE.MeshStandardMaterial({
        map: pitchTex,
        roughness: 0.82,
        metalness: 0.06,
      })
    );
    const pitch = new THREE.Mesh(pitchGeo, pitchMat);
    pitch.rotation.x = -Math.PI / 2;
    scene.add(pitch);

    // 敌我双侧能量对决光环
    const ringGeo = track(new THREE.RingGeometry(1.75, 2.05, 48));
    const enemyRingMat = track(
      new THREE.MeshBasicMaterial({
        color: palette.ringAccent,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
      })
    );
    const enemyRing = new THREE.Mesh(ringGeo, enemyRingMat);
    enemyRing.rotation.x = -Math.PI / 2;
    enemyRing.position.set(2.1, 0.03, -4.2);
    scene.add(enemyRing);

    const playerRingMat = track(
      new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.6,
        side: THREE.DoubleSide,
      })
    );
    const playerRing = new THREE.Mesh(ringGeo, playerRingMat);
    playerRing.rotation.x = -Math.PI / 2;
    playerRing.position.set(-2.2, 0.03, 3.6);
    scene.add(playerRing);

    // 3. 环形伽勒尔体育场观众看台与中层 LED 电子带
    const standsTex = track(createCrowdStandsTexture(palette));
    const standsGeo = track(new THREE.CylinderGeometry(20.5, 14.5, 9.2, 48, 1, true));
    const standsMat = track(
      new THREE.MeshStandardMaterial({
        map: standsTex,
        side: THREE.BackSide,
        roughness: 0.72,
        metalness: 0.15,
        emissive: new THREE.Color(palette.ledColor),
        emissiveIntensity: 0.18,
      })
    );
    const stands = new THREE.Mesh(standsGeo, standsMat);
    stands.position.y = 4.3;
    scene.add(stands);

    // 4. 宫门竞技场标志性悬浮环形钢结构穹顶 + 发光 LED 环
    const roofRingGeo = track(new THREE.TorusGeometry(19.5, 0.45, 10, 48));
    const roofRingMat = track(
      new THREE.MeshStandardMaterial({
        color: '#cbd5e1',
        metalness: 0.78,
        roughness: 0.28,
      })
    );
    const roofRing = new THREE.Mesh(roofRingGeo, roofRingMat);
    roofRing.rotation.x = Math.PI / 2;
    roofRing.position.y = 9.4;
    scene.add(roofRing);

    const haloRingGeo = track(new THREE.TorusGeometry(14.8, 0.18, 8, 48));
    const haloRingMat = track(
      new THREE.MeshBasicMaterial({
        color: palette.ledColor,
        transparent: true,
        opacity: 0.85,
      })
    );
    const haloRing = new THREE.Mesh(haloRingGeo, haloRingMat);
    haloRing.rotation.x = Math.PI / 2;
    haloRing.position.y = 9.05;
    scene.add(haloRing);

    // 5. 6 座高耸体育场聚光灯塔 + 动态扫射光束
    const towerGeo = track(new THREE.BoxGeometry(0.45, 4.6, 0.45));
    const towerMat = track(new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.75, roughness: 0.3 }));
    const bankGeo = track(new THREE.BoxGeometry(2.1, 0.85, 0.28));
    const bankMat = track(new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    const beamGeo = track(new THREE.ConeGeometry(2.4, 15.5, 18, 1, true));
    const beamMat = track(
      new THREE.MeshBasicMaterial({
        color: palette.beamColor,
        transparent: true,
        opacity: 0.11,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );

    const beams: { mesh: THREE.Mesh; baseAngle: number }[] = [];
    for (let i = 0; i < 6; i++) {
      // 集中在相机视野前半圆（后方与两侧看台顶）
      const angle = Math.PI + ((i - 2.5) / 2.6) * (Math.PI * 0.62);
      const r = 19.2;
      const tx = Math.sin(angle) * r;
      const tz = Math.cos(angle) * r;

      const towerGroup = new THREE.Group();
      towerGroup.position.set(tx, 10.6, tz);
      towerGroup.lookAt(0, 2.5, 0);

      const mast = new THREE.Mesh(towerGeo, towerMat);
      towerGroup.add(mast);

      const bank = new THREE.Mesh(bankGeo, bankMat);
      bank.position.set(0, 2.2, 0.2);
      towerGroup.add(bank);

      const beamPivot = new THREE.Group();
      beamPivot.position.set(0, 2.1, 0.25);
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(0, -7.5, 0);
      beamPivot.add(beam);
      beamPivot.rotation.x = 0.62;
      towerGroup.add(beamPivot);

      scene.add(towerGroup);
      beams.push({ mesh: beamPivot as unknown as THREE.Mesh, baseAngle: i * 1.1 });
    }

    // 6. 看台应援闪光灯海粒子（模拟数万名伽勒尔观众拍照闪光）
    const flashCount = 260;
    const flashPos = new Float32Array(flashCount * 3);
    for (let i = 0; i < flashCount; i++) {
      const a = Math.PI * 0.35 + Math.random() * Math.PI * 1.3;
      const h = 1.4 + Math.random() * 6.8;
      const r = 14.3 + (h / 9.2) * 5.6;
      flashPos[i * 3] = Math.sin(a) * r;
      flashPos[i * 3 + 1] = h;
      flashPos[i * 3 + 2] = Math.cos(a) * r;
    }
    const flashGeo = track(new THREE.BufferGeometry());
    flashGeo.setAttribute('position', new THREE.BufferAttribute(flashPos, 3));
    const flashMat = track(
      new THREE.PointsMaterial({
        color: '#fef9c3',
        size: 0.24,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const flashes = new THREE.Points(flashGeo, flashMat);
    scene.add(flashes);

    const clock = new THREE.Clock();
    let elapsed = 0;

    const animate = () => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      elapsed += dt;

      const mode = intensityRef.current;
      const speedMul = mode === 'fever' ? 2.4 : mode === 'duel' ? 1.45 : 0.85;

      // 看台电子 LED 围栏持续滚动
      standsTex.offset.x = (standsTex.offset.x + dt * 0.065 * speedMul) % 1;

      // 敌我能量光环呼吸律动
      const pulse = 1 + Math.sin(elapsed * 3.2 * speedMul) * 0.06;
      enemyRing.scale.set(pulse, pulse, 1);
      playerRing.scale.set(2 - pulse, 2 - pulse, 1);
      enemyRingMat.opacity = mode === 'fever' ? 0.9 : 0.62;

      // 聚光灯柱缓慢交叉扫射
      beams.forEach(({ mesh, baseAngle }, idx) => {
        const dir = idx % 2 === 0 ? 1 : -1;
        mesh.rotation.z = Math.sin(elapsed * 0.65 * speedMul + baseAngle) * 0.36 * dir;
      });
      beamMat.opacity = mode === 'fever' ? 0.17 : 0.11;

      // 观众闪光灯海呼吸闪烁
      flashMat.opacity = 0.45 + Math.abs(Math.sin(elapsed * 4.5)) * 0.45;
      flashes.rotation.y = Math.sin(elapsed * 0.08) * 0.04;

      // 广播级镜头微推与缓缓摇移（1v1 战斗时镜头轻微前推聚焦）
      const targetZ = mode === 'duel' ? 10.6 : mode === 'fever' ? 10.0 : 12.6;
      const targetY = mode === 'duel' ? 4.35 : 4.9;
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetZ, Math.min(dt * 3, 1));
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, targetY, Math.min(dt * 3, 1));
      camera.position.x = Math.sin(elapsed * 0.35) * 0.65;
      camera.lookAt(0, 1.05, -2.5);

      renderer.render(scene, camera);
    };
    animate();

    const resizeObserver = new ResizeObserver((entries) => {
      if (disposed) return;
      for (const entry of entries) {
        const w = Math.max(Math.floor(entry.contentRect.width), 80);
        const h = Math.max(Math.floor(entry.contentRect.height), 80);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [areaId]);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
    />
  );
};
