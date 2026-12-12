import { invoke } from "@tauri-apps/api/core";
import type {
  AppStatus,
  BoostMode,
  BoostResult,
  CleanResult,
  SystemSnapshot,
} from "../types/ipc";

const API_VERSION = 1;
const CLIENT_NAME = "alleycore-ui";

export function getAppStatus(): Promise<AppStatus> {
  return invoke<AppStatus>("get_app_status", {
    request: {
      apiVersion: API_VERSION,
      clientName: CLIENT_NAME,
    },
  });
}

export function getSystemSnapshot(): Promise<SystemSnapshot> {
  return invoke<SystemSnapshot>("get_system_snapshot");
}

export function applyFpsBoost(mode: BoostMode): Promise<BoostResult> {
  return invoke<BoostResult>("apply_fps_boost", { mode });
}

export function cleanRam(): Promise<CleanResult> {
  return invoke<CleanResult>("clean_ram");
}

export function cleanTemp(): Promise<CleanResult> {
  return invoke<CleanResult>("clean_temp");
}

export function relaunchAsAdmin(): Promise<void> {
  return invoke<void>("relaunch_as_admin");
}

export function launchGame(
  exePath: string,
  boostMode?: BoostMode,
): Promise<BoostResult | null> {
  return invoke<BoostResult | null>("launch_game", {
    exePath,
    boostMode: boostMode ?? null,
  });
}
