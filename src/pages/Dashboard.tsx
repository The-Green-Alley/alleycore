import { useEffect, useState } from "react";
import { applyFpsBoost, getSystemSnapshot } from "../lib/ipc";
import type { BoostMode, BoostResult, SystemSnapshot } from "../types/ipc";

function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, exp);
  return `${value.toFixed(exp >= 2 ? 1 : 0)} ${units[exp]}`;
}

function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m ${seconds % 60}s`;
}

export function Dashboard() {
  const [snapshot, setSnapshot] = useState<SystemSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [boostLoading, setBoostLoading] = useState<BoostMode | null>(null);
  const [boostResult, setBoostResult] = useState<BoostResult | null>(null);

  const handleBoost = async (mode: BoostMode) => {
    setBoostLoading(mode);
    try {
      const result = await applyFpsBoost(mode);
      setBoostResult(result);
    } catch (err) {
      const message =
        typeof err === "object" && err !== null && "message" in err
          ? String((err as { message: unknown }).message)
          : String(err);
      setError(message);
    } finally {
      setBoostLoading(null);
    }
  };

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const data = await getSystemSnapshot();
        if (active) {
          setSnapshot(data);
          setError(null);
        }
      } catch (err) {
        if (active) {
          const message =
            typeof err === "object" && err !== null && "message" in err
              ? String((err as { message: unknown }).message)
              : String(err);
          setError(message);
        }
      }
    };

    void load();
    const timer = window.setInterval(() => {
      void load();
    }, 2000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const memoryPercent =
    snapshot && snapshot.totalMemoryBytes > 0
      ? (snapshot.usedMemoryBytes / snapshot.totalMemoryBytes) * 100
      : 0;

  return (
    <>
      <header className="page-header">
        <div>
          <h1 className="page-title">System Dashboard</h1>
          <p className="page-subtitle">
            Real-time hardware telemetry from sysinfo via Tauri IPC
          </p>
        </div>
        <span className="status-badge">Live · 2s</span>
      </header>

      {error && <div className="error-banner">IPC Error: {error}</div>}

      {!snapshot && !error && (
        <div className="card">
          <div className="card-meta">Reading system telemetry...</div>
        </div>
      )}

      {snapshot && (
        <>
          <section className="grid-cards">
            <div className="card">
              <span className="card-label">CPU Usage</span>
              <span className="card-value">{snapshot.cpuUsagePercent.toFixed(1)}%</span>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${Math.min(100, Math.max(0, snapshot.cpuUsagePercent))}%` }}
                />
              </div>
              <span className="card-meta">
                {snapshot.cpuName} ({snapshot.logicalCpuCount} logical cores)
              </span>
            </div>

            <div className="card">
              <span className="card-label">Memory</span>
              <span className="card-value">{memoryPercent.toFixed(1)}%</span>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${Math.min(100, Math.max(0, memoryPercent))}%` }}
                />
              </div>
              <span className="card-meta">
                {formatBytes(snapshot.usedMemoryBytes)} / {formatBytes(snapshot.totalMemoryBytes)}{" "}
                ({formatBytes(snapshot.availableMemoryBytes)} available)
              </span>
            </div>

            <div className="card">
              <span className="card-label">System &amp; Uptime</span>
              <span className="card-value">{formatUptime(snapshot.uptimeSeconds)}</span>
              <span className="card-meta">
                {snapshot.operatingSystem} {snapshot.operatingSystemVersion}
              </span>
            </div>
          </section>

          <section className="card">
            <span className="card-label">FPS Boost</span>
            <p className="card-meta">
              Tối ưu hiệu năng hệ thống Windows theo 3 mức độ:
            </p>
            <div className="boost-actions">
              <button
                type="button"
                className="boost-btn"
                disabled={boostLoading !== null}
                onClick={() => void handleBoost("light")}
              >
                {boostLoading === "light" ? "Đang áp dụng..." : "Nhẹ"}
              </button>
              <button
                type="button"
                className="boost-btn"
                disabled={boostLoading !== null}
                onClick={() => void handleBoost("balanced")}
              >
                {boostLoading === "balanced" ? "Đang áp dụng..." : "Cân bằng"}
              </button>
              <button
                type="button"
                className="boost-btn boost-btn-high"
                disabled={boostLoading !== null}
                onClick={() => void handleBoost("high")}
              >
                {boostLoading === "high" ? "Đang áp dụng..." : "Cao"}
              </button>
            </div>
            {boostResult && (
              <div className="boost-result">
                {boostResult.appliedActions.map((action) => (
                  <div key={action} className="boost-ok">
                    ✓ {action}
                  </div>
                ))}
                {boostResult.warnings.map((warning) => (
                  <div key={warning} className="boost-warn">
                    ! {warning}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card">
            <span className="card-label">Storage</span>
            <div className="disk-list">
              {snapshot.disks.map((disk) => {
                const usedBytes = Math.max(0, disk.totalBytes - disk.availableBytes);
                const usedPercent = disk.totalBytes > 0 ? (usedBytes / disk.totalBytes) * 100 : 0;
                return (
                  <div key={disk.mountPoint} className="disk-row">
                    <div className="disk-row-top">
                      <strong>{disk.mountPoint}</strong>
                      <span>
                        {formatBytes(usedBytes)} / {formatBytes(disk.totalBytes)} (
                        {formatBytes(disk.availableBytes)} free)
                      </span>
                    </div>
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{ width: `${Math.min(100, Math.max(0, usedPercent))}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </>
  );
}
