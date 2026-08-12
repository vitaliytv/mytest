//! Tauri-команди перегляду й запуску e2e-сценаріїв Playwright із зовнішніх проєктів.
//!
//! Читання файлів і спавн процесу навмисно живуть у Rust, а не в JS: так не потрібні ані
//! fs-scope на довільний абсолютний шлях, ані `@tauri-apps/plugin-shell` — кастомні
//! `#[tauri::command]` не проходять через capability-перевірки Tauri v2 (ті обмежують
//! лише команди плагінів).
//!
//! Замість цього межу тримають два шари: [`settings`] як allowlist каталогів (у ФС
//! потрапляє лише шлях, який користувач сам додав через нативний діалог) і [`scan`], через
//! який проходить кожен `slug` з UI — у ФС іде не рядок фронтенду, а шлях уже знайденого
//! на диску тест-файлу.

mod config;
mod project;
mod run;
mod scan;
mod settings;

use std::path::{Path, PathBuf};

use tauri::Manager;

use crate::error::CommandError;

pub use run::RunOutcome;
pub use scan::Scenario;
pub use settings::Settings;

/// Каталог, у якому лежить збережений список проєктів.
fn config_dir(app: &tauri::AppHandle) -> Result<PathBuf, CommandError> {
    app.path()
        .app_config_dir()
        .map_err(|e| CommandError::new("configDirUnknown").with("reason", e))
}

/// Читає список, застосовує до нього зміну і зберігає результат.
fn update_settings(
    app: &tauri::AppHandle,
    change: impl FnOnce(&mut Settings) -> Result<(), CommandError>,
) -> Result<Settings, CommandError> {
    let dir = config_dir(app)?;
    let mut current = settings::load(&dir);
    change(&mut current)?;
    settings::save(&dir, &current)?;
    Ok(current)
}

/// Збережений список Playwright-проєктів і вибраний із них.
#[tauri::command]
pub async fn e2e_list_projects(app: tauri::AppHandle) -> Result<Settings, CommandError> {
    Ok(settings::load(&config_dir(&app)?))
}

/// Реєструє каталог Playwright-проєкту (обраний у нативному діалозі) і робить його вибраним.
#[tauri::command]
pub async fn e2e_add_project(
    app: tauri::AppHandle,
    path: String,
) -> Result<Settings, CommandError> {
    let dir = PathBuf::from(&path);
    project::validate_project_dir(&dir)?;
    update_settings(&app, |s| {
        s.add(&dir);
        Ok(())
    })
}

/// Прибирає проєкт зі списку; вибір переходить на перший наявний.
#[tauri::command]
pub async fn e2e_remove_project(
    app: tauri::AppHandle,
    path: String,
) -> Result<Settings, CommandError> {
    update_settings(&app, |s| {
        s.remove(&path);
        Ok(())
    })
}

/// Запам'ятовує вибраний проєкт, щоб він відновився після перезапуску.
#[tauri::command]
pub async fn e2e_select_project(
    app: tauri::AppHandle,
    path: String,
) -> Result<Settings, CommandError> {
    update_settings(&app, |s| s.select(&path))
}

/// Каталог зареєстрованого проєкту зі списку — вхідна точка до ФС для команд нижче.
fn project_dir(app: &tauri::AppHandle, project: &str) -> Result<PathBuf, CommandError> {
    settings::load(&config_dir(app)?).resolve(project)
}

/// Зіставляє `slug` з UI зі сценарієм, який реально є на диску.
fn find_scenario(dir: &Path, slug: &str) -> Result<Scenario, CommandError> {
    scan::list_scenarios(dir)?
        .into_iter()
        .find(|s| s.slug == slug)
        .ok_or_else(|| CommandError::new("scenarioNotFound").with("slug", slug))
}

/// Список сценаріїв проєкту — тест-файли під `testDir` із наявними мовами описів.
#[tauri::command]
pub async fn e2e_list_scenarios(
    app: tauri::AppHandle,
    project: String,
) -> Result<Vec<Scenario>, CommandError> {
    scan::list_scenarios(&project_dir(&app, &project)?)
}

/// Вміст `<lang>.feature.md` сценарію як текст — рендер у HTML лишається на боці UI.
#[tauri::command]
pub async fn e2e_read_feature(
    app: tauri::AppHandle,
    project: String,
    slug: String,
    lang: String,
) -> Result<String, CommandError> {
    let dir = project_dir(&app, &project)?;
    let scenario = find_scenario(&dir, &slug)?;
    let path = scan::feature_path(&dir, &scenario, &lang)?;
    std::fs::read_to_string(&path).map_err(|e| {
        CommandError::new("featureUnreadable")
            .with("path", path.display())
            .with("reason", e)
    })
}

/// Запускає `bunx playwright test <spec>` у каталозі проєкту і повертає результат.
#[tauri::command]
pub async fn e2e_run_spec(
    app: tauri::AppHandle,
    project: String,
    slug: String,
) -> Result<RunOutcome, CommandError> {
    let dir = project_dir(&app, &project)?;
    let scenario = find_scenario(&dir, &slug)?;
    run::run_spec(&dir, &scenario.spec).await
}
