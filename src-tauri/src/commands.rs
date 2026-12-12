use serde::{Deserialize, Serialize};
use tauri::State;
use thiserror::Error;

use crate::optimizer::{self, BoostMode, BoostResult, CleanResult};
use crate::system::{SystemMonitor, SystemSnapshot};

const API_VERSION: u16 = 1;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
#[serde(deny_unknown_fields)]
pub struct StatusRequest {
    api_version: u16,
    client_name: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppStatus {
    api_version: u16,
    app_name: &'static str,
    app_version: &'static str,
    developer: &'static str,
    tagline: &'static str,
}

#[derive(Debug, Error, Serialize)]
#[serde(rename_all = "camelCase")]
#[error("{message}")]
pub struct IpcError {
    code: &'static str,
    message: String,
}

impl IpcError {
    fn invalid_request(message: impl Into<String>) -> Self {
        Self {
            code: "INVALID_REQUEST",
            message: message.into(),
        }
    }

    fn system_unavailable(message: impl Into<String>) -> Self {
        Self {
            code: "SYSTEM_UNAVAILABLE",
            message: message.into(),
        }
    }
}

#[tauri::command]
pub fn get_app_status(request: StatusRequest) -> Result<AppStatus, IpcError> {
    if request.api_version != API_VERSION {
        return Err(IpcError::invalid_request("Unsupported IPC API version."));
    }

    let client_name = request.client_name.trim();
    if client_name.is_empty()
        || client_name.len() > 32
        || !client_name
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_' | b'.'))
    {
        return Err(IpcError::invalid_request("Invalid IPC client name."));
    }

    tracing::debug!(client = client_name, "Application status requested");

    Ok(AppStatus {
        api_version: API_VERSION,
        app_name: "ALLEYCORE",
        app_version: env!("CARGO_PKG_VERSION"),
        developer: "The Green Alley",
        tagline: "Built For Better Performance.",
    })
}

#[tauri::command]
pub fn apply_fps_boost(mode: BoostMode) -> BoostResult {
    tracing::info!(?mode, "Applying FPS boost profile");
    optimizer::apply_fps_boost(mode)
}

#[tauri::command]
pub fn clean_ram() -> CleanResult {
    tracing::info!("Cleaning RAM working sets");
    optimizer::clean_ram_working_sets()
}

#[tauri::command]
pub fn clean_temp() -> CleanResult {
    tracing::info!("Cleaning temporary files");
    optimizer::clean_temp_files()
}

#[tauri::command]
pub fn relaunch_as_admin() -> Result<(), IpcError> {
    tracing::info!("Relaunching as administrator");
    optimizer::relaunch_as_admin().map_err(IpcError::system_unavailable)
}

#[tauri::command]
pub fn launch_game(
    exe_path: String,
    boost_mode: Option<BoostMode>,
) -> Result<Option<BoostResult>, IpcError> {
    tracing::info!(exe_path, ?boost_mode, "Launching game");
    optimizer::launch_game(&exe_path, boost_mode).map_err(IpcError::invalid_request)
}

#[cfg(test)]
mod tests {
    use super::{get_app_status, StatusRequest};

    #[test]
    fn returns_status_for_supported_request() {
        let response = get_app_status(StatusRequest {
            api_version: 1,
            client_name: "alleycore-ui".to_owned(),
        })
        .expect("supported request should succeed");

        assert_eq!(response.app_name, "ALLEYCORE");
        assert_eq!(response.api_version, 1);
    }

    #[test]
    fn rejects_unsupported_api_version() {
        let error = get_app_status(StatusRequest {
            api_version: 2,
            client_name: "alleycore-ui".to_owned(),
        })
        .expect_err("unsupported version should fail");

        assert_eq!(error.code, "INVALID_REQUEST");
    }

    #[test]
    fn rejects_empty_client_name() {
        let error = get_app_status(StatusRequest {
            api_version: 1,
            client_name: " ".to_owned(),
        })
        .expect_err("empty client name should fail");

        assert_eq!(error.code, "INVALID_REQUEST");
    }

    #[test]
    fn rejects_client_name_with_unsupported_characters() {
        let error = get_app_status(StatusRequest {
            api_version: 1,
            client_name: "alleycore ui".to_owned(),
        })
        .expect_err("client names must use the documented identifier characters");

        assert_eq!(error.code, "INVALID_REQUEST");
    }

    #[test]
    fn rejects_client_name_longer_than_32_bytes() {
        let error = get_app_status(StatusRequest {
            api_version: 1,
            client_name: "a".repeat(33),
        })
        .expect_err("oversized client names should fail");

        assert_eq!(error.code, "INVALID_REQUEST");
    }
}

#[tauri::command]
pub async fn get_system_snapshot(
    app: tauri::AppHandle,
    monitor: State<'_, SystemMonitor>,
) -> Result<SystemSnapshot, IpcError> {
    let monitor = monitor.inner().clone();
    let snapshot = tokio::task::spawn_blocking(move || monitor.snapshot())
        .await
        .map_err(|_| IpcError::system_unavailable("System snapshot task failed."))?
        .map_err(|error| IpcError::system_unavailable(error))?;

    let memory_percent = if snapshot.total_memory_bytes > 0 {
        (snapshot.used_memory_bytes as f64 / snapshot.total_memory_bytes as f64) * 100.0
    } else {
        0.0
    };

    if snapshot.cpu_usage_percent >= 98.0 && memory_percent >= 95.0 {
        tracing::error!(
            cpu = snapshot.cpu_usage_percent,
            memory_percent,
            "Critical system overload detected; stopping AlleyCore"
        );
        app.exit(0);
    }

    Ok(snapshot)
}