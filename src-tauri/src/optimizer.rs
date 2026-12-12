use std::path::Path;
use std::process::Command;

use serde::{Deserialize, Serialize};
use sysinfo::System;

use crate::system::is_elevated;

#[derive(Debug, Clone, Copy, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum BoostMode {
    Light,
    Balanced,
    High,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BoostResult {
    pub mode: BoostMode,
    pub applied_actions: Vec<String>,
    pub warnings: Vec<String>,
    pub freed_ram_mb: u64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CleanResult {
    pub freed_mb: u64,
    pub items_cleaned: usize,
    pub message: String,
}

fn run_cmd(program: &str, args: &[&str]) -> Result<(), String> {
    let mut cmd = Command::new(program);
    cmd.args(args);

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let output = cmd
        .output()
        .map_err(|err| format!("{program} không thể khởi chạy: {err}"))?;

    if output.status.success() {
        Ok(())
    } else {
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_owned();
        let stdout = String::from_utf8_lossy(&output.stdout).trim().to_owned();
        let detail = if !stderr.is_empty() { stderr } else { stdout };
        Err(if detail.is_empty() {
            format!("{program} thoát với mã {}", output.status)
        } else {
            detail
        })
    }
}

#[cfg(target_os = "windows")]
pub fn clean_ram_working_sets() -> CleanResult {
    use std::ffi::c_void;

    const PROCESS_QUERY_INFORMATION: u32 = 0x0400;
    const PROCESS_SET_QUOTA: u32 = 0x0100;

    #[link(name = "psapi")]
    unsafe extern "system" {
        fn EmptyWorkingSet(h_process: *mut c_void) -> i32;
    }

    unsafe extern "system" {
        fn OpenProcess(
            dw_desired_access: u32,
            b_inherit_handle: i32,
            dw_process_id: u32,
        ) -> *mut c_void;
        fn CloseHandle(h_object: *mut c_void) -> i32;
    }

    let mut sys = System::new();
    sys.refresh_memory();
    let before_used = sys.used_memory();
    sys.refresh_processes(sysinfo::ProcessesToUpdate::All, true);

    let mut cleaned = 0usize;
    let current_pid = std::process::id();

    for (pid, _proc) in sys.processes() {
        let pid_u32 = pid.as_u32();
        if pid_u32 <= 4 || pid_u32 == current_pid {
            continue;
        }
        unsafe {
            let handle = OpenProcess(PROCESS_QUERY_INFORMATION | PROCESS_SET_QUOTA, 0, pid_u32);
            if !handle.is_null() {
                if EmptyWorkingSet(handle) != 0 {
                    cleaned += 1;
                }
                CloseHandle(handle);
            }
        }
    }

    sys.refresh_memory();
    let after_used = sys.used_memory();
    let freed_bytes = before_used.saturating_sub(after_used);
    let freed_mb = freed_bytes / (1024 * 1024);

    CleanResult {
        freed_mb,
        items_cleaned: cleaned,
        message: format!("Đã tối ưu RAM cho {cleaned} tiến trình (giải phóng ~{freed_mb} MB)"),
    }
}

#[cfg(not(target_os = "windows"))]
pub fn clean_ram_working_sets() -> CleanResult {
    CleanResult {
        freed_mb: 0,
        items_cleaned: 0,
        message: "Dọn RAM chỉ hỗ trợ trên Windows.".to_owned(),
    }
}

pub fn clean_temp_files() -> CleanResult {
    let temp_dir = std::env::temp_dir();
    let mut removed_count = 0usize;
    let mut freed_bytes = 0u64;

    if let Ok(entries) = std::fs::read_dir(&temp_dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_file() {
                let size = entry.metadata().map(|m| m.len()).unwrap_or(0);
                if std::fs::remove_file(&path).is_ok() {
                    removed_count += 1;
                    freed_bytes += size;
                }
            }
        }
    }

    let freed_mb = freed_bytes / (1024 * 1024);
    CleanResult {
        freed_mb,
        items_cleaned: removed_count,
        message: format!("Đã dọn {removed_count} tệp tạm (~{freed_mb} MB)"),
    }
}

#[cfg(target_os = "windows")]
pub fn relaunch_as_admin() -> Result<(), String> {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use std::ptr::null;

    #[link(name = "shell32")]
    unsafe extern "system" {
        fn ShellExecuteW(
            hwnd: *mut std::ffi::c_void,
            lp_operation: *const u16,
            lp_file: *const u16,
            lp_parameters: *const u16,
            lp_directory: *const u16,
            n_show_cmd: i32,
        ) -> isize;
    }

    let exe_path = std::env::current_exe()
        .map_err(|e| format!("Không tìm thấy đường dẫn ứng dụng: {e}"))?;

    let verb: Vec<u16> = OsStr::new("runas\0").encode_wide().collect();
    let file: Vec<u16> = OsStr::new(&format!("{}\0", exe_path.display()))
        .encode_wide()
        .collect();

    let result = unsafe {
        ShellExecuteW(
            std::ptr::null_mut(),
            verb.as_ptr(),
            file.as_ptr(),
            null(),
            null(),
            1, // SW_SHOWNORMAL
        )
    };

    if result > 32 {
        std::process::exit(0);
    } else {
        Err("Người dùng đã hủy hoặc không thể cấp quyền Quản trị.".to_owned())
    }
}

