import {
  useState,
  useRef,
  Suspense,
  useMemo,
  type MutableRefObject,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Points, PointMaterial, Preload } from "@react-three/drei";
import { random } from "maath";
import * as THREE from "three";
import {
  useExperience,
  type ScrollMetrics,
} from "../../context/ExperienceContext";

const AmbientStars = () => {
  const ref = useRef<THREE.Points>(null);
  const [sphere] = useState<Float32Array>(
    () =>
      random.inSphere(new Float32Array(5001), { radius: 1.2 }) as Float32Array
  );

  useFrame((_state, delta) => {
    if (ref.current) {
      ref.current.rotation.x -= delta / 10;
      ref.current.rotation.y -= delta / 15;
    }
  });

  return (
    <group rotation={[0, 0, Math.PI / 4]}>
      <Points ref={ref} positions={sphere} stride={3} frustumCulled>
        <PointMaterial
          transparent
          color="#f272c8"
          size={0.002}
          sizeAttenuation={true}
          depthWrite={false}
        />
      </Points>
    </group>
  );
};

interface PortalStationSpec {
  z: number;
  color: string;
  rotationZ: number;
}

const PORTAL_STATIONS: PortalStationSpec[] = [
  { z: -24, color: "#915EFF", rotationZ: 0.15 },
  { z: -68, color: "#00cea8", rotationZ: -0.2 },
  { z: -112, color: "#38bdf8", rotationZ: 0.18 },
  { z: -152, color: "#f472b6", rotationZ: -0.12 },
];

const TunnelScene = ({
  scrollRef,
  reducedMotion,
}: {
  scrollRef: MutableRefObject<ScrollMetrics>;
  reducedMotion: boolean;
}) => {
  const { camera } = useThree();
  const tunnelPointsRef = useRef<THREE.Group>(null);
  const ringRefs = useRef<(THREE.Group | null)[]>([]);
  const currentZ = useRef(10);

  // Build deep Z-axis cylindrical starfield (keeps center corridor clear)
  const { violetStars, cyanStars } = useMemo(() => {
    const buildLayer = (count: number, minR: number, maxR: number) => {
      const arr = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const r = minR + Math.random() * (maxR - minR);
        const z = 25 - Math.random() * 205;
        arr[i * 3] = Math.cos(angle) * r;
        arr[i * 3 + 1] = Math.sin(angle) * r;
        arr[i * 3 + 2] = z;
      }
      return arr;
    };
    return {
      violetStars: buildLayer(1800, 5.5, 36),
      cyanStars: buildLayer(900, 8, 42),
    };
  }, []);

  useFrame((state, delta) => {
    if (reducedMotion) {
      camera.position.set(0, 0, 10);
      return;
    }

    const { progress, velocity } = scrollRef.current;
    const targetZ = THREE.MathUtils.lerp(10, -156, progress);
    currentZ.current = THREE.MathUtils.lerp(
      currentZ.current,
      targetZ,
      Math.min(1, delta * 5.5)
    );

    const targetX = state.pointer.x * 0.85;
    const targetY = state.pointer.y * 0.55;

    camera.position.x = THREE.MathUtils.lerp(
      camera.position.x,
      targetX,
      Math.min(1, delta * 3.5)
    );
    camera.position.y = THREE.MathUtils.lerp(
      camera.position.y,
      targetY,
      Math.min(1, delta * 3.5)
    );
    camera.position.z = currentZ.current;
    camera.lookAt(targetX * 0.35, targetY * 0.35, currentZ.current - 26);

    // Subtle drift + warp response to scroll velocity
    if (tunnelPointsRef.current) {
      tunnelPointsRef.current.rotation.z +=
        delta * (0.018 + Math.abs(velocity) * 0.4);
    }

    // Decay velocity smoothly
    scrollRef.current.velocity *= Math.max(0, 1 - delta * 6);

    ringRefs.current.forEach((group, idx) => {
      if (!group) return;
      group.rotation.z += delta * (idx % 2 === 0 ? 0.12 : -0.1);
    });
  });

  return (
    <>
      <fog attach="fog" args={["#050816", 12, 115]} />
      <group ref={tunnelPointsRef}>
        <Points positions={violetStars} stride={3} frustumCulled={false}>
          <PointMaterial
            transparent
            color="#c4b5fd"
            size={0.14}
            sizeAttenuation={true}
            depthWrite={false}
            opacity={0.78}
          />
        </Points>
        <Points positions={cyanStars} stride={3} frustumCulled={false}>
          <PointMaterial
            transparent
            color="#5eead4"
            size={0.18}
            sizeAttenuation={true}
            depthWrite={false}
            opacity={0.62}
          />
        </Points>
      </group>

      {/* Z-Axis Glowing Glassmorphic Portal Stations */}
      {PORTAL_STATIONS.map((station, idx) => (
        <group
          key={station.z}
          ref={(el) => {
            ringRefs.current[idx] = el;
          }}
          position={[0, 0, station.z]}
          rotation={[0, 0, station.rotationZ]}
        >
          {/* Outer octagonal portal frame */}
          <mesh>
            <torusGeometry args={[9.2, 0.045, 8, 8]} />
            <meshBasicMaterial
              color={station.color}
              transparent
              opacity={0.38}
            />
          </mesh>
          {/* Inner soft energy ring */}
          <mesh rotation={[0, 0, Math.PI / 8]}>
            <torusGeometry args={[7.4, 0.02, 8, 64]} />
            <meshBasicMaterial
              color="#ffffff"
              transparent
              opacity={0.14}
            />
          </mesh>
          {/* Subtle glassmorphic portal rim plane */}
          <mesh>
            <ringGeometry args={[7.35, 9.2, 8]} />
            <meshBasicMaterial
              color={station.color}
              transparent
              opacity={0.045}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        </group>
      ))}
    </>
  );
};

interface StarsCanvasProps {
  mode?: "ambient" | "tunnel";
  className?: string;
}

const StarsCanvas = ({ mode = "ambient", className }: StarsCanvasProps) => {
  const { scrollRef, classicView, prefersReducedMotion } = useExperience();
  const reducedMotion = classicView || prefersReducedMotion;

  if (mode === "tunnel") {
    return (
      <div
        className={
          className ||
          "pointer-events-none fixed inset-0 z-0 h-screen w-screen"
        }
      >
        <Canvas
          frameloop={reducedMotion ? "demand" : "always"}
          dpr={[1, 1.5]}
          camera={{ position: [0, 0, 10], fov: 55, near: 0.1, far: 160 }}
          gl={{ antialias: true, powerPreference: "high-performance" }}
        >
          <Suspense fallback={null}>
            <TunnelScene scrollRef={scrollRef} reducedMotion={reducedMotion} />
          </Suspense>
          <Preload all />
        </Canvas>
      </div>
    );
  }

  return (
    <div
      className={
        className ||
        "pointer-events-none absolute inset-0 z-[-1] h-auto w-full"
      }
    >
      <Canvas camera={{ position: [0, 0, 1] }}>
        <Suspense fallback={null}>
          <AmbientStars />
        </Suspense>
        <Preload all />
      </Canvas>
    </div>
  );
};

export default StarsCanvas;
