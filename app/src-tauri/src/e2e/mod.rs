//! Tauri-команди перегляду й запуску e2e-сценаріїв Playwright із зовнішніх проєктів.
//!
//! Читання файлів і спавн процесу навмисно живуть у Rust, а не в JS: так не потрібні ані
//! fs-scope на довільний абсолютний шлях, ані `@tauri-apps/plugin-shell` — кастомні
//! `#[tauri::command]` не проходять через capability-перевірки Tauri v2 (ті обмежують
//! лише команди плагінів).
//!
//! Замість цього межу тримають два шари: [`settings`] як allowlist каталогів (у ФС
//! потрапляє лише шлях, який користувач сам додав через нативний діалог) і [`project`]
//! як валідація `slug`/`lang` до звернення до диска.

mod project;
mod run;
mod scan;
mod settings;

use std::path::PathBuf;

use tauri::Manager;

pub use run::RunOutcome;
pub use scan::Scenario;
pub use settings::Settings;

/// Каталог, у якому лежить збережений список проєктів.
fn config_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_config_dir()
        .map_err(|e| format!("не вдалося визначити конфіг-каталог застосунку: {e}"))
}

/// Читає список, застосовує до нього зміну і зберігає результат.
fn update_settings(
    app: &tauri::AppHandle,
    change: impl FnOnce(&mut Settings) -> Result<(), String>,
) -> Result<Settings, String> {
    let dir = config_dir(app)?;
    let mut current = settings::load(&dir);
    change(&mut current)?;
    settings::save(&dir, &current)?;
    Ok(current)
}

/// Збережений список Playwright-проєктів і вибраний із них.
#[tauri::command]
pub async fn e2e_list_projects(app: tauri::AppHandle) -> Result<Settings, String> {
    Ok(settings::load(&config_dir(&app)?))
}

/// Реєструє каталог Playwright-проєкту (обраний у нативному діалозі) і робить його вибраним.
#[tauri::command]
pub async fn e2e_add_project(app: tauri::AppHandle, path: String) -> Result<Settings, String> {
    let dir = PathBuf::from(&path);
    project::validate_project_dir(&dir)?;
    update_settings(&app, |s| {
        s.add(&dir);
        Ok(())
    })
}

/// Прибирає проєкт зі списку; вибір переходить на перший наявний.
#[tauri::command]
pub async fn e2e_remove_project(app: tauri::AppHandle, path: String) -> Result<Settings, String> {
    update_settings(&app, |s| {
        s.remove(&path);
        Ok(())
    })
}

/// Запам'ятовує вибраний проєкт, щоб він відновився після перезапуску.
#[tauri::command]
pub async fn e2e_select_project(app: tauri::AppHandle, path: String) -> Result<Settings, String> {
    update_settings(&app, |s| s.select(&path))
}

/// Список сценаріїв проєкту (каталоги `e2e/*/spec.js`) із наявними мовами описів.
#[tauri::command]
pub async fn e2e_list_scenarios(
    app: tauri::AppHandle,
    project: String,
) -> Result<Vec<Scenario>, String> {
    let dir = settings::load(&config_dir(&app)?).resolve(&project)?;
    scan::list_scenarios(&project::e2e_dir(&dir))
}

/// Вміст `e2e/<slug>/<lang>.feature.md` як текст — рендер у HTML лишається на боці UI.
#[tauri::command]
pub async fn e2e_read_feature(
    app: tauri::AppHandle,
    project: String,
    slug: String,
    lang: String,
) -> Result<String, String> {
    let dir = settings::load(&config_dir(&app)?).resolve(&project)?;
    let path = project::feature_path(&dir, &slug, &lang)?;
    std::fs::read_to_string(&path)
        .map_err(|e| format!("не вдалося прочитати {}: {e}", path.display()))
}

/// Запускає `bunx playwright test e2e/<slug>/spec.js` у каталозі проєкту і повертає результат.
#[tauri::command]
pub async fn e2e_run_spec(
    app: tauri::AppHandle,
    project: String,
    slug: String,
) -> Result<RunOutcome, String> {
    let dir = settings::load(&config_dir(&app)?).resolve(&project)?;
    run::run_spec(&dir, &slug).await
}
