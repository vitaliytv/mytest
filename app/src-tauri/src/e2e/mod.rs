//! Tauri-команди перегляду й запуску e2e-сценаріїв Playwright із зовнішнього репозиторію `manager`.
//!
//! Читання файлів і спавн процесу навмисно живуть у Rust, а не в JS: так не потрібні ані
//! fs-scope на довільний абсолютний шлях, ані `@tauri-apps/plugin-shell` — кастомні
//! `#[tauri::command]` не проходять через capability-перевірки Tauri v2 (ті обмежують
//! лише команди плагінів). Уся ж перевірка входу зосереджена в [`repo`].

mod repo;
mod run;
mod scan;

pub use run::RunOutcome;
pub use scan::Scenario;

use crate::error::CommandError;

/// Абсолютний шлях до налаштованого репозиторію `manager` — UI показує його і в помилках.
#[tauri::command]
pub async fn e2e_repo_root() -> Result<String, CommandError> {
    Ok(repo::repo_root()?.display().to_string())
}

/// Список сценаріїв (каталоги `site/e2e/*/spec.js`) із наявними мовами описів.
#[tauri::command]
pub async fn e2e_list_scenarios() -> Result<Vec<Scenario>, CommandError> {
    let root = repo::repo_root()?;
    scan::list_scenarios(&repo::e2e_dir(&root))
}

/// Вміст `site/e2e/<slug>/<lang>.feature.md` як текст — рендер у HTML лишається на боці UI.
#[tauri::command]
pub async fn e2e_read_feature(slug: String, lang: String) -> Result<String, CommandError> {
    let root = repo::repo_root()?;
    let path = repo::feature_path(&root, &slug, &lang)?;
    std::fs::read_to_string(&path).map_err(|e| {
        CommandError::new("featureUnreadable")
            .with("path", path.display())
            .with("reason", e)
    })
}

/// Запускає `bunx playwright test e2e/<slug>/spec.js` у `<manager>/site` і повертає результат прогону.
#[tauri::command]
pub async fn e2e_run_spec(slug: String) -> Result<RunOutcome, CommandError> {
    let root = repo::repo_root()?;
    run::run_spec(&repo::site_dir(&root), &slug).await
}
