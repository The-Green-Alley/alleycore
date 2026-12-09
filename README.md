# AlleyCore Desktop

**AlleyCore Desktop** là ứng dụng desktop giám sát hệ thống và quản lý hiệu năng trên **Windows x64**, phát triển bởi **The Green Alley**.

## Kiến trúc (Phase 1 - Foundation)

- **Backend (Rust + Tauri 2):** Xử lý toàn bộ logic hệ thống, thu thập thông số phần cứng thật qua `sysinfo`, logging (`tracing`), và giao tiếp qua Tauri IPC.
- **Frontend (React + TypeScript + Vite):** Chỉ hiển thị giao diện và gọi Tauri IPC (`@tauri-apps/api`). Không chứa logic hệ thống hay dữ liệu giả (mock data).
- **Phạm vi v1:**
  - **Core:** IPC (`get_app_status`, `get_system_snapshot`), xử lý lỗi chuẩn hóa (`IpcError`).
  - **Dashboard:** Hiển thị thông số thật từ máy (CPU usage, số nhân logic, RAM đã dùng/còn trống/tổng, Hệ điều hành, Uptime, và dung lượng từng ổ đĩa), tự động làm mới mỗi 2 giây.
  - **Game Manager:** Trang chờ (placeholder) cho các phiên bản sau. Không chứa bất kỳ thư viện hay tính năng Minecraft nào.

## Cấu trúc thư mục

```text
alleycore/
├── .github/workflows/ci.yml   # GitHub Actions: test Rust, check TS, build Windows x64
├── src/                       # Frontend React + TypeScript
│   ├── lib/ipc.ts             # Wrapper gọi Tauri IPC
│   ├── pages/
│   │   ├── Dashboard.tsx      # Bảng điều khiển thông số hệ thống thật
│   │   └── GameManager.tsx    # Trang chờ Game Manager
│   ├── types/ipc.ts           # TypeScript interfaces khớp với Rust structs
│   ├── App.tsx                # Layout chính & điều hướng sidebar
│   ├── main.tsx               # React entry point
│   └── styles.css             # Giao diện dark-mode
└── src-tauri/                 # Backend Rust + Tauri 2
    ├── capabilities/default.json
    ├── src/
    │   ├── commands.rs        # Tauri IPC commands & unit tests
    │   ├── lib.rs             # Khởi tạo Tauri Builder & SystemMonitor state
    │   ├── logging.rs         # Cấu hình tracing-subscriber
    │   ├── main.rs            # Entry point Windows
    │   └── system.rs          # Thu thập dữ liệu phần cứng qua sysinfo
    ├── Cargo.toml
    └── tauri.conf.json
```

## Build & Test trên GitHub Actions

Workflow [.github/workflows/ci.yml](.github/workflows/ci.yml) tự động chạy khi push/PR vào `main` hoặc `master` (hoặc chạy tay qua `workflow_dispatch`):
1. Cài đặt Node.js 22 và Rust stable.
2. Chạy `npm ci` và `npx tsc --noEmit` để kiểm tra lỗi TypeScript.
3. Chạy `cargo test` trong `src-tauri/` để chạy unit test của Rust backend.
4. Build ứng dụng Tauri cho `x86_64-pc-windows-msvc` bằng `tauri-apps/tauri-action`.
