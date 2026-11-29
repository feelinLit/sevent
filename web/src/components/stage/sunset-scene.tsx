"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";

/**
 * Home-screen backdrop: the car on an endless road, driving out of a SIXT-orange sunset.
 * Everything is procedural (no textures to download), and it fades in and out with `active`.
 * Colours are written straight to the screen (no tone mapping), so they stay on brand.
 */

const NOISE = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
    return v;
  }
`;

const VERT = /* glsl */ `
  varying vec3 vW;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

/* Shared sky colour at the horizon, so the far road melts into it. */
const HORIZON = /* glsl */ `
  vec3 horizonGlow(float x) {
    float core = exp(-abs(x) / 22.0);
    return mix(vec3(0.55, 0.13, 0.0), vec3(1.0, 0.62, 0.18), core);
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uFade;
  varying vec3 vW;
  ${NOISE}
  ${HORIZON}
  void main() {
    float x = vW.x, y = vW.y;
    float h = clamp(y / 60.0, 0.0, 1.0);

    // night above, SIXT orange at the horizon, a hot yellow core where the sun sits
    vec3 col = horizonGlow(x);
    col = mix(col, vec3(1.0, 0.373, 0.0), smoothstep(0.0, 0.06, h) * 0.85);
    col = mix(col, vec3(0.42, 0.07, 0.0), smoothstep(0.05, 0.22, h));
    col = mix(col, vec3(0.05, 0.035, 0.04), smoothstep(0.18, 0.55, h));

    float glow = exp(-length(vec2(x / 70.0, (y - 1.5) / 18.0)) * 2.4);
    float core = exp(-length(vec2(x / 12.0, (y - 1.2) / 2.6)) * 2.2);
    col += vec3(1.0, 0.45, 0.04) * glow * 0.55 + vec3(1.0, 0.86, 0.55) * core * 0.9;

    // long streaky clouds, lit orange from below near the sun, dark further up
    float n = fbm(vec2(x * 0.05 + uTime * 0.01, y * 0.42));
    float band = smoothstep(0.4, 0.72, n) * smoothstep(3.5, 7.0, y) * (1.0 - smoothstep(34.0, 52.0, y));
    float lit = clamp(glow * 1.4 + core, 0.0, 1.0) * (1.0 - smoothstep(5.0, 16.0, y));
    vec3 cloud = mix(vec3(0.09, 0.025, 0.015), vec3(1.0, 0.5, 0.08), lit);
    col = mix(col, cloud, band * 0.8);

    // two ridges of mountains, lower in the middle so the sun stays in view
    float open = smoothstep(1.0, 14.0, abs(x));
    float far = 0.9 + (0.8 + 4.6 * open) * fbm(vec2(x * 0.11 + 3.1, 1.7));
    float near = 0.2 + (0.3 + 2.6 * open) * fbm(vec2(x * 0.2 + 11.3, 5.2));
    float aaF = fwidth(y - far) + 0.001, aaN = fwidth(y - near) + 0.001;
    vec3 farCol = mix(vec3(0.42, 0.1, 0.02), horizonGlow(x), 0.35);
    col = mix(col, farCol, 1.0 - smoothstep(-aaF, aaF, y - far));
    col = mix(col, vec3(0.1, 0.035, 0.02), 1.0 - smoothstep(-aaN, aaN, y - near));

    gl_FragColor = vec4(col, uFade);
  }
`;

const ROAD_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uFade;
  uniform float uSpeed;
  uniform vec3 uLamps; // x offset, height, front z of the headlights
  uniform float uCarZ; // where the car is along the road (it drives in on load)
  varying vec3 vW;
  ${NOISE}
  ${HORIZON}
  void main() {
    float x = vW.x, z = vW.z;
    float travel = z + uTime * uSpeed;

    // asphalt grain, streaked along the road so it reads as motion blur
    // kept coarse: finer grain aliases into sparkle as it scrolls past
    float grain = noise(vec2(x * 12.0, travel * 0.9)) * 0.6 + noise(vec2(x * 4.0, travel * 0.35)) * 0.4;
    vec3 col = vec3(0.04, 0.032, 0.03) * (0.7 + 0.6 * grain);

    // the sunset reflected on the road, strongest in a column under the sun
    float far = smoothstep(6.0, -95.0, z);
    float column = exp(-abs(x) / (1.5 + far * 26.0));
    col += vec3(1.0, 0.4, 0.03) * pow(far, 2.2) * column * (0.35 + 0.9 * grain);
    col += vec3(0.5, 0.12, 0.0) * pow(far, 5.0) * 0.6;

    // headlight pools spilling towards the camera
    float zc = z - uCarZ;
    float dz = zc - uLamps.z;
    if (dz > 0.0) {
      float spread = 0.35 + dz * 0.22;
      float lane = exp(-pow((x - uLamps.x) / spread, 2.0)) + exp(-pow((x + uLamps.x) / spread, 2.0));
      float pool = lane * exp(-dz * 0.32) * smoothstep(0.0, 0.5, dz);
      col += vec3(1.0, 0.5, 0.12) * pool * (0.75 + 0.35 * grain) * 0.75;
    }

    // contact shadow under the car
    float under = (1.0 - smoothstep(0.75, 1.25, abs(x))) * (1.0 - smoothstep(2.0, 2.6, abs(zc)));
    col *= 1.0 - 0.85 * under;

    // melt into the horizon
    col = mix(col, horizonGlow(x) * 0.8, smoothstep(-45.0, -98.0, z));

    gl_FragColor = vec4(col, uFade);
  }
