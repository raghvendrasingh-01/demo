import React, {
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
} from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import {
  Billboard,
  Html,
  OrbitControls,
  Preload,
  useTexture,
} from "@react-three/drei";
import * as THREE from "three";

import { technologies } from "../../constants";
import type { TTechCategory, TTechnology } from "../../types";
import CanvasLoader from "../layout/Loader";
import { playClickChime, playHoverTick } from "../../utils/sound";

interface NodeLayout {
  tech: TTechnology;
  index: number;
  ring: "inner" | "outer";
  basePosition: [number, number, number];
  colorObj: THREE.Color;
}

function buildConstellationLayout(): NodeLayout[] {
  const innerTechs = technologies.slice(0, 6);
  const outerTechs = technologies.slice(6);

  const innerNodes: NodeLayout[] = innerTechs.map((tech, idx) => {
    const angle = (idx / innerTechs.length) * Math.PI * 2;
    const radius = 2.9;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius * 0.85;
    const y = Math.sin(angle * 2) * 0.55 + Math.cos(angle) * 0.45;
    return {
      tech,
      index: idx,
      ring: "inner",
      basePosition: [x, y, z],
      colorObj: new THREE.Color(tech.color),
    };
  });

  const outerNodes: NodeLayout[] = outerTechs.map((tech, idx) => {
    const angle = (idx / outerTechs.length) * Math.PI * 2 + 0.35;
    const radius = 4.9;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius * 0.9;
    const y = Math.cos(angle * 2) * 0.85 - Math.sin(angle) * 0.65;
    return {
      tech,
      index: idx + innerTechs.length,
      ring: "outer",
      basePosition: [x, y, z],
      colorObj: new THREE.Color(tech.color),
    };
  });

  return [...innerNodes, ...outerNodes];
}

interface EdgeDef {
  kind: "ring" | "spoke" | "peer";
  a: number; // -1 represents central core [0,0,0]
  b: number;
}

function buildPreallocatedEdges(layouts: NodeLayout[]): EdgeDef[] {
  const edges: EdgeDef[] = [];

  const inner = layouts.filter((l) => l.ring === "inner");
  const outer = layouts.filter((l) => l.ring === "outer");

  [inner, outer].forEach((ringList) => {
    ringList.forEach((node, i) => {
      const next = ringList[(i + 1) % ringList.length];
      edges.push({ kind: "ring", a: node.index, b: next.index });
    });
  });

  layouts.forEach((node) => {
    edges.push({ kind: "spoke", a: -1, b: node.index });
  });

  for (let i = 0; i < layouts.length; i++) {
    for (let j = i + 1; j < layouts.length; j++) {
      if (layouts[i].tech.category === layouts[j].tech.category) {
        edges.push({ kind: "peer", a: layouts[i].index, b: layouts[j].index });
      }
    }
  }

  return edges;
}

interface TechNodeProps {
  node: NodeLayout;
  texture: THREE.Texture;
  hoveredNameRef: MutableRefObject<string | null>;
  selectedNameRef: MutableRefObject<string>;
  activeCategoryRef: MutableRefObject<TTechCategory | "All">;
  reducedMotionRef: MutableRefObject<boolean>;
  liveYRef: MutableRefObject<Float32Array>;
  onHover: (tech: TTechnology | null) => void;
  onSelect: (tech: TTechnology) => void;
}