#[cfg(not(target_os = "windows"))]
pub fn relaunch_as_admin() -> Result<(), String> {
    Err("Chức năng này chỉ hỗ trợ trên Windows.".to_owned())
}

pub fn launch_game(exe_path: &str, boost_mode: Option<BoostMode>) -> Result<Option<BoostResult>, String> {
    let trimmed = exe_path.trim();
    if trimmed.is_empty() {
        return Err("Đường dẫn tệp thực thi không được để trống.".to_owned());
    }
    let path = Path::new(trimmed);
    if !path.exists() {
        return Err(format!("Không tìm thấy tệp: {trimmed}"));
    }

    let boost_result = boost_mode.map(apply_fps_boost);

    Command::new(path)
        .spawn()
        .map_err(|e| format!("Không thể khởi chạy game: {e}"))?;

    Ok(boost_result)
}

pub fn apply_fps_boost(mode: BoostMode) -> BoostResult {
    let mut applied_actions = Vec::new();
    let mut warnings = Vec::new();
    let mut freed_ram_mb = 0u64;

    #[cfg(target_os = "windows")]
    {
        const BALANCED_GUID: &str = "381b4222-f694-41f0-9685-ff5bb260df2e";
        const HIGH_PERF_GUID: &str = "8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c";
        const ULTIMATE_PERF_GUID: &str = "e9a42b02-d5df-448d-aa00-03f14749eb61";

        let elevated = is_elevated();

        // Bật Windows Game Mode (không cần Admin)
        if run_cmd(
            "reg",
            &[
                "add",
                r"HKCU\Software\Microsoft\GameBar",
                "/v",
                "AutoGameModeEnabled",
                "/t",
                "REG_DWORD",
                "/d",
                "1",
                "/f",
            ],
        )
        .is_ok()
        {
            applied_actions.push("Đã bật chế độ Windows Game Mode".to_owned());
        }

        match mode {
            BoostMode::Light => {
                match run_cmd("powercfg", &["/setactive", BALANCED_GUID]) {
                    Ok(()) => applied_actions.push("Đã chuyển Power Plan sang Cân bằng (Eco)".to_owned()),
                    Err(err) => warnings.push(format!("Power Plan: {err}")),
                }
                let ram = clean_ram_working_sets();
                freed_ram_mb = ram.freed_mb;
                applied_actions.push(ram.message);
            }
            BoostMode::Balanced => {
                match run_cmd("powercfg", &["/setactive", HIGH_PERF_GUID]) {
                    Ok(()) => applied_actions.push("Đã chuyển Power Plan sang Hiệu năng cao".to_owned()),
                    Err(err) => warnings.push(format!("Power Plan: {err}")),
                }
                let ram = clean_ram_working_sets();
                freed_ram_mb = ram.freed_mb;
                applied_actions.push(ram.message);

                if elevated {
                    match run_cmd("ipconfig", &["/flushdns"]) {
                        Ok(()) => applied_actions.push("Đã làm mới bộ nhớ đệm DNS Windows".to_owned()),
                        Err(err) => warnings.push(format!("Xóa DNS: {err}")),
                    }
                } else {
                    warnings.push("Xóa DNS Cache cần quyền Quản trị (Admin) — bấm 'Cấp quyền Admin' để chạy đầy đủ.".to_owned());
                }
            }
            BoostMode::High => {
                match run_cmd("powercfg", &["/setactive", ULTIMATE_PERF_GUID]) {
                    Ok(()) => {
                        applied_actions.push("Đã chuyển Power Plan sang Hiệu năng Tối đa (Ultimate)".to_owned())
                    }
                    Err(_) => match run_cmd("powercfg", &["/setactive", HIGH_PERF_GUID]) {
                        Ok(()) => applied_actions
                            .push("Đã chuyển Power Plan sang Hiệu năng cao".to_owned()),
                        Err(err) => warnings.push(format!("Power Plan: {err}")),
                    },
                }

                let ram = clean_ram_working_sets();
                freed_ram_mb = ram.freed_mb;
                applied_actions.push(ram.message);

                let temp = clean_temp_files();
                if temp.items_cleaned > 0 {
                    applied_actions.push(temp.message);
                }

                if elevated {
                    match run_cmd("ipconfig", &["/flushdns"]) {
                        Ok(()) => applied_actions.push("Đã làm mới bộ nhớ đệm DNS Windows".to_owned()),
                        Err(err) => warnings.push(format!("Xóa DNS: {err}")),
                    }
                } else {
                    warnings.push("Xóa DNS Cache cần quyền Quản trị (Admin) — bấm 'Cấp quyền Admin' để chạy đầy đủ.".to_owned());
                }

                match run_cmd(
                    "reg",
                    &[
                        "add",
                        r"HKCU\Software\Microsoft\Windows\CurrentVersion\GameDVR",
                        "/v",
                        "AppCaptureEnabled",
                        "/t",
                        "REG_DWORD",
                        "/d",
                        "0",
                        "/f",
                    ],
                ) {
                    Ok(()) => {
                        applied_actions.push("Đã tắt quay nền Game DVR để giảm giật lag".to_owned())
                    }
                    Err(err) => warnings.push(format!("Game DVR: {err}")),
                }
            }
        }
    }

    #[cfg(not(target_os = "windows"))]
    {
        warnings.push("Tối ưu hóa hệ thống FPS Boost chỉ hỗ trợ trên Windows.".to_owned());
    }

    BoostResult {
        mode,
        applied_actions,
        warnings,
        freed_ram_mb,
    }
}
