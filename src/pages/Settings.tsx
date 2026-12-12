import { relaunchAsAdmin } from "../lib/ipc";

interface SettingsProps {
  refreshMs: number;
  onRefreshMsChange: (ms: number) => void;
  autoCleanRam: boolean;
  onAutoCleanRamChange: (val: boolean) => void;
  isElevated: boolean;
  onLogAction: (msg: string, type?: "ok" | "warn" | "err") => void;
}

export function Settings({
  refreshMs,
  onRefreshMsChange,
  autoCleanRam,
  onAutoCleanRamChange,
  isElevated,
  onLogAction,
}: SettingsProps) {
  async function handleElevate() {
    try {
      await relaunchAsAdmin();
    } catch (err) {
      onLogAction(err instanceof Error ? err.message : String(err), "err");
    }
  }

  return (
    <div className="main-stage">
      <div className="page-header">
        <div>
          <h1 className="page-title">Tùy chỉnh hệ thống</h1>
          <p className="page-sub">
            Cấu hình chu kỳ giám sát phần cứng và tự động hóa tối ưu.
          </p>
        </div>
      </div>

      <div className="panel-card">
        <div className="setting-row">
          <div>
            <div style={{ fontWeight: 700, fontSize: 14 }}>Quyền Quản trị viên (Administrator)</div>
            <div className="metric-sub">
              Cần thiết để xóa bộ nhớ đệm DNS và áp dụng một số tối ưu hệ thống sâu.
            </div>
          </div>
          {isElevated ? (
            <span className="pill pill-live">✓ Đang chạy với quyền Admin</span>
          ) : (
            <button type="button" className="btn-admin" onClick={() => void handleElevate()}>
              Cấp quyền Admin ngay
            </button>
          )}
        </div>

        <div className="setting-row">
          <div>
            <div style={{ fontWeight: 700, fontSize: 14 }}>Tốc độ làm mới thông số</div>
            <div className="metric-sub">
              Khoảng thời gian cập nhật dữ liệu CPU, RAM và Ổ đĩa từ lõi Rust.
            </div>
          </div>
          <select
            className="input-field"
            style={{ flex: "0 0 150px" }}
            value={refreshMs}
            onChange={(e) => onRefreshMsChange(Number(e.target.value))}
          >
            <option value={1000}>Nhanh (1 giây)</option>
            <option value={2000}>Mặc định (2 giây)</option>
            <option value={5000}>Tiết kiệm (5 giây)</option>
          </select>
        </div>

        <div className="setting-row">
          <div>
            <div style={{ fontWeight: 700, fontSize: 14 }}>Tự động dọn RAM khi đầy (&gt; 85%)</div>
            <div className="metric-sub">
              Tự động giải phóng bộ nhớ đệm không dùng khi mức sử dụng RAM vượt quá 85%.
            </div>
          </div>
          <button
            type="button"
            className={autoCleanRam ? "btn-primary" : "btn-mini"}
            onClick={() => onAutoCleanRamChange(!autoCleanRam)}
          >
            {autoCleanRam ? "Đang BẬT" : "Đang TẮT"}
          </button>
        </div>
      </div>
    </div>
  );
}
