use std::sync::{Arc, Mutex};

use serde::Serialize;
use sysinfo::{Disks, System};

#[derive(Clone)]
pub struct SystemMonitor {
    system: Arc<Mutex<System>>,
}

impl SystemMonitor {
    pub fn new() -> Self {
        Self {
            system: Arc::new(Mutex::new(System::new_all())),
        }
    }

    pub fn snapshot(&self) -> Result<SystemSnapshot, String> {
        let mut system = self
            .system
            .lock()
            .map_err(|_| "System monitor state is unavailable.".to_owned())?;
        system.refresh_cpu_usage();
        system.refresh_memory();

        let disks = Disks::new_with_refreshed_list()
            .list()
            .iter()
            .map(|disk| DiskSnapshot {
                mount_point: disk.mount_point().display().to_string(),
                total_bytes: disk.total_space(),
                available_bytes: disk.available_space(),
            })
            .collect();

        let cpu_name = system
            .cpus()
            .first()
            .map(|cpu| cpu.brand().to_owned())
            .unwrap_or_else(|| "Unknown CPU".to_owned());

        Ok(SystemSnapshot {
            cpu_name,
            cpu_usage_percent: system.global_cpu_usage(),
            logical_cpu_count: system.cpus().len(),
            total_memory_bytes: system.total_memory(),
            used_memory_bytes: system.used_memory(),
            available_memory_bytes: system.available_memory(),
            operating_system: System::name().unwrap_or_else(|| std::env::consts::OS.to_owned()),
            operating_system_version: System::os_version().unwrap_or_default(),
            uptime_seconds: System::uptime(),
            disks,
        })
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemSnapshot {
    pub cpu_name: String,
    pub cpu_usage_percent: f32,
    pub logical_cpu_count: usize,
    pub total_memory_bytes: u64,
    pub used_memory_bytes: u64,
    pub available_memory_bytes: u64,
    pub operating_system: String,
    pub operating_system_version: String,
    pub uptime_seconds: u64,
    pub disks: Vec<DiskSnapshot>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiskSnapshot {
    pub mount_point: String,
    pub total_bytes: u64,
    pub available_bytes: u64,
}