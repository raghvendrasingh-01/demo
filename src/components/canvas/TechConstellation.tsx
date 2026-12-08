import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import {
  Billboard,
  Html,
  Line,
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
    };
  });

  return [...innerNodes, ...outerNodes];
}

interface TechNodeProps {
  node: NodeLayout;
  texture: THREE.Texture;
  isActive: boolean;
  isHovered: boolean;
  isDimmed: boolean;
  reducedMotion: boolean;
  onHover: (tech: TTechnology | null) => void;
  onSelect: (tech: TTechnology) => void;
}

const TechNode = ({
  node,
  texture,
  isActive,
  isHovered,
  isDimmed,
  reducedMotion,
  onHover,
  onSelect,
}: TechNodeProps) => {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const targetScale = useRef(1);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const t = state.clock.getElapsedTime();

    const floatY = reducedMotion
      ? 0
      : Math.sin(t * 1.4 + node.index * 0.9) * 0.14;
    groupRef.current.position.set(
      node.basePosition[0],
      node.basePosition[1] + floatY,
      node.basePosition[2]
    );

    const desired = isActive || isHovered ? 1.28 : isDimmed ? 0.68 : 1.0;
    targetScale.current = THREE.MathUtils.lerp(
      targetScale.current,
      desired,
      Math.min(1, delta * 8)
    );
    groupRef.current.scale.setScalar(targetScale.current);

    if (ringRef.current && !reducedMotion) {
      ringRef.current.rotation.z += delta * (isActive || isHovered ? 1.8 : 0.45);
    }
  });

  const showLabel = isHovered || isActive;

  return (
    <group ref={groupRef} position={node.basePosition}>
      {/* Faceted glass/metallic backing icosahedron */}
      <mesh
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = "pointer";
          playHoverTick();
          onHover(node.tech);
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          document.body.style.cursor = "auto";
          onHover(null);
        }}
        onClick={(e) => {
          e.stopPropagation();
          playClickChime();
          onSelect(node.tech);
        }}
      >
        <icosahedronGeometry args={[0.42, 1]} />
        <meshStandardMaterial
          color={isActive ? node.tech.color : "#171336"}
          emissive={node.tech.color}
          emissiveIntensity={isActive ? 0.65 : isHovered ? 0.45 : isDimmed ? 0.05 : 0.18}
          roughness={0.32}
          metalness={0.5}
          transparent
          opacity={isDimmed ? 0.45 : 0.95}
          flatShading
        />
      </mesh>

      {/* Equatorial glow ring */}
      <mesh ref={ringRef} rotation={[Math.PI / 2.6, 0.2, 0]}>
        <torusGeometry args={[0.58, isActive || isHovered ? 0.03 : 0.018, 12, 36]} />
        <meshBasicMaterial
          color={node.tech.color}
          transparent
          opacity={isActive ? 0.95 : isHovered ? 0.8 : isDimmed ? 0.12 : 0.35}
        />
      </mesh>

      {/* Camera-facing crisp icon badge centered over orb */}
      <Billboard follow>
        <mesh position={[0, 0, 0.44]}>
          <circleGeometry args={[0.29, 28]} />
          <meshBasicMaterial
            color="#f5f3ff"
            transparent
            opacity={isDimmed ? 0.45 : 0.96}
          />
        </mesh>
        <mesh position={[0, 0, 0.45]}>
          <planeGeometry args={[0.39, 0.39]} />
          <meshBasicMaterial
            map={texture}
            transparent
            opacity={isDimmed ? 0.45 : 1}
          />
        </mesh>
      </Billboard>

      {showLabel && (
        <Html
          center
          position={[0, 0.95, 0]}
          style={{ pointerEvents: "none" }}
        >
          <div className="whitespace-nowrap rounded-full border border-white/20 bg-[#0b0920]/90 px-2.5 py-1 text-center shadow-lg backdrop-blur-md">
            <span className="text-[11px] font-semibold text-white">
              {node.tech.name}
            </span>
          </div>
        </Html>
      )}
    </group>
  );
};

interface ConstellationSceneProps {
  activeTech: TTechnology | null;
  hoveredTech: TTechnology | null;
  activeCategory: TTechCategory | "All";
  reducedMotion: boolean;
  onHover: (tech: TTechnology | null) => void;
  onSelect: (tech: TTechnology) => void;
}

