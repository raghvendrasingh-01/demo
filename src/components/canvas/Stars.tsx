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
  useExperienceControls,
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
          color="#E8B86D"
          size={0.002}
          sizeAttenuation={true}
          depthWrite={false}
        />
      </Points>
    </group>
  );
};

const VORTEX_COUNT = 700;

const NOISE_GLSL = `
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm3(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 3; i++) {
      v += a * vnoise(p);
      p = rot * p * 2.05 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  float ridgeFbm3(vec2 p) {
    float v = 0.0;
    float tot = 0.0;
    float a = 0.52;
    mat2 rot = mat2(0.76, -0.65, 0.65, 0.76);
    for (int i = 0; i < 3; i++) {
      float n = vnoise(p);
      float crest = pow(1.0 - abs(n * 2.0 - 1.0), 1.45);
      v += a * crest;
      tot += a;
      p = rot * p * 2.12 + vec2(3.1, 7.4);
      a *= 0.55;
    }
    return v / max(tot, 0.001);
  }

  vec3 acesFilm(vec3 x) {
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  }
`;

const HORIZON_VERTEX = `
  varying vec3 vNormalDir;
  varying vec3 vViewDir;
  varying vec2 vScreenUv;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vec4 clipPos = projectionMatrix * mvPosition;
    vNormalDir = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPosition.xyz);
    vScreenUv = clipPos.xy / max(clipPos.w, 0.001);
    gl_Position = clipPos;
  }
`;

