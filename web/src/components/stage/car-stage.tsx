"use client";

import { Environment, Lightformer, OrbitControls, RoundedBox, useGLTF, useProgress } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { VEHICLES, type VehicleId } from "@/lib/fleet";
import { Headlights, SUNSET_ENV, SunsetScene } from "./sunset-scene";

export type StageMode = "studio" | "night" | "sunset";

export interface CarStageProps {
  vehicle: VehicleId;
  paint?: string;
  mode?: StageMode;
  autoRotate?: boolean;
  /** 0–1: how far down the car sits in the visible stage */
  focusY?: number;
  /**
   * 0–1: how much of the canvas, from the top, is the visible stage (the sheet covers the rest).
   * The canvas itself never resizes; the framing eases to the new stage instead, so the car never squashes or jumps.
   */
  stage?: number;
  unlocked?: boolean;
}

const BASE_FOV = 28;

/** Per-vehicle framing so every vehicle fills the frame. */
const FRAMING: Record<VehicleId, { dist: number; y: number }> = {
  coupe: { dist: 8.5, y: 0.58 },
  van: { dist: 10.5, y: 1.0 },
  minivan: { dist: 9.2, y: 0.85 },
  cabrio: { dist: 8.4, y: 0.55 },
  formula: { dist: 8.8, y: 0.45 },
};

interface ModelSpec {
  /** Normalize scale so longest horizontal axis matches this length (meters), and ground min.y = 0. */
  targetLength: number;
  /** Mesh/node names to hide (e.g. baked ground planes). */
  exclude?: string[];
}

const MODEL_SPECS: Record<string, ModelSpec> = {
  "/models/bmw.glb": { targetLength: 4.79 },
  "/models/iveco.glb": { targetLength: 5.6 },
  "/models/vito.glb": { targetLength: 4.89 },
  "/models/porsche.glb": { targetLength: 4.52 },
  "/models/formula.glb": { targetLength: 5.2 },
};

const COLORS = {
  studio: new THREE.Color("#0e0b0a"),
  night: new THREE.Color("#070605"),
  sunset: new THREE.Color(SUNSET_ENV.background),
};

const VEHICLE_SOUNDS: Record<VehicleId, string> = {
  cabrio: "/car-sounds/porshe%20sound.wav",
  formula: "/car-sounds/formula1.wav",
  van: "/car-sounds/van_engine.wav",
  minivan: "/car-sounds/van_engine.wav",
  coupe: "/car-sounds/car_sound.wav",
};

export default function CarStage({
  vehicle,
  paint = "#f2f1ee",
  mode = "studio",
  autoRotate = false,
  focusY = 0.38,
  stage = 1,
  unlocked = false,
}: CarStageProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  /* The car stays out of sight until its model has loaded, then drives in from down the road. */
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  /* The stage stays hidden until the car has rendered, then fades in: no empty or half-built first frames. */
  const [shown, setShown] = useState(false);
  const onShown = useCallback(() => setShown(true), []);
  /* Reflections swap a beat after the mode changes, while they're dipped, so the paint doesn't flash. */
  const [envMode, setEnvMode] = useState(mode);
  useEffect(() => {
    if (mode === envMode) return;
    const t = setTimeout(() => setEnvMode(mode), 260);
    return () => clearTimeout(t);
  }, [mode, envMode]);
  const carZRef = useRef(0);

  const stopSound = useCallback(() => {
    if (!audioRef.current) return;
    audioRef.current.pause();
    audioRef.current.currentTime = 0;
  }, []);

  const playVehicleSound = useCallback(
    (id: VehicleId) => {
      stopSound();
      const audio = new Audio(VEHICLE_SOUNDS[id]);
      audioRef.current = audio;
      audio.play().catch(() => {});
    },
    [stopSound],
  );

  useEffect(() => {
    stopSound();
  }, [vehicle, stopSound]);

  useEffect(() => {
    return () => {
      stopSound();
      document.body.style.cursor = "";
    };
  }, [stopSound]);

  return (
    <div className="relative h-full w-full">
      <div className="h-full w-full transition-opacity duration-700 ease-out" style={{ opacity: shown ? 1 : 0 }}>
        <Canvas
          dpr={[1, 2]}
          shadows={false}
          gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, outputColorSpace: THREE.SRGBColorSpace }}
          camera={{ fov: BASE_FOV, near: 0.1, far: 400, position: [6, 2.2, 6] }}
          style={{ touchAction: "pan-y" }}
          aria-label={`3D view of the ${VEHICLES[vehicle].name}. Drag to turn it, click to hear it.`}
          role="img"
          onCreated={(state) => {
            if (process.env.NODE_ENV === "development") (window as unknown as { __r3f: unknown }).__r3f = state;
          }}
        >
          <SceneBackground mode={mode} />
          <Rig vehicle={vehicle} focusY={focusY} stage={stage} autoRotate={autoRotate && mode !== "sunset"} front={mode === "sunset"} hold={!ready} carZRef={carZRef} />
          <StageLights mode={mode} unlocked={unlocked} />
          <EnvDip swapping={mode !== envMode} />
          <Suspense fallback={null}>
            <StudioEnvironment key={envMode} mode={envMode} />
          </Suspense>
          <SunsetScene active={mode === "sunset"} carZRef={carZRef} />
          <Cruise active={mode === "sunset"} ready={ready} carZRef={carZRef} onShown={onShown}>
            <SwapCar vehicle={vehicle} paint={paint} mode={mode} unlocked={unlocked} onCarClick={playVehicleSound} onReady={onReady} />
            <Headlights active={ready && mode === "sunset" && vehicle === "coupe"} />
          </Cruise>
          <ShowroomFloor mode={mode} vehicle={vehicle} />
        </Canvas>
      </div>
      {!shown && <StageLoader top={stage * 0.55} />}
    </div>
  );
}

