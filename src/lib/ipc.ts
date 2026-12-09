import { invoke } from "@tauri-apps/api/core";
import type { AppStatus, BoostMode, BoostResult, SystemSnapshot } from "../types/ipc";

const API_VERSION = 1;
const CLIENT_NAME = "alleycore-ui";

export async function getAppStatus(): Promise<AppStatus> {
  return invoke<AppStatus>("get_app_status", {
    request: {
      apiVersion: API_VERSION,
      clientName: CLIENT_NAME,
    },
  });
}

export async function getSystemSnapshot(): Promise<SystemSnapshot> {
  return invoke<SystemSnapshot>("get_system_snapshot");
}

export async function applyFpsBoost(mode: BoostMode): Promise<BoostResult> {
  return invoke<BoostResult>("apply_fps_boost", { mode });
}
