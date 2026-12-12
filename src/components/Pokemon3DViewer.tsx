import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type ViewerPreset = 'front' | 'back' | 'showcase';

export interface Pokemon3DModelInfo {
  animations: string[];
  triangles: number;
}

interface Pokemon3DViewerProps {
  modelUrl: string;
  preset?: ViewerPreset;
  interactive?: boolean;
  autoRotate?: boolean;
  playAnimation?: boolean;
  animationIndex?: number;
  className?: string;
  onModelLoaded?: (info: Pokemon3DModelInfo) => void;
}

let sharedDracoLoader: DRACOLoader | null = null;
function getDracoLoader(): DRACOLoader {
  if (!sharedDracoLoader) {
    sharedDracoLoader = new DRACOLoader();
    sharedDracoLoader.setDecoderPath(`${import.meta.env.BASE_URL}draco/`);
    sharedDracoLoader.setDecoderConfig({ type: 'wasm' });
  }
  return sharedDracoLoader;
}

export const Pokemon3DViewer: React.FC<Pokemon3DViewerProps> = ({
  modelUrl,
  preset = 'front',
  interactive = false,
  autoRotate = false,
  playAnimation = true,
  animationIndex = 0,
  className = '',
  onModelLoaded,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<THREE.AnimationAction[]>([]);
  const controlsRef = useRef<OrbitControls | null>(null);
  const playAnimRef = useRef(playAnimation);
  const autoRotateRef = useRef(autoRotate);
  const onLoadedRef = useRef(onModelLoaded);

  playAnimRef.current = playAnimation;
  autoRotateRef.current = autoRotate;
  onLoadedRef.current = onModelLoaded;

  // 响应动画切换 / 播放暂停
  useEffect(() => {
    const actions = actionsRef.current;
    if (!actions.length) return;
    actions.forEach((act, idx) => {
      if (idx === animationIndex && playAnimation) {
        act.reset();
        act.paused = false;
        act.play();
      } else {
        act.stop();
      }
    });
  }, [playAnimation, animationIndex]);

  // 响应自动旋转开关
  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let rafId = 0;

    setLoading(true);
    setErrorMsg(null);

    const width = Math.max(container.clientWidth, 120);
    const height = Math.max(container.clientHeight, 120);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.05, 100);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // 3 点演播室柔光（适配暗色火山舞台与星盘展台）
    const hemiLight = new THREE.HemisphereLight(0xfff7ed, 0x334155, 1.35);
    hemiLight.position.set(0, 6, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.65);
    keyLight.position.set(3.2, 5.2, 4.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffb86c, 0.95);
    rimLight.position.set(-4.0, 2.5, -3.5);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xbae6fd, 0.55);
    fillLight.position.set(-3.0, 1.2, 3.0);
    scene.add(fillLight);

    // 交互轨道控制器（展示台开启，战斗内关闭）
    let controls: OrbitControls | null = null;
    if (interactive) {
      controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.enablePan = false;
      controls.minDistance = 1.6;
      controls.maxDistance = 6.5;
      controls.autoRotate = autoRotateRef.current;
      controls.autoRotateSpeed = 2.2;
      controlsRef.current = controls;
    }

    const pivot = new THREE.Group();
    scene.add(pivot);

    const loader = new GLTFLoader();
    loader.setDRACOLoader(getDracoLoader());

    let loadedRoot: THREE.Object3D | null = null;

    loader.load(
      modelUrl,
      (gltf) => {
        if (disposed) return;

        const root = gltf.scene;
        loadedRoot = root;

        // 计算包围盒，自动归一化到统一尺寸并居中
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const targetSpan = preset === 'showcase' ? 2.05 : 2.25;
        const scale = targetSpan / maxDim;

        root.scale.setScalar(scale);
        root.position.set(
          -center.x * scale,
          -center.y * scale,
          -center.z * scale
        );

        let triangles = 0;
        root.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.frustumCulled = false;
            const geom = obj.geometry;
            if (geom) {
              if (geom.index) {
                triangles += Math.round(geom.index.count / 3);
              } else if (geom.attributes.position) {
                triangles += Math.round(geom.attributes.position.count / 3);
              }
            }
          }
        });

        pivot.add(root);

        // 按视角预设摆放相机与模型朝向
        if (preset === 'front') {
          // 敌方 Boss：正前微偏 3/4 霸气视角
          camera.position.set(0.7, 0.55, 3.65);
          camera.lookAt(0, 0, 0);
        } else if (preset === 'back') {
          // 我方出战：左后方 3/4 越肩视角，朝向右上敌方 Boss
          pivot.rotation.y = Math.PI * 0.82;
          camera.position.set(-0.35, 0.72, 3.55);
          camera.lookAt(0, 0.05, 0);
        } else {
          // 展示台：正面 3/4 视角，可 360° 自由拖拽
          camera.position.set(1.15, 0.65, 3.65);
          if (controls) {
            controls.target.set(0, 0, 0);
            controls.update();
          } else {
            camera.lookAt(0, 0, 0);
          }
        }

        // 绑定内嵌骨骼动画
        const clips = gltf.animations ?? [];
        if (clips.length > 0) {
          const mixer = new THREE.AnimationMixer(root);
          mixerRef.current = mixer;
          actionsRef.current = clips.map((clip) => {
            const act = mixer.clipAction(clip);
            act.timeScale = 0.7;
            return act;
          });
          if (playAnimRef.current && actionsRef.current[0]) {
            actionsRef.current[0].play();
          }
        }

        setLoading(false);
        onLoadedRef.current?.({
          animations: clips.map((c) => c.name || 'Unnamed'),
          triangles,
        });
      },
      undefined,
      (err) => {
        if (disposed) return;
        console.error('[Pokemon3DViewer] GLB load failed:', err);
        setErrorMsg('3D 模型加载失败');
        setLoading(false);
      }
    );

    const clock = new THREE.Clock();
    let elapsed = 0;

    const animate = () => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.05);
      elapsed += delta;

      if (mixerRef.current && playAnimRef.current) {
        mixerRef.current.update(delta);
      }

      // 战斗模式下叠加轻微的呼吸起伏感，让 3D 模型更有生命力
      if (!interactive && loadedRoot) {
        pivot.position.y = Math.sin(elapsed * 2.4) * 0.045;
      }

      if (controls) {
        controls.update();
      }

      renderer.render(scene, camera);
    };
    animate();

    const resizeObserver = new ResizeObserver((entries) => {
      if (disposed) return;
      for (const entry of entries) {
        const w = Math.max(Math.floor(entry.contentRect.width), 60);
        const h = Math.max(Math.floor(entry.contentRect.height), 60);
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
      if (controls) {
        controls.dispose();
        controlsRef.current = null;
      }
      if (mixerRef.current) {
        mixerRef.current.stopAllAction();
        mixerRef.current = null;
      }
      actionsRef.current = [];
      if (loadedRoot) {
        loadedRoot.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry?.dispose();
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const m of mats) {
              if (!m) continue;
              for (const key of Object.keys(m)) {
                const val = (m as unknown as Record<string, unknown>)[key];
                if (val instanceof THREE.Texture) {
                  val.dispose();
                }
              }
              m.dispose();
            }
          }
        });
      }
      renderer.dispose();
      renderer.forceContextLoss();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [modelUrl, preset, interactive]);

  return (
    <div className={`relative select-none ${className}`}>
      <div ref={containerRef} className="w-full h-full" />
      {loading && !errorMsg && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="w-5 h-5 rounded-full border-2 border-amber-300/30 border-t-amber-300 animate-spin" />
        </div>
      )}
      {errorMsg && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[10px] font-bold text-rose-300 bg-slate-950/60 rounded-lg px-2">
          {errorMsg}
        </div>
      )}
    </div>
  );
};