/** Shown only if the car takes a moment to arrive (a slow connection): a thin line on the horizon. */
function StageLoader({ top }: { top: number }) {
  const { progress } = useProgress();
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 900); // fast loads never see it
    return () => clearTimeout(t);
  }, []);
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none absolute inset-x-0 flex flex-col items-center gap-3 transition-opacity duration-500"
      style={{ opacity: visible ? 1 : 0, top: `${top * 100}%` }}
    >
      <div className="h-0.5 w-32 overflow-hidden rounded-full bg-ink/10">
        <div className="h-full rounded-full bg-signal transition-[width] duration-300" style={{ width: `${Math.max(8, progress)}%` }} />
      </div>
      <p className="text-[13px] text-graphite">Bringing your car round</p>
    </div>
  );
}

type LightLevels = { amb: number; sun: number; sunSide: number; sunFill: number; key: number; glow: number };

function lightLevels(mode: StageMode, unlocked: boolean): LightLevels {
  return {
    amb: mode === "night" ? 0.08 : mode === "sunset" ? 0.06 : 0.35,
    // the sun sits behind the car: a hot orange rim, barely any fill from the front
    sun: mode === "sunset" ? 3.2 : 0,
    sunSide: mode === "sunset" ? 1.2 : 0,
    sunFill: mode === "sunset" ? 0.12 : 0,
    key: mode === "studio" ? 1.4 : mode === "night" ? 0.15 : 0,
    glow: mode === "night" ? (unlocked ? 30 : 12) : 0,
  };
}

/** Every light is always there; switching mode crossfades their intensities instead of snapping. */
function StageLights({ mode, unlocked }: { mode: StageMode; unlocked: boolean }) {
  const [initial] = useState(() => lightLevels(mode, unlocked));
  const amb = useRef<THREE.AmbientLight>(null);
  const sun = useRef<THREE.DirectionalLight>(null);
  const sunSide = useRef<THREE.DirectionalLight>(null);
  const sunFill = useRef<THREE.DirectionalLight>(null);
  const key = useRef<THREE.DirectionalLight>(null);
  const glow = useRef<THREE.PointLight>(null);
  useFrame((_, dt) => {
    const want = lightLevels(mode, unlocked);
    const k = 1 - Math.exp(-dt * 3);
    const pairs: [THREE.Light | null, number][] = [
      [amb.current, want.amb],
      [sun.current, want.sun],
      [sunSide.current, want.sunSide],
      [sunFill.current, want.sunFill],
      [key.current, want.key],
      [glow.current, want.glow],
    ];
    for (const [light, target] of pairs) if (light) light.intensity += (target - light.intensity) * k;
  });
  return (
    <>
      <ambientLight ref={amb} intensity={initial.amb} />
      <directionalLight ref={sun} position={[0, 2.2, -10]} color="#ff7a1f" intensity={initial.sun} />
      <directionalLight ref={sunSide} position={[-6, 4, -6]} color="#ff5f00" intensity={initial.sunSide} />
      <directionalLight ref={sunFill} position={[2, 3, 9]} color="#8a93a6" intensity={initial.sunFill} />
      <directionalLight ref={key} position={[4, 8, 5]} intensity={initial.key} />
      <pointLight ref={glow} position={[-3, 1.2, -2]} color="#ff5f00" intensity={initial.glow} distance={12} />
    </>
  );
}

