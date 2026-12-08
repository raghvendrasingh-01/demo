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

const VORTEX_COUNT = 1200;

const HORIZON_VERTEX = `
  varying vec3 vNormalDir;
  varying vec3 vViewDir;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vNormalDir = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPosition.xyz);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const HORIZON_FRAGMENT = `
  uniform float uTime;
  uniform float uPolarity;
  uniform float uSpeed;

  varying vec3 vNormalDir;
  varying vec3 vViewDir;

  void main() {
    float ndotv = clamp(dot(normalize(vNormalDir), normalize(vViewDir)), 0.0, 1.0);
    float photonRing = exp(-pow((ndotv - 0.14) / 0.055, 2.0));
    float innerRim = pow(1.0 - ndotv, 5.2);

    vec3 blackCore = vec3(0.0, 0.0, 0.0);
    vec3 goldHot = vec3(1.0, 0.93, 0.76);
    vec3 amberRim = vec3(1.0, 0.52, 0.12);
    vec3 blackHoleCol = blackCore
      + goldHot * photonRing * (1.75 + uSpeed * 0.85)
      + amberRim * innerRim * (1.2 + uSpeed * 0.65);

    vec3 cyanEdge = vec3(0.0, 0.85, 0.72);
    vec3 skyGlow = vec3(0.35, 0.82, 1.0);
    vec3 pureWhite = vec3(1.0, 1.0, 1.0);
    float pulsePhase = (1.0 - ndotv) * 24.0 - uTime * (7.2 + uSpeed * 9.0);
    float shockRing = smoothstep(0.5, 0.98, 0.5 + 0.5 * sin(pulsePhase)) * (1.0 - ndotv * 0.45);
    vec3 whiteHoleCol = mix(cyanEdge, pureWhite, pow(ndotv, 0.55))
      + skyGlow * shockRing * 0.95
      + pureWhite * innerRim * 0.9;

    vec3 color = mix(blackHoleCol, whiteHoleCol, uPolarity);
    float alpha = clamp(smoothstep(0.0, 0.09, ndotv) + photonRing * 0.95 + innerRim * 0.9, 0.0, 1.0);
    gl_FragColor = vec4(color, alpha);
  }
`;

const LENSING_HALO_VERTEX = `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const LENSING_HALO_FRAGMENT = `
  uniform float uDiskPhase;
  uniform float uPolarity;
  uniform float uSpeed;

  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r < 0.24 || r > 0.98) discard;

    float angle = atan(p.y, p.x);
    float doppler = clamp(0.74 + 0.46 * (-p.x / max(r, 0.001)), 0.38, 1.28);

    float photonRing = exp(-pow((r - 0.278) / 0.017, 2.0));
    float poleWeight = 0.28 + 0.72 * pow(abs(sin(angle)), 0.78);
    float upperBias = mix(0.84, 1.18, smoothstep(-0.35, 0.45, p.y));
    float archBand = exp(-pow((r - 0.345) / 0.095, 2.0)) * poleWeight * upperBias;
    float outerArch = exp(-pow((r - 0.44) / 0.16, 2.0)) * poleWeight * 0.55;

    float streakA = 0.5 + 0.5 * sin(angle * 4.0 + r * 26.0 - uDiskPhase * 1.5);
    float streakB = 0.5 + 0.5 * sin(angle * 7.0 - r * 38.0 + uDiskPhase * 2.3);
    float filaments = 0.62 + 0.38 * (streakA * 0.6 + streakB * 0.4);

    vec3 bhHot = vec3(1.0, 0.95, 0.84);
    vec3 bhGold = vec3(1.0, 0.62, 0.18);
    vec3 bhAmber = vec3(0.82, 0.26, 0.03);
    vec3 bhCol = mix(bhAmber, bhGold, smoothstep(0.55, 0.30, r));
    bhCol = mix(bhCol, bhHot, clamp(photonRing * 0.92 + archBand * 0.35, 0.0, 1.0));
    float bhIntensity = (photonRing * 1.45 + (archBand * 1.05 + outerArch) * filaments) * doppler * (1.0 + uSpeed * 0.35);

    float whRing = exp(-pow((r - 0.31) / 0.08, 2.0));
    float whWave = smoothstep(0.45, 1.0, 0.5 + 0.5 * sin(r * 30.0 - uDiskPhase * 3.4)) * exp(-pow((r - 0.52) / 0.26, 2.0));
    vec3 whCore = vec3(1.0, 1.0, 1.0);
    vec3 whCyan = vec3(0.0, 0.86, 0.74);
    vec3 whSky = vec3(0.26, 0.76, 1.0);
    vec3 whCol = mix(whSky, mix(whCyan, whCore, smoothstep(0.58, 0.28, r)), filaments);
    float whIntensity = (photonRing * 1.4 + whRing * 1.15 + whWave * 0.95) * (1.0 + uSpeed * 0.45);

    vec3 finalCol = mix(bhCol * bhIntensity, whCol * whIntensity, uPolarity);
    float edgeFade = 1.0 - smoothstep(0.72, 0.98, r);
    float alpha = clamp(mix(bhIntensity, whIntensity, uPolarity) * edgeFade, 0.0, 1.0);

    gl_FragColor = vec4(finalCol * edgeFade, alpha);
  }
`;

