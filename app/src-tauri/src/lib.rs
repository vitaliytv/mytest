//! Tauri backend entry point: реєструє плагіни (opener, dialog, http,
//! window-state, updater, process, mcp-bridge), generic-команди
//! `app_open_url`/`app_set_title` і команди фіч з окремих модулів (напр. [`e2e`]).

use tauri::Manager;
use tauri_plugin_opener::OpenerExt;

mod e2e;

#[tauri::command]
fn app_open_url(app: tauri::AppHandle, url: String) -> Result<(), String> {
    app.opener()
        .open_url(&url, None::<&str>)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn app_set_title(app: tauri::AppHandle, title: String) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.set_title(&title);
    }
}

/// Будує та запускає Tauri-застосунок: реєструє плагіни й invoke-handler,
/// потім блокує потік до завершення роботи вікна.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_http::init());

    #[cfg(desktop)]
    let builder = builder.plugin(
        tauri_plugin_window_state::Builder::default()
            .with_state_flags(
                tauri_plugin_window_state::StateFlags::all()
                    & !tauri_plugin_window_state::StateFlags::MAXIMIZED,
            )
            .build(),
    );

    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_updater::Builder::new().build());

    // relaunch() після встановлення оновлення — щоб застосунок сам
    // перезапустився в нову версію, а не чекав ручного рестарту.
    let builder = builder.plugin(tauri_plugin_process::init());

    #[cfg(debug_assertions)]
    let builder = builder.plugin(tauri_plugin_mcp_bridge::init());

    builder
        .setup(|app| {
            // Maximize after window-state plugin finishes restoring geometry.
            #[cfg(desktop)]
            {
                let handle2 = app.handle().clone();
                tauri::async_runtime::spawn(async move {
                    tokio::time::sleep(std::time::Duration::from_millis(300)).await;
                    if let Some(w) = handle2.get_webview_window("main") {
                        let _ = w.maximize();
                    }
                });
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            app_open_url,
            app_set_title,
            e2e::e2e_list_projects,
            e2e::e2e_add_project,
            e2e::e2e_remove_project,
            e2e::e2e_select_project,
            e2e::e2e_list_scenarios,
            e2e::e2e_read_feature,
            e2e::e2e_run_spec
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