/** Dims the reflections while the environment swaps, then brings them back up. */
function EnvDip({ swapping }: { swapping: boolean }) {
  // keep our own level: a freshly mounted <Environment> resets the scene's intensity to 1
  const level = useRef(1);
  useFrame(({ scene }, dt) => {
    const target = swapping ? 0.12 : 1;
    level.current += (target - level.current) * (1 - Math.exp(-dt * (swapping ? 12 : 3)));
    scene.environmentIntensity = level.current;
  });
  return null;
}

function SceneBackground({ mode }: { mode: StageMode }) {
  const { scene } = useThree();
  const color = useRef(COLORS.studio.clone());
  useEffect(() => {
    scene.background = color.current;
  }, [scene]);
  useFrame((_, dt) => {
    color.current.lerp(COLORS[mode], 1 - Math.exp(-dt * 2.5));
  });
  return null;
}

/* The studio floor: a warm pool of light and a soft shadow under the car, drawn in one shader.
 * Nothing here is re-rendered per frame (no live contact shadow, no stretched texture), so it can't shimmer. */
const FLOOR_FRAG = /* glsl */ `
  uniform float uPool;
  uniform float uShadow;
  uniform vec2 uCar; // half width, half length of the car's footprint
  varying vec3 vW;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec2 p = vW.xz;
    float r = length(p / vec2(7.0, 4.4));
    float pool = 1.0 - smoothstep(0.0, 1.0, r);
    pool *= pool;
    // soft shadow: distance to the car's rounded footprint
    vec2 q = abs(p) - uCar;
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
    float shadow = (1.0 - smoothstep(-0.35, 0.6, d)) * uShadow;
    vec3 col = vec3(0.27, 0.235, 0.21) * (1.0 - 0.9 * shadow);
    float a = max(pool * uPool, shadow);
    // dither, so the gradient has no bands to crawl when the camera moves
    a += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
    gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
  }
`;