const ACCRETION_VERTEX = `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ACCRETION_FRAGMENT = `
  uniform float uDiskPhase;
  uniform float uPolarity;
  uniform float uSpeed;

  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 0.98 || r < 0.18) discard;

    float angle = atan(p.y, p.x);
    float doppler = clamp(0.68 + 0.54 * (-p.x / max(r, 0.001)), 0.32, 1.32);

    float innerCut = mix(0.185, 0.20, uPolarity);
    float peakRadius = mix(0.28, 0.42, uPolarity);
    float outerFade = mix(0.95, 0.98, uPolarity);

    float radialMask = smoothstep(innerCut, peakRadius, r) * (1.0 - smoothstep(peakRadius, outerFade, r));
    float innerFlare = exp(-pow((r - 0.225) / 0.038, 2.0));
    float logR = log(max(r, 0.05));

    float arm1 = sin(angle * 3.0 + logR * 11.5 + uDiskPhase * 1.6);
    float arm2 = sin(angle * 6.0 - logR * 16.0 + uDiskPhase * 2.5);
    float arm3 = sin(angle * 11.0 + logR * 24.0 + uDiskPhase * 3.2);
    float streak = smoothstep(-0.35, 0.95, arm1 * 0.52 + arm2 * 0.32 + arm3 * 0.16);
    float rings = 0.65 + 0.35 * sin(r * 52.0 - uDiskPhase * 1.4);

    float burst = smoothstep(0.55, 1.0, 0.5 + 0.5 * sin(r * 30.0 - uDiskPhase * 3.1)) * uPolarity;

    vec3 bhHot = vec3(1.0, 0.96, 0.86);
    vec3 bhGold = vec3(1.0, 0.64, 0.20);
    vec3 bhOrange = vec3(0.88, 0.34, 0.05);
    vec3 bhOuter = vec3(0.42, 0.10, 0.01);
    vec3 blackDiskCol = mix(bhOuter, mix(bhOrange, bhGold, streak), smoothstep(0.92, 0.26, r));
    blackDiskCol = mix(blackDiskCol, bhHot, clamp(innerFlare * 0.9 + streak * smoothstep(0.45, 0.21, r) * 0.55, 0.0, 1.0));
    blackDiskCol *= doppler;

    vec3 whCore = vec3(1.0, 1.0, 1.0);
    vec3 whCyan = vec3(0.0, 0.85, 0.72);
    vec3 whSky = vec3(0.24, 0.76, 1.0);
    vec3 whiteDiskCol = mix(whSky, mix(whCyan, whCore, streak), smoothstep(0.78, 0.22, r)) + whCore * burst * 0.5;

    vec3 col = mix(blackDiskCol, whiteDiskCol, uPolarity);
    float baseIntensity = (0.42 + streak * 0.95 + innerFlare * 0.85 + uSpeed * 0.45 + burst * 0.45) * rings * radialMask;

    gl_FragColor = vec4(col * baseIntensity, clamp(baseIntensity, 0.0, 1.0));
  }
