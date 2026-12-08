import React, {
  Suspense,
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
import { liveApps } from "../../constants";
import {
  useExperience,
  type ScrollMetrics,
} from "../../context/ExperienceContext";
import {
  playClickChime,
  playCommandBeep,
  playHoverTick,
} from "../../utils/sound";

useGLTF.preload("./desktop_pc/scene.gltf");

interface TerminalEntry {
  id: number;
  type: "cmd" | "out" | "accent";
  text: string;
}

interface MonitorTerminalProps {
  onNavigate: (route: string) => void;
  onJumpStage: (stageId: string) => void;
  screenFocused: boolean;
  onToggleFocus: () => void;
}

const MonitorTerminal = ({
  onNavigate,
  onJumpStage,
  screenFocused,
  onToggleFocus,
}: MonitorTerminalProps) => {
  const [input, setInput] = useState("");
  const [history, setHistory] = useState<TerminalEntry[]>([
    { id: 1, type: "accent", text: "RAGHAV-OS v2.6 // INTERACTIVE WORKSPACE" },
    { id: 2, type: "out", text: "Type 'help', 'apps', or 'open speed'" },
  ]);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollBoxRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(3);

  useEffect(() => {
    if (scrollBoxRef.current) {
      scrollBoxRef.current.scrollTop = scrollBoxRef.current.scrollHeight;
    }
  }, [history]);

  const appendLines = (
    entries: Array<{ type: TerminalEntry["type"]; text: string }>
  ) => {
    setHistory((prev) => [
      ...prev.slice(-14),
      ...entries.map((entry) => ({
        id: nextId.current++,
        ...entry,
      })),
    ]);
  };

  const runCommand = (raw: string) => {
    const cmd = raw.trim().toLowerCase();
    if (!cmd) return;

    playCommandBeep();

    if (cmd === "clear" || cmd === "cls") {
      setHistory([
        { id: nextId.current++, type: "accent", text: "Console cleared." },
      ]);
      return;
    }

    if (cmd === "help") {
      appendLines([
        { type: "cmd", text: `> ${raw}` },
        {
          type: "out",
          text: "apps | open <app> | about | tech | projects | contact | clear",
        },
        {
          type: "accent",
          text: "Apps: pulse, resume, speed, grade, study, tax",
        },
      ]);
      return;
    }

    if (cmd === "apps" || cmd === "ls") {
      appendLines([
        { type: "cmd", text: `> ${raw}` },
        {
          type: "accent",
          text: liveApps.map((a) => `${a.command} (${a.route})`).join(" • "),
        },
      ]);
      return;
    }

    if (cmd === "about" || cmd === "overview") {
      appendLines([
        { type: "cmd", text: `> ${raw}` },
        { type: "accent", text: "Warping to Stage 01 // Overview..." },
      ]);
      onJumpStage("about");
      return;
    }

    if (cmd === "tech" || cmd === "stack") {
      appendLines([
        { type: "cmd", text: `> ${raw}` },
        { type: "accent", text: "Warping to Stage 02 // Tech Constellation..." },
      ]);
      onJumpStage("tech");
      return;
    }

    if (cmd === "projects" || cmd === "arcade") {
      appendLines([
        { type: "cmd", text: `> ${raw}` },
        { type: "accent", text: "Warping to Stage 03 // Live App Arcade..." },
      ]);
      onJumpStage("projects");
      return;
    }

    if (cmd === "contact" || cmd === "earth") {
      appendLines([
        { type: "cmd", text: `> ${raw}` },
        { type: "accent", text: "Warping to Stage 04 // Orbital Beacon..." },
      ]);
      onJumpStage("contact");
      return;
    }

    const appToken = cmd.startsWith("open ")
      ? cmd.slice(5).trim()
      : cmd;
    const matchedApp = liveApps.find(
      (a) =>
        a.command === appToken ||
        a.id === appToken ||
        a.route === `/${appToken}` ||
        a.title.toLowerCase().includes(appToken)
    );

    if (matchedApp) {
      appendLines([
        { type: "cmd", text: `> ${raw}` },
        { type: "accent", text: `Launching ${matchedApp.title}...` },
      ]);
      playClickChime();
      setTimeout(() => onNavigate(matchedApp.route), 180);
      return;
    }

    appendLines([
      { type: "cmd", text: `> ${raw}` },
      { type: "out", text: `Unknown command '${cmd}'. Try 'help' or 'apps'.` },
    ]);
  };

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onClick={() => inputRef.current?.focus()}
      className="flex h-[340px] w-[616px] select-none flex-col justify-between overflow-hidden rounded-lg border border-[#915EFF]/50 bg-[#070615]/95 p-3.5 text-white shadow-[0_0_40px_rgba(145,94,255,0.35)]"
    >
      {/* Top OS Bar */}
      <div className="flex items-center justify-between border-b border-white/10 pb-2">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#00cea8] shadow-[0_0_8px_#00cea8]" />
          <span className="font-mono text-[11px] font-bold tracking-wider text-white">
            RAGHAV-OS
          </span>
          <span className="rounded bg-[#915EFF]/25 px-1.5 py-0.5 font-mono text-[9px] text-[#c4b5fd]">
            3D TERMINAL
          </span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            playClickChime();
            onToggleFocus();
          }}
          className="rounded border border-white/20 bg-white/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-white transition hover:border-[#00cea8] hover:bg-[#00cea8]/20"
        >
          {screenFocused ? "EXIT ZOOM" : "ZOOM IN"}
        </button>
      </div>

      {/* App Dock Grid */}
      <div className="my-2 grid grid-cols-3 gap-1.5">
        {liveApps.map((app) => (
          <button
            key={app.id}
            type="button"
            onMouseEnter={() => playHoverTick()}
            onClick={(e) => {
              e.stopPropagation();
              playClickChime();
              onNavigate(app.route);
            }}
            className="group flex items-center justify-between rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-left transition hover:border-[#915EFF] hover:bg-[#915EFF]/20"
          >
            <div className="min-w-0">
              <div className="truncate text-[11px] font-semibold text-white">
                {app.command}
              </div>
              <div className="truncate text-[9px] text-[#aaa6c3]">
                {app.badge}
              </div>
            </div>
            <span
              className="ml-1.5 h-2 w-2 shrink-0 rounded-full transition-transform group-hover:scale-125"
              style={{ backgroundColor: app.accent }}
            />
          </button>
        ))}
      </div>

      {/* Terminal Output */}
      <div
        ref={scrollBoxRef}
        className="flex-1 overflow-y-auto rounded border border-white/10 bg-black/55 p-2 font-mono text-[11px] leading-relaxed"
      >
        {history.map((item) => (
          <div
            key={item.id}
            className={
              item.type === "cmd"
                ? "text-white"
                : item.type === "accent"
                ? "text-[#00cea8]"
                : "text-[#aaa6c3]"
            }
          >
            {item.text}
          </div>
        ))}
      </div>

      {/* Command Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runCommand(input);
          setInput("");
        }}
        className="mt-2 flex items-center gap-2 rounded border border-white/15 bg-black/70 px-2.5 py-1.5 font-mono text-[11px]"
      >
        <span className="text-[#915EFF]">raghav@pc:~$</span>
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="open speed | apps | help"
          aria-label="3D Desktop Terminal Command"
          className="w-full bg-transparent text-white placeholder-white/35 outline-none"
        />
      </form>
    </div>
  );
};

interface ComputersSceneProps {
  isMobile: boolean;
  onNavigate: (route: string) => void;
  onJumpStage: (stageId: string) => void;
  scrollRef: MutableRefObject<ScrollMetrics>;
  screenFocused: boolean;
  setScreenFocused: (focused: boolean) => void;
  reducedMotion: boolean;
}

const ComputersScene: React.FC<ComputersSceneProps> = ({
  isMobile,
  onNavigate,
  onJumpStage,
  scrollRef,
  screenFocused,
  setScreenFocused,
  reducedMotion,
}) => {
  const computer = useGLTF("./desktop_pc/scene.gltf");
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
    () => (isMobile ? new THREE.Vector3(19, 3, 5) : new THREE.Vector3(20, 3, 5)),
    [isMobile]
  );
  const restTarget = useMemo(
    () => (isMobile ? new THREE.Vector3(0, -1.0, 0) : new THREE.Vector3(0, -1.25, 0)),
    [isMobile]
  );
  const wasFocusedOrScrolled = useRef(false);
  const resetTimer = useRef(0);

  // Exact rotation aligning local +Z to screen normal (+0.99756, +0.06976, 0)
  // and local +X across monitor width (0, 0, -1)
  const screenQuat = useMemo(() => {
    const basis = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(0, 0, -1),
      new THREE.Vector3(-0.06976, 0.99756, 0).normalize(),
      new THREE.Vector3(0.99756, 0.06976, 0).normalize()
    );
    return new THREE.Quaternion().setFromRotationMatrix(basis);
  }, []);

  useFrame((_state, delta) => {
    if (!screenAnchorRef.current) return;

    screenAnchorRef.current.getWorldPosition(screenWorldPos);
    screenAnchorRef.current.getWorldDirection(screenNormal);

    // Hide Html if viewing from behind the monitor
    camToScreen.subVectors(camera.position, screenWorldPos).normalize();
    const isFront = camToScreen.dot(screenNormal) > 0.08;
    setScreenVisible((prev) => (prev !== isFront ? isFront : prev));

    const heroScroll = reducedMotion ? 0 : scrollRef.current.heroProgress;
    const isAutoRig = screenFocused || heroScroll > 0.03;

    if (isAutoRig) {
      wasFocusedOrScrolled.current = true;
      resetTimer.current = 0.65;

      const dollyDistance = screenFocused
        ? isMobile
          ? 8.5
          : 7.4
        : THREE.MathUtils.lerp(18.5, 5.8, Math.min(1, heroScroll * 1.35));

      desiredCamPos
        .copy(screenWorldPos)
        .addScaledVector(screenNormal, dollyDistance);
      desiredTarget.copy(screenWorldPos);

      if (!screenFocused && heroScroll > 0.03) {
        desiredCamPos.y += THREE.MathUtils.lerp(0.6, 0.05, heroScroll);
      }

      const damp = Math.min(1, delta * (screenFocused ? 5.5 : 6.5));
      camera.position.lerp(desiredCamPos, damp);
      if (controlsRef.current) {
        controlsRef.current.target.lerp(desiredTarget, damp);
        controlsRef.current.update();
      } else {
        camera.lookAt(desiredTarget);
      }
    } else if (wasFocusedOrScrolled.current && resetTimer.current > 0) {
      resetTimer.current = Math.max(0, resetTimer.current - delta);
      const damp = Math.min(1, delta * 5);
      camera.position.lerp(restCamPos, damp);
      if (controlsRef.current) {
        controlsRef.current.target.lerp(restTarget, damp);
        controlsRef.current.update();
      }
      if (resetTimer.current === 0) {
        wasFocusedOrScrolled.current = false;
      }
    }
  });

  const modelScale = isMobile ? 0.52 : 0.75;
  const modelPosition: [number, number, number] = isMobile
    ? [0, -3.5, -1.3]
    : [0, -4.35, -1.5];
  const modelRotation: [number, number, number] = [-0.01, -0.2, -0.1];

  return (
    <>
      <OrbitControls
        ref={controlsRef}
        enablePan={false}
        enableZoom={false}
        target={isMobile ? [0, -1.0, 0] : [0, -1.25, 0]}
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

        {/* Aligned flush to MY SCREEN mesh surface (+0.04 along screen normal) */}
        <group
          ref={screenAnchorRef}
          position={[-1.3219, 3.0041, 3.0041]}
          quaternion={screenQuat}
        >
          {screenVisible && !isMobile && (
            <Html transform distanceFactor={4} center zIndexRange={[5, 0]}>
              <MonitorTerminal
                onNavigate={onNavigate}
                onJumpStage={onJumpStage}
                screenFocused={screenFocused}
                onToggleFocus={() => setScreenFocused(!screenFocused)}
              />
            </Html>
          )}
        </group>
      </group>
    </>
  );
};