const TechNode = React.memo(
  ({
    node,
    texture,
    hoveredNameRef,
    selectedNameRef,
    activeCategoryRef,
    reducedMotionRef,
    liveYRef,
    onHover,
    onSelect,
  }: TechNodeProps) => {
    const groupRef = useRef<THREE.Group>(null);
    const ringRef = useRef<THREE.Mesh>(null);
    const orbMatRef = useRef<THREE.MeshStandardMaterial>(null);
    const frontMatRef = useRef<THREE.MeshStandardMaterial>(null);
    const ringMatRef = useRef<THREE.MeshBasicMaterial>(null);
    const discMatRef = useRef<THREE.MeshBasicMaterial>(null);
    const iconMatRef = useRef<THREE.MeshBasicMaterial>(null);

    const currentScale = useRef(1);
    const currentRingScale = useRef(1);
    const baseOrbColor = useMemo(() => new THREE.Color("#141210"), []);

    useFrame((_state, delta) => {
      if (!groupRef.current) return;

      const name = node.tech.name;
      const isHovered = hoveredNameRef.current === name;
      const isSelected = selectedNameRef.current === name;
      const cat = activeCategoryRef.current;
      const isDimmed = cat !== "All" && node.tech.category !== cat;
      const reduced = reducedMotionRef.current;

      const y = liveYRef.current[node.index];
      groupRef.current.position.set(
        node.basePosition[0],
        y,
        node.basePosition[2]
      );

      const damp = Math.min(1, delta * 9);
      const desiredScale =
        isHovered || isSelected ? 1.28 : isDimmed ? 0.68 : 1.0;
      currentScale.current = THREE.MathUtils.lerp(
        currentScale.current,
        desiredScale,
        damp
      );
      groupRef.current.scale.setScalar(currentScale.current);

      if (ringRef.current) {
        if (!reduced) {
          ringRef.current.rotation.z +=
            delta * (isHovered || isSelected ? 1.8 : 0.45);
        }
        const desiredRingScale = isSelected
          ? 1.22
          : isHovered
          ? 1.15
          : isDimmed
          ? 0.92
          : 1.0;
        currentRingScale.current = THREE.MathUtils.lerp(
          currentRingScale.current,
          desiredRingScale,
          damp
        );
        ringRef.current.scale.setScalar(currentRingScale.current);
      }

      if (orbMatRef.current) {
        orbMatRef.current.color.lerp(
          isSelected ? node.colorObj : baseOrbColor,
          damp
        );
        orbMatRef.current.emissiveIntensity = THREE.MathUtils.lerp(
          orbMatRef.current.emissiveIntensity,
          isSelected ? 0.72 : isHovered ? 0.54 : isDimmed ? 0.06 : 0.26,
          damp
        );
        orbMatRef.current.opacity = THREE.MathUtils.lerp(
          orbMatRef.current.opacity,
          isDimmed ? 0.45 : 0.96,
          damp
        );
      }

      if (frontMatRef.current) {
        frontMatRef.current.emissiveIntensity = THREE.MathUtils.lerp(
          frontMatRef.current.emissiveIntensity,
          isSelected ? 0.28 : isHovered ? 0.22 : isDimmed ? 0.04 : 0.12,
          damp
        );
        frontMatRef.current.opacity = THREE.MathUtils.lerp(
          frontMatRef.current.opacity,
          isSelected ? 0.16 : isHovered ? 0.14 : isDimmed ? 0.08 : 0.11,
          damp
        );
      }

      if (ringMatRef.current) {
        ringMatRef.current.opacity = THREE.MathUtils.lerp(
          ringMatRef.current.opacity,
          isSelected ? 0.95 : isHovered ? 0.82 : isDimmed ? 0.12 : 0.35,
          damp
        );
      }

      if (discMatRef.current) {
        discMatRef.current.opacity = THREE.MathUtils.lerp(
          discMatRef.current.opacity,
          isDimmed ? 0.45 : 0.96,
          damp
        );
      }

      if (iconMatRef.current) {
        iconMatRef.current.opacity = THREE.MathUtils.lerp(
          iconMatRef.current.opacity,
          isDimmed ? 0.45 : 1,
          damp
        );
      }
    });

    return (
      <group ref={groupRef} position={node.basePosition}>
        <mesh renderOrder={1}>
          <icosahedronGeometry args={[0.45, 1]} />
          <meshStandardMaterial
            ref={orbMatRef}
            color="#141210"
            emissive={node.tech.color}
            emissiveIntensity={0.26}
            roughness={0.35}
            metalness={0.45}
            transparent
            opacity={0.96}
            side={THREE.BackSide}
            flatShading
          />
        </mesh>

        <mesh ref={ringRef} rotation={[Math.PI / 2.6, 0.2, 0]} renderOrder={2}>
          <torusGeometry args={[0.6, 0.022, 12, 36]} />
          <meshBasicMaterial
            ref={ringMatRef}
            color={node.tech.color}
            transparent
            opacity={0.35}
          />
        </mesh>

        <Billboard follow>
          <mesh position={[0, 0, 0]} renderOrder={2}>
            <circleGeometry args={[0.24, 28]} />
            <meshBasicMaterial
              ref={discMatRef}
              color="#F5F0E6"
              transparent
              opacity={0.96}
            />
          </mesh>
          <mesh position={[0, 0, 0.01]} renderOrder={2}>
            <planeGeometry args={[0.31, 0.31]} />
            <meshBasicMaterial
              ref={iconMatRef}
              map={texture}
              transparent
              opacity={1}
              depthWrite={false}
            />
          </mesh>
        </Billboard>

        <mesh
          renderOrder={3}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = "pointer";
            hoveredNameRef.current = node.tech.name;
            playHoverTick();
            onHover(node.tech);
          }}
          onPointerOut={(e) => {
            e.stopPropagation();
            document.body.style.cursor = "auto";
            if (hoveredNameRef.current === node.tech.name) {
              hoveredNameRef.current = null;
            }
            onHover(null);
          }}
          onClick={(e) => {
            e.stopPropagation();
            selectedNameRef.current = node.tech.name;
            playClickChime();
            onSelect(node.tech);
          }}
        >
          <icosahedronGeometry args={[0.45, 1]} />
          <meshStandardMaterial
            ref={frontMatRef}
            color="#141210"
            emissive={node.tech.color}
            emissiveIntensity={0.12}
            roughness={0.18}
            metalness={0.35}
            transparent
            opacity={0.11}
            depthWrite={false}
            flatShading
          />
        </mesh>
      </group>
    );
  }
);

