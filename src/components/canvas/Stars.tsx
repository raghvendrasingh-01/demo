import {
  useEffect,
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

const VORTEX_COUNT = 2500;

const HORIZON_VERTEX = /* glsl */ `
  varying vec3 vNormalDir;
  varying vec3 vViewDir;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vNormalDir = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPosition.xyz);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const HORIZON_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uPolarity;
  uniform float uSpeed;

  varying vec3 vNormalDir;
  varying vec3 vViewDir;

  void main() {
    float ndotv = clamp(dot(normalize(vNormalDir), normalize(vViewDir)), 0.0, 1.0);
    float rim = pow(1.0 - ndotv, 3.4);
    float photonRing = smoothstep(0.08, 0.32, ndotv) * smoothstep(0.55, 0.22, ndotv);

    // Black Hole: pitch black core + glowing violet/pink gravitational lensing rim
    vec3 blackCore = vec3(0.008, 0.008, 0.027);
    vec3 violetRim = vec3(0.569, 0.369, 1.0);
    vec3 pinkRim = vec3(0.957, 0.447, 0.714);
    vec3 lensingColor = mix(violetRim, pinkRim, smoothstep(0.25, 0.9, rim));
    vec3 blackHoleCol = blackCore + lensingColor * (rim * (1.8 + uSpeed * 1.1) + photonRing * 0.65);

    // White Hole: blinding white-cyan core + outward shockwave pulse rings
    vec3 cyanEdge = vec3(0.0, 0.808, 0.659);
    vec3 pureWhite = vec3(1.0, 1.0, 1.0);
    float pulsePhase = (1.0 - ndotv) * 22.0 - uTime * (6.5 + uSpeed * 8.0);
    float shockRing = smoothstep(0.55, 0.98, 0.5 + 0.5 * sin(pulsePhase)) * (1.0 - ndotv * 0.55);
    vec3 whiteHoleCol = mix(cyanEdge, pureWhite, pow(ndotv, 0.65)) + cyanEdge * shockRing * 0.9 + pureWhite * rim * 0.75;

    vec3 color = mix(blackHoleCol, whiteHoleCol, uPolarity);
    float alpha = clamp(smoothstep(0.0, 0.14, ndotv) + rim * 0.95, 0.0, 1.0);
    gl_FragColor = vec4(color, alpha);
  }
`;

const ACCRETION_VERTEX = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ACCRETION_FRAGMENT = /* glsl */ `
  uniform float uDiskPhase;
  uniform float uPolarity;
  uniform float uSpeed;

  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 0.98 || r < 0.17) discard;

    float angle = atan(p.y, p.x);

    float innerCut = mix(0.18, 0.21, uPolarity);
    float peakRadius = mix(0.32, 0.46, uPolarity);
    float outerFade = mix(0.82, 0.97, uPolarity);

    float radialMask = smoothstep(innerCut, peakRadius, r) * (1.0 - smoothstep(peakRadius, outerFade, r));
    float logR = log(max(r, 0.05));

    float arm1 = sin(angle * 3.0 + logR * 8.5 + uDiskPhase * 1.4);
    float arm2 = sin(angle * 5.0 - logR * 12.0 + uDiskPhase * 2.1);
    float streak = smoothstep(-0.25, 0.95, arm1 * 0.62 + arm2 * 0.38);

    float burst = smoothstep(0.6, 1.0, 0.5 + 0.5 * sin(r * 28.0 - uDiskPhase * 2.8)) * uPolarity;

    vec3 bhInner = vec3(0.957, 0.447, 0.714);
    vec3 bhMid = vec3(0.569, 0.369, 1.0);
    vec3 bhOuter = vec3(0.24, 0.18, 0.65);
    vec3 blackDiskCol = mix(bhOuter, mix(bhMid, bhInner, smoothstep(0.5, 0.22, r)), streak);

    vec3 whCore = vec3(1.0, 1.0, 1.0);
    vec3 whCyan = vec3(0.0, 0.808, 0.659);
    vec3 whSky = vec3(0.22, 0.74, 0.97);
    vec3 whiteDiskCol = mix(whSky, mix(whCyan, whCore, streak), smoothstep(0.75, 0.22, r)) + whCore * burst * 0.45;

    vec3 col = mix(blackDiskCol, whiteDiskCol, uPolarity);
    float intensity = (0.35 + streak * 0.9 + uSpeed * 0.45 + burst * 0.4) * radialMask;

    gl_FragColor = vec4(col * intensity, clamp(intensity, 0.0, 1.0));
  }
`;

const VORTEX_VERTEX = /* glsl */ `
  attribute float aAngle;
  attribute float aRadius;
  attribute float aDepth;
  attribute float aSpeed;
  attribute float aSize;

  uniform float uVortexPhase;
  uniform float uPolarity;
  uniform float uSpeed;
  uniform float uPixelRatio;

  varying float vAlpha;
  varying float vRadialMix;

  void main() {
    float t = fract(aDepth + uVortexPhase * aSpeed * 0.35);
    float radialSpread = mix(1.12, 1.38, uPolarity);
    float minRadius = mix(2.35, 0.45, uPolarity);
    float r = mix(aRadius * radialSpread, minRadius, pow(t, 1.45));
    float z = mix(26.0, -1.6, t);
    float theta = aAngle + t * 7.5 + uVortexPhase * 1.2;

    vec3 transformed = vec3(cos(theta) * r, sin(theta) * r, z);
    vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float stretch = 1.0 + uSpeed * 1.4 + uPolarity * 0.35;
    gl_PointSize = aSize * stretch * uPixelRatio * (18.0 / max(1.0, -mvPosition.z));

    vAlpha = smoothstep(0.0, 0.14, t) * (1.0 - smoothstep(0.88, 1.0, t));
    vRadialMix = clamp(1.0 - t, 0.0, 1.0);
  }
`;

const VORTEX_FRAGMENT = /* glsl */ `
  uniform float uPolarity;

  varying float vAlpha;
  varying float vRadialMix;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float glow = smoothstep(0.5, 0.04, d);

    vec3 bhOuter = vec3(0.569, 0.369, 1.0);
    vec3 bhInner = vec3(0.957, 0.447, 0.714);
    vec3 bhCol = mix(bhInner, bhOuter, vRadialMix);

    vec3 whInner = vec3(1.0, 1.0, 1.0);
    vec3 whOuter = vec3(0.0, 0.808, 0.659);
    vec3 whCol = mix(whInner, whOuter, vRadialMix);

    vec3 col = mix(bhCol, whCol, uPolarity);
    gl_FragColor = vec4(col, glow * vAlpha * 0.9);
  }
`;

const TunnelScene = ({
  scrollRef,
  reducedMotion,
}: {
  scrollRef: MutableRefObject<ScrollMetrics>;
  reducedMotion: boolean;
}) => {
  const { camera, gl } = useThree();
  const singularityGroupRef = useRef<THREE.Group>(null);
  const currentZ = useRef(10);
  const diskPhaseRef = useRef(0);
  const vortexPhaseRef = useRef(0);
  const timeRef = useRef(0);

  // Subtle background cosmic dust field (static point geometry, zero per-particle JS loop)
  const { bgVioletStars, bgCyanStars } = useMemo(() => {
    const buildLayer = (count: number, minR: number, maxR: number) => {
      const arr = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const r = minR + Math.random() * (maxR - minR);
        const z = 25 - Math.random() * 210;
        arr[i * 3] = Math.cos(angle) * r;
        arr[i * 3 + 1] = Math.sin(angle) * r;
        arr[i * 3 + 2] = z;
      }
      return arr;
    };
    return {
      bgVioletStars: buildLayer(1200, 10, 42),
      bgCyanStars: buildLayer(600, 12, 46),
    };
  }, []);

  // 1. Event Horizon Core + Lensing Rim
  const { horizonGeometry, horizonMaterial } = useMemo(() => {
    const geom = new THREE.SphereGeometry(2.6, 48, 48);
    const mat = new THREE.ShaderMaterial({
      vertexShader: HORIZON_VERTEX,
      fragmentShader: HORIZON_FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uPolarity: { value: 0 },
        uSpeed: { value: 0 },
      },
      transparent: true,
      depthWrite: true,
    });
    return { horizonGeometry: geom, horizonMaterial: mat };
  }, []);

  // 2. Swirling Accretion Disk
  const { accretionGeometry, accretionMaterial } = useMemo(() => {
    const geom = new THREE.PlaneGeometry(24, 24, 1, 1);
    const mat = new THREE.ShaderMaterial({
      vertexShader: ACCRETION_VERTEX,
      fragmentShader: ACCRETION_FRAGMENT,
      uniforms: {
        uDiskPhase: { value: 0 },
        uPolarity: { value: 0 },
        uSpeed: { value: 0 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    return { accretionGeometry: geom, accretionMaterial: mat };
  }, []);

  // 3. GPU Spiral Vortex Particle System (2,500 particles, 100% vertex-shader animated)
  const { vortexGeometry, vortexMaterial } = useMemo(() => {
    const geom = new THREE.BufferGeometry();
    const positions = new Float32Array(VORTEX_COUNT * 3);
    const angles = new Float32Array(VORTEX_COUNT);
    const radii = new Float32Array(VORTEX_COUNT);
    const depths = new Float32Array(VORTEX_COUNT);
    const speeds = new Float32Array(VORTEX_COUNT);
    const sizes = new Float32Array(VORTEX_COUNT);

    for (let i = 0; i < VORTEX_COUNT; i++) {
      angles[i] = Math.random() * Math.PI * 2;
      radii[i] = 2.0 + Math.pow(Math.random(), 0.78) * 16.5;
      depths[i] = Math.random();
      speeds[i] = 0.55 + Math.random() * 0.9;
      sizes[i] = 1.4 + Math.random() * 2.9;
    }

    geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geom.setAttribute("aAngle", new THREE.BufferAttribute(angles, 1));
    geom.setAttribute("aRadius", new THREE.BufferAttribute(radii, 1));
    geom.setAttribute("aDepth", new THREE.BufferAttribute(depths, 1));
    geom.setAttribute("aSpeed", new THREE.BufferAttribute(speeds, 1));
    geom.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));

    const mat = new THREE.ShaderMaterial({
      vertexShader: VORTEX_VERTEX,
      fragmentShader: VORTEX_FRAGMENT,
      uniforms: {
        uVortexPhase: { value: 0 },
        uPolarity: { value: 0 },
        uSpeed: { value: 0 },
        uPixelRatio: { value: Math.min(2, gl.getPixelRatio() || 1) },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    return { vortexGeometry: geom, vortexMaterial: mat };
  }, [gl]);

  useEffect(() => {
    return () => {
      horizonGeometry.dispose();
      horizonMaterial.dispose();
      accretionGeometry.dispose();
      accretionMaterial.dispose();
      vortexGeometry.dispose();
      vortexMaterial.dispose();
    };
  }, [
    horizonGeometry,
    horizonMaterial,
    accretionGeometry,
    accretionMaterial,
    vortexGeometry,
    vortexMaterial,
  ]);

  useFrame((state, delta) => {
    const perspectiveCamera = camera as THREE.PerspectiveCamera;

    if (reducedMotion) {
      camera.position.set(0, 0, 10);
      if (Math.abs(perspectiveCamera.fov - 54) > 0.05) {
        perspectiveCamera.fov = 54;
        perspectiveCamera.updateProjectionMatrix();
      }
      if (singularityGroupRef.current) {
        singularityGroupRef.current.position.set(0, 0, -18);
      }
      horizonMaterial.uniforms.uSpeed.value = 0;
      accretionMaterial.uniforms.uSpeed.value = 0;
      vortexMaterial.uniforms.uSpeed.value = 0;
      return;
    }

    const { progress, velocity, targetPolarity } = scrollRef.current;
    const clampedDelta = Math.min(0.05, delta);
    const speedFactor = Math.min(1, Math.abs(velocity) * 14);

    // Smoothly interpolate polarity (0 = Black Hole, 1 = White Hole)
    const desiredPolarity = progress < 0.02 ? 0 : targetPolarity;
    scrollRef.current.polarity = THREE.MathUtils.lerp(
      scrollRef.current.polarity,
      desiredPolarity,
      Math.min(1, clampedDelta * 4.5)
    );
    const polarity = scrollRef.current.polarity;

    // Dynamic warp FOV (54 idle -> 64 during fast scroll)
    const targetFov = THREE.MathUtils.lerp(54, 64, speedFactor);
    if (Math.abs(perspectiveCamera.fov - targetFov) > 0.02) {
      perspectiveCamera.fov = THREE.MathUtils.lerp(
        perspectiveCamera.fov,
        targetFov,
        Math.min(1, clampedDelta * 8)
      );
      perspectiveCamera.updateProjectionMatrix();
    }

    const targetZ = THREE.MathUtils.lerp(10, -156, progress);
    currentZ.current = THREE.MathUtils.lerp(
      currentZ.current,
      targetZ,
      Math.min(1, clampedDelta * 5.5)
    );

    const targetX = state.pointer.x * 0.85;
    const targetY = state.pointer.y * 0.55;

    camera.position.x = THREE.MathUtils.lerp(
      camera.position.x,
      targetX,
      Math.min(1, clampedDelta * 3.5)
    );
    camera.position.y = THREE.MathUtils.lerp(
      camera.position.y,
      targetY,
      Math.min(1, clampedDelta * 3.5)
    );
    camera.position.z = currentZ.current;
    camera.lookAt(targetX * 0.35, targetY * 0.35, currentZ.current - 28);

    // Keep singularity anchored along forward focal axis ahead of the camera
    if (singularityGroupRef.current) {
      singularityGroupRef.current.position.set(
        targetX * 0.25,
        targetY * 0.25,
        currentZ.current - 28
      );
    }

    // Integrate phases smoothly so polarity spin reversal never jumps
    timeRef.current += clampedDelta;
    diskPhaseRef.current +=
      clampedDelta *
      THREE.MathUtils.lerp(-1.0, 1.35, polarity) *
      (1.1 + speedFactor * 2.4);
    vortexPhaseRef.current +=
      clampedDelta *
      THREE.MathUtils.lerp(1.0, -1.4, polarity) *
      (0.24 + speedFactor * 1.15);

    horizonMaterial.uniforms.uTime.value = timeRef.current;
    horizonMaterial.uniforms.uPolarity.value = polarity;
    horizonMaterial.uniforms.uSpeed.value = speedFactor;

    accretionMaterial.uniforms.uDiskPhase.value = diskPhaseRef.current;
    accretionMaterial.uniforms.uPolarity.value = polarity;
    accretionMaterial.uniforms.uSpeed.value = speedFactor;

    vortexMaterial.uniforms.uVortexPhase.value = vortexPhaseRef.current;
    vortexMaterial.uniforms.uPolarity.value = polarity;
    vortexMaterial.uniforms.uSpeed.value = speedFactor;
    vortexMaterial.uniforms.uPixelRatio.value = Math.min(
      2,
      gl.getPixelRatio() || 1
    );

    // Decay signed velocity smoothly
    scrollRef.current.velocity *= Math.max(0, 1 - clampedDelta * 5.5);
  });

  return (
    <>
      <fog attach="fog" args={["#050816", 18, 125]} />

      {/* Background Deep Space Stars */}
      <Points positions={bgVioletStars} stride={3} frustumCulled={false}>
        <PointMaterial
          transparent
          color="#c4b5fd"
          size={0.14}
          sizeAttenuation={true}
          depthWrite={false}
          opacity={0.62}
        />
      </Points>
      <Points positions={bgCyanStars} stride={3} frustumCulled={false}>
        <PointMaterial
          transparent
          color="#5eead4"
          size={0.18}
          sizeAttenuation={true}
          depthWrite={false}
          opacity={0.5}
        />
      </Points>

      {/* GPU-Driven Black Hole / White Hole Singularity Rig */}
      <group ref={singularityGroupRef} position={[0, 0, -18]}>
        {/* 1. Event Horizon Core + Gravitational Lensing Rim */}
        <mesh geometry={horizonGeometry} material={horizonMaterial} />

        {/* 2. Tilted Swirling Accretion Disk */}
        <mesh
          geometry={accretionGeometry}
          material={accretionMaterial}
          rotation={[Math.PI * 0.38, 0.14, -0.18]}
        />

        {/* 3. 2,500-Particle GPU Spiral Vortex */}
        <points
          geometry={vortexGeometry}
          material={vortexMaterial}
          frustumCulled={false}
        />
      </group>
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
          camera={{ position: [0, 0, 10], fov: 54, near: 0.1, far: 160 }}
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
