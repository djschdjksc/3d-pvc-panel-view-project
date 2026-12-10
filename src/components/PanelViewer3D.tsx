import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import {
  CSS3DRenderer,
  CSS3DObject,
} from 'three/examples/jsm/renderers/CSS3DRenderer.js';
import { createPanelGeometry, PanelProfileId } from '../pvcProfiles';
import { FinishPreset, getFinishTextures } from '../textureGenerator';

export type ViewMode = 'single' | 'wall' | 'exploded' | 'room';
export type LightMode = 'showroom' | 'warm' | 'dramatic';
export type CameraPreset = 'iso' | 'front' | 'top' | 'side';
export type PvcBaseColor = 'white' | 'black';
export type ThemeMode = 'white' | 'dark';
export type MixPattern = 'single' | 'alt2' | 'center3';
export type ExportBgMode = 'transparent' | 'white' | 'dark' | 'custom';
export type AnimationMode =
  | 'none'
  | 'turntable'
  | 'slide-in'
  | 'wave'
  | 'breathe'
  | 'spot-sweep';

interface PanelViewer3DProps {
  profileId: PanelProfileId;
  finishes: [FinishPreset, FinishPreset, FinishPreset];
  mixPattern: MixPattern;
  pvcBaseColor: PvcBaseColor;
  lengthMm: number;
  viewMode: ViewMode;
  lightMode: LightMode;
  themeMode: ThemeMode;
  sceneBgColor: string | null;
  showGround: boolean;
  animationMode: AnimationMode;
  ledEnabled: boolean;
  showTvProps: boolean;
  tvVideoId: string;
  tvMuted: boolean;
  onTvDoubleClick?: () => void;
  wireframe: boolean;
  cameraPreset: CameraPreset;
  cameraTrigger: number;
  onRegisterCapture?: (captureFn: (bgColor: string | null) => string | null) => void;
  onRegisterGlbExport?: (exportFn: () => Promise<Blob | null>) => void;
  onRegisterBatchRender?: (
    batchFn: (
      films: FinishPreset[],
      onProgress?: (done: number, total: number) => void
    ) => Promise<{ name: string; dataUrl: string }[]>
  ) => void;
}