TechNode.displayName = "TechNode";

interface ConstellationSceneProps {
  hoveredTechNameRef: MutableRefObject<string | null>;
  selectedTechName: string;
  activeCategory: TTechCategory | "All";
  reducedMotion: boolean;
  onHover: (tech: TTechnology | null) => void;
  onSelect: (tech: TTechnology) => void;
}

const ConstellationScene = ({
  hoveredTechNameRef,
  selectedTechName,
  activeCategory,
  reducedMotion,
  onHover,
  onSelect,
}: ConstellationSceneProps) => {
  const rigRef = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const labelGroupRef = useRef<THREE.Group>(null);
  const labelTextRef = useRef<HTMLSpanElement>(null);
  const labelDotRef = useRef<HTMLSpanElement>(null);
  const paintFramesRef = useRef(0);
  const paintedRef = useRef(false);

  const selectedNameRef = useRef(selectedTechName);
  const activeCategoryRef = useRef(activeCategory);
  const reducedMotionRef = useRef(reducedMotion);

  selectedNameRef.current = selectedTechName;
  activeCategoryRef.current = activeCategory;
  reducedMotionRef.current = reducedMotion;

  const layouts = useMemo(() => buildConstellationLayout(), []);
  const edges = useMemo(() => buildPreallocatedEdges(layouts), [layouts]);
  const iconUrls = useMemo(() => technologies.map((t) => t.icon), []);
  const textures = useTexture(iconUrls);

  const liveYRef = useRef<Float32Array>(
    new Float32Array(layouts.map((l) => l.basePosition[1]))
  );

  // Pre-allocated single BufferGeometry + LineBasicMaterial for all constellation lines
  const { lineGeometry, lineMaterial, colorBuffers } = useMemo(() => {
    const geom = new THREE.BufferGeometry();
    const positions = new Float32Array(edges.length * 6);
    const colors = new Float32Array(edges.length * 6);

    const posAttr = new THREE.BufferAttribute(positions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    const colAttr = new THREE.BufferAttribute(colors, 3);
    colAttr.setUsage(THREE.DynamicDrawUsage);

    geom.setAttribute("position", posAttr);
    geom.setAttribute("color", colAttr);

    const mat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    return {
      lineGeometry: geom,
      lineMaterial: mat,
      colorBuffers: {
        ringHighlight: new THREE.Color("#FF7A1A"),
        ringBase: new THREE.Color("#6E4B23"),
        ringDim: new THREE.Color("#241C13"),
        black: new THREE.Color("#000000"),
      },
    };
  }, [edges.length]);

  useEffect(() => {
    return () => {
      lineGeometry.dispose();
      lineMaterial.dispose();
      document.body.style.cursor = "auto";
    };
  }, [lineGeometry, lineMaterial]);

  useFrame((state, delta) => {
    if (!paintedRef.current && state.gl?.domElement && state.size.width > 120) {
      paintFramesRef.current += 1;
      if (paintFramesRef.current < 2) {
        state.invalidate();
      } else {
        paintedRef.current = true;
        const domEl = state.gl.domElement;
        window.requestAnimationFrame(() => {
          domEl.dataset.sceneReady = "true";
          window.dispatchEvent(new CustomEvent("raghav:webgl-painted", { detail: domEl }));
        });
      }
    }
    const t = state.clock.getElapsedTime();
    const reduced = reducedMotionRef.current;
    const hoveredName = hoveredTechNameRef.current;
    const focusedName = hoveredName ?? selectedNameRef.current;
    const cat = activeCategoryRef.current;

    // 1. Update shared live Y positions for all 13 nodes
    for (let i = 0; i < layouts.length; i++) {
      const floatY = reduced ? 0 : Math.sin(t * 1.4 + i * 0.9) * 0.14;
      liveYRef.current[i] = layouts[i].basePosition[1] + floatY;
    }

    // 2. Rotate constellation rig & central core smoothly
    if (rigRef.current && !reduced) {
      const speed = hoveredName ? 0.04 : 0.14;
      rigRef.current.rotation.y += delta * speed;
      rigRef.current.rotation.x = THREE.MathUtils.lerp(
        rigRef.current.rotation.x,
        state.pointer.y * 0.12,
        Math.min(1, delta * 3)
      );
    }
    if (coreRef.current && !reduced) {
      coreRef.current.rotation.y -= delta * 0.35;
      coreRef.current.rotation.x += delta * 0.2;
    }

    // 3. Position and update the single reusable <Html> tooltip without React re-renders
    const focusedIdx = layouts.findIndex((l) => l.tech.name === focusedName);
    if (labelGroupRef.current && focusedIdx !== -1) {
      const targetLayout = layouts[focusedIdx];
      labelGroupRef.current.position.set(
        targetLayout.basePosition[0],
        liveYRef.current[focusedIdx],
        targetLayout.basePosition[2]
      );
      if (
        labelTextRef.current &&
        labelTextRef.current.textContent !== targetLayout.tech.name
      ) {
        labelTextRef.current.textContent = targetLayout.tech.name;
      }
      if (labelDotRef.current) {
        labelDotRef.current.style.backgroundColor = targetLayout.tech.color;
      }
    }

    // 4. Update pre-allocated LineSegments positions & smooth vertex colors in 1 buffer pass
    const posAttr = lineGeometry.getAttribute("position") as THREE.BufferAttribute;
    const colAttr = lineGeometry.getAttribute("color") as THREE.BufferAttribute;
    const posArr = posAttr.array as Float32Array;
    const colArr = colAttr.array as Float32Array;
    const colorLerp = Math.min(1, delta * 10);

    for (let eIdx = 0; eIdx < edges.length; eIdx++) {
      const edge = edges[eIdx];
      const baseOffset = eIdx * 6;

      const ax = edge.a === -1 ? 0 : layouts[edge.a].basePosition[0];
      const ay = edge.a === -1 ? 0 : liveYRef.current[edge.a];
      const az = edge.a === -1 ? 0 : layouts[edge.a].basePosition[2];

      const bx = layouts[edge.b].basePosition[0];
      const by = liveYRef.current[edge.b];
      const bz = layouts[edge.b].basePosition[2];

      posArr[baseOffset] = ax;
      posArr[baseOffset + 1] = ay;
      posArr[baseOffset + 2] = az;
      posArr[baseOffset + 3] = bx;
      posArr[baseOffset + 4] = by;
      posArr[baseOffset + 5] = bz;

      let targetCol = colorBuffers.black;
      if (edge.kind === "ring") {
        const nodeA = layouts[edge.a];
        const nodeB = layouts[edge.b];
        const isHi =
          nodeA.tech.name === focusedName || nodeB.tech.name === focusedName;
        const isDimmed =
          cat !== "All" &&
          nodeA.tech.category !== cat &&
          nodeB.tech.category !== cat;
        targetCol = isHi
          ? colorBuffers.ringHighlight
          : isDimmed
          ? colorBuffers.ringDim
          : colorBuffers.ringBase;
      } else if (edge.kind === "spoke") {
        const nodeB = layouts[edge.b];
        if (nodeB.tech.name === focusedName) {
          targetCol = nodeB.colorObj;
        }
      } else {
        const nodeA = layouts[edge.a];
        const nodeB = layouts[edge.b];
        if (nodeA.tech.name === focusedName) {
          targetCol = nodeA.colorObj;
        } else if (nodeB.tech.name === focusedName) {
          targetCol = nodeB.colorObj;
        }
      }

      colArr[baseOffset] = THREE.MathUtils.lerp(
        colArr[baseOffset],
        targetCol.r,
        colorLerp
      );
      colArr[baseOffset + 1] = THREE.MathUtils.lerp(
        colArr[baseOffset + 1],
        targetCol.g,
        colorLerp
      );
      colArr[baseOffset + 2] = THREE.MathUtils.lerp(
        colArr[baseOffset + 2],
        targetCol.b,
        colorLerp
      );
      colArr[baseOffset + 3] = THREE.MathUtils.lerp(
        colArr[baseOffset + 3],
        targetCol.r,
        colorLerp
      );
      colArr[baseOffset + 4] = THREE.MathUtils.lerp(
        colArr[baseOffset + 4],
        targetCol.g,
        colorLerp
      );
      colArr[baseOffset + 5] = THREE.MathUtils.lerp(
        colArr[baseOffset + 5],
        targetCol.b,
        colorLerp
      );
    }

    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  });

  return (
    <>
      <ambientLight intensity={0.75} />
      <pointLight position={[6, 6, 8]} intensity={1.4} color="#E8B86D" />
      <pointLight position={[-6, -4, -6]} intensity={0.9} color="#FF7A1A" />

      <OrbitControls
        enablePan={false}
        enableZoom={false}
        minPolarAngle={Math.PI / 3.2}
        maxPolarAngle={Math.PI / 1.65}
        rotateSpeed={0.6}
      />

      <group ref={rigRef}>
        {/* Central Core */}
        <mesh ref={coreRef}>
          <icosahedronGeometry args={[0.92, 0]} />
          <meshStandardMaterial
            color="#FF7A1A"
            emissive="#c2410c"
            emissiveIntensity={0.65}
            wireframe
          />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.45, 24, 24]} />
          <meshBasicMaterial color="#E8B86D" transparent opacity={0.45} />
        </mesh>

        {/* Orbital reference rings */}
        <mesh rotation={[Math.PI / 2, 0.12, 0]}>
          <torusGeometry args={[2.9, 0.01, 8, 96]} />
          <meshBasicMaterial color="#FF7A1A" transparent opacity={0.28} />
        </mesh>
        <mesh rotation={[Math.PI / 2, -0.18, 0]}>
          <torusGeometry args={[4.9, 0.01, 8, 120]} />
          <meshBasicMaterial color="#E8B86D" transparent opacity={0.22} />
        </mesh>

        {/* Single pre-allocated LineSegments for all ring, core, and peer links */}
        <lineSegments geometry={lineGeometry} material={lineMaterial} />

        {/* 13 Technology Nodes */}
        {layouts.map((node, idx) => (
          <TechNode
            key={node.tech.name}
            node={node}
            texture={textures[idx]}
            hoveredNameRef={hoveredTechNameRef}
            selectedNameRef={selectedNameRef}
            activeCategoryRef={activeCategoryRef}
            reducedMotionRef={reducedMotionRef}
            liveYRef={liveYRef}
            onHover={onHover}
            onSelect={onSelect}
          />
        ))}

        {/* Single reusable floating label (no mount/unmount or backdrop-blur overhead) */}
        <group ref={labelGroupRef}>
          <Html center position={[0, 0.92, 0]} style={{ pointerEvents: "none" }}>
            <div className="flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#E8B86D]/30 bg-[#121110]/95 px-2.5 py-1 text-center shadow-md">
              <span
                ref={labelDotRef}
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: "#FF7A1A" }}
              />
              <span
                ref={labelTextRef}
                className="font-mono text-[11px] font-semibold text-[#F5F0E6]"
              />
            </div>
          </Html>
        </group>
      </group>
    </>
  );
};

