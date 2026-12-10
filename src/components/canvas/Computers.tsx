import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, OrbitControls, Preload, useGLTF } from "@react-three/drei";
import { useNavigate } from "react-router-dom";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";

import CanvasLoader from "../layout/Loader";
import DesktopOS from "./DesktopOS";
import { liveApps } from "../../constants";
import {
  useExperienceControls,
  type ScrollMetrics,
} from "../../context/ExperienceContext";
import { playClickChime, playHoverTick } from "../../utils/sound";

useGLTF.preload("/models/desktop_pc.glb", "/draco/");

interface ComputersSceneProps {
  isMobile: boolean;
  onNavigate: (route: string) => void;
  onJumpStage: (stageId: string) => void;
  scrollRef: MutableRefObject<ScrollMetrics>;
  screenFocused: boolean;
  terminalRequestId: number;
  onFocusScreen: (focused: boolean) => void;
  onToggleFocus: () => void;
  reducedMotion: boolean;
}

const ComputersScene: React.FC<ComputersSceneProps> = React.memo(
  ({
    isMobile,
    onNavigate,
    onJumpStage,
    scrollRef,
    screenFocused,
    terminalRequestId,
    onFocusScreen,
    onToggleFocus,
    reducedMotion,
  }) => {
    const computer = useGLTF("/models/desktop_pc.glb", "/draco/");

    useEffect(() => {
      let raf1 = 0;
      let raf2 = 0;
      raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          (window as unknown as { __raghavHeroReady?: boolean }).__raghavHeroReady =
            true;
          window.dispatchEvent(new CustomEvent("raghav:hero-desktop-ready"));
        });
      });
      return () => {
        if (raf1) window.cancelAnimationFrame(raf1);
        if (raf2) window.cancelAnimationFrame(raf2);
      };
    }, [computer]);
    const screenAnchorRef = useRef<THREE.Group>(null);
    const controlsRef = useRef<OrbitControlsImpl>(null);
    const [screenVisible, setScreenVisible] = useState(true);
    const { camera } = useThree();

    const screenWorldPos = useMemo(() => new THREE.Vector3(), []);
    const screenNormal = useMemo(() => new THREE.Vector3(), []);
    const camToScreen = useMemo(() => new THREE.Vector3(), []);
    const desiredCamPos = useMemo(() => new THREE.Vector3(), []);
    const desiredTarget = useMemo(() => new THREE.Vector3(), []);
    const restCamPos = useMemo(
      () =>
        isMobile ? new THREE.Vector3(19, 3, 5) : new THREE.Vector3(20, 3, 5),
      [isMobile]
    );
    const restTarget = useMemo(
      () =>
        isMobile
          ? new THREE.Vector3(0, -0.45, 0)
          : new THREE.Vector3(0, -1.25, 0),
      [isMobile]
    );
    const wasFocusedOrScrolled = useRef(false);
    const resetTimer = useRef(0);

    const screenQuat = useMemo(() => {
      const basis = new THREE.Matrix4().makeBasis(
        new THREE.Vector3(0, 0, -1),
        new THREE.Vector3(-0.06976, 0.99756, 0).normalize(),
        new THREE.Vector3(0.99756, 0.06976, 0).normalize()
      );
      return new THREE.Quaternion().setFromRotationMatrix(basis);
    }, []);

    const { screenMaterial, screenTexture } = useMemo(() => {
      if (!isMobile || typeof document === "undefined") {
        return {
          screenMaterial: new THREE.MeshBasicMaterial({ color: "#050711" }),
          screenTexture: null,
        };
      }

      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 320;
      const ctx = canvas.getContext("2d");

      if (ctx) {
        ctx.fillStyle = "#09090B";
        ctx.fillRect(0, 0, 512, 320);

        const glow = ctx.createRadialGradient(256, 220, 12, 256, 200, 230);
        glow.addColorStop(0, "rgba(255, 122, 26, 0.34)");
        glow.addColorStop(0.45, "rgba(232, 184, 109, 0.12)");
        glow.addColorStop(1, "rgba(9, 9, 11, 0)");
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, 512, 320);

        ctx.strokeStyle = "rgba(232, 184, 109, 0.09)";
        ctx.lineWidth = 1;
        for (let x = 0; x <= 512; x += 32) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, 320);
          ctx.stroke();
        }
        for (let y = 0; y <= 320; y += 32) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(512, y);
          ctx.stroke();
        }

        ctx.fillStyle = "#121110";
        ctx.fillRect(0, 0, 512, 40);
        ctx.strokeStyle = "rgba(232, 184, 109, 0.28)";
        ctx.beginPath();
        ctx.moveTo(0, 40);
        ctx.lineTo(512, 40);
        ctx.stroke();

        ctx.fillStyle = "#FF7A1A";
        ctx.beginPath();
        ctx.arc(24, 20, 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = "bold 14px monospace";
        ctx.fillStyle = "#F5F0E6";
        ctx.fillText("RAGHAV-OS // ONLINE", 40, 25);

        ctx.fillStyle = "rgba(255, 122, 26, 0.2)";
        ctx.fillRect(346, 10, 148, 22);
        ctx.strokeStyle = "rgba(255, 122, 26, 0.65)";
        ctx.strokeRect(346, 10, 148, 22);
        ctx.font = "bold 11px monospace";
        ctx.fillStyle = "#E8B86D";
        ctx.fillText("FULL-STACK & AI", 361, 25);

        ctx.fillStyle = "rgba(18, 17, 16, 0.88)";
        ctx.fillRect(28, 64, 456, 224);
        ctx.strokeStyle = "rgba(232, 184, 109, 0.24)";
        ctx.strokeRect(28, 64, 456, 224);

        ctx.shadowColor = "rgba(255, 122, 26, 0.6)";
        ctx.shadowBlur = 8;
        ctx.font = "bold 16px monospace";
        ctx.fillStyle = "#FF7A1A";
        ctx.fillText("raghav@pc:~$ whoami", 48, 104);

        ctx.shadowBlur = 0;
        ctx.font = "15px monospace";
        ctx.fillStyle = "#F5F0E6";
        ctx.fillText("Raghvendra Singh // IIIT-Bh", 48, 138);

        ctx.fillStyle = "#E8B86D";
        ctx.fillText("> 3D WebGL • React • FastAPI • AI", 48, 172);

        ctx.fillStyle = "#B8B0A4";
        ctx.fillText("> 6 Live Apps • Singularity Core", 48, 206);

        ctx.shadowColor = "rgba(255, 122, 26, 0.7)";
        ctx.shadowBlur = 10;
        ctx.font = "bold 16px monospace";
        ctx.fillStyle = "#FF7A1A";
        ctx.fillText("raghav@pc:~$ _", 48, 252);
      }

      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.needsUpdate = true;

      return {
        screenMaterial: new THREE.MeshBasicMaterial({
          map: texture,
          toneMapped: false,
        }),
        screenTexture: texture,
      };
    }, [isMobile]);

    useEffect(() => {
      const overridden: Array<{
        mesh: THREE.Mesh;
        original: THREE.Material | THREE.Material[];
      }> = [];

      computer.scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          const meshName = (mesh.name || "").toUpperCase();
          const parentName = (mesh.parent?.name || "").toUpperCase();
          const mat = mesh.material;
          const hasWallpaperMat = Array.isArray(mat)
            ? mat.some((m) => m.name === "Material.074_30")
            : mat?.name === "Material.074_30";

          if (
            meshName.includes("SCREEN") ||
            parentName.includes("SCREEN") ||
            hasWallpaperMat
          ) {
            overridden.push({ mesh, original: mesh.material });
            mesh.material = screenMaterial;
          }
        }
      });

      return () => {
        overridden.forEach(({ mesh, original }) => {
          mesh.material = original;
        });
        screenMaterial.dispose();
        screenTexture?.dispose();
      };
    }, [computer.scene, screenMaterial, screenTexture]);

    useFrame((_state, delta) => {
      if (!screenAnchorRef.current) return;

      screenAnchorRef.current.getWorldPosition(screenWorldPos);
      screenAnchorRef.current.getWorldDirection(screenNormal);

      // Keep Html visible across all front-facing shallow orbit angles
      camToScreen.subVectors(camera.position, screenWorldPos).normalize();
      const isFront = camToScreen.dot(screenNormal) > 0.02;
      setScreenVisible((prev) => (prev !== isFront ? isFront : prev));

      const perspectiveCamera = camera as THREE.PerspectiveCamera;
      const baseFov = isMobile ? 28 : 25;
      const heroScroll = reducedMotion ? 0 : scrollRef.current.heroProgress;
      const isScrollingHero = !reducedMotion && heroScroll > 0.01;
      const isAutoRig = screenFocused || isScrollingHero;

      if (isAutoRig) {
        wasFocusedOrScrolled.current = true;
        resetTimer.current = 0.65;

        const easedHero = THREE.MathUtils.smoothstep(heroScroll, 0.01, 0.72);
        const dollyDistance = isScrollingHero
          ? THREE.MathUtils.lerp(18.5, 1.4, easedHero)
          : isMobile
          ? 8.5
          : 7.4;

        const targetFov = isScrollingHero
          ? THREE.MathUtils.lerp(baseFov, 48, easedHero)
          : isMobile
          ? 30
          : 28;

        desiredCamPos
          .copy(screenWorldPos)
          .addScaledVector(screenNormal, dollyDistance);
        desiredTarget.copy(screenWorldPos);

        const damp = Math.min(1, delta * (isScrollingHero ? 7.5 : 5.5));
        const camDist = camera.position.distanceTo(desiredCamPos);
        const tgtDist = controlsRef.current
          ? controlsRef.current.target.distanceTo(desiredTarget)
          : 0;
        const fovDist = Math.abs(perspectiveCamera.fov - targetFov);

        if (camDist < 0.008 && tgtDist < 0.008 && fovDist < 0.01) {
          if (camDist > 0 || tgtDist > 0 || fovDist > 0) {
            camera.position.copy(desiredCamPos);
            if (fovDist > 0) {
              perspectiveCamera.fov = targetFov;
              perspectiveCamera.updateProjectionMatrix();
            }
            if (controlsRef.current) {
              controlsRef.current.target.copy(desiredTarget);
              controlsRef.current.update();
            } else {
              camera.lookAt(desiredTarget);
            }
          }
        } else {
          camera.position.lerp(desiredCamPos, damp);

          if (fovDist > 0.02) {
            perspectiveCamera.fov = THREE.MathUtils.lerp(
              perspectiveCamera.fov,
              targetFov,
              damp
            );
            perspectiveCamera.updateProjectionMatrix();
          }

          if (controlsRef.current) {
            controlsRef.current.target.lerp(desiredTarget, damp);
            controlsRef.current.update();
          } else {
            camera.lookAt(desiredTarget);
          }
        }
      } else if (wasFocusedOrScrolled.current && resetTimer.current > 0) {
        resetTimer.current = Math.max(0, resetTimer.current - delta);
        const damp = Math.min(1, delta * 5.5);
        const camDist = camera.position.distanceTo(restCamPos);
        const tgtDist = controlsRef.current
          ? controlsRef.current.target.distanceTo(restTarget)
          : 0;
        const fovDist = Math.abs(perspectiveCamera.fov - baseFov);

        if (camDist < 0.008 && tgtDist < 0.008 && fovDist < 0.01) {
          camera.position.copy(restCamPos);
          if (fovDist > 0) {
            perspectiveCamera.fov = baseFov;
            perspectiveCamera.updateProjectionMatrix();
          }
          if (controlsRef.current) {
            controlsRef.current.target.copy(restTarget);
            controlsRef.current.update();
          }
          resetTimer.current = 0;
          wasFocusedOrScrolled.current = false;
        } else {
          camera.position.lerp(restCamPos, damp);
          if (fovDist > 0.02) {
            perspectiveCamera.fov = THREE.MathUtils.lerp(
              perspectiveCamera.fov,
              baseFov,
              damp
            );
            perspectiveCamera.updateProjectionMatrix();
          }
          if (controlsRef.current) {
            controlsRef.current.target.lerp(restTarget, damp);
            controlsRef.current.update();
          }
          if (resetTimer.current === 0) {
            if (Math.abs(perspectiveCamera.fov - baseFov) > 0.01) {
              perspectiveCamera.fov = baseFov;
              perspectiveCamera.updateProjectionMatrix();
            }
            wasFocusedOrScrolled.current = false;
          }
        }
      } else if (
        reducedMotion &&
        Math.abs(perspectiveCamera.fov - baseFov) > 0.05
      ) {
        perspectiveCamera.fov = baseFov;
        perspectiveCamera.updateProjectionMatrix();
      }
    });

    const modelScale = isMobile ? 0.48 : 0.75;
    const modelPosition: [number, number, number] = isMobile
      ? [0, -2.55, -1.1]
      : [0, -4.35, -1.5];
    const modelRotation: [number, number, number] = [-0.01, -0.2, -0.1];

    return (
      <>
        <OrbitControls
          ref={controlsRef}
          enabled={!screenFocused}
          enablePan={false}
          enableZoom={false}
          target={isMobile ? [0, -0.45, 0] : [0, -1.25, 0]}
          maxPolarAngle={Math.PI / 2}
          minPolarAngle={Math.PI / 2.25}
        />

        <hemisphereLight intensity={0.2} groundColor="black" />
        <spotLight
          position={[-20, 50, 10]}
          angle={0.12}
          penumbra={1}
          intensity={1.1}
          castShadow={!isMobile}
          shadow-mapSize={isMobile ? 512 : 1024}
        />
        <pointLight intensity={1} />

        <group
          scale={modelScale}
          position={modelPosition}
          rotation={modelRotation}
        >
          <primitive object={computer.scene} />

          {/* Aligned edge-to-edge inside MY SCREEN bezel (+0.026 along normal) */}
          <group
            ref={screenAnchorRef}
            position={[-1.335, 3.002, 3.0041]}
            quaternion={screenQuat}
          >
            {screenVisible && !isMobile && (
              <Html transform distanceFactor={2} center zIndexRange={[5, 0]}>
                <DesktopOS
                  onNavigate={onNavigate}
                  onJumpStage={onJumpStage}
                  screenFocused={screenFocused}
                  terminalRequestId={terminalRequestId}
                  onFocusScreen={onFocusScreen}
                  onToggleFocus={onToggleFocus}
                  scrollRef={scrollRef}
                  spatialActive={!reducedMotion}
                />
              </Html>
            )}
          </group>
        </group>
      </>
    );
  }
);

