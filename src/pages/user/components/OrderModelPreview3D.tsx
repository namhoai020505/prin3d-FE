import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AlertCircle, Box, Loader2, Pause, Play, RotateCcw } from 'lucide-react';

export interface OrderModelPreview3DProps {
  modelUrl: string | null;
  loading?: boolean;
  modelName?: string | null;
  className?: string;
}

export const OrderModelPreview3D: React.FC<OrderModelPreview3DProps> = ({
  modelUrl,
  loading: externalLoading = false,
  modelName,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const initialCamPosRef = useRef<THREE.Vector3>(new THREE.Vector3(3.2, 2.4, 3.8));
  const initialTargetRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 0.7, 0));

  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [errorState, setErrorState] = useState<{ url: string; message: string } | null>(null);
  const [isRotating, setIsRotating] = useState(true);

  const loadError = modelUrl && errorState?.url === modelUrl ? errorState.message : null;
  const internalLoading = Boolean(modelUrl && loadedUrl !== modelUrl && !loadError);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let animId = 0;
    let isDisposed = false;
    const width = container.clientWidth || 420;
    const height = container.clientHeight || 360;

    // 1. Warm Charcoal Atelier Stage
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x181716);

    // 2. Camera
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.05, 500);
    camera.position.copy(initialCamPosRef.current);
    cameraRef.current = camera;

    // 3. Renderer
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // 4. Neutral PBR Environment
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;

    // 5. Studio 3-Point Warm Lighting
    const ambient = new THREE.AmbientLight(0xfff9f2, 0.65);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfff5e8, 1.35);
    keyLight.position.set(4, 7, 5);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe5ddd2, 0.55);
    rimLight.position.set(-5, 4, -4);
    scene.add(rimLight);

    // 6. Subtle Workshop Floor Grid
    const grid = new THREE.GridHelper(6, 20, 0x524b44, 0x2a2724);
    grid.position.y = -0.005;
    scene.add(grid);

    // 7. OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 1.6;
    controls.minDistance = 0.8;
    controls.maxDistance = 18;
    controls.maxPolarAngle = Math.PI / 2 + 0.12;
    controls.target.copy(initialTargetRef.current);
    controls.update();
    controlsRef.current = controls;

    // 8. Animation Loop
    const animate = () => {
      if (isDisposed) return;
      animId = window.requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    // 9. Resize Observer (handles modal transitions cleanly)
    const resizeObserver = new ResizeObserver(() => {
      if (!container || isDisposed) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    // 10. Load GLB Model
    let loadedRoot: THREE.Object3D | null = null;
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
    dracoLoader.setDecoderConfig({ type: 'js' });

    if (modelUrl) {
      const loader = new GLTFLoader();
      loader.setDRACOLoader(dracoLoader);
      loader.load(
        modelUrl,
        (gltf) => {
          if (isDisposed) return;
          const root = gltf.scene;
          loadedRoot = root;

          root.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              const mesh = child as THREE.Mesh;
              mesh.castShadow = true;
              mesh.receiveShadow = true;
            }
          });

          // Normalize model to fit cleanly on the workshop grid (~2.2 units max extent)
          const rawBox = new THREE.Box3().setFromObject(root);
          const rawSize = rawBox.getSize(new THREE.Vector3());
          const maxDim = Math.max(rawSize.x, rawSize.y, rawSize.z, 0.001);
          const scaleFactor = 2.2 / maxDim;
          root.scale.setScalar(scaleFactor);

          root.updateMatrixWorld(true);
          const normBox = new THREE.Box3().setFromObject(root);
          const normCenter = normBox.getCenter(new THREE.Vector3());
          const normSize = normBox.getSize(new THREE.Vector3());

          root.position.x -= normCenter.x;
          root.position.z -= normCenter.z;
          root.position.y -= normBox.min.y;

          scene.add(root);

          const target = new THREE.Vector3(0, normSize.y * 0.45, 0);
          const camPos = new THREE.Vector3(2.4, Math.max(1.4, normSize.y * 0.95), 2.8);
          camera.position.copy(camPos);
          controls.target.copy(target);
          initialCamPosRef.current.copy(camPos);
          initialTargetRef.current.copy(target);
          controls.update();

          setLoadedUrl(modelUrl);
        },
        undefined,
        () => {
          if (isDisposed) return;
          setErrorState({ url: modelUrl, message: 'Không thể nạp file 3D cho đơn hàng này.' });
        },
      );
    }

    return () => {
      isDisposed = true;
      window.cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      dracoLoader.dispose();

      if (loadedRoot) {
        scene.remove(loadedRoot);
        loadedRoot.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            mesh.geometry?.dispose();
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            mats.forEach((m) => m?.dispose());
          }
        });
      }

      envTarget.dispose();
      pmrem.dispose();
      controls.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [modelUrl]);

  const handleToggleRotate = () => {
    if (!controlsRef.current) return;
    const next = !isRotating;
    controlsRef.current.autoRotate = next;
    setIsRotating(next);
  };

  const handleResetView = () => {
    if (!controlsRef.current || !cameraRef.current) return;
    cameraRef.current.position.copy(initialCamPosRef.current);
    controlsRef.current.target.copy(initialTargetRef.current);
    controlsRef.current.update();
  };

  const isLoading = externalLoading || internalLoading;

  return (
    <div
      className={`relative w-full h-full min-h-[300px] rounded-2xl overflow-hidden bg-[#181716] border border-[#231F1E]/15 select-none ${className}`}
    >
      <div ref={containerRef} className="w-full h-full" />

      {/* Top-right Controls */}
      {modelUrl && !loadError && (
        <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleToggleRotate}
            className="h-8 px-2.5 rounded-full bg-[#FCFBF8]/90 hover:bg-[#FCFBF8] text-[#181615] text-[11px] font-medium inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
            title={isRotating ? 'Tạm dừng xoay' : 'Tự xoay 360°'}
          >
            {isRotating ? (
              <>
                <Pause className="w-3 h-3 text-[#B83B2A]" strokeWidth={2} />
                <span>Dừng</span>
              </>
            ) : (
              <>
                <Play className="w-3 h-3 text-[#B83B2A]" strokeWidth={2} />
                <span>Xoay</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleResetView}
            className="h-8 w-8 rounded-full bg-[#FCFBF8]/90 hover:bg-[#FCFBF8] text-[#181615] flex items-center justify-center shadow-sm transition-colors cursor-pointer"
            title="Đặt lại góc nhìn"
            aria-label="Đặt lại góc nhìn"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.8} />
          </button>
        </div>
      )}

      {/* Bottom Model Caption */}
      {modelName && !loadError && (
        <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex items-center justify-between gap-2">
          <span className="truncate max-w-[70%] px-3 py-1 rounded-full bg-[#181615]/75 backdrop-blur-md border border-white/10 text-[11px] font-medium text-[#FCFBF8]">
            {modelName}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-[#181615]/75 backdrop-blur-md border border-white/10 text-[10px] text-[#D8D3CC] font-mono">
            Kéo để xoay 360°
          </span>
        </div>
      )}

      {/* Loading State */}
      {isLoading && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2.5 bg-[#181716]/85 backdrop-blur-xs">
          <Loader2 className="w-6 h-6 animate-spin text-[#B83B2A]" strokeWidth={1.8} />
          <span className="text-xs font-medium text-[#EFE9DF]">Đang tải mô hình 3D...</span>
        </div>
      )}

      {/* Error State */}
      {loadError && !isLoading && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 p-6 text-center bg-[#181716]/90">
          <AlertCircle className="w-6 h-6 text-[#E05A47]" strokeWidth={1.6} />
          <p className="text-xs font-medium text-[#FCFBF8]">{loadError}</p>
        </div>
      )}

      {/* Empty State */}
      {!modelUrl && !isLoading && !loadError && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 p-6 text-center text-[#A9A29A]">
          <Box className="w-8 h-8 opacity-60" strokeWidth={1.5} />
          <p className="text-xs font-medium text-[#E5DFD7]">Chưa có tệp 3D đính kèm cho đơn này</p>
        </div>
      )}
    </div>
  );
};

export default OrderModelPreview3D;
