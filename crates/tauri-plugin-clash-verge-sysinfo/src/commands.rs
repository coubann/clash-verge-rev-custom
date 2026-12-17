use std::collections::BTreeSet;

use parking_lot::RwLock;
use serde::Serialize;
use sysinfo::{ProcessesToUpdate, System};
use tauri::{AppHandle, Runtime, State, command};
use tauri_plugin_clipboard_manager::ClipboardExt as _;

use crate::Platform;

#[derive(Serialize, specta::Type)]
pub struct SystemInfo {
    pub system_name: String,
    pub system_version: String,
}

impl From<&Platform> for SystemInfo {
    fn from(platform: &Platform) -> Self {
        Self {
            system_name: platform.sysinfo.system_name.clone(),
            system_version: platform.sysinfo.system_version.clone(),
        }
    }
}

#[command]
#[specta::specta]
pub fn get_system_info(state: State<'_, RwLock<Platform>>) -> Result<SystemInfo, String> {
    let platform = state.inner().read();
    Ok(SystemInfo::from(&*platform))
}

#[derive(Serialize, specta::Type)]
pub struct RunningProcess {
    pub name: String,
    pub path: Option<String>,
}

/// Lists distinct running processes without exposing command-line arguments.
#[command]
#[specta::specta]
pub fn get_running_processes() -> Result<Vec<RunningProcess>, String> {
    let mut system = System::new().map_err(|error| error.to_string())?;
    system.refresh_processes(ProcessesToUpdate::All, true);

    let mut seen = BTreeSet::new();
    let mut processes = Vec::new();
    for process in system.processes().values() {
        let name = process.name().to_string_lossy().trim().to_string();
        if name.is_empty() {
            continue;
        }
        let path = process
            .exe()
            .map(|path| path.to_string_lossy().trim().to_string())
            .filter(|path| !path.is_empty());
        let key = (name.to_lowercase(), path.as_ref().map(|path| path.to_lowercase()));
        if seen.insert(key) {
            processes.push(RunningProcess { name, path });
        }
    }
    processes.sort_by(|a, b| {
        a.name
            .to_lowercase()
            .cmp(&b.name.to_lowercase())
            .then_with(|| a.path.cmp(&b.path))
    });
    Ok(processes)
}

/// 获取应用的运行时间（毫秒）
#[command]
#[specta::specta]
pub fn get_app_uptime(state: State<'_, RwLock<Platform>>) -> Result<u128, String> {
    Ok(state.inner().read().appinfo.app_startup_time.elapsed().as_millis())
}

#[command]
#[specta::specta]
pub fn export_diagnostic_info<R: Runtime>(
    app_handle: AppHandle<R>,
    state: State<'_, RwLock<Platform>>,
) -> Result<(), String> {
    let info = state.inner().read().to_string();
    let clipboard = app_handle.clipboard();
    clipboard.write_text(info).map_err(|error| error.to_string())
}