const FLOOR_VERT = /* glsl */ `
  varying vec3 vW;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

function footprint(vehicle: VehicleId): [number, number] {
  const model = VEHICLES[vehicle].model;
  const length = (model && MODEL_SPECS[model]?.targetLength) || 4.6;
  return [vehicle === "van" ? 1.0 : 0.92, length / 2 - 0.15];
}

function ShowroomFloor({ mode, vehicle }: { mode: StageMode; vehicle: VehicleId }) {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const mesh = useRef<THREE.Mesh>(null);
  const uniforms = useMemo(() => {
    const [w, l] = footprint(vehicle);
    return { uPool: { value: 0 }, uShadow: { value: 0 }, uCar: { value: new THREE.Vector2(w, l) } };
    // only the initial footprint; changes ease in useFrame
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useFrame((_, dt) => {
    const m = mat.current;
    if (!m) return;
    const k = 1 - Math.exp(-dt * 3);
    const pool = mode === "studio" ? 1 : 0;
    const shadow = mode === "studio" ? 0.6 : mode === "night" ? 0.8 : 0;
    m.uniforms.uPool.value += (pool - m.uniforms.uPool.value) * k;
    m.uniforms.uShadow.value += (shadow - m.uniforms.uShadow.value) * k;
    const [w, l] = footprint(vehicle);
    const car = m.uniforms.uCar.value as THREE.Vector2;
    car.x += (w - car.x) * k;
    car.y += (l - car.y) * k;
    if (mesh.current) mesh.current.visible = m.uniforms.uPool.value > 0.002 || m.uniforms.uShadow.value > 0.002;
  });
  return (
    <mesh ref={mesh} rotation-x={-Math.PI / 2} position={[0, -0.002, 0]} renderOrder={-1}>
      <planeGeometry args={[16, 12]} />
      <shaderMaterial ref={mat} uniforms={uniforms} vertexShader={FLOOR_VERT} fragmentShader={FLOOR_FRAG} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

/** How far down the road the car starts, and how long it takes to pull up. */
const ARRIVE_FROM = 7;
const ARRIVE_SECONDS = 1.8;

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Carries the car: it drives in from the horizon once loaded (instead of popping in),
 * then idles with a slow, gentle sway while the sunset is on.
 */
function Cruise({
  active,
  ready,
  carZRef,
  onShown,
  children,
}: {
  active: boolean;
  ready: boolean;
  carZRef: RefObject<number>;
  /** called once the car has rendered a few frames and the stage can fade in */
  onShown: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<THREE.Group>(null);
  const k = useRef(active ? 1 : 0);
  const arrive = useRef(prefersReducedMotion() ? 1 : 0);
  const framesReady = useRef(0);
  useFrame(({ clock }, dt) => {
    k.current += ((active ? 1 : 0) - k.current) * (1 - Math.exp(-dt * 3));
    if (ready) {
      // let the first frames (shader compile) pass before the clock starts, so the drive-in doesn't stutter
      framesReady.current += 1;
      if (framesReady.current === 4) onShown();
      if (framesReady.current > 3) arrive.current = Math.min(1, arrive.current + Math.min(dt, 1 / 30) / ARRIVE_SECONDS);
    }
    const e = 1 - Math.pow(1 - arrive.current, 3);
    const z = -ARRIVE_FROM * (1 - e);
    carZRef.current = z;
    const t = clock.elapsedTime;
    if (!ref.current) return;
    ref.current.visible = ready;
    ref.current.position.z = z;
    // a slow, gentle sway: a fast rumble made thin bright edges (the bumper lip) shimmer
    ref.current.position.y = k.current * 0.004 * Math.sin(t * 1.7);
    ref.current.rotation.z = k.current * 0.002 * Math.sin(t * 1.1);
  });
  return <group ref={ref}>{children}</group>;
}

/** Fires once, when the suspended subtree it sits in has finished loading. */
function OnMount({ fn }: { fn?: () => void }) {
  useEffect(() => fn?.(), [fn]);
  return null;
}

/** Procedural studio softboxes — no HDR download, works offline on stage. */
function StudioEnvironment({ mode }: { mode: StageMode }) {
  if (mode === "sunset")
    return (
      <Environment resolution={256} frames={1}>
        <color attach="background" args={[SUNSET_ENV.background]} />
        {/* the horizon band behind the car, a hot sun in the middle, a dim warm sky */}
        <Lightformer form="rect" color={SUNSET_ENV.horizon} intensity={3} position={[0, 0.6, -9]} scale={[30, 2.2, 1]} />
        <Lightformer form="rect" color={SUNSET_ENV.sun} intensity={7} position={[0, 0.8, -8.5]} scale={[5, 1.2, 1]} />
        <Lightformer form="rect" color={SUNSET_ENV.sky} intensity={0.8} position={[0, 7, -2]} rotation-x={Math.PI / 2} scale={[20, 12, 1]} />
        <Lightformer form="rect" color={SUNSET_ENV.horizon} intensity={0.6} position={[0, 0.5, 9]} rotation-y={Math.PI} scale={[20, 1, 1]} />
      </Environment>
    );
  const k = mode === "night" ? 0.18 : 1;
  return (
    <Environment resolution={256} frames={1}>
      <color attach="background" args={[mode === "night" ? "#050403" : "#1c1714"]} />
      <Lightformer form="rect" intensity={3 * k} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[10, 4, 1]} />
      <Lightformer form="rect" intensity={2 * k} position={[-6, 2, 2]} rotation-y={Math.PI / 2} scale={[8, 2, 1]} />
      <Lightformer form="rect" intensity={2 * k} position={[6, 2, -2]} rotation-y={-Math.PI / 2} scale={[8, 2, 1]} />
      <Lightformer form="ring" color={mode === "night" ? "#ff5f00" : "#ffffff"} intensity={mode === "night" ? 4 : 1.5} position={[0, 2, 7]} scale={3} />
    </Environment>
  );
}

function frameDistance(vehicle: VehicleId, size: { width: number; height: number }, front: boolean) {
  // portrait screens need the camera further back to fit the car's length
  const aspectFix = THREE.MathUtils.clamp(0.95 / (size.width / size.height), 1, 1.45);
  // the sunset wants room around the car, like a wide establishing shot
  return FRAMING[vehicle].dist * aspectFix * (front ? 1.35 : 1);
}

/** Front view for the sunset: low, nearly level, looking the car in the eyes. */
const FRONT_POLAR = 1.52;
const ORBIT_MAX_POLAR = 1.42;

function Rig({
  vehicle,
  focusY,
  stage,
  autoRotate,
  front,
  hold,
  carZRef,
}: {
  vehicle: VehicleId;
  focusY: number;
  stage: number;
  autoRotate: boolean;
  front: boolean;
  /** keep the opening side angle until the car is there to swing round to */
  hold: boolean;
  /** where the car is along the road while it drives in */
  carZRef: RefObject<number>;
}) {
  const controls = useRef<OrbitControlsImpl>(null);
  const { camera, size, pointer } = useThree();
  // start at the final framing, so the first frames don't crop the car while the camera pulls back
  const vis = useRef(stage);
  const dist = useRef(frameDistance(vehicle, { width: size.width, height: size.height * stage }, front));
  const target = useRef(new THREE.Vector3(0, FRAMING[vehicle].y, 0));
  const maxPolar = useRef(front ? FRONT_POLAR : ORBIT_MAX_POLAR);
  const placed = useRef(false);

  useFrame((state, dt) => {
    const f = FRAMING[vehicle];
    const s = 1 - Math.exp(-dt * 3);
    // the visible stage eases like the sheet does
    vis.current += (stage - vis.current) * (1 - Math.exp(-dt * 7));
    const visH = Math.max(1, size.height * vis.current);
    dist.current += (frameDistance(vehicle, { width: size.width, height: visH }, front) - dist.current) * s;
    target.current.y += (f.y - target.current.y) * s;
    const c = controls.current;
    if (!c) return;
    c.target.copy(target.current);
    // ease the polar limit so leaving the low front view doesn't snap the camera
    maxPolar.current += ((front ? FRONT_POLAR + 0.02 : ORBIT_MAX_POLAR) - maxPolar.current) * s;
    c.maxPolarAngle = maxPolar.current;
    c.enabled = !front;
    if (!placed.current) {
      // open on a three-quarter view from the side; in the sunset it swings round to the front as the car pulls up
      camera.position.copy(c.target).add(new THREE.Vector3().setFromSphericalCoords(dist.current, front ? 1.44 : 1.3, 0.6));
      placed.current = true;
    }
    let dir = camera.position.clone().sub(c.target).normalize();
    if (front && !hold) {
      // swing slowly round from the side to face the car, with a touch of parallax from the pointer
      const want = new THREE.Vector3().setFromSphericalCoords(1, FRONT_POLAR - pointer.y * 0.03, pointer.x * 0.12);
      dir = dir.lerp(want, 1 - Math.exp(-Math.min(dt, 1 / 30) * 1.4)).normalize();
    }
    camera.position.copy(c.target).addScaledVector(dir, dist.current);
    // disabled controls stop aiming the camera, so aim it ourselves:
    // follow the car down the road while it drives in, then settle on the framing target
    if (front) camera.lookAt(c.target.x, c.target.y, c.target.z + carZRef.current);
    // Frame the car in the visible stage above the sheet without resizing the canvas:
    // widen the lens so the stage keeps the look of a BASE_FOV shot, then slide the image up into it.
    const pov = state.camera as THREE.PerspectiveCamera;
    pov.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(BASE_FOV / 2)) * (size.height / visH)));
    const axisY = visH / 2 - (0.5 - focusY) * visH * 0.9;
    pov.setViewOffset(size.width, size.height, 0, size.height / 2 - axisY, size.width, size.height);
  });

  return (
    <OrbitControls
      ref={controls}
      enablePan={false}
      enableZoom={false}
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.6}
      minPolarAngle={1.2}
      maxPolarAngle={1.42}
      autoRotate={autoRotate}
      autoRotateSpeed={0.6}
    />
  );
}

/* ------------------------------------------------------------------ */

function SwapCar({
  vehicle,
  paint,
  mode,
  unlocked,
  onCarClick,
  onReady,
}: {
  vehicle: VehicleId;
  paint: string;
  mode: StageMode;
  unlocked: boolean;
  onCarClick: (id: VehicleId) => void;
  onReady?: () => void;
}) {
  // Two slots: the outgoing car drives off left, the new one rolls in from the right.
  const [shown, setShown] = useState(vehicle);
  const [leaving, setLeaving] = useState<VehicleId | null>(null);
  const inRef = useRef<THREE.Group>(null);
  const outRef = useRef<THREE.Group>(null);
  const t = useRef(1);

  useEffect(() => {
    if (vehicle === shown) return;
    setLeaving(shown);
    setShown(vehicle);
    t.current = 0;
  }, [vehicle, shown]);

  useFrame((_, dt) => {
    t.current = Math.min(1, t.current + dt * 1.6);
    const e = 1 - Math.pow(1 - t.current, 3);
    if (inRef.current) inRef.current.position.x = (1 - e) * 9;
    if (outRef.current) outRef.current.position.x = -e * 11;
    if (t.current >= 1 && leaving) setLeaving(null);
  });

  return (
    <>
      <group ref={inRef} key={`in-${shown}`}>
        <Suspense fallback={null}>
          <Vehicle id={shown} paint={paint} mode={mode} unlocked={unlocked} onClick={() => onCarClick(shown)} />
          <OnMount fn={onReady} />
        </Suspense>
      </group>
      {leaving && (
        <group ref={outRef} key={`out-${leaving}`}>
          <Suspense fallback={null}>
            <Vehicle id={leaving} paint={paint} mode={mode} unlocked={false} />
          </Suspense>
        </group>
      )}
    </>
  );
}

function Vehicle({
  id,
  paint,
  mode,
  unlocked,
  onClick,
}: {
  id: VehicleId;
  paint: string;
  mode: StageMode;
  unlocked: boolean;
  onClick?: () => void;
}) {
  const url = VEHICLES[id].model;
  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 5) return;
    onClick?.();
  };
  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    if (!onClick) return;
    e.stopPropagation();
    document.body.style.cursor = "pointer";
  };
  const handlePointerOut = () => {
    document.body.style.cursor = "";
  };

  return (
    <group onClick={handleClick} onPointerOver={handlePointerOver} onPointerOut={handlePointerOut}>
      {url ? <GltfCar url={url} paint={paint} mode={mode} unlocked={unlocked} /> : <PlaceholderVan paint={paint} />}
    </group>
  );
}

function useRoleMaterials(paint: string) {
  return useMemo(() => {
    const m = {
      paint: new THREE.MeshPhysicalMaterial({ color: paint, metalness: 0.6, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.04 }),
      glass: new THREE.MeshPhysicalMaterial({ color: "#0b0e12", metalness: 0, roughness: 0.04, transparent: true, opacity: 0.62, clearcoat: 1 }),
      chrome: new THREE.MeshStandardMaterial({ color: "#d9dadc", metalness: 1, roughness: 0.16 }),
      tyre: new THREE.MeshStandardMaterial({ color: "#111111", metalness: 0, roughness: 0.9 }),
      trim: new THREE.MeshStandardMaterial({ color: "#0d0d0e", metalness: 0.1, roughness: 0.5 }),
      interior: new THREE.MeshStandardMaterial({ color: "#1b1b1d", metalness: 0, roughness: 0.8 }),
      light_red: new THREE.MeshStandardMaterial({ color: "#7a0a06", emissive: "#ff2a12", emissiveIntensity: 0.4, roughness: 0.2 }),
      light_amber: new THREE.MeshStandardMaterial({ color: "#c46200", emissive: "#ff8a00", emissiveIntensity: 0.2, roughness: 0.2 }),
      light_white: new THREE.MeshStandardMaterial({ color: "#e9eef5", emissive: "#ffffff", emissiveIntensity: 0.15, roughness: 0.1 }),
    };
    return m;
  }, [paint]);
}

function GltfCar({ url, paint, mode, unlocked }: { url: string; paint: string; mode: StageMode; unlocked: boolean }) {
  const { scene } = useGLTF(url, false, true);
  const mats = useRoleMaterials(paint);
  const spec = MODEL_SPECS[url];

  const car = useMemo(() => {
    const root = scene.clone(true);
    const exclude = spec?.exclude ? new Set(spec.exclude) : null;
    root.traverse((o) => {
      if (exclude?.has(o.name)) {
        o.visible = false;
        return;
      }
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const swap = (mat: THREE.Material) => {
        if ((mat as THREE.MeshStandardMaterial).map) return mat;
        const role = mat.name.split(".")[0] as keyof typeof mats;
        return mats[role] ?? mat;
      };
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
    });

    if (spec) {
      root.updateMatrixWorld(true);
      const box = new THREE.Box3();
      root.traverse((o) => {
        if (!o.visible) return;
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) box.expandByObject(mesh);
      });
      const size = new THREE.Vector3();
      box.getSize(size);
      const len = Math.max(size.x, size.z);
      const k = len > 0 ? spec.targetLength / len : 1;
      root.scale.multiplyScalar(k);
      root.updateMatrixWorld(true);
      box.makeEmpty();
      root.traverse((o) => {
        if (!o.visible) return;
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) box.expandByObject(mesh);
      });
      const center = new THREE.Vector3();
      box.getCenter(center);
      root.position.set(-center.x, -box.min.y, -center.z);
    }

    return root;
  }, [scene, mats, spec]);

  // Lights come alive at night; a double flash on unlock.
  useFrame(({ clock }) => {
    const night = mode === "night";
    const flash = unlocked ? Math.max(0, Math.sin(clock.elapsedTime * 9)) * (clock.elapsedTime % 2 < 0.8 ? 1 : 0) : 0;
    mats.light_white.emissiveIntensity = night ? 1.6 + flash * 2 : 0.15;
    mats.light_red.emissiveIntensity = night ? 1.4 : 0.4;
    mats.light_amber.emissiveIntensity = night ? 0.3 + flash * 3 : 0.2;
  });

  return <primitive object={car} />;
}

/** Stand-in until a real van GLB lands in /public/models/van.glb. */
function PlaceholderVan({ paint }: { paint: string }) {
  const mats = useRoleMaterials(paint);
  return (
    <group>
      <RoundedBox args={[2.0, 2.15, 4.2]} radius={0.18} smoothness={4} position={[0, 1.42, -0.55]} material={mats.paint} />
      <RoundedBox args={[2.0, 1.45, 1.4]} radius={0.3} smoothness={4} position={[0, 1.07, 2.05]} material={mats.paint} />
      <RoundedBox args={[1.9, 0.62, 0.5]} radius={0.12} smoothness={4} position={[0, 1.45, 2.5]} rotation-x={-0.5} material={mats.glass} />
      <RoundedBox args={[2.04, 0.5, 0.9]} radius={0.08} smoothness={4} position={[0, 1.55, 1.75]} material={mats.glass} />
      <mesh position={[0, 0.42, 2.79]} material={mats.trim}>
        <boxGeometry args={[1.9, 0.35, 0.08]} />
      </mesh>
      {[
        [-0.95, 1.85],
        [0.95, 1.85],
        [-0.95, -1.75],
        [0.95, -1.75],
      ].map(([x, z]) => (
        <group key={`${x}${z}`} position={[x, 0.38, z]} rotation-z={Math.PI / 2}>
          <mesh material={mats.tyre}>
            <cylinderGeometry args={[0.38, 0.38, 0.26, 32]} />
          </mesh>
          <mesh material={mats.chrome} position={[0, x > 0 ? 0.135 : -0.135, 0]}>
            <cylinderGeometry args={[0.22, 0.22, 0.02, 24]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

for (const v of Object.values(VEHICLES)) if (v.model && !MODEL_SPECS[v.model]) useGLTF.preload(v.model, false, true);