const ConstellationScene = ({
  activeTech,
  hoveredTech,
  activeCategory,
  reducedMotion,
  onHover,
  onSelect,
}: ConstellationSceneProps) => {
  const rigRef = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const layouts = useMemo(() => buildConstellationLayout(), []);
  const iconUrls = useMemo(() => technologies.map((t) => t.icon), []);
  const textures = useTexture(iconUrls);

  const focusedName = hoveredTech?.name ?? activeTech?.name ?? null;

  // Build ring connections + category connections
  const connections = useMemo(() => {
    const lines: {
      key: string;
      points: [number, number, number][];
      color: string;
      highlighted: boolean;
    }[] = [];

    const inner = layouts.filter((l) => l.ring === "inner");
    const outer = layouts.filter((l) => l.ring === "outer");

    [inner, outer].forEach((ringList, rIdx) => {
      ringList.forEach((node, i) => {
        const next = ringList[(i + 1) % ringList.length];
        const isHi =
          focusedName === node.tech.name || focusedName === next.tech.name;
        lines.push({
          key: `ring-${rIdx}-${i}`,
          points: [node.basePosition, next.basePosition],
          color: isHi ? "#a78bfa" : "#3b2f6e",
          highlighted: isHi,
        });
      });
    });

    // Connect focused node to core & matching category peers
    if (focusedName) {
      const focusedNode = layouts.find((l) => l.tech.name === focusedName);
      if (focusedNode) {
        lines.push({
          key: `core-${focusedNode.tech.name}`,
          points: [[0, 0, 0], focusedNode.basePosition],
          color: focusedNode.tech.color,
          highlighted: true,
        });
        layouts.forEach((peer) => {
          if (
            peer.tech.name !== focusedNode.tech.name &&
            peer.tech.category === focusedNode.tech.category
          ) {
            lines.push({
              key: `peer-${focusedNode.tech.name}-${peer.tech.name}`,
              points: [focusedNode.basePosition, peer.basePosition],
              color: focusedNode.tech.color,
              highlighted: true,
            });
          }
        });
      }
    }

    return lines;
  }, [layouts, focusedName]);

  useFrame((state, delta) => {
    if (rigRef.current && !reducedMotion) {
      const speed = hoveredTech ? 0.04 : 0.14;
      rigRef.current.rotation.y += delta * speed;
      rigRef.current.rotation.x = THREE.MathUtils.lerp(
        rigRef.current.rotation.x,
        state.pointer.y * 0.12,
        Math.min(1, delta * 3)
      );
    }
    if (coreRef.current && !reducedMotion) {
      coreRef.current.rotation.y -= delta * 0.35;
      coreRef.current.rotation.x += delta * 0.2;
    }
  });

  useEffect(() => {
    return () => {
      document.body.style.cursor = "auto";
    };
  }, []);

  return (
    <>
      <ambientLight intensity={0.75} />
      <pointLight position={[6, 6, 8]} intensity={1.4} color="#c4b5fd" />
      <pointLight position={[-6, -4, -6]} intensity={0.9} color="#00cea8" />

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
            color="#915EFF"
            emissive="#6d28d9"
            emissiveIntensity={0.65}
            wireframe
          />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.45, 24, 24]} />
          <meshBasicMaterial color="#00cea8" transparent opacity={0.45} />
        </mesh>

        {/* Orbital reference rings */}
        <mesh rotation={[Math.PI / 2, 0.12, 0]}>
          <torusGeometry args={[2.9, 0.01, 8, 96]} />
          <meshBasicMaterial color="#6d28d9" transparent opacity={0.25} />
        </mesh>
        <mesh rotation={[Math.PI / 2, -0.18, 0]}>
          <torusGeometry args={[4.9, 0.01, 8, 120]} />
          <meshBasicMaterial color="#00cea8" transparent opacity={0.18} />
        </mesh>

        {/* Connection lines */}
        {connections.map((conn) => (
          <Line
            key={conn.key}
            points={conn.points}
            color={conn.color}
            lineWidth={conn.highlighted ? 1.6 : 0.7}
            transparent
            opacity={conn.highlighted ? 0.85 : 0.28}
          />
        ))}

        {/* 13 Technology Nodes */}
        {layouts.map((node, idx) => {
          const matchesCategory =
            activeCategory === "All" || node.tech.category === activeCategory;
          return (
            <TechNode
              key={node.tech.name}
              node={node}
              texture={textures[idx]}
              isActive={activeTech?.name === node.tech.name}
              isHovered={hoveredTech?.name === node.tech.name}
              isDimmed={!matchesCategory}
              reducedMotion={reducedMotion}
              onHover={onHover}
              onSelect={onSelect}
            />
          );
        })}
      </group>
    </>
  );
};

interface TechConstellationCanvasProps {
  activeTech: TTechnology | null;
  hoveredTech: TTechnology | null;
  activeCategory: TTechCategory | "All";
  reducedMotion: boolean;
  onHover: (tech: TTechnology | null) => void;
  onSelect: (tech: TTechnology) => void;
}

const TechConstellationCanvas = ({
  activeTech,
  hoveredTech,
  activeCategory,
  reducedMotion,
  onHover,
  onSelect,
}: TechConstellationCanvasProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);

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

  return (
    <div ref={containerRef} className="relative h-full w-full">
      <Canvas
        frameloop={inView ? "always" : "demand"}
        dpr={[1, 1.75]}
        camera={{ position: [0, 2.2, 11.8], fov: 42 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
      >
        <Suspense fallback={<CanvasLoader />}>
          <ConstellationScene
            activeTech={activeTech}
            hoveredTech={hoveredTech}
            activeCategory={activeCategory}
            reducedMotion={reducedMotion}
            onHover={onHover}
            onSelect={onSelect}
          />
          <Preload all />
        </Suspense>
      </Canvas>

      <div className="pointer-events-none absolute bottom-3 left-3 rounded-full border border-white/10 bg-[#09081b]/75 px-3 py-1 text-[11px] text-secondary backdrop-blur-md">
        Drag to orbit • Click any node to inspect
      </div>
    </div>
  );
};

export default TechConstellationCanvas;