ComputersScene.displayName = "ComputersScene";

const ComputersCanvas = () => {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(max-width: 767px)").matches
      : false
  );
  const [inView, setInView] = useState(true);
  const [heroActive, setHeroActive] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const {
    scrollRef,
    screenFocused,
    setScreenFocused,
    terminalRequestId,
    jumpToStage,
    classicView,
    prefersReducedMotion,
  } = useExperienceControls();

  const handleFocusScreen = useCallback(
    (focused: boolean) => {
      setScreenFocused(focused);
    },
    [setScreenFocused]
  );

  const handleToggleFocus = useCallback(() => {
    setScreenFocused((prev) => !prev);
  }, [setScreenFocused]);

  const handleLaunchTarget = useCallback(
    (target: string) => {
      if (/^https?:\/\//i.test(target)) {
        window.open(target, "_blank", "noopener,noreferrer");
        return;
      }
      navigate(target);
    },
    [navigate]
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 767px)");
    setIsMobile(mediaQuery.matches);

    const handleMediaQueryChange = (event: MediaQueryListEvent) => {
      setIsMobile(event.matches);
    };

    mediaQuery.addEventListener("change", handleMediaQueryChange);
    return () => {
      mediaQuery.removeEventListener("change", handleMediaQueryChange);
    };
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.05 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const reduced = classicView || prefersReducedMotion;
    if (reduced) {
      setHeroActive(true);
      return;
    }
    const updateActive = () => {
      const heroEl = document.getElementById("hero");
      const heroH = heroEl?.offsetHeight || window.innerHeight * 1.8;
      const next = window.scrollY <= heroH * 0.45;
      setHeroActive((prev) => (prev !== next ? next : prev));
    };
    updateActive();
    window.addEventListener("scroll", updateActive, { passive: true });
    window.addEventListener("resize", updateActive, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateActive);
      window.removeEventListener("resize", updateActive);
    };
  }, [classicView, prefersReducedMotion]);

  const reducedMotion = classicView || prefersReducedMotion;

  return (
    <div ref={containerRef} className="relative h-full w-full">
      <Canvas
        key={isMobile ? "mobile-desk" : "desktop-desk"}
        frameloop={inView && heroActive ? "always" : "demand"}
        shadows={!isMobile}
        dpr={isMobile ? 1 : [1, 1.25]}
        camera={{
          position: isMobile ? [19, 3, 5] : [20, 3, 5],
          fov: isMobile ? 28 : 25,
        }}
        gl={
          isMobile
            ? {
                preserveDrawingBuffer: false,
                antialias: false,
                powerPreference: "high-performance",
              }
            : {
                preserveDrawingBuffer: true,
                powerPreference: "high-performance",
              }
        }
      >
        <Suspense fallback={<CanvasLoader />}>
          <ComputersScene
            isMobile={isMobile}
            onNavigate={handleLaunchTarget}
            onJumpStage={jumpToStage}
            scrollRef={scrollRef}
            screenFocused={screenFocused}
            terminalRequestId={terminalRequestId}
            onFocusScreen={handleFocusScreen}
            onToggleFocus={handleToggleFocus}
            reducedMotion={reducedMotion}
          />
        </Suspense>
        <Preload all />
      </Canvas>

      {/* Desktop Screen Focus Pill */}
      {!isMobile && (
        <div className="pointer-events-auto absolute bottom-6 right-6 z-20 hidden sm:flex items-center gap-2">
          <button
            type="button"
            aria-keyshortcuts="f"
            data-cursor-label={screenFocused ? "Reset" : "Focus"}
            title="Focus 3D Desktop (F)"
            onMouseEnter={() => playHoverTick()}
            onClick={() => {
              playClickChime();
              handleToggleFocus();
            }}
            className={`cursor-target rounded-full border px-4 py-1.5 font-mono text-xs font-semibold backdrop-blur-md transition-all ${
              screenFocused
                ? "border-[#FF7A1A] bg-[#FF7A1A]/20 text-[#F5F0E6] shadow-[0_0_24px_rgba(255,122,26,0.35)]"
                : "border-[#E8B86D]/25 bg-[#121110]/85 text-[#F5F0E6] hover:border-[#FF7A1A]"
            }`}
          >
            <span>{screenFocused ? "Reset Desk View" : "Focus 3D Desktop"}</span>
            <kbd className="ml-2 hidden rounded border border-[#E8B86D]/25 bg-[#09090B]/75 px-1.5 py-0.5 text-[10px] text-[#E8B86D] lg:inline">
              F
            </kbd>
          </button>
        </div>
      )}

      {isMobile && (
        <div className="pointer-events-auto absolute inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-20 rounded-xl border border-[#E8B86D]/25 bg-[#121110]/95 p-2.5">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="font-mono text-[10px] font-bold tracking-wider text-[#E8B86D]">
              RAGHAV-OS // QUICK LAUNCH
            </span>
            <span className="font-mono text-[10px] text-[#A8A29E]">6 Live Apps</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {liveApps.map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={() => {
                  playClickChime();
                  handleLaunchTarget(app.liveUrl);
                }}
                className="cursor-target rounded-lg border border-[#E8B86D]/20 bg-[#1A1816] px-2 py-1 text-left transition hover:border-[#FF7A1A] active:scale-95"
              >
                <div className="truncate font-mono text-[11px] font-semibold text-[#F5F0E6]">
                  {app.command}
                </div>
                <div className="truncate text-[9px] text-[#A8A29E]">
                  {app.badge}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default ComputersCanvas;