interface TechConstellationCanvasProps {
  hoveredTechNameRef: MutableRefObject<string | null>;
  selectedTechName: string;
  activeCategory: TTechCategory | "All";
  reducedMotion: boolean;
  onHoverTech: (tech: TTechnology | null) => void;
  onSelectTech: (tech: TTechnology) => void;
}

const TechConstellationCanvas = React.memo(
  ({
    hoveredTechNameRef,
    selectedTechName,
    activeCategory,
    reducedMotion,
    onHoverTech,
    onSelectTech,
  }: TechConstellationCanvasProps) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const [inView, setInView] = useState(false);
    const [shouldMount, setShouldMount] = useState(false);

    useEffect(() => {
      const el = containerRef.current;
      if (!el || typeof IntersectionObserver === "undefined") {
        setInView(true);
        setShouldMount(true);
        return;
      }
      const observer = new IntersectionObserver(
        ([entry]) => {
          setInView(entry.isIntersecting);
          if (entry.isIntersecting) {
            setShouldMount(true);
          }
        },
        { threshold: 0.01, rootMargin: "500px 0px" }
      );
      observer.observe(el);
      return () => observer.disconnect();
    }, []);

    useEffect(() => {
      const win = window as unknown as { __raghavPreloaderDone?: boolean };
      if (win.__raghavPreloaderDone) {
        setShouldMount(true);
        return;
      }
      let timer = 0;
      const onPreloaderDone = () => {
        timer = window.setTimeout(() => {
          setShouldMount(true);
        }, 400);
      };
      window.addEventListener("raghav:preloader-done", onPreloaderDone, {
        once: true,
      });
      return () => {
        window.removeEventListener("raghav:preloader-done", onPreloaderDone);
        if (timer) window.clearTimeout(timer);
      };
    }, []);

    return (
      <div ref={containerRef} className="relative h-full w-full">
        {shouldMount ? (
          <Canvas
            frameloop={inView ? "always" : "demand"}
            dpr={[1, 1.25]}
            camera={{ position: [0, 2.2, 11.8], fov: 42 }}
            gl={{
              antialias: true,
              preserveDrawingBuffer: true,
              powerPreference: "high-performance",
            }}
          >
            <Suspense fallback={<CanvasLoader />}>
              <ConstellationScene
                hoveredTechNameRef={hoveredTechNameRef}
                selectedTechName={selectedTechName}
                activeCategory={activeCategory}
                reducedMotion={reducedMotion}
                onHover={onHoverTech}
                onSelect={onSelectTech}
              />
              <Preload all />
            </Suspense>
          </Canvas>
        ) : (
          <div className="h-full w-full bg-[#121110]" />
        )}

        <div className="pointer-events-none absolute bottom-3 left-3 rounded-full border border-[#E8B86D]/20 bg-[#121110]/90 px-3 py-1 font-mono text-[11px] text-[#A8A29E]">
          Drag to orbit • Click any node to inspect
        </div>
      </div>
    );
  }
);

TechConstellationCanvas.displayName = "TechConstellationCanvas";

export default TechConstellationCanvas;
