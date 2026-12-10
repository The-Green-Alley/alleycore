use std::process::Command;

use serde::{Deserialize, Serialize};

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
        .map_err(|err| format!("{program} failed to start: {err}"))?;

    if output.status.success() {
        Ok(())
    } else {
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_owned();
        let stdout = String::from_utf8_lossy(&output.stdout).trim().to_owned();
        let detail = if !stderr.is_empty() { stderr } else { stdout };
        Err(if detail.is_empty() {
            format!("{program} exited with status {}", output.status)
        } else {
            detail
        })
    }
}

pub fn apply_fps_boost(mode: BoostMode) -> BoostResult {
    let mut applied_actions = Vec::new();
    let mut warnings = Vec::new();

    #[cfg(target_os = "windows")]
    {
        const HIGH_PERF_GUID: &str = "8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c";
        const ULTIMATE_PERF_GUID: &str = "e9a42b02-d5df-448d-aa00-03f14749eb61";

        match mode {
            BoostMode::Light => {
                match run_cmd("powercfg", &["/setactive", HIGH_PERF_GUID]) {
                    Ok(()) => applied_actions.push("Switched power plan to High Performance".to_owned()),
                    Err(err) => warnings.push(format!("Power plan: {err}")),
                }
            }
            BoostMode::Balanced => {
                match run_cmd("powercfg", &["/setactive", HIGH_PERF_GUID]) {
                    Ok(()) => applied_actions.push("Switched power plan to High Performance".to_owned()),
                    Err(err) => warnings.push(format!("Power plan: {err}")),
                }
                match run_cmd("ipconfig", &["/flushdns"]) {
                    Ok(()) => applied_actions.push("Flushed Windows DNS resolver cache".to_owned()),
                    Err(err) => warnings.push(format!("DNS flush: {err}")),
                }
            }
            BoostMode::High => {
                match run_cmd("powercfg", &["/setactive", ULTIMATE_PERF_GUID]) {
                    Ok(()) => {
                        applied_actions.push("Switched power plan to Ultimate Performance".to_owned())
                    }
                    Err(_) => match run_cmd("powercfg", &["/setactive", HIGH_PERF_GUID]) {
                        Ok(()) => applied_actions
                            .push("Switched power plan to High Performance (fallback)".to_owned()),
                        Err(err) => warnings.push(format!("Power plan: {err}")),
                    },
                }
                match run_cmd("ipconfig", &["/flushdns"]) {
                    Ok(()) => applied_actions.push("Flushed Windows DNS resolver cache".to_owned()),
                    Err(err) => warnings.push(format!("DNS flush: {err}")),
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
                        applied_actions.push("Disabled background Game DVR capture".to_owned())
                    }
                    Err(err) => warnings.push(format!("Game DVR: {err}")),
                }
            }
        }
    }

    #[cfg(not(target_os = "windows"))]
    {
        warnings.push("FPS Boost system tweaks are only supported on Windows.".to_owned());
    }

    BoostResult {
        mode,
        applied_actions,
        warnings,
    }
}
