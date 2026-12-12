use std::sync::{Arc, Mutex};

use serde::Serialize;
use sysinfo::{Disks, System};

struct MonitorState {
    system: System,
    disks: Disks,
}

#[derive(Clone)]
pub struct SystemMonitor {
    state: Arc<Mutex<MonitorState>>,
}

#[cfg(target_os = "windows")]
pub fn is_elevated() -> bool {
    use std::ffi::c_void;
    use std::ptr::null_mut;

    #[repr(C)]
    struct TokenElevation {
        token_is_elevated: u32,
    }

    const TOKEN_QUERY: u32 = 0x0008;
    const TOKEN_ELEVATION_CLASS: u32 = 20;

    unsafe extern "system" {
        fn GetCurrentProcess() -> *mut c_void;
        fn OpenProcessToken(
            process_handle: *mut c_void,
            desired_access: u32,
            token_handle: *mut *mut c_void,
        ) -> i32;
        fn GetTokenInformation(
            token_handle: *mut c_void,
            token_information_class: u32,
            token_information: *mut c_void,
            token_information_length: u32,
            return_length: *mut u32,
        ) -> i32;
        fn CloseHandle(h_object: *mut c_void) -> i32;
    }

    unsafe {
        let mut token: *mut c_void = null_mut();
        if OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &mut token) == 0 {
            return false;
        }
        let mut elevation = TokenElevation {
            token_is_elevated: 0,
        };
        let mut size: u32 = 0;
        let ok = GetTokenInformation(
            token,
            TOKEN_ELEVATION_CLASS,
            (&raw mut elevation).cast::<c_void>(),
            std::mem::size_of::<TokenElevation>() as u32,
            &mut size,
        );
        CloseHandle(token);
        ok != 0 && elevation.token_is_elevated != 0
    }
}

#[cfg(not(target_os = "windows"))]
pub fn is_elevated() -> bool {
    false
}

impl SystemMonitor {
    pub fn new() -> Self {
        Self {
            state: Arc::new(Mutex::new(MonitorState {
                system: System::new_all(),
                disks: Disks::new_with_refreshed_list(),
            })),
        }
    }

    pub fn snapshot(&self) -> Result<SystemSnapshot, String> {
        let mut state = self
            .state
            .lock()
            .map_err(|_| "Trạng thái giám sát hệ thống không khả dụng.".to_owned())?;

        state.system.refresh_cpu_usage();
        state.system.refresh_memory();
        state.disks.refresh(false);

        let disks = state
            .disks
            .list()
            .iter()
            .map(|disk| DiskSnapshot {
                mount_point: disk.mount_point().display().to_string(),
                total_bytes: disk.total_space(),
                available_bytes: disk.available_space(),
            })
            .collect();

        let cpu_name = state
            .system
            .cpus()
            .first()
            .map(|cpu| cpu.brand().trim().to_owned())
            .unwrap_or_else(|| "CPU không xác định".to_owned());

        let cpu_frequency_mhz = state
            .system
            .cpus()
            .first()
            .map(|cpu| cpu.frequency())
            .unwrap_or(0);

        Ok(SystemSnapshot {
            cpu_name,
            cpu_usage_percent: state.system.global_cpu_usage(),
            cpu_frequency_mhz,
            logical_cpu_count: state.system.cpus().len(),
            total_memory_bytes: state.system.total_memory(),
            used_memory_bytes: state.system.used_memory(),
            available_memory_bytes: state.system.available_memory(),
            operating_system: System::name().unwrap_or_else(|| std::env::consts::OS.to_owned()),
            operating_system_version: System::os_version().unwrap_or_default(),
            uptime_seconds: System::uptime(),
            process_count: state.system.processes().len(),
            is_elevated: is_elevated(),
            disks,
        })
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemSnapshot {
    pub cpu_name: String,
    pub cpu_usage_percent: f32,
    pub cpu_frequency_mhz: u64,
    pub logical_cpu_count: usize,
    pub total_memory_bytes: u64,
    pub used_memory_bytes: u64,
    pub available_memory_bytes: u64,
    pub operating_system: String,
    pub operating_system_version: String,
    pub uptime_seconds: u64,
    pub process_count: usize,
    pub is_elevated: bool,
    pub disks: Vec<DiskSnapshot>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiskSnapshot {
    pub mount_point: String,
    pub total_bytes: u64,
    pub available_bytes: u64,
}
