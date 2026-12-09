mod commands;
mod logging;
mod optimizer;
mod system;

pub fn run() -> Result<(), Box<dyn std::error::Error>> {
    logging::init()?;

    tauri::Builder::default()
        .manage(system::SystemMonitor::new())
        .invoke_handler(tauri::generate_handler![
            commands::get_app_status,
            commands::get_system_snapshot,
            commands::apply_fps_boost
        ])
        .run(tauri::generate_context!())?;

    Ok(())
}