"use client";

import { createContext, useContext } from "react";
import type { CoverId, Duration, ExtraId, VehicleId } from "@/lib/fleet";
import type { FriendPick } from "@/lib/network";

export interface PickedOption {
  tag: string;
  vehicle: VehicleId;
  cover: CoverId;
  extras: ExtraId[];
  why: string;
  risks: { risk: string; covered: boolean }[];
}

export interface FlowCtx {
  duration: Duration;
  /** Lukas taps an "understood" chip to correct it */
  correct: (label: string, value: string) => void;
  pick: (option: PickedOption) => void;
  /** Open this option in the step-by-step flow, everything preselected */
  adjust: (option: PickedOption) => void;
  focus: number;
  setFocus: (i: number) => void;
  /** The one option a friend took on this kind of trip, if any (see lib/network.ts) */
  friendPick: { index: number; pick: FriendPick } | null;
}

export const FlowContext = createContext<FlowCtx | null>(null);

export function useFlow() {
  const ctx = useContext(FlowContext);
  if (!ctx) throw new Error("useFlow outside FlowContext");
  return ctx;
}
