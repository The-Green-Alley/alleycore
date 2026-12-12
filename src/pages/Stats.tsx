import type { SystemSnapshot } from "../types/ipc";

export interface LogEntry {
  id: string;
  time: string;
  message: string;
  type: "ok" | "warn" | "err";
}

interface StatsProps {
  snapshot: SystemSnapshot | null;
  cpuHistory: number[];
  ramHistory: number[];
  logs: LogEntry[];
}

function formatUptime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  return `${hours} giờ ${mins} phút`;
}

export function Stats({ snapshot, cpuHistory, ramHistory, logs }: StatsProps) {
  return (
    <div className="main-stage">
      <div className="page-header">
        <div>
          <h1 className="page-title">Thống kê & Nhật ký</h1>
          <p className="page-sub">
            Theo dõi lịch sử hiệu năng và các tác vụ tối ưu đã thực hiện.
          </p>
        </div>
        <span className="pill">
          Thời gian hoạt động: {snapshot ? formatUptime(snapshot.uptimeSeconds) : "--"}
        </span>
      </div>

      <div className="telemetry-split">
        <div className="panel-card">
          <div className="panel-header">
            <span>LỊCH SỬ CPU (%)</span>
            <span>{snapshot ? `${snapshot.cpuUsagePercent.toFixed(1)}%` : "--"}</span>
          </div>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 4, height: 80 }}>
            {cpuHistory.map((val, idx) => (
              <div
                key={idx}
                style={{
                  flex: 1,
                  height: `${Math.max(6, Math.min(100, val))}%`,
                  background: "var(--accent)",
                  borderRadius: "3px 3px 0 0",
                  opacity: 0.4 + (idx / Math.max(1, cpuHistory.length)) * 0.6,
                }}
                title={`${val.toFixed(1)}%`}
              />
            ))}
          </div>
        </div>

        <div className="panel-card">
          <div className="panel-header">
            <span>LỊCH SỬ RAM (%)</span>
            <span>{ramHistory.length > 0 ? `${ramHistory[ramHistory.length - 1]}%` : "--"}</span>
          </div>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 4, height: 80 }}>
            {ramHistory.map((val, idx) => (
              <div
                key={idx}
                style={{
                  flex: 1,
                  height: `${Math.max(6, Math.min(100, val))}%`,
                  background: "#38bdf8",
                  borderRadius: "3px 3px 0 0",
                  opacity: 0.4 + (idx / Math.max(1, ramHistory.length)) * 0.6,
                }}
                title={`${val}%`}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="panel-card">
        <div className="panel-header">
          <span>NHẬT KÝ TỐI ƯU ({logs.length})</span>
        </div>
        {logs.length === 0 ? (
          <div className="metric-sub">Chưa có hoạt động tối ưu nào trong phiên này.</div>
        ) : (
          <div className="quick-games" style={{ maxHeight: 220, overflowY: "auto" }}>
            {logs.map((log) => (
              <div key={log.id} className="quick-game-row">
                <span
                  className={
                    log.type === "ok"
                      ? "feedback-ok"
                      : log.type === "warn"
                        ? "feedback-warn"
                        : "feedback-err"
                  }
                >
                  {log.message}
                </span>
                <span className="metric-sub">{log.time}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