const HORIZON_FRAGMENT = `
  uniform float uTime;
  uniform float uDiskPhase;
  uniform float uPolarity;
  uniform float uSpeed;
  uniform float uHeroBlend;

  varying vec3 vNormalDir;
  varying vec3 vViewDir;
  varying vec2 vScreenUv;

  ${NOISE_GLSL}

  void main() {
    float ndotv = clamp(dot(normalize(vNormalDir), normalize(vViewDir)), 0.0, 1.0);
    float r = 0.228 + ndotv * 0.52;
    float opticalGlow = exp(-max(0.0, r - 0.228) * 4.6);
    vec3 raw = vec3(0.0);

    if (uPolarity < 0.99) {
      float photonRing = exp(-pow((ndotv - 0.058) / 0.013, 2.0));
      float coronaRim = pow(1.0 - ndotv, 5.4) * exp(-max(0.0, ndotv - 0.02) * 4.0);
      float heroRingGain = mix(1.0, 0.90, uHeroBlend);

      float dopplerAsym = clamp(0.5 - vScreenUv.x * 0.72, 0.0, 1.0);
      float eqBand = exp(-pow((vScreenUv.y + vScreenUv.x * 0.12) / 0.14, 2.0));
      float eqTurb = ridgeFbm3(vScreenUv * vec2(6.5, 12.0) + vec2(uDiskPhase * 0.45, -uDiskPhase * 0.15));
      float dustAbsorption = 1.0 - eqBand * (0.45 + 0.55 * eqTurb) * 0.85;

      float curveY = vScreenUv.y - (0.58 - vScreenUv.x * 0.16);
      float bandEnv = exp(-pow(curveY / 0.30, 2.0));
      float upperFade = smoothstep(-0.08, 0.36, vScreenUv.y);
      float xWeight = smoothstep(0.78, -0.78, vScreenUv.x);
      float dNoise1 = fbm3(vScreenUv * vec2(2.8, 5.2) + vec2(uDiskPhase * 0.35, -uDiskPhase * 0.10));
      float dNoise2 = ridgeFbm3(vScreenUv * vec2(5.4, 9.6) - vec2(uDiskPhase * 0.28, dNoise1 * 1.4));
      float wisps = smoothstep(0.18, 0.88, dNoise1 * 0.45 + dNoise2 * 0.55);
      float streak = 0.56 + 0.44 * sin(curveY * 22.0 + dNoise1 * 4.2 - uDiskPhase * 0.55);
      float rimDust = pow(1.0 - ndotv, 2.3) * (0.24 + 0.76 * dNoise2) * 0.44;
      float dustField = (bandEnv * upperFade * (0.30 + 0.70 * xWeight) * (0.28 + 0.72 * wisps * streak) + rimDust) * uHeroBlend * dustAbsorption;

      vec3 blackCore = vec3(0.0, 0.0, 0.0);
      vec3 creamGoldHot = vec3(1.45, 1.25, 0.92);
      vec3 copperEmber = vec3(0.55, 0.16, 0.03);
      vec3 goldMid = vec3(1.05, 0.58, 0.16);
      vec3 moltenAmber = vec3(1.0, 0.48, 0.10);
      vec3 dopplerTone = mix(copperEmber, creamGoldHot, dopplerAsym);
      vec3 heroDustCol = mix(copperEmber, mix(goldMid, creamGoldHot, wisps * dopplerAsym * 0.8), clamp(wisps * 0.9, 0.0, 1.0)) * dustField * 0.78;
      float bhRimGlow = opticalGlow * pow(1.0 - ndotv, 2.4);
      vec3 bhOpticalTint = mix(moltenAmber, creamGoldHot, clamp(photonRing * 0.65 + (1.0 - ndotv) * 0.35, 0.0, 1.0));
      vec3 blackHoleCol = blackCore
        + mix(goldMid, creamGoldHot, 0.4 + 0.6 * dopplerAsym) * photonRing * (1.55 + uSpeed * 0.6) * heroRingGain * dustAbsorption
        + dopplerTone * coronaRim * (0.85 + uSpeed * 0.35) * dustAbsorption * heroRingGain
        + bhOpticalTint * bhRimGlow * (0.42 + uSpeed * 0.18) * dustAbsorption * heroRingGain
        + heroDustCol;

      if (uPolarity < 0.01) {
        gl_FragColor = vec4(acesFilm(blackHoleCol), 1.0);
        return;
      }
      raw = blackHoleCol;
    }

    float scrR = length(vScreenUv);
    float scrAngle = atan(vScreenUv.y, vScreenUv.x);
    float coreFilaments = ridgeFbm3(vec2(scrAngle * 4.5, scrR * 3.2 - uTime * (1.35 + uSpeed * 1.1)));
    float filamentMask = pow(smoothstep(0.25, 0.94, coreFilaments), 1.5) * (1.0 - ndotv * 0.45);
    vec3 whCoreWhite = vec3(1.5, 1.6, 1.65);
    vec3 whElectricCyan = vec3(0.18, 0.92, 0.88);
    vec3 whTealGlow = vec3(0.0, 0.81, 0.66);
    vec3 whOpticalTint = mix(whTealGlow, whCoreWhite, smoothstep(0.08, 0.72, ndotv));
    vec3 whiteHoleCol = mix(whElectricCyan, whCoreWhite, smoothstep(0.05, 0.78, ndotv) * (0.72 + 0.28 * filamentMask))
      + mix(whElectricCyan, whCoreWhite, 0.5) * filamentMask * 0.48
      + whOpticalTint * opticalGlow * (0.48 + uSpeed * 0.18);

    raw = uPolarity > 0.99 ? whiteHoleCol : mix(raw, whiteHoleCol, uPolarity);
    gl_FragColor = vec4(acesFilm(raw), 1.0);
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
  uniform float uTime;
  uniform float uDiskPhase;
  uniform float uPolarity;
  uniform float uSpeed;
  uniform float uHeroBlend;

  varying vec2 vUv;

  ${NOISE_GLSL}

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r < 0.21 || r > 0.95) discard;

    float angle = atan(p.y, p.x);
    float photonRing = exp(-pow((r - 0.228) / 0.0042, 2.0)) * mix(1.0, 0.88, uHeroBlend);
    float opticalGlow = exp(-max(0.0, r - 0.228) * 4.6);
    float edgeFade = 1.0 - smoothstep(0.48, 0.90, r);
    vec3 rawCol = vec3(0.0);
    float rawLum = 0.0;

    if (uPolarity < 0.99) {
      float logR = log(max(r, 0.08));
      float dopplerMix = clamp(0.5 + 0.58 * (-p.x / max(r, 0.001)), 0.0, 1.0);
      float doppler = mix(0.46, 1.38, dopplerMix);
      vec2 radialDir = p / max(r, 0.001);

      float warpA = fbm3(p * 2.6 + vec2(uDiskPhase * 0.25, -uDiskPhase * 0.14)) - 0.5;
      float twist = angle - logR * 4.8 + uDiskPhase * 0.72 + warpA * 0.75;
      vec2 swirlP = p * 4.0 + vec2(cos(twist), sin(twist)) * (1.05 + r * 1.45);
      float n1 = fbm3(swirlP);
      float threads = ridgeFbm3(swirlP * 2.25 + vec2(n1 * 1.85, -n1 * 1.35) - uDiskPhase * 0.38);
      float fineStreaks = smoothstep(0.28, 0.90, n1 * 0.38 + threads * 0.62);

      float innerEcho = exp(-pow((r - 0.248) / 0.0068, 2.0)) * 0.42;
      float coronaHalo = exp(-max(0.0, r - 0.228) * 15.0) * 0.34;

      float verticalArch = smoothstep(0.08, 0.72, abs(radialDir.y));
      float upperArch = exp(-pow((r - 0.258) / 0.048, 2.0)) * smoothstep(-0.1, 0.55, radialDir.y);
      float lowerArch = exp(-pow((r - 0.280) / 0.054, 2.0)) * smoothstep(0.05, -0.60, radialDir.y);
      float archBand = (upperArch * 0.98 + lowerArch * 0.84) * (0.42 + 0.58 * verticalArch);
      float archRingLines = 0.44 + 0.56 * sin(r * 118.0 - n1 * 4.6 + threads * 2.2 + uDiskPhase * 1.65);
      float subtleGlow = exp(-pow((r - 0.244) / mix(0.11, 0.23, uHeroBlend), 2.0)) * (0.10 + 0.36 * fineStreaks);

      vec3 bhCopper = vec3(0.55, 0.16, 0.03);
      vec3 bhGold = vec3(1.05, 0.58, 0.16);
      vec3 bhCream = vec3(1.45, 1.25, 0.92);
      vec3 bhAmberGlow = mix(vec3(1.0, 0.48, 0.10), bhCream, exp(-max(0.0, r - 0.228) * 10.0));
      vec3 bhSideCol = mix(bhCopper, bhCream, pow(dopplerMix, 1.25));
      vec3 bhCol = mix(bhSideCol, bhGold, clamp(fineStreaks * 0.65, 0.0, 1.0));
      bhCol = mix(bhCol, bhCream, clamp(photonRing * 0.95 + coronaHalo * 0.42 + pow(archRingLines * fineStreaks, 2.0) * 0.46, 0.0, 1.0));
      float bhLum = (
        photonRing * 1.48 +
        innerEcho * (0.45 + 0.55 * fineStreaks) +
        coronaHalo * 0.75 +
        archBand * (0.36 + 0.92 * archRingLines * (0.35 + 0.65 * fineStreaks)) +
        subtleGlow * mix(0.32, 1.12, uHeroBlend)
      ) * doppler * (1.0 + uSpeed * 0.28);
      float bhOpticalLum = opticalGlow * 0.42 * doppler * (1.0 + uSpeed * 0.24);
      float heroHaloGain = mix(1.0, 0.22, uHeroBlend);
      vec3 bhComposite = (bhCol * bhLum + bhAmberGlow * bhOpticalLum) * heroHaloGain;
      float bhTotalLum = (bhLum + bhOpticalLum) * heroHaloGain;

      if (uPolarity < 0.01) {
        gl_FragColor = vec4(acesFilm(bhComposite * edgeFade), clamp(bhTotalLum * edgeFade, 0.0, 1.0));
        return;
      }
      rawCol = bhComposite;
      rawLum = bhTotalLum;
    }

    float polarFilaments = ridgeFbm3(vec2(angle * 4.5, r * 3.2 - uTime * (1.35 + uSpeed * 1.1)));
    float rayDecay = exp(-max(0.0, r - 0.22) * 5.2);
    float ejectionRays = pow(smoothstep(0.20, 0.92, polarFilaments), 1.45) * rayDecay;
    float hFlare = exp(-abs(p.y) * 26.0) * exp(-max(0.0, r - 0.21) * 4.4);
    float vFlare = exp(-abs(p.x) * 30.0) * exp(-max(0.0, r - 0.21) * 5.5);
    float diffractionFlares = (hFlare * 0.68 + vFlare * 0.52) * uPolarity;

    float innerGlow = exp(-pow((r - 0.226) / 0.038, 2.0));
    vec3 whCyan = vec3(0.18, 0.92, 0.88);
    vec3 whTeal = vec3(0.0, 0.81, 0.66);
    vec3 whCore = vec3(1.5, 1.6, 1.65);
    vec3 whOpticalTint = mix(whTeal, whCore, exp(-max(0.0, r - 0.228) * 9.5));
    vec3 whCol = mix(whTeal, whCyan, clamp(ejectionRays * 1.3 + diffractionFlares, 0.0, 1.0));
    whCol = mix(whCol, whCore, clamp(innerGlow * 0.82 + photonRing * 0.95 + diffractionFlares * 0.75, 0.0, 1.0));
    float whLum = (
      innerGlow * 1.05 +
      photonRing * 0.92 +
      ejectionRays * 1.35 +
      diffractionFlares * 0.85
    ) * (1.0 + uSpeed * 0.30);
    float whOpticalLum = opticalGlow * 0.48 * (1.0 + uSpeed * 0.24);
    vec3 whComposite = whCol * whLum + whOpticalTint * whOpticalLum;
    float whTotalLum = whLum + whOpticalLum;

    vec3 finalCol = uPolarity > 0.99 ? whComposite : mix(rawCol, whComposite, uPolarity);
    float finalLum = uPolarity > 0.99 ? whTotalLum : mix(rawLum, whTotalLum, uPolarity);
    float alpha = clamp(finalLum * edgeFade, 0.0, 1.0);

    gl_FragColor = vec4(acesFilm(finalCol * edgeFade), alpha);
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
  uniform float uHeroBlend;

  varying vec2 vUv;

  ${NOISE_GLSL}

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 0.88 || r < 0.185) discard;

    float angle = atan(p.y, p.x);
    float logR = log(max(r, 0.06));
    float dopplerMix = clamp(0.5 + 0.60 * (-p.x / max(r, 0.001)), 0.0, 1.0);
    float doppler = mix(0.44, 1.42, dopplerMix);

    float warpA = fbm3(p * 2.5 + vec2(uDiskPhase * 0.22, -uDiskPhase * 0.12)) - 0.5;
    float radiusW = r + warpA * 0.045 * smoothstep(0.22, 0.72, r);
    float twist = angle + logR * 5.8 + uDiskPhase * 0.92 + warpA * 0.65;
    vec2 diskP = p * 4.3 + vec2(cos(twist), sin(twist)) * (1.0 + r * 1.45);
    float n1 = fbm3(diskP);
    float threads = ridgeFbm3(diskP * 2.15 - vec2(cos(twist), sin(twist)) * 0.95);
    float wisps = smoothstep(0.24, 0.90, n1 * 0.40 + threads * 0.60);
    float orbitalRings = 0.5 + 0.5 * sin(radiusW * 68.0 + n1 * 3.6 + threads * 2.0 + uDiskPhase * 1.05);
    float sleekStreaks = pow(orbitalRings, 1.6) * (0.38 + 0.62 * wisps) + pow(threads, 2.2) * 0.32;
    float innerEdge = exp(-pow((r - 0.214) / 0.017, 2.0));
    float radialMask = smoothstep(0.19, 0.245, r) * (1.0 - smoothstep(0.34, 0.84, r));
    float heroGain = mix(1.0, 0.06, uHeroBlend);

    vec3 bhCol = vec3(0.0);
    float bhLum = 0.0;
    if (uPolarity < 0.99) {
      float dustRift = 1.0 - smoothstep(0.38, 0.92, ridgeFbm3(diskP * 3.1 + vec2(uDiskPhase * 0.32, 0.0))) * 0.45;
      vec3 bhCopper = vec3(0.55, 0.16, 0.03);
      vec3 bhGold = vec3(1.05, 0.58, 0.16);
      vec3 bhCream = vec3(1.45, 1.25, 0.92);
      bhCol = mix(bhCopper, bhGold, clamp(wisps * 0.85, 0.0, 1.0));
      bhCol = mix(bhCol, bhCream, clamp(innerEdge * 0.86 + pow(sleekStreaks, 2.0) * 0.44, 0.0, 1.0)) * doppler;
      bhLum = (0.06 + sleekStreaks * 0.84 + innerEdge * 0.82 + pow(wisps, 2.6) * 0.16 + uSpeed * 0.26) * radialMask * dustRift;
      if (uPolarity < 0.01) {
        gl_FragColor = vec4(bhCol * bhLum * heroGain, clamp(bhLum, 0.0, 1.0) * heroGain);
        return;
      }
    }

    vec3 whCyan = vec3(0.18, 0.92, 0.88);
    vec3 whSilver = vec3(0.75, 0.96, 1.0);
    vec3 whWhite = vec3(1.5, 1.6, 1.65);
    vec3 whCol = mix(whCyan, whSilver, clamp(wisps * 0.85, 0.0, 1.0));
    whCol = mix(whCol, whWhite, clamp(innerEdge * 0.80 + pow(sleekStreaks, 1.8) * 0.54, 0.0, 1.0));
    float whLum = (0.10 + sleekStreaks * 0.92 + innerEdge * 0.84 + pow(wisps, 2.2) * 0.28 + uSpeed * 0.30) * radialMask;

    vec3 col = uPolarity > 0.99 ? whCol : mix(bhCol, whCol, uPolarity);
    float lum = uPolarity > 0.99 ? whLum : mix(bhLum, whLum, uPolarity);

    vec3 rawCol = col * lum * heroGain;
    gl_FragColor = vec4(rawCol, clamp(lum, 0.0, 1.0) * heroGain);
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

    vec3 bhOuter = vec3(0.86, 0.36, 0.07);
    vec3 bhInner = vec3(1.0, 0.95, 0.84);
    vec3 bhCol = mix(bhInner, bhOuter, vRadialMix);

    vec3 whInner = vec3(1.0, 1.0, 1.0);
    vec3 whOuter = vec3(0.58, 0.82, 0.84);
    vec3 whCol = mix(whInner, whOuter, vRadialMix);

    vec3 col = mix(bhCol, whCol, uPolarity);
    gl_FragColor = vec4(col, glow * vAlpha * 0.85);
  }
`;

