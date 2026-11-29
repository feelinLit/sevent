import type { VehicleId } from "@/lib/fleet";

export const VEHICLE_SOUNDS: Record<VehicleId, string> = {
  cabrio: "/car-sounds/porshe%20sound.wav",
  formula: "/car-sounds/formula1.wav",
  van: "/car-sounds/van_engine.wav",
  minivan: "/car-sounds/van_engine.wav",
  coupe: "/car-sounds/car_sound.wav",
};

let currentAudio: HTMLAudioElement | null = null;

/** Stop any currently playing vehicle sound. */
export function stopVehicleSound() {
  if (!currentAudio) return;
  currentAudio.pause();
  currentAudio.currentTime = 0;
  currentAudio = null;
}

/** Play the engine/exhaust sound for a vehicle, stopping any active sound first. */
export function playVehicleSound(id: VehicleId) {
  if (typeof Audio === "undefined") return;
  stopVehicleSound();
  const audio = new Audio(VEHICLE_SOUNDS[id]);
  currentAudio = audio;
  audio.play().catch(() => {});
}
