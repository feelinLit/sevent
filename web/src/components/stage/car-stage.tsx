"use client";

import { ContactShadows, Environment, Lightformer, OrbitControls, RoundedBox, useGLTF } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { VEHICLES, type VehicleId } from "@/lib/fleet";

export type StageMode = "studio" | "night";

export interface CarStageProps {
  vehicle: VehicleId;
  paint?: string;
  mode?: StageMode;
  autoRotate?: boolean;
  /** 0–1: how far down the car sits in the canvas (the sheet covers the bottom) */
  focusY?: number;
  unlocked?: boolean;
}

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
  studio: new THREE.Color("#e6e6e2"),
  night: new THREE.Color("#121417"),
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
  unlocked = false,
}: CarStageProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);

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
    <Canvas
      dpr={[1, 2]}
      shadows={false}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, outputColorSpace: THREE.SRGBColorSpace }}
      camera={{ fov: 28, near: 0.1, far: 100, position: [6, 2.2, 6] }}
      style={{ touchAction: "pan-y" }}
      aria-label={`3D view of the ${VEHICLES[vehicle].name}. Drag to turn it, click to hear it.`}
      role="img"
      onCreated={(state) => {
        if (process.env.NODE_ENV === "development") (window as unknown as { __r3f: unknown }).__r3f = state;
      }}
    >
      <SceneBackground mode={mode} />
      <Rig vehicle={vehicle} focusY={focusY} autoRotate={autoRotate} />
      <ambientLight intensity={mode === "night" ? 0.08 : 0.35} />
      <directionalLight position={[4, 8, 5]} intensity={mode === "night" ? 0.15 : 1.4} />
      {mode === "night" && <pointLight position={[-3, 1.2, -2]} color="#ff5f00" intensity={unlocked ? 30 : 12} distance={12} />}
      <Suspense fallback={null}>
        <StudioEnvironment mode={mode} />
      </Suspense>
      <SwapCar vehicle={vehicle} paint={paint} mode={mode} unlocked={unlocked} onCarClick={playVehicleSound} />
      <ContactShadows position={[0, 0.001, 0]} opacity={mode === "night" ? 0.7 : 0.45} scale={14} blur={2.6} far={3} resolution={512} color="#000000" />
    </Canvas>
  );
}

function SceneBackground({ mode }: { mode: StageMode }) {
  const bgRef = useRef<THREE.Color>(null);
  useFrame((_, dt) => {
    bgRef.current?.lerp(COLORS[mode], 1 - Math.exp(-dt * 2.5));
  });
  return <color ref={bgRef} attach="background" args={["#e6e6e2"]} />;
}

/** Procedural studio softboxes — no HDR download, works offline on stage. */
function StudioEnvironment({ mode }: { mode: StageMode }) {
  const k = mode === "night" ? 0.18 : 1;
  return (
    <Environment resolution={256} frames={1}>
      <color attach="background" args={[mode === "night" ? "#050607" : "#d8d8d4"]} />
      <Lightformer form="rect" intensity={3 * k} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[10, 4, 1]} />
      <Lightformer form="rect" intensity={2 * k} position={[-6, 2, 2]} rotation-y={Math.PI / 2} scale={[8, 2, 1]} />
      <Lightformer form="rect" intensity={2 * k} position={[6, 2, -2]} rotation-y={-Math.PI / 2} scale={[8, 2, 1]} />
      <Lightformer form="ring" color={mode === "night" ? "#ff5f00" : "#ffffff"} intensity={mode === "night" ? 4 : 1.5} position={[0, 2, 7]} scale={3} />
    </Environment>
  );
}

