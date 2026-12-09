import { useEffect, useState } from "react";
import { getAppStatus } from "./lib/ipc";
import { Dashboard } from "./pages/Dashboard";
import { GameManager } from "./pages/GameManager";
import type { AppStatus } from "./types/ipc";

type Page = "dashboard" | "game-manager";

export function App() {
  const [activePage, setActivePage] = useState<Page>("dashboard");
  const [appStatus, setAppStatus] = useState<AppStatus | null>(null);

  useEffect(() => {
    void getAppStatus()
      .then(setAppStatus)
      .catch(() => {
        // Handled by dashboard/IPC error banner if Tauri runtime is unavailable.
      });
  }, []);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div>
          <div className="brand">
            <div className="brand-title">{appStatus?.appName ?? "ALLEYCORE"}</div>
            <div className="brand-sub">
              {appStatus?.tagline ?? "Built For Better Performance."}
            </div>
          </div>

          <nav className="nav-list" aria-label="Main navigation">
            <button
              type="button"
              className={`nav-item ${activePage === "dashboard" ? "active" : ""}`}
              onClick={() => setActivePage("dashboard")}
            >
              Dashboard
            </button>
            <button
              type="button"
              className={`nav-item ${activePage === "game-manager" ? "active" : ""}`}
              onClick={() => setActivePage("game-manager")}
            >
              Game Manager
            </button>
          </nav>
        </div>

        <footer className="sidebar-footer">
          <div>{appStatus ? `v${appStatus.appVersion}` : "v0.1.0"}</div>
          <div>{appStatus?.developer ?? "The Green Alley"}</div>
        </footer>
      </aside>

      <main className="main-content">
        {activePage === "dashboard" ? <Dashboard /> : <GameManager />}
      </main>
    </div>
  );
}