const ComputersCanvas = () => {
  const [isMobile, setIsMobile] = useState(false);
  const [inView, setInView] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const {
    scrollRef,
    screenFocused,
    setScreenFocused,
    jumpToStage,
    classicView,
    prefersReducedMotion,
  } = useExperience();

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 500px)");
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

  const reducedMotion = classicView || prefersReducedMotion;

  return (
    <div ref={containerRef} className="relative h-full w-full">
      <Canvas
        frameloop={inView ? "always" : "demand"}
        shadows={!isMobile}
        dpr={isMobile ? 1 : [1, 2]}
        camera={{
          position: isMobile ? [19, 3, 5] : [20, 3, 5],
          fov: isMobile ? 28 : 25,
        }}
        gl={{ preserveDrawingBuffer: true, powerPreference: "high-performance" }}
      >
        <Suspense fallback={<CanvasLoader />}>
          <ComputersScene
            isMobile={isMobile}
            onNavigate={navigate}
            onJumpStage={jumpToStage}
            scrollRef={scrollRef}
            screenFocused={screenFocused}
            setScreenFocused={setScreenFocused}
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
            onMouseEnter={() => playHoverTick()}
            onClick={() => {
              playClickChime();
              setScreenFocused(!screenFocused);
            }}
            className={`rounded-full border px-4 py-1.5 text-xs font-semibold backdrop-blur-md transition-all ${
              screenFocused
                ? "border-[#00cea8] bg-[#00cea8]/20 text-white shadow-[0_0_24px_rgba(0,206,168,0.4)]"
                : "border-white/20 bg-[#0b081f]/80 text-white hover:border-[#915EFF]"
            }`}
          >
            {screenFocused ? "Reset Desk View" : "Focus 3D Terminal"}
          </button>
        </div>
      )}

      {/* Touch-Friendly Mobile Mini-OS Dock Fallback */}
      {isMobile && (
        <div className="pointer-events-auto absolute inset-x-4 bottom-16 z-20 rounded-2xl border border-white/15 bg-[#09071a]/90 p-3 backdrop-blur-md">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono text-[10px] font-bold tracking-wider text-[#00cea8]">
              RAGHAV-OS // QUICK LAUNCH
            </span>
            <span className="text-[10px] text-secondary">6 Live Apps</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {liveApps.map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={() => {
                  playClickChime();
                  navigate(app.route);
                }}
                className="rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1.5 text-left transition active:scale-95"
              >
                <div className="truncate text-[11px] font-semibold text-white">
                  {app.command}
                </div>
                <div className="truncate text-[9px] text-secondary">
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
