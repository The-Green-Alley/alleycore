import { useState } from "react";
import { applyFpsBoost, cleanRam, cleanTemp, launchGame } from "../lib/ipc";
import type {
  BoostMode,
  BoostResult,
  GameEntry,
  SystemSnapshot,
} from "../types/ipc";

interface DashboardProps {
  snapshot: SystemSnapshot | null;
  cpuHistory: number[];
  games: GameEntry[];
  activeMode: BoostMode;
  onModeChange: (mode: BoostMode) => void;
  onLogAction: (msg: string, type?: "ok" | "warn" | "err") => void;
  onOpenGames: () => void;
}

const MODE_OPTIONS: {
  id: BoostMode;
  title: string;
  desc: string;
  powerLabel: string;
}[] = [
  {
    id: "light",
    title: "Nhẹ",
    desc: "Cân bằng & Tiết kiệm",
    powerLabel: "Cân bằng (Eco)",
  },
  {
    id: "balanced",
    title: "Cân bằng",
    desc: "Hiệu năng ổn định",
    powerLabel: "Hiệu năng cao",
  },
  {
    id: "high",
    title: "Cao",
    desc: "Hiệu năng tối đa",
    powerLabel: "Tối đa (Ultimate)",
  },
];

function formatBytes(bytes: number): string {
  const gb = bytes / (1024 * 1024 * 1024);
  return `${gb.toFixed(1)} GB`;
}

