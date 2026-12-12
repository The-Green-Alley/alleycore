import { useState } from "react";
import { launchGame } from "../lib/ipc";
import type { BoostMode, GameEntry } from "../types/ipc";

interface GameManagerProps {
  games: GameEntry[];
  onAddGame: (game: GameEntry) => void;
  onRemoveGame: (id: string) => void;
  onLogAction: (msg: string, type?: "ok" | "warn" | "err") => void;
}

export function GameManager({
  games,
  onAddGame,
  onRemoveGame,
  onLogAction,
}: GameManagerProps) {
  const [name, setName] = useState("");
  const [exePath, setExePath] = useState("");
  const [boostMode, setBoostMode] = useState<BoostMode>("high");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (!name.trim() || !exePath.trim()) {
      setErrorMsg("Vui lòng nhập tên game và đường dẫn tệp .exe.");
      return;
    }
    onAddGame({
      id: `${Date.now()}`,
      name: name.trim(),
      exePath: exePath.trim(),
      boostMode,
    });
    setName("");
    setExePath("");
    setStatusMsg(`Đã thêm "${name.trim()}" vào danh sách.`);
  }

  async function handleLaunch(game: GameEntry) {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await launchGame(game.exePath, game.boostMode);
      const msg = `Đã kích hoạt chế độ tối ưu & khởi chạy ${game.name}`;
      setStatusMsg(msg);
      onLogAction(msg, "ok");
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMsg(msg);
      onLogAction(msg, "err");
    }
  }

  return (
    <div className="main-stage">
      <div className="page-header">
        <div>
          <h1 className="page-title">Quản lý Game</h1>
          <p className="page-sub">
            Thêm game yêu thích để tự động tối ưu hệ thống trước khi khởi chạy.
          </p>
        </div>
      </div>

      <form className="panel-card" onSubmit={handleAdd}>
        <div className="panel-header">
          <span>THÊM GAME MỚI</span>
        </div>
        <div className="form-row">
          <input
            className="input-field"
            placeholder="Tên game (VD: Valorant, CS2...)"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <input
            className="input-field"
            placeholder="Đường dẫn .exe (VD: C:\Games\Valorant\valorant.exe)"
            value={exePath}
            onChange={(e) => setExePath(e.target.value)}
          />
          <select
            className="input-field"
            style={{ flex: "0 0 160px" }}
            value={boostMode}
            onChange={(e) => setBoostMode(e.target.value as BoostMode)}
          >
            <option value="light">Mức: Nhẹ</option>
            <option value="balanced">Mức: Cân bằng</option>
            <option value="high">Mức: Cao (Tối đa)</option>
          </select>
          <button type="submit" className="btn-primary">
            + Thêm Game
          </button>
        </div>
      </form>

      {(statusMsg || errorMsg) && (
        <div className="feedback-bar">
          {statusMsg && <div className="feedback-ok">✓ {statusMsg}</div>}
          {errorMsg && <div className="feedback-err">✕ {errorMsg}</div>}
        </div>
      )}

      <div className="panel-card">
        <div className="panel-header">
          <span>DANH SÁCH GAME ({games.length})</span>
        </div>
        {games.length === 0 ? (
          <div className="metric-sub">
            Chưa có game nào được thêm. Hãy nhập thông tin ở trên để bắt đầu.
          </div>
        ) : (
          <div className="quick-games">
            {games.map((g) => (
              <div key={g.id} className="quick-game-row">
                <div>
                  <div style={{ fontWeight: 700 }}>{g.name}</div>
                  <div className="metric-sub">{g.exePath}</div>
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <span className="pill">
                    {g.boostMode === "light"
                      ? "Nhẹ"
                      : g.boostMode === "balanced"
                        ? "Cân bằng"
                        : "Cao"}
                  </span>
                  <button
                    type="button"
                    className="btn-mini"
                    onClick={() => void handleLaunch(g)}
                  >
                    Chơi & Tối ưu
                  </button>
                  <button
                    type="button"
                    className="btn-danger"
                    onClick={() => onRemoveGame(g.id)}
                  >
                    Xóa
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