function Rig({ vehicle, focusY, autoRotate }: { vehicle: VehicleId; focusY: number; autoRotate: boolean }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const { camera, size } = useThree();
  const dist = useRef(FRAMING[vehicle].dist);
  const target = useRef(new THREE.Vector3(0, FRAMING[vehicle].y, 0));

  useFrame((_, dt) => {
    const f = FRAMING[vehicle];
    const s = 1 - Math.exp(-dt * 3);
    // portrait screens need the camera further back to fit the car's length
    const aspectFix = THREE.MathUtils.clamp(0.95 / (size.width / size.height), 1, 1.45);
    dist.current += (f.dist * aspectFix - dist.current) * s;
    target.current.y += (f.y - target.current.y) * s;
    const c = controls.current;
    if (!c) return;
    c.target.copy(target.current);
    const dir = camera.position.clone().sub(c.target).normalize();
    camera.position.copy(c.target).addScaledVector(dir, dist.current);
    // push the car up into the visible part above the sheet
    const pov = camera as THREE.PerspectiveCamera;
    const shift = (0.5 - focusY) * size.height * 0.9;
    pov.setViewOffset(size.width, size.height, 0, shift, size.width, size.height);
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
}: {
  vehicle: VehicleId;
  paint: string;
  mode: StageMode;
  unlocked: boolean;
  onCarClick: (id: VehicleId) => void;
}) {
  // Two slots: the outgoing car drives off left, the new one rolls in from the right.
  const [shown, setShown] = useState(vehicle);
  const [leaving, setLeaving] = useState<VehicleId | null>(null);
  const inRef = useRef<THREE.Group>(null);
  const outRef = useRef<THREE.Group>(null);
  const t = useRef(1);

  if (vehicle !== shown) {
    setLeaving(shown);
    setShown(vehicle);
  }

  useEffect(() => {
    if (leaving) t.current = 0;
  }, [leaving, shown]);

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
  const mats = useMemo(
    () => ({
      paint: new THREE.MeshPhysicalMaterial({ color: paint, metalness: 0.6, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.04 }),
      glass: new THREE.MeshPhysicalMaterial({ color: "#0b0e12", metalness: 0, roughness: 0.04, transparent: true, opacity: 0.62, clearcoat: 1 }),
      chrome: new THREE.MeshStandardMaterial({ color: "#d9dadc", metalness: 1, roughness: 0.16 }),
      tyre: new THREE.MeshStandardMaterial({ color: "#111111", metalness: 0, roughness: 0.9 }),
      trim: new THREE.MeshStandardMaterial({ color: "#0d0d0e", metalness: 0.1, roughness: 0.5 }),
      interior: new THREE.MeshStandardMaterial({ color: "#1b1b1d", metalness: 0, roughness: 0.8 }),
      light_red: new THREE.MeshStandardMaterial({ color: "#7a0a06", emissive: "#ff2a12", emissiveIntensity: 0.4, roughness: 0.2 }),
      light_amber: new THREE.MeshStandardMaterial({ color: "#c46200", emissive: "#ff8a00", emissiveIntensity: 0.2, roughness: 0.2 }),
      light_white: new THREE.MeshStandardMaterial({ color: "#e9eef5", emissive: "#ffffff", emissiveIntensity: 0.15, roughness: 0.1 }),
    }),
    [paint],
  );

  useEffect(() => {
    return () => {
      for (const mat of Object.values(mats)) mat.dispose();
    };
  }, [mats]);

  return mats;
}

function GltfCar({ url, paint, mode, unlocked }: { url: string; paint: string; mode: StageMode; unlocked: boolean }) {
  const { scene } = useGLTF(url, false, true);
  const mats = useRoleMaterials(paint);
  const matsRef = useRef(mats);
  const spec = MODEL_SPECS[url];

  useEffect(() => {
    matsRef.current = mats;
  }, [mats]);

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
    const m = matsRef.current;
    m.light_white.emissiveIntensity = night ? 1.6 + flash * 2 : 0.15;
    m.light_red.emissiveIntensity = night ? 1.4 : 0.4;
    m.light_amber.emissiveIntensity = night ? 0.3 + flash * 3 : 0.2;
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

// Heavy GLB models (up to 64 MB) are loaded lazily on demand rather than preloaded.