`;

function glowTexture() {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.18, "rgba(255,214,170,0.85)");
  grad.addColorStop(0.45, "rgba(255,120,30,0.25)");
  grad.addColorStop(1, "rgba(255,95,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Headlight positions for the coupe, the car on the home screen. */
const LAMPS = { x: 0.6, y: 0.6, z: 2.25 };

export function SunsetScene({ active, carZRef, speed = 16 }: { active: boolean; carZRef: RefObject<number>; speed?: number }) {
  const fade = useRef(active ? 1 : 0);
  const group = useRef<THREE.Group>(null);
  const sky = useRef<THREE.ShaderMaterial>(null);
  const road = useRef<THREE.ShaderMaterial>(null);

  const skyUniforms = useMemo(() => ({ uTime: { value: 0 }, uFade: { value: 0 } }), []);
  const roadUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uFade: { value: 0 },
      uSpeed: { value: speed },
      uLamps: { value: new THREE.Vector3(LAMPS.x, LAMPS.y, LAMPS.z) },
      uCarZ: { value: 0 },
    }),
    [speed],
  );

  useFrame(({ clock }, dt) => {
    // in gently, out quickly so the road doesn't linger under the studio car
    fade.current += ((active ? 1 : 0) - fade.current) * (1 - Math.exp(-dt * (active ? 3 : 6)));
    const f = fade.current;
    const t = clock.elapsedTime;
    for (const m of [sky.current, road.current]) {
      if (!m) continue;
      m.uniforms.uTime.value = t;
      m.uniforms.uFade.value = f;
    }
    if (road.current) road.current.uniforms.uCarZ.value = carZRef.current;
    if (group.current) group.current.visible = f > 0.002;
  });

  return (
    <group ref={group}>
      <mesh position={[0, 18, -100]} renderOrder={-2}>
        <planeGeometry args={[520, 140]} />
        <shaderMaterial ref={sky} uniforms={skyUniforms} vertexShader={VERT} fragmentShader={SKY_FRAG} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      {/* runs from the horizon (z −100) to well behind the camera (~17 m out on a portrait phone),
          so no strip of bare background shows between the road and the sheet */}
      <mesh position={[0, 0, -30]} rotation-x={-Math.PI / 2} renderOrder={-1}>
        <planeGeometry args={[520, 140]} />
        <shaderMaterial ref={road} uniforms={roadUniforms} vertexShader={VERT} fragmentShader={ROAD_FRAG} transparent toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Headlight glow for the coupe. Render it inside the car's group so it travels with the car. */
export function Headlights({ active }: { active: boolean }) {
  const fade = useRef(active ? 1 : 0);
  const lamps = useRef<(THREE.SpriteMaterial | null)[]>([]);
  const glowMap = useMemo(() => glowTexture(), []);

  useFrame((_, dt) => {
    fade.current += ((active ? 1 : 0) - fade.current) * (1 - Math.exp(-dt * 3));
    // steady: any flicker reads as shimmer under the car
    for (const m of lamps.current) {
      if (!m) continue;
      m.opacity = fade.current;
      m.visible = fade.current > 0.002;
    }
  });

  return (
    <>
      {[-1, 1].map((side, i) => (
        <sprite key={side} position={[side * LAMPS.x, LAMPS.y, LAMPS.z + 0.05]} scale={[1.3, 0.75, 1]}>
          <spriteMaterial
            ref={(m) => {
              lamps.current[i] = m;
            }}
            map={glowMap}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            transparent
            toneMapped={false}
          />
        </sprite>
      ))}
    </>
  );
}

/** Sunset light for car-paint reflections: orange horizon behind, dark sky above. */
export const SUNSET_ENV = {
  background: "#0b0807",
  horizon: "#ff5f00",
  sun: "#ffb35c",
  sky: "#2a0e05",
};
