import type { VehicleId } from "@/lib/fleet";

/** Engine sound per vehicle, served from /public/car-sounds. */
export const VEHICLE_SOUNDS: Record<VehicleId, string> = {
  cabrio: "/car-sounds/porshe%20sound.wav",
  formula: "/car-sounds/formula1.wav",
  van: "/car-sounds/van_engine.wav",
  minivan: "/car-sounds/van_engine.wav",
  coupe: "/car-sounds/car_sound.wav",
};