function buildSparklinePoints(values: number[], width = 140, height = 36): string {
  if (values.length === 0) return `0,${height} ${width},${height}`;
  if (values.length === 1) return `0,${height - (values[0] / 100) * height} ${width},${height - (values[0] / 100) * height}`;
  return values
    .map((val, idx) => {
      const x = (idx / (values.length - 1)) * width;
      const clamped = Math.max(0, Math.min(100, val));
      const y = height - (clamped / 100) * (height - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

export function Dashboard({
  snapshot,
  cpuHistory,
  games,
  activeMode,
  onModeChange,
  onLogAction,
  onOpenGames,
}: DashboardProps) {
  const [boosting, setBoosting] = useState(false);
  const [boostResult, setBoostResult] = useState<BoostResult | null>(null);
  const [quickMessage, setQuickMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const ramPercent = snapshot && snapshot.totalMemoryBytes > 0
    ? Math.round((snapshot.usedMemoryBytes / snapshot.totalMemoryBytes) * 100)
    : 0;

  const currentModeInfo = MODE_OPTIONS.find((m) => m.id === activeMode) ?? MODE_OPTIONS[2];

  async function handleBoost(mode: BoostMode = activeMode) {
    setBoosting(true);
    setErrorMsg(null);
    setQuickMessage(null);
    onModeChange(mode);
    try {
      const res = await applyFpsBoost(mode);
      setBoostResult(res);
      res.appliedActions.forEach((a) => onLogAction(a, "ok"));
      res.warnings.forEach((w) => onLogAction(w, "warn"));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMsg(msg);
      onLogAction(msg, "err");
    } finally {
      setBoosting(false);
    }
  }

  async function handleQuickRamClean() {
    setErrorMsg(null);
    try {
      const res = await cleanRam();
      setQuickMessage(res.message);
      onLogAction(res.message, "ok");
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMsg(msg);
    }
  }

  async function handleQuickTempClean() {
    setErrorMsg(null);
    try {
      const res = await cleanTemp();
      setQuickMessage(res.message);
      onLogAction(res.message, "ok");
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMsg(msg);
    }
  }

  async function handleQuickLaunch(game: GameEntry) {
    setErrorMsg(null);
    try {
      const res = await launchGame(game.exePath, game.boostMode);
      if (res) setBoostResult(res);
      const msg = `Đã tối ưu & khởi chạy ${game.name}`;
      setQuickMessage(msg);
      onLogAction(msg, "ok");
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMsg(msg);
      onLogAction(msg, "err");
    }
  }

  return (
    <>
      <section className="hero-boost">
        <div className={`boost-ring-outer ${boosting ? "boosting" : ""}`}>
          <div className="boost-ring-inner">
            <span className="boost-status-label">
              {boosting ? "ĐANG TỐI ƯU..." : "SẴN SÀNG TĂNG TỐC"}
            </span>
            <button
              type="button"
              className="btn-boost-now"
              disabled={boosting}
              onClick={() => void handleBoost(activeMode)}
            >
              {boosting ? "ĐANG XỬ LÝ" : "TỐI ƯU NGAY"}
            </button>
            <span className="boost-sub-info">
              Chế độ: {currentModeInfo.title} · {snapshot?.processCount ?? 0} tiến trình
            </span>
          </div>
        </div>

        <div className="mode-selector" role="group" aria-label="Chọn mức độ tối ưu">
          {MODE_OPTIONS.map((mode) => (
            <button
              key={mode.id}
              type="button"
              className={`mode-card ${activeMode === mode.id ? "active" : ""}`}
              onClick={() => void handleBoost(mode.id)}
              disabled={boosting}
            >
              <div className="mode-icon">
                {mode.id === "light" ? "🌿" : mode.id === "balanced" ? "⚖️" : "⚡"}
              </div>
              <div>
                <div className="mode-title">{mode.title}</div>
                <div className="mode-desc">{mode.desc}</div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {(boostResult || quickMessage || errorMsg) && (
        <div className="feedback-bar">
          {errorMsg && <div className="feedback-err">✕ {errorMsg}</div>}
          {quickMessage && <div className="feedback-ok">✓ {quickMessage}</div>}
          {boostResult?.appliedActions.map((act) => (
            <div key={act} className="feedback-ok">
              ✓ {act}
            </div>
          ))}
          {boostResult?.warnings.map((warn) => (
            <div key={warn} className="feedback-warn">
              ! {warn}
            </div>
          ))}
        </div>
      )}

      <section className="dashboard-grid">
        {/* Card 1: Thông số hệ thống */}
        <article className="panel-card">
          <div className="panel-header">
            <span>THÔNG SỐ HỆ THỐNG</span>
            <span>{snapshot ? `${snapshot.operatingSystem} ${snapshot.operatingSystemVersion}` : "..."}</span>
          </div>
          <div className="telemetry-split">
            <div className="metric-box">
              <span className="metric-label">CPU</span>
              <span className="metric-value">
                {snapshot ? `${snapshot.cpuUsagePercent.toFixed(1)}%` : "--"}
              </span>
              <svg className="sparkline" viewBox="0 0 140 36" preserveAspectRatio="none">
                <polyline
                  fill="none"
                  stroke="#00e676"
                  strokeWidth="2"
                  points={buildSparklinePoints(cpuHistory)}
                />
              </svg>
              <span className="metric-sub" title={snapshot?.cpuName}>
                {snapshot?.cpuName ?? "Đang đọc CPU..."}
              </span>
            </div>

            <div className="metric-box">
              <span className="metric-label">RAM</span>
              <span className="metric-value">{ramPercent}%</span>
              <span className="metric-sub">
                {snapshot
                  ? `${formatBytes(snapshot.usedMemoryBytes)} / ${formatBytes(snapshot.totalMemoryBytes)}`
                  : "--"}
              </span>
              <span className="metric-sub">
                Còn trống:{" "}
                {snapshot ? formatBytes(snapshot.availableMemoryBytes) : "--"}
              </span>
            </div>
          </div>
        </article>

        {/* Card 2: Tối ưu hệ thống */}
        <article className="panel-card">
          <div className="panel-header">
            <span>TỐI ƯU HỆ THỐNG</span>
            <span>Tác vụ nhanh</span>
          </div>
          <div className="quick-opt-grid">
            <button
              type="button"
              className="opt-tile clickable"
              onClick={() => void handleQuickRamClean()}
            >
              <span className="opt-tile-title">Dọn RAM</span>
              <span className="opt-tile-status">Bấm để giải phóng</span>
            </button>

            <button
              type="button"
              className="opt-tile clickable"
              onClick={() => void handleQuickTempClean()}
            >
              <span className="opt-tile-title">Dọn tệp tạm</span>
              <span className="opt-tile-status">Xóa %TEMP%</span>
            </button>

            <div className="opt-tile">
              <span className="opt-tile-title">Power Plan</span>
              <span className="opt-tile-status">{currentModeInfo.powerLabel}</span>
            </div>

            <div className="opt-tile">
              <span className="opt-tile-title">Game Mode & DVR</span>
              <span className="opt-tile-status">
                {activeMode === "high" ? "Tối ưu tối đa" : "Đã bật Game Mode"}
              </span>
            </div>
          </div>
        </article>

        {/* Card 3: Game Manager & Ổ đĩa */}
        <article className="panel-card">
          <div className="panel-header">
            <span>GAME & Ổ ĐĨA</span>
            <button type="button" className="btn-mini" onClick={onOpenGames}>
              Quản lý
            </button>
          </div>

          <div className="quick-games">
            {games.length === 0 ? (
              <div className="metric-sub">
                Chưa có game nào. Vào Quản lý Game để thêm.
              </div>
            ) : (
              games.slice(0, 2).map((g) => (
                <div key={g.id} className="quick-game-row">
                  <span>{g.name}</span>
                  <button
                    type="button"
                    className="btn-mini"
                    onClick={() => void handleQuickLaunch(g)}
                  >
                    Chơi & Tối ưu
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="disk-list">
            {(snapshot?.disks ?? []).slice(0, 3).map((disk) => {
              const used = Math.max(0, disk.totalBytes - disk.availableBytes);
              const pct = disk.totalBytes > 0 ? Math.round((used / disk.totalBytes) * 100) : 0;
              return (
                <div key={disk.mountPoint} className="disk-row">
                  <div className="disk-meta">
                    <span>{disk.mountPoint}</span>
                    <span>
                      {formatBytes(used)} / {formatBytes(disk.totalBytes)} ({pct}%)
                    </span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </article>
      </section>
    </>
  );
}