function createPbrWoodFloorTexture(dark: boolean): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = dark ? '#1f2430' : '#d6c7b2';
  ctx.fillRect(0, 0, w, h);

  const planks = 6;
  const plankH = h / planks;
  for (let i = 0; i < planks; i++) {
    const y = i * plankH;
    ctx.fillStyle = dark
      ? i % 2 === 0
        ? '#232936'
        : '#1b202b'
      : i % 2 === 0
        ? '#dccdb8'
        : '#cfbfa8';
    ctx.fillRect(0, y + 1, w, plankH - 2);
    ctx.fillStyle = dark ? '#0f131a' : '#b8a68e';
    ctx.fillRect(0, y, w, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const PanelViewer3D: React.FC<PanelViewer3DProps> = ({
  profileId,
  finishes,
  mixPattern,
  pvcBaseColor,
  lengthMm,
  viewMode,
  lightMode,
  themeMode,
  sceneBgColor,
  showGround,
  animationMode,
  ledEnabled,
  showTvProps,
  tvVideoId,
  tvMuted,
  onTvDoubleClick,
  wireframe,
  cameraPreset,
  cameraTrigger,
  onRegisterCapture,
  onRegisterGlbExport,
  onRegisterBatchRender,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const animStateRef = useRef<{
    mode: AnimationMode;
    ledEnabled: boolean;
    startTime: number;
    basePositions: { x: number; y: number; z: number }[];
  }>({
    mode: animationMode,
    ledEnabled,
    startTime: performance.now(),
    basePositions: [],
  });

  const tvMeshesRef = useRef<THREE.Object3D[]>([]);
  const tvIframeRef = useRef<HTMLIFrameElement | null>(null);
  const tvDoubleClickRef = useRef(onTvDoubleClick);
  tvDoubleClickRef.current = onTvDoubleClick;

  const sceneRef = useRef<{
    scene: THREE.Scene;
    cssScene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    cssRenderer: CSS3DRenderer;
    composer: EffectComposer;
    bloomPass: UnrealBloomPass;
    controls: OrbitControls;
    panelGroup: THREE.Group;
    roomGroup: THREE.Group;
    ledGroup: THREE.Group;
    keyLight: THREE.DirectionalLight;
    fillLight: THREE.DirectionalLight;
    rimLight: THREE.DirectionalLight;
    hemiLight: THREE.HemisphereLight;
    sweepSpot: THREE.SpotLight;
    grid: THREE.GridHelper;
    floor: THREE.Mesh;
    floorMat: THREE.ShadowMaterial;
  } | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xffffff);
    const cssScene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / container.clientHeight,
      0.1,
      200
    );
    camera.position.set(2.4, 1.5, 4.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.appendChild(renderer.domElement);

    // CSS3DRenderer overlay for live YouTube video on the 3D TV screen
    const cssRenderer = new CSS3DRenderer();
    cssRenderer.setSize(container.clientWidth, container.clientHeight);
    cssRenderer.domElement.style.position = 'absolute';
    cssRenderer.domElement.style.top = '0';
    cssRenderer.domElement.style.left = '0';
    cssRenderer.domElement.style.pointerEvents = 'none';
    container.appendChild(cssRenderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    scene.environmentIntensity = 0.45;

    // Post-processing composer for warm LED Strip Bloom
    const composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(container.clientWidth, container.clientHeight),
      0.38,
      0.45,
      0.95
    );
    composer.addPass(bloomPass);
    const outputPass = new OutputPass();
    composer.addPass(outputPass);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 1.6;
    controls.maxDistance = 36;
    controls.target.set(0, 0, 0);

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xf1f5f9, 1.45);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.85);
    keyLight.position.set(4, 7, 11);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 40;
    keyLight.shadow.camera.left = -14;
    keyLight.shadow.camera.right = 14;
    keyLight.shadow.camera.top = 14;
    keyLight.shadow.camera.bottom = -14;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xffffff, 1.25);
    fillLight.position.set(-4, 2, 12);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 0.75);
    rimLight.position.set(0, 6, -9);
    scene.add(rimLight);

    const sweepSpot = new THREE.SpotLight(0xfffbeb, 0, 28, Math.PI / 5, 0.45, 1.2);
    sweepSpot.position.set(0, 4, 8);
    scene.add(sweepSpot);
    scene.add(sweepSpot.target);

    const floorGeo = new THREE.PlaneGeometry(50, 50);
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.1 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.6;
    floor.receiveShadow = true;
    scene.add(floor);

    const grid = new THREE.GridHelper(24, 24, 0xcbd5e1, 0xe2e8f0);
    grid.position.y = -1.61;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.55;
    scene.add(grid);

    const roomGroup = new THREE.Group();
    scene.add(roomGroup);

    const panelGroup = new THREE.Group();
    scene.add(panelGroup);

    const ledGroup = new THREE.Group();
    scene.add(ledGroup);

    sceneRef.current = {
      scene,
      cssScene,
      camera,
      renderer,
      cssRenderer,
      composer,
      bloomPass,
      controls,
      panelGroup,
      roomGroup,
      ledGroup,
      keyLight,
      fillLight,
      rimLight,
      hemiLight,
      sweepSpot,
      grid,
      floor,
      floorMat,
    };

    let animId = 0;
    const animate = (now: number) => {
      animId = requestAnimationFrame(animate);
      const st = animStateRef.current;
      const t = (now - st.startTime) * 0.001;
      const children = panelGroup.children;

      controls.autoRotate = st.mode === 'turntable';
      controls.autoRotateSpeed = 1.6;

      if (st.mode === 'spot-sweep') {
        sweepSpot.intensity = 18;
        const sx = Math.sin(t * 1.4) * 6;
        sweepSpot.position.set(sx, 3.5, 7);
        sweepSpot.target.position.set(sx * 0.6, 0, 0);
      } else {
        sweepSpot.intensity = 0;
      }

      if (children.length > 0 && st.basePositions.length === children.length) {
        for (let i = 0; i < children.length; i++) {
          const mesh = children[i];
          const base = st.basePositions[i];

          if (st.mode === 'slide-in') {
            const delay = i * 0.14;
            const p = Math.min(1, Math.max(0, (t - delay) / 0.55));
            const ease = 1 - Math.pow(1 - p, 3);
            mesh.position.x = base.x + (1 - ease) * 3.5;
            mesh.position.y = base.y;
            mesh.position.z = base.z + (1 - ease) * 1.2;
            mesh.rotation.y = 0;
          } else if (st.mode === 'wave') {
            mesh.position.x = base.x;
            mesh.position.y = base.y + Math.sin(t * 2.2 + i * 0.55) * 0.09;
            mesh.position.z = base.z + Math.cos(t * 2.2 + i * 0.55) * 0.12;
            mesh.rotation.y = Math.sin(t * 1.6 + i * 0.4) * 0.08;
          } else if (st.mode === 'breathe') {
            const factor = (Math.sin(t * 1.8) + 1) * 0.5;
            const centerIdx = (children.length - 1) / 2;
            mesh.position.x = base.x + (i - centerIdx) * factor * 0.32;
            mesh.position.y = base.y;
            mesh.position.z = base.z + (i % 2 === 0 ? 1 : -1) * factor * 0.08;
            mesh.rotation.y = 0;
          } else {
            mesh.position.set(base.x, base.y, base.z);
            mesh.rotation.y = 0;
          }
        }
      }

      controls.update();
      if (st.ledEnabled) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
      cssRenderer.render(cssScene, camera);
    };
    animId = requestAnimationFrame(animate);

    // Raycaster for double-clicking the 3D TV to change YouTube URL
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const handleDblClick = (ev: MouseEvent) => {
      if (tvMeshesRef.current.length === 0) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(tvMeshesRef.current, false);
      if (hits.length > 0) {
        tvDoubleClickRef.current?.();
      }
    };
    renderer.domElement.addEventListener('dblclick', handleDblClick);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      cssRenderer.setSize(w, h);
      composer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('dblclick', handleDblClick);
      controls.dispose();
      envTexture.dispose();
      pmremGenerator.dispose();
      composer.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      if (cssRenderer.domElement.parentNode === container) {
        container.removeChild(cssRenderer.domElement);
      }
    };
  }, []);

  // Register high-resolution 3D PNG capture callback with configurable background
  useEffect(() => {
    if (!onRegisterCapture) return;
    onRegisterCapture((bgColor: string | null) => {
      const ctx = sceneRef.current;
      const container = containerRef.current;
      if (!ctx || !container) return null;
      const { renderer, scene, camera, grid, floor } = ctx;

      const prevW = container.clientWidth;
      const prevH = container.clientHeight;
      const prevPixelRatio = renderer.getPixelRatio();
      const prevBg = scene.background;
      const prevGridVisible = grid.visible;
      const prevFloorVisible = floor.visible;

      grid.visible = false;
      if (bgColor === null) {
        scene.background = null;
        floor.visible = false;
        renderer.setClearColor(0x000000, 0);
      } else {
        scene.background = new THREE.Color(bgColor);
      }

      const targetW = 2400;
      const targetH = Math.max(900, Math.round((prevH / prevW) * targetW));
      renderer.setPixelRatio(1);
      renderer.setSize(targetW, targetH, false);
      camera.aspect = targetW / targetH;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);

      const dataUrl = renderer.domElement.toDataURL('image/png');

      scene.background = prevBg;
      grid.visible = prevGridVisible;
      floor.visible = prevFloorVisible;
      renderer.setClearColor(0x000000, 1);
      renderer.setPixelRatio(prevPixelRatio);
      renderer.setSize(prevW, prevH, false);
      camera.aspect = prevW / prevH;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);

      return dataUrl;
    });
  }, [onRegisterCapture]);

  // Register GLTF/GLB 3D model export callback (for Blender/SketchUp & Mobile AR)
  useEffect(() => {
    if (!onRegisterGlbExport) return;
    onRegisterGlbExport(() => {
      return new Promise((resolve) => {
        const ctx = sceneRef.current;
        if (!ctx) return resolve(null);
        const exporter = new GLTFExporter();
        const exportRoot = new THREE.Group();
        ctx.panelGroup.children.forEach((child) => {
          exportRoot.add(child.clone());
        });
        exporter.parse(
          exportRoot,
          (result) => {
            if (result instanceof ArrayBuffer) {
              resolve(new Blob([result], { type: 'model/gltf-binary' }));
            } else {
              resolve(null);
            }
          },
          () => resolve(null),
          { binary: true }
        );
      });
    });
  }, [onRegisterGlbExport]);

  // Register batch angled 3D catalogue renderer (slightly tilted for crisp depth)
  useEffect(() => {
    if (!onRegisterBatchRender) return;
    onRegisterBatchRender(async (films, onProgress) => {
      const ctx = sceneRef.current;
      const container = containerRef.current;
      if (!ctx || !container) return [];
      const { renderer, scene, camera, panelGroup, grid, floor } = ctx;

      const prevW = container.clientWidth;
      const prevH = container.clientHeight;
      const prevPixelRatio = renderer.getPixelRatio();
      const prevBg = scene.background;
      const prevGridVisible = grid.visible;
      const prevFloorVisible = floor.visible;
      const prevCamPos = camera.position.clone();

      scene.background = new THREE.Color(0xffffff);
      grid.visible = false;
      floor.visible = true;

      const targetW = 900;
      const targetH = 1100;
      renderer.setPixelRatio(1);
      renderer.setSize(targetW, targetH, false);
      camera.aspect = targetW / targetH;
      // Slightly tilted ("thoda tircha") architectural studio angle
      camera.position.set(1.75, 0.72, 2.85);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();

      const texLoader = new THREE.TextureLoader();
      const firstMesh = panelGroup.children[0] as THREE.Mesh | undefined;
      const results: { name: string; dataUrl: string }[] = [];

      if (firstMesh && Array.isArray(firstMesh.material)) {
        const frontMat = firstMesh.material[0] as THREE.MeshPhysicalMaterial;
        const origMap = frontMat.map;

        for (let i = 0; i < films.length; i++) {
          const film = films[i];
          if (film.imageUrl) {
            const tex = await new Promise<THREE.Texture>((resolve, reject) => {
              texLoader.load(film.imageUrl!, resolve, undefined, reject);
            });
            tex.wrapS = THREE.ClampToEdgeWrapping;
            tex.wrapT = THREE.ClampToEdgeWrapping;
            tex.anisotropy = 8;
            tex.colorSpace = THREE.SRGBColorSpace;
            frontMat.map = tex;
            frontMat.needsUpdate = true;

            renderer.render(scene, camera);
            results.push({
              name: film.name,
              dataUrl: renderer.domElement.toDataURL('image/jpeg', 0.92),
            });

            tex.dispose();
          }
          onProgress?.(i + 1, films.length);
        }

        frontMat.map = origMap;
        frontMat.needsUpdate = true;
      }

      scene.background = prevBg;
      grid.visible = prevGridVisible;
      floor.visible = prevFloorVisible;
      camera.position.copy(prevCamPos);
      renderer.setPixelRatio(prevPixelRatio);
      renderer.setSize(prevW, prevH, false);
      camera.aspect = prevW / prevH;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);

      return results;
    });
  }, [onRegisterBatchRender]);

  useEffect(() => {
    animStateRef.current.mode = animationMode;
    animStateRef.current.ledEnabled = ledEnabled;
    animStateRef.current.startTime = performance.now();
  }, [animationMode, ledEnabled, viewMode, profileId]);

  useEffect(() => {
    const ctx = sceneRef.current;
    if (!ctx) return;
    const { panelGroup, roomGroup, ledGroup, cssScene } = ctx;

    const disposeGroup = (grp: THREE.Group) => {
      while (grp.children.length > 0) {
        const child = grp.children[0] as THREE.Mesh;
        grp.remove(child);
        if (child.geometry) child.geometry.dispose();
        if (child.material) {
          if (Array.isArray(child.material)) {
            child.material.forEach((m) => m.dispose());
          } else {
            child.material.dispose();
          }
        }
      }
    };

    disposeGroup(panelGroup);
    disposeGroup(roomGroup);
    disposeGroup(ledGroup);
    while (cssScene.children.length > 0) {
      cssScene.remove(cssScene.children[0]);
    }
    tvMeshesRef.current = [];
    tvIframeRef.current = null;

    const effectiveLen = viewMode === 'room' ? Math.max(lengthMm, 400) : lengthMm;
    const { geometry, effectiveWidth } = createPanelGeometry(profileId, effectiveLen);

    const bodyMaterial = new THREE.MeshPhysicalMaterial({
      color: pvcBaseColor === 'black' ? 0x111827 : 0xf1f5f9,
      roughness: pvcBaseColor === 'black' ? 0.45 : 0.35,
      metalness: 0.03,
      clearcoat: 0.15,
      clearcoatRoughness: 0.4,
      wireframe,
    });

    const frontMaterials = finishes.map((f) => {
      const { map, bumpMap } = getFinishTextures(f);
      return new THREE.MeshPhysicalMaterial({
        map,
        bumpMap,
        bumpScale: bumpMap ? 0.008 : 0,
        roughness: f.roughness,
        metalness: f.metalness,
        clearcoat: 0.42,
        clearcoatRoughness: 0.24,
        envMapIntensity: 0.55,
        wireframe,
      });
    });

    const count = viewMode === 'single' ? 1 : viewMode === 'room' ? 9 : 5;
    const gap = viewMode === 'exploded' ? 0.32 : ledEnabled && count > 1 ? 0.035 : 0.004;
    const step = effectiveWidth + gap;
    const startX = -((count - 1) * step) / 2;

    const basePositions: { x: number; y: number; z: number }[] = [];

    for (let i = 0; i < count; i++) {
      let finishIdx = 0;
      if (count > 1) {
        if (mixPattern === 'alt2') {
          finishIdx = i % 2;
        } else if (mixPattern === 'center3') {
          const mid = Math.floor(count / 2);
          const distFromMid = Math.abs(i - mid);
          finishIdx = distFromMid <= 1 ? 2 : distFromMid === 2 ? 1 : 0;
        }
      }

      const mesh = new THREE.Mesh(geometry, [frontMaterials[finishIdx], bodyMaterial]);
      const px = startX + i * step;
      const py = 0;
      const pz = viewMode === 'exploded' ? (i % 2 === 0 ? 0.12 : -0.12) : 0;

      mesh.position.set(px, py, pz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      panelGroup.add(mesh);
      basePositions.push({ x: px, y: py, z: pz });

      // Add glowing LED channel strips + Gold T-Profile trims between panels
      if (ledEnabled && count > 1 && i < count - 1) {
        const panelH = effectiveLen * 0.01;
        const stripX = px + step / 2;
        const ledGeo = new THREE.BoxGeometry(0.025, panelH * 0.98, 0.04);
        const ledMat = new THREE.MeshStandardMaterial({
          color: 0xffedd5,
          emissive: 0xffb347,
          emissiveIntensity: 3.4,
          roughness: 0.2,
        });
        const ledMesh = new THREE.Mesh(ledGeo, ledMat);
        ledMesh.position.set(stripX, 0, 0.06);
        ledGroup.add(ledMesh);
      }
    }

    animStateRef.current.basePositions = basePositions;

    // Build architectural room wall + TV Unit + PBR wood floor in Room mode
    if (viewMode === 'room') {
      const totalWallW = count * step + 3.4;
      const wallH = effectiveLen * 0.01 + 1.4;

      const backWall = new THREE.Mesh(
        new THREE.BoxGeometry(totalWallW, wallH, 0.25),
        new THREE.MeshStandardMaterial({
          color: themeMode === 'dark' ? 0x1e293b : 0xe2e8f0,
          roughness: 0.85,
        })
      );
      backWall.position.set(0, 0, -0.26);
      backWall.receiveShadow = true;
      roomGroup.add(backWall);

      const skirting = new THREE.Mesh(
        new THREE.BoxGeometry(totalWallW, 0.26, 0.34),
        new THREE.MeshStandardMaterial({
          color: pvcBaseColor === 'black' ? 0x0f172a : 0xf8fafc,
          roughness: 0.4,
        })
      );
      skirting.position.set(0, -wallH / 2 + 0.13, -0.14);
      roomGroup.add(skirting);

      const cornice = new THREE.Mesh(
        new THREE.BoxGeometry(totalWallW, 0.22, 0.36),
        new THREE.MeshStandardMaterial({
          color: pvcBaseColor === 'black' ? 0x0f172a : 0xf8fafc,
          roughness: 0.4,
        })
      );
      cornice.position.set(0, wallH / 2 - 0.11, -0.12);
      roomGroup.add(cornice);

      const floorTex = createPbrWoodFloorTexture(themeMode === 'dark');
      const roomFloor = new THREE.Mesh(
        new THREE.BoxGeometry(totalWallW + 4, 0.12, 9),
        new THREE.MeshStandardMaterial({
          map: floorTex,
          roughness: 0.55,
          metalness: 0.05,
        })
      );
      roomFloor.position.set(0, -wallH / 2 - 0.06, 4.1);
      roomFloor.receiveShadow = true;
      roomGroup.add(roomFloor);

      // Living Room TV Unit Props (65" OLED TV + Floating Console + Planter)
      if (showTvProps) {
        const tvW = Math.min(totalWallW * 0.46, 5.2);
        const tvH = tvW * 0.56;

        // TV Bezel
        const tvFrame = new THREE.Mesh(
          new THREE.BoxGeometry(tvW, tvH, 0.09),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.4 })
        );
        tvFrame.position.set(0, 0.38, 0.25);
        tvFrame.castShadow = true;
        roomGroup.add(tvFrame);

        // OLED Glass Screen
        const tvScreen = new THREE.Mesh(
          new THREE.PlaneGeometry(tvW * 0.96, tvH * 0.94),
          new THREE.MeshPhysicalMaterial({
            color: 0x05070a,
            roughness: 0.08,
            metalness: 0.2,
            clearcoat: 1.0,
            clearcoatRoughness: 0.05,
          })
        );
        tvScreen.position.set(0, 0.38, 0.3);
        roomGroup.add(tvScreen);
        tvMeshesRef.current = [tvFrame, tvScreen];

        // Live YouTube Video mapped onto the 3D TV Screen via CSS3DObject
        const tvDiv = document.createElement('div');
        tvDiv.style.width = '960px';
        tvDiv.style.height = '540px';
        tvDiv.style.background = '#000';
        tvDiv.style.overflow = 'hidden';
        tvDiv.style.pointerEvents = 'none';

        const iframe = document.createElement('iframe');
        iframe.style.width = '100%';
        iframe.style.height = '100%';
        iframe.style.border = 'none';
        iframe.style.pointerEvents = 'none';
        iframe.allow = 'autoplay; encrypted-media; picture-in-picture';
        iframe.src = `https://www.youtube.com/embed/${encodeURIComponent(
          tvVideoId
        )}?enablejsapi=1&origin=${encodeURIComponent(
          window.location.origin
        )}&autoplay=1&mute=${tvMuted ? 1 : 0}&loop=1&playlist=${encodeURIComponent(
          tvVideoId
        )}&rel=0&modestbranding=1`;
        tvDiv.appendChild(iframe);
        tvIframeRef.current = iframe;

        const cssObj = new CSS3DObject(tvDiv);
        cssObj.position.set(0, 0.38, 0.305);
        cssObj.scale.set((tvW * 0.96) / 960, (tvH * 0.94) / 540, 1);
        cssScene.add(cssObj);

        // Floating TV Console Cabinet
        const consoleW = tvW * 1.15;
        const consoleMesh = new THREE.Mesh(
          new THREE.BoxGeometry(consoleW, 0.52, 0.95),
          new THREE.MeshStandardMaterial({
            color: themeMode === 'dark' ? 0x292524 : 0x44403c,
            roughness: 0.45,
          })
        );
        consoleMesh.position.set(0, -wallH / 2 + 0.65, 0.38);
        consoleMesh.castShadow = true;
        consoleMesh.receiveShadow = true;
        roomGroup.add(consoleMesh);

        // Gold accent trim on console
        const goldStrip = new THREE.Mesh(
          new THREE.BoxGeometry(consoleW * 0.96, 0.03, 0.97),
          new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85, roughness: 0.25 })
        );
        goldStrip.position.set(0, -wallH / 2 + 0.9, 0.38);
        roomGroup.add(goldStrip);

        // Architectural Planter on left
        const potX = -totalWallW * 0.38;
        const potY = -wallH / 2 + 0.35;
        const pot = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.24, 0.7, 20),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
        );
        pot.position.set(potX, potY, 0.65);
        pot.castShadow = true;
        roomGroup.add(pot);

        const foliage = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.45, 1),
          new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.75 })
        );
        foliage.position.set(potX, potY + 0.65, 0.65);
        foliage.castShadow = true;
        roomGroup.add(foliage);
      }
    }
  }, [
    profileId,
    finishes,
    mixPattern,
    pvcBaseColor,
    lengthMm,
    viewMode,
    wireframe,
    themeMode,
    ledEnabled,
    showTvProps,
    tvVideoId,
  ]);

  // Instant mute/unmute via YouTube IFrame API postMessage (no video reload!)
  useEffect(() => {
    const iframe = tvIframeRef.current;
    if (!iframe?.contentWindow) return;
    const cmd = tvMuted ? 'mute' : 'unMute';
    iframe.contentWindow.postMessage(
      JSON.stringify({ event: 'command', func: cmd, args: [] }),
      '*'
    );
    if (!tvMuted) {
      iframe.contentWindow.postMessage(
        JSON.stringify({ event: 'command', func: 'setVolume', args: [100] }),
        '*'
      );
      iframe.contentWindow.postMessage(
        JSON.stringify({ event: 'command', func: 'playVideo', args: [] }),
        '*'
      );
    }
  }, [tvMuted]);

  useEffect(() => {
    const ctx = sceneRef.current;
    if (!ctx) return;
    const { scene, grid, floor, floorMat } = ctx;

    const bgHex = sceneBgColor ?? (themeMode === 'dark' ? '#0b0f17' : '#ffffff');
    const bgColor = new THREE.Color(bgHex);
    scene.background = bgColor;

    const luminance = 0.299 * bgColor.r + 0.587 * bgColor.g + 0.114 * bgColor.b;
    const isDarkBg = luminance < 0.45;

    floor.visible = showGround;
    floorMat.opacity = isDarkBg ? 0.4 : 0.12;
    (grid.material as THREE.Material).opacity = isDarkBg ? 0.28 : 0.55;
    grid.visible = showGround && viewMode !== 'room';
  }, [themeMode, viewMode, sceneBgColor, showGround]);

  useEffect(() => {
    const ctx = sceneRef.current;
    if (!ctx) return;
    const { keyLight, fillLight, rimLight, hemiLight } = ctx;

    if (lightMode === 'showroom') {
      hemiLight.intensity = themeMode === 'dark' ? 0.95 : 1.45;
      keyLight.color.setHex(0xffffff);
      keyLight.intensity = 1.85;
      fillLight.color.setHex(0xffffff);
      fillLight.intensity = 1.25;
      rimLight.intensity = 0.75;
    } else if (lightMode === 'warm') {
      hemiLight.intensity = themeMode === 'dark' ? 0.8 : 1.25;
      keyLight.color.setHex(0xfff7ed);
      keyLight.intensity = 2.05;
      fillLight.color.setHex(0xfef3c7);
      fillLight.intensity = 1.05;
      rimLight.intensity = 0.9;
    } else {
      hemiLight.intensity = themeMode === 'dark' ? 0.4 : 0.85;
      keyLight.color.setHex(0xffffff);
      keyLight.intensity = 2.5;
      fillLight.color.setHex(0xe0f2fe);
      fillLight.intensity = 0.75;
      rimLight.intensity = 1.35;
    }
  }, [lightMode, themeMode]);

  useEffect(() => {
    const ctx = sceneRef.current;
    if (!ctx) return;
    const { camera, controls } = ctx;
    const dist = viewMode === 'single' ? 4.2 : viewMode === 'room' ? 14.5 : 8.5;

    if (cameraPreset === 'iso') {
      camera.position.set(dist * 0.52, dist * 0.28, dist * 0.92);
    } else if (cameraPreset === 'front') {
      camera.position.set(0, 0.2, dist);
    } else if (cameraPreset === 'top') {
      camera.position.set(0, dist * 0.95, 1.4);
    } else if (cameraPreset === 'side') {
      camera.position.set(dist * 0.95, 0.5, 1.2);
    }
    controls.target.set(0, 0, 0);
    controls.update();
  }, [cameraPreset, cameraTrigger, viewMode]);

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />;
};