`;

const VORTEX_VERTEX = `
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
    float radialSpread = mix(1.18, 1.42, uPolarity);
    float minRadius = mix(3.4, 0.5, uPolarity);
    float r = mix(aRadius * radialSpread, minRadius, pow(t, 1.45));
    float z = mix(24.0, -1.8, t);
    float theta = aAngle + t * 7.8 + uVortexPhase * 1.25;

    vec3 transformed = vec3(cos(theta) * r, sin(theta) * r, z);
    vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float stretch = 1.0 + uSpeed * 1.4 + uPolarity * 0.35;
    gl_PointSize = aSize * stretch * uPixelRatio * (19.0 / max(1.0, -mvPosition.z));

    vAlpha = smoothstep(0.0, 0.14, t) * (1.0 - smoothstep(0.88, 1.0, t));
    vRadialMix = clamp(1.0 - t, 0.0, 1.0);
  }
`;

const VORTEX_FRAGMENT = `
  uniform float uPolarity;

  varying float vAlpha;
  varying float vRadialMix;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float glow = smoothstep(0.5, 0.04, d);

    vec3 bhOuter = vec3(0.96, 0.46, 0.09);
    vec3 bhInner = vec3(1.0, 0.94, 0.78);
    vec3 bhCol = mix(bhInner, bhOuter, vRadialMix);

    vec3 whInner = vec3(1.0, 1.0, 1.0);
    vec3 whOuter = vec3(0.0, 0.84, 0.72);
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
  const haloMeshRef = useRef<THREE.Mesh>(null);
  const currentZ = useRef(10);
  const diskPhaseRef = useRef(0);
  const vortexPhaseRef = useRef(0);
  const timeRef = useRef(0);
  const heroZoomRef = useRef(0);

  const { bgWarmStars, bgCyanStars } = useMemo(() => {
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
      bgWarmStars: buildLayer(1200, 11, 44),
      bgCyanStars: buildLayer(600, 12, 46),
    };
  }, []);

  const { horizonGeometry, horizonMaterial } = useMemo(() => {
    const geom = new THREE.SphereGeometry(3.85, 64, 64);
    const mat = new THREE.ShaderMaterial({
      vertexShader: HORIZON_VERTEX,
      fragmentShader: HORIZON_FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uPolarity: { value: 0 },
        uSpeed: { value: 0 },
      },
      transparent: false,
      depthWrite: true,
    });
    return { horizonGeometry: geom, horizonMaterial: mat };
  }, []);

  const { haloGeometry, haloMaterial } = useMemo(() => {
    const geom = new THREE.PlaneGeometry(29, 29, 1, 1);
    const mat = new THREE.ShaderMaterial({
      vertexShader: LENSING_HALO_VERTEX,
      fragmentShader: LENSING_HALO_FRAGMENT,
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
    return { haloGeometry: geom, haloMaterial: mat };
  }, []);

  const { accretionGeometry, accretionMaterial } = useMemo(() => {
    const geom = new THREE.PlaneGeometry(42, 42, 1, 1);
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
      radii[i] = 2.8 + Math.pow(Math.random(), 0.78) * 18.5;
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
      haloGeometry.dispose();
      haloMaterial.dispose();
      accretionGeometry.dispose();
      accretionMaterial.dispose();
      vortexGeometry.dispose();
      vortexMaterial.dispose();
    };
  }, [
    horizonGeometry,
    horizonMaterial,
    haloGeometry,
    haloMaterial,
    accretionGeometry,
    accretionMaterial,
    vortexGeometry,
    vortexMaterial,
  ]);

  useFrame((state, delta) => {
    const perspectiveCamera = camera as THREE.PerspectiveCamera;

    if (reducedMotion) {
      heroZoomRef.current = 1;
      camera.position.set(0, 0, 10);
      if (Math.abs(perspectiveCamera.fov - 54) > 0.05) {
        perspectiveCamera.fov = 54;
        perspectiveCamera.updateProjectionMatrix();
      }
      if (singularityGroupRef.current) {
        singularityGroupRef.current.visible = true;
        singularityGroupRef.current.position.set(0, 0, -15);
        singularityGroupRef.current.scale.setScalar(1);
      }
      if (haloMeshRef.current) {
        haloMeshRef.current.quaternion.copy(camera.quaternion);
      }
      horizonMaterial.uniforms.uSpeed.value = 0;
      haloMaterial.uniforms.uSpeed.value = 0;
      accretionMaterial.uniforms.uSpeed.value = 0;
      vortexMaterial.uniforms.uSpeed.value = 0;
      return;
    }

    const { progress, heroProgress, velocity, targetPolarity } =
      scrollRef.current;
    const clampedDelta = Math.min(0.05, delta);
    const speedFactor = Math.min(1, Math.abs(velocity) * 14);

    const zoomOut = THREE.MathUtils.smoothstep(heroProgress, 0.0, 0.95);
    heroZoomRef.current = THREE.MathUtils.lerp(
      heroZoomRef.current,
      zoomOut,
      Math.min(1, clampedDelta * 5)
    );
    const holeScale = THREE.MathUtils.lerp(2.25, 1.0, heroZoomRef.current);
    const holeDepth = THREE.MathUtils.lerp(12.5, 23.5, heroZoomRef.current);
    const holeOffsetY = THREE.MathUtils.lerp(-1.4, 0.0, heroZoomRef.current);

    const desiredPolarity = progress < 0.02 ? 0 : targetPolarity;
    scrollRef.current.polarity = THREE.MathUtils.lerp(
      scrollRef.current.polarity,
      desiredPolarity,
      Math.min(1, clampedDelta * 4.5)
    );
    const polarity = scrollRef.current.polarity;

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
    camera.lookAt(targetX * 0.35, targetY * 0.35, currentZ.current - holeDepth);

    if (singularityGroupRef.current) {
      singularityGroupRef.current.visible = true;
      singularityGroupRef.current.scale.setScalar(holeScale);
      singularityGroupRef.current.position.set(
        targetX * 0.22,
        targetY * 0.22 + holeOffsetY,
        currentZ.current - holeDepth
      );
    }

    if (haloMeshRef.current) {
      haloMeshRef.current.quaternion.copy(camera.quaternion);
    }

    timeRef.current += clampedDelta;
    diskPhaseRef.current +=
      clampedDelta *
      THREE.MathUtils.lerp(-1.0, 1.35, polarity) *
      (1.15 + speedFactor * 2.5);
    vortexPhaseRef.current +=
      clampedDelta *
      THREE.MathUtils.lerp(1.0, -1.4, polarity) *
      (0.24 + speedFactor * 1.15);

    horizonMaterial.uniforms.uTime.value = timeRef.current;
    horizonMaterial.uniforms.uPolarity.value = polarity;
    horizonMaterial.uniforms.uSpeed.value = speedFactor;

    haloMaterial.uniforms.uDiskPhase.value = diskPhaseRef.current;
    haloMaterial.uniforms.uPolarity.value = polarity;
    haloMaterial.uniforms.uSpeed.value = speedFactor;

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

    scrollRef.current.velocity *= Math.max(0, 1 - clampedDelta * 5.5);
  });

  return (
    <>
      <fog attach="fog" args={["#050816", 20, 130]} />

      <Points positions={bgWarmStars} stride={3} frustumCulled={false}>
        <PointMaterial
          transparent
          color="#ffe3b3"
          size={0.14}
          sizeAttenuation={true}
          depthWrite={false}
          opacity={0.62}
        />
      </Points>
      <Points positions={bgCyanStars} stride={3} frustumCulled={false}>
        <PointMaterial
          transparent
          color="#7dd3fc"
          size={0.17}
          sizeAttenuation={true}
          depthWrite={false}
          opacity={0.48}
        />
      </Points>

      <group ref={singularityGroupRef} position={[0, 0, -15]}>
        <mesh
          ref={haloMeshRef}
          geometry={haloGeometry}
          material={haloMaterial}
          position={[0, 0, -0.25]}
          renderOrder={0}
        />

        <mesh
          geometry={horizonGeometry}
          material={horizonMaterial}
          renderOrder={1}
        />

        <mesh
          geometry={accretionGeometry}
          material={accretionMaterial}
          position={[0, 0, 0]}
          rotation={[Math.PI * 0.44, 0.05, -0.08]}
          renderOrder={2}
        />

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
          dpr={[1, 1.25]}
          camera={{ position: [0, 0, 10], fov: 54, near: 0.1, far: 160 }}
          gl={{ antialias: false, powerPreference: "high-performance" }}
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
