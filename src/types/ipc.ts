export interface StatusRequest {
  apiVersion: number;
  clientName: string;
}

export interface AppStatus {
  apiVersion: number;
  appName: string;
  appVersion: string;
  developer: string;
  tagline: string;
}

export interface DiskSnapshot {
  mountPoint: string;
  totalBytes: number;
  availableBytes: number;
}

export interface SystemSnapshot {
  cpuName: string;
  cpuUsagePercent: number;
  logicalCpuCount: number;
  totalMemoryBytes: number;
  usedMemoryBytes: number;
  availableMemoryBytes: number;
  operatingSystem: string;
  operatingSystemVersion: string;
  uptimeSeconds: number;
  disks: DiskSnapshot[];
}

export interface IpcError {
  code: string;
  message: string;
}

export type BoostMode = "light" | "balanced" | "high";

export interface BoostResult {
  mode: BoostMode;
  appliedActions: string[];
  warnings: string[];
}
