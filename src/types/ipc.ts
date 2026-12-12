export type BoostMode = "light" | "balanced" | "high";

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
  cpuFrequencyMhz: number;
  logicalCpuCount: number;
  totalMemoryBytes: number;
  usedMemoryBytes: number;
  availableMemoryBytes: number;
  operatingSystem: string;
  operatingSystemVersion: string;
  uptimeSeconds: number;
  processCount: number;
  isElevated: boolean;
  disks: DiskSnapshot[];
}

export interface BoostResult {
  mode: BoostMode;
  appliedActions: string[];
  warnings: string[];
  freedRamMb: number;
}

export interface CleanResult {
  freedMb: number;
  itemsCleaned: number;
  message: string;
}

export interface GameEntry {
  id: string;
  name: string;
  exePath: string;
  boostMode: BoostMode;
  lastPlayed?: string;
}
