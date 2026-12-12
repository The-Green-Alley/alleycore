import { useCallback, useEffect, useRef, useState } from "react";
import {
  cleanRam,
  getAppStatus,
  getSystemSnapshot,
  relaunchAsAdmin,
} from "./lib/ipc";
import { Dashboard } from "./pages/Dashboard";
import { GameManager } from "./pages/GameManager";
import { Settings } from "./pages/Settings";
import { Stats, type LogEntry } from "./pages/Stats";
import type {
  AppStatus,
  BoostMode,
  GameEntry,
  SystemSnapshot,
} from "./types/ipc";

type Page = "dashboard" | "game-manager" | "settings" | "stats";

const GAMES_STORAGE_KEY = "alleycore_games_v1";

function loadGames(): GameEntry[] {
  try {
    const raw = localStorage.getItem(GAMES_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as GameEntry[]) : [];
  } catch {
    return [];
  }
}

export function App() {
  const [activePage, setActivePage] = useState<Page>("dashboard");
  const [appStatus, setAppStatus] = useState<AppStatus | null>(null);
  const [snapshot, setSnapshot] = useState<SystemSnapshot | null>(null);
  const [cpuHistory, setCpuHistory] = useState<number[]>([]);
  const [ramHistory, setRamHistory] = useState<number[]>([]);
  const [games, setGames] = useState<GameEntry[]>(loadGames);
  const [activeMode, setActiveMode] = useState<BoostMode>("high");
  const [refreshMs, setRefreshMs] = useState<number>(2000);
  const [autoCleanRam, setAutoCleanRam] = useState<boolean>(false);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const lastAutoCleanRef = useRef<number>(0);

  const addLog = useCallback((message: string, type: "ok" | "warn" | "err" = "ok") => {
    const time = new Date().toLocaleTimeString("vi-VN", { hour12: false });
    setLogs((prev) => [{ id: `${Date.now()}-${Math.random()}`, time, message, type }, ...prev].slice(0, 50));
  }, []);

  useEffect(() => {
    void getAppStatus().then(setAppStatus).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;

    async function poll() {
      try {
        const next = await getSystemSnapshot();
        if (!active) return;
        setSnapshot(next);
        setCpuHistory((prev) => [...prev.slice(-19), next.cpuUsagePercent]);
        const ramPct =
          next.totalMemoryBytes > 0
            ? Math.round((next.usedMemoryBytes / next.totalMemoryBytes) * 100)
            : 0;
        setRamHistory((prev) => [...prev.slice(-19), ramPct]);

        if (autoCleanRam && ramPct >= 85 && Date.now() - lastAutoCleanRef.current > 60_000) {
          lastAutoCleanRef.current = Date.now();
          void cleanRam().then((res) => addLog(`[Tự động] ${res.message}`, "ok"));
        }
      } catch {
        // Bỏ qua nếu Tauri runtime chưa sẵn sàng
      }
    }

    void poll();
    const timer = window.setInterval(() => void poll(), refreshMs);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [refreshMs, autoCleanRam, addLog]);

  function handleAddGame(game: GameEntry) {
    setGames((prev) => {
      const next = [...prev, game];
      localStorage.setItem(GAMES_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }

  function handleRemoveGame(id: string) {
    setGames((prev) => {
      const next = prev.filter((g) => g.id !== id);
      localStorage.setItem(GAMES_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }

  async function handleElevate() {
    try {
      await relaunchAsAdmin();
    } catch (err) {
      addLog(err instanceof Error ? err.message : String(err), "err");
    }
  }

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="brand-group">
          <div className="brand-icon" aria-hidden="true">
            ⚡
          </div>
          <div>
            <div className="brand-title">{appStatus?.appName ?? "ALLEYCORE"}</div>
            <div className="brand-sub">TỐI ƯU HIỆU NĂNG &amp; FPS</div>
          </div>
        </div>

        <div className="top-actions">
          {snapshot?.isElevated ? (
            <span className="pill pill-live">✓ Quyền Admin</span>
          ) : (
            <button
              type="button"
              className="btn-admin"
              onClick={() => void handleElevate()}
              title="Khởi chạy lại với quyền Quản trị viên để mở khóa toàn bộ tối ưu"
            >
              ⚠ Cấp quyền Admin
            </button>
          )}
          <span className="pill pill-live">
            <span className="live-dot" />
            Trực tiếp · {refreshMs / 1000}s
          </span>
        </div>
      </header>

      <main className="main-stage">
        {activePage === "dashboard" && (
          <Dashboard
            snapshot={snapshot}
            cpuHistory={cpuHistory}
            games={games}
            activeMode={activeMode}
            onModeChange={setActiveMode}
            onLogAction={addLog}
            onOpenGames={() => setActivePage("game-manager")}
          />
        )}
        {activePage === "game-manager" && (
          <GameManager
            games={games}
            onAddGame={handleAddGame}
            onRemoveGame={handleRemoveGame}
            onLogAction={addLog}
          />
        )}
        {activePage === "settings" && (
          <Settings
            refreshMs={refreshMs}
            onRefreshMsChange={setRefreshMs}
            autoCleanRam={autoCleanRam}
            onAutoCleanRamChange={setAutoCleanRam}
            isElevated={snapshot?.isElevated ?? false}
            onLogAction={addLog}
          />
        )}
        {activePage === "stats" && (
          <Stats
            snapshot={snapshot}
            cpuHistory={cpuHistory}
            ramHistory={ramHistory}
            logs={logs}
          />
        )}
      </main>

      <nav className="bottom-dock" aria-label="Điều hướng chính">
        <button
          type="button"
          className={`dock-item ${activePage === "dashboard" ? "active" : ""}`}
          onClick={() => setActivePage("dashboard")}
        >
          ⊞ Tổng quan
        </button>
        <button
          type="button"
          className={`dock-item ${activePage === "game-manager" ? "active" : ""}`}
          onClick={() => setActivePage("game-manager")}
        >
          🎮 Quản lý Game
        </button>
        <button
          type="button"
          className={`dock-item ${activePage === "settings" ? "active" : ""}`}
          onClick={() => setActivePage("settings")}
        >
          ⚙ Tùy chỉnh
        </button>
        <button
          type="button"
          className={`dock-item ${activePage === "stats" ? "active" : ""}`}
          onClick={() => setActivePage("stats")}
        >
          📊 Thống kê
        </button>
      </nav>
    </div>
  );
}