const TunnelScene = ({
  scrollRef,
  reducedMotion,
  isMobile,
  preloaderDone,
}: {
  scrollRef: MutableRefObject<ScrollMetrics>;
  reducedMotion: boolean;
  isMobile: boolean;
  preloaderDone: boolean;
}) => {
  const { camera, gl, scene, invalidate } = useThree();
  const singularityGroupRef = useRef<THREE.Group>(null);
  const haloMeshRef = useRef<THREE.Mesh>(null);
  const currentZ = useRef(10);
  const diskPhaseRef = useRef(0);
  const vortexPhaseRef = useRef(0);
  const timeRef = useRef(0);
  const heroZoomRef = useRef(0);
  const crumpleActiveRef = useRef(false);
  const frameSkipRef = useRef(false);
  const accumDeltaRef = useRef(0);

  useEffect(() => {
    const onCrumpleActive = (e: Event) => {
      const detail = (e as CustomEvent<{ active?: boolean }>).detail;
      const active = Boolean(detail?.active);
      crumpleActiveRef.current = active;
      if (!active) {
        frameSkipRef.current = false;
        accumDeltaRef.current = 0;
      }
    };
    window.addEventListener("raghav:crumple-active", onCrumpleActive);
    return () => {
      window.removeEventListener("raghav:crumple-active", onCrumpleActive);
    };
  }, []);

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
      bgWarmStars: buildLayer(isMobile ? 320 : 800, 11, 44),
      bgCyanStars: buildLayer(isMobile ? 160 : 400, 12, 46),
    };
  }, [isMobile]);

  const { horizonGeometry, horizonMaterial } = useMemo(() => {
    const geom = new THREE.SphereGeometry(3.85, 64, 64);
    const mat = new THREE.ShaderMaterial({
      vertexShader: HORIZON_VERTEX,
      fragmentShader: HORIZON_FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uDiskPhase: { value: 0 },
        uPolarity: { value: 0 },
        uSpeed: { value: 0 },
        uHeroBlend: { value: 1 },
      },
      transparent: false,
      depthWrite: true,
      toneMapped: false,
    });
    return { horizonGeometry: geom, horizonMaterial: mat };
  }, []);

  const { haloGeometry, haloMaterial } = useMemo(() => {
    const geom = new THREE.PlaneGeometry(34, 34, 1, 1);
    const mat = new THREE.ShaderMaterial({
      vertexShader: LENSING_HALO_VERTEX,
      fragmentShader: LENSING_HALO_FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uDiskPhase: { value: 0 },
        uPolarity: { value: 0 },
        uSpeed: { value: 0 },
        uHeroBlend: { value: 1 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    return { haloGeometry: geom, haloMaterial: mat };
  }, []);

  const { accretionGeometry, accretionMaterial } = useMemo(() => {
    const geom = new THREE.PlaneGeometry(46, 46, 1, 1);
    const mat = new THREE.ShaderMaterial({
      vertexShader: ACCRETION_VERTEX,
      fragmentShader: ACCRETION_FRAGMENT,
      uniforms: {
        uDiskPhase: { value: 0 },
        uPolarity: { value: 0 },
        uSpeed: { value: 0 },
        uHeroBlend: { value: 1 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    return { accretionGeometry: geom, accretionMaterial: mat };
  }, []);

  const { vortexGeometry, vortexMaterial } = useMemo(() => {
    const vortexCount = isMobile ? Math.round(VORTEX_COUNT * 0.4) : VORTEX_COUNT;
    const geom = new THREE.BufferGeometry();
    const positions = new Float32Array(vortexCount * 3);
    const angles = new Float32Array(vortexCount);
    const radii = new Float32Array(vortexCount);
    const depths = new Float32Array(vortexCount);
    const speeds = new Float32Array(vortexCount);
    const sizes = new Float32Array(vortexCount);

    for (let i = 0; i < vortexCount; i++) {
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
      toneMapped: false,
    });

    return { vortexGeometry: geom, vortexMaterial: mat };
  }, [gl, isMobile]);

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

  useEffect(() => {
    if (singularityGroupRef.current && !reducedMotion) {
      singularityGroupRef.current.scale.setScalar(2.34);
      singularityGroupRef.current.position.set(0, -1.38, -2.3);
      camera.lookAt(0, 0, -2.3);
    }
    if (haloMeshRef.current) {
      haloMeshRef.current.quaternion.copy(camera.quaternion);
    }
    gl.compile(scene, camera);
    invalidate();
  }, [camera, gl, scene, invalidate, reducedMotion]);

  useFrame((state, delta) => {
    if (!preloaderDone) return;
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
      horizonMaterial.uniforms.uHeroBlend.value = 0;
      haloMaterial.uniforms.uSpeed.value = 0;
      haloMaterial.uniforms.uHeroBlend.value = 0;
      accretionMaterial.uniforms.uSpeed.value = 0;
      accretionMaterial.uniforms.uHeroBlend.value = 0;
      vortexMaterial.uniforms.uSpeed.value = 0;
      return;
    }

    const { progress, heroProgress, velocity, targetPolarity } =
      scrollRef.current;
    let stepDelta = delta;
    if (crumpleActiveRef.current) {
      frameSkipRef.current = !frameSkipRef.current;
      if (frameSkipRef.current) {
        accumDeltaRef.current += delta;
        return;
      }
      stepDelta = delta + accumDeltaRef.current;
      accumDeltaRef.current = 0;
    }
    const clampedDelta = Math.min(
      crumpleActiveRef.current ? 0.066 : 0.05,
      stepDelta
    );
    const speedFactor = Math.min(1, Math.abs(velocity) * 14);

    const zoomOut = THREE.MathUtils.smoothstep(heroProgress, 0.0, 0.95);
    heroZoomRef.current = THREE.MathUtils.lerp(
      heroZoomRef.current,
      zoomOut,
      Math.min(1, clampedDelta * 5)
    );
    const endFocus = THREE.MathUtils.smoothstep(progress, 0.80, 0.99);
    const holeScale = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(2.34, 1.0, heroZoomRef.current),
      1.45,
      endFocus
    );
    const holeDepth = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(12.3, 23.5, heroZoomRef.current),
      15.0,
      endFocus
    );
    const holeOffsetY = THREE.MathUtils.lerp(-1.38, 0.0, heroZoomRef.current);
    const heroBlend = 1.0 - heroZoomRef.current;

    const desiredPolarity = progress < 0.02 ? 0 : targetPolarity;
    scrollRef.current.polarity = THREE.MathUtils.lerp(
      scrollRef.current.polarity,
      desiredPolarity,
      Math.min(1, clampedDelta * 7.5)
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
    horizonMaterial.uniforms.uDiskPhase.value = diskPhaseRef.current;
    horizonMaterial.uniforms.uPolarity.value = polarity;
    horizonMaterial.uniforms.uSpeed.value = speedFactor;
    horizonMaterial.uniforms.uHeroBlend.value = heroBlend;

    haloMaterial.uniforms.uTime.value = timeRef.current;
    haloMaterial.uniforms.uDiskPhase.value = diskPhaseRef.current;
    haloMaterial.uniforms.uPolarity.value = polarity;
    haloMaterial.uniforms.uSpeed.value = speedFactor;
    haloMaterial.uniforms.uHeroBlend.value = heroBlend;

    accretionMaterial.uniforms.uDiskPhase.value = diskPhaseRef.current;
    accretionMaterial.uniforms.uPolarity.value = polarity;
    accretionMaterial.uniforms.uSpeed.value = speedFactor;
    accretionMaterial.uniforms.uHeroBlend.value = heroBlend;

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
      <fog attach="fog" args={["#09090B", 20, 130]} />

      <Points
        key={isMobile ? "warm-m" : "warm-d"}
        positions={bgWarmStars}
        stride={3}
        frustumCulled={false}
      >
        <PointMaterial
          transparent
          color="#ffe3b3"
          size={0.14}
          sizeAttenuation={true}
          depthWrite={false}
          opacity={0.62}
        />
      </Points>
      <Points
        key={isMobile ? "cyan-m" : "cyan-d"}
        positions={bgCyanStars}
        stride={3}
        frustumCulled={false}
      >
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
          rotation={[Math.PI * 0.42, 0.05, -0.08]}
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
  const {
    scrollRef,
    classicView,
    prefersReducedMotion,
    screenFocused,
    isMobile,
  } = useExperienceControls();
  const reducedMotion = classicView || prefersReducedMotion;
  const [heroVisible, setHeroVisible] = useState(true);
  const [preloaderDone, setPreloaderDone] = useState(() => {
    if (typeof window === "undefined") return true;
    const win = window as unknown as { __raghavPreloaderDone?: boolean };
    if (typeof win.__raghavPreloaderDone === "boolean") {
      return win.__raghavPreloaderDone;
    }
    if (reducedMotion || window.matchMedia("(max-width: 500px)").matches) {
      return true;
    }
    return false;
  });

  useEffect(() => {
    if (reducedMotion) {
      setPreloaderDone(true);
      return undefined;
    }
    const win = window as unknown as { __raghavPreloaderDone?: boolean };
    if (win.__raghavPreloaderDone) {
      setPreloaderDone(true);
      return undefined;
    }
    const onPreloaderDone = () => {
      setPreloaderDone(true);
    };
    window.addEventListener("raghav:preloader-done", onPreloaderDone, {
      once: true,
    });
    return () => {
      window.removeEventListener("raghav:preloader-done", onPreloaderDone);
    };
  }, [reducedMotion]);

  useEffect(() => {
    if (!isMobile || typeof IntersectionObserver === "undefined") {
      setHeroVisible(false);
      return undefined;
    }
    const heroEl = document.getElementById("hero");
    if (!heroEl) {
      setHeroVisible(false);
      return undefined;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setHeroVisible(entry.isIntersecting),
      { threshold: 0.1 }
    );
    observer.observe(heroEl);
    return () => observer.disconnect();
  }, [isMobile]);

  if (mode === "tunnel") {
    const pauseTunnel = reducedMotion || screenFocused || (isMobile && heroVisible);
    return (
      <div
        className={
          className ||
          "pointer-events-none fixed inset-0 z-0 h-screen w-screen"
        }
      >
        <Canvas
          frameloop={!preloaderDone || pauseTunnel ? "demand" : "always"}
          dpr={isMobile ? 0.75 : 1}
          camera={{ position: [0, 0, 10], fov: 54, near: 0.1, far: 160 }}
          gl={{
            antialias: false,
            powerPreference: "high-performance",
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.0,
          }}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener("webglcontextlost", (e) => {
              e.preventDefault();
              window.dispatchEvent(
                new CustomEvent("raghav:webgl-degraded", {
                  detail: { reason: "context-lost" },
                })
              );
            });
          }}
        >
          <Suspense fallback={null}>
            <TunnelScene
              scrollRef={scrollRef}
              reducedMotion={reducedMotion}
              isMobile={isMobile}
              preloaderDone={preloaderDone}
            />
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
