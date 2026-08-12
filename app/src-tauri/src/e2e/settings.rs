//! Збережений список Playwright-проєктів і вибраний із них.
//!
//! Проєкт — це каталог із `playwright.config.*` (напр. `<repo>/site`); список живе у
//! JSON-файлі в конфіг-каталозі застосунку і переживає перезапуск. Він же працює як
//! allowlist: решта команд приймає лише шлях, який уже є в цьому списку, тож навіть
//! скомпрометований frontend не змусить бекенд читати довільний каталог диска.

use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

use crate::error::CommandError;

/// Ім'я файлу зі списком проєктів у конфіг-каталозі застосунку.
pub const SETTINGS_FILE: &str = "e2e-projects.json";

/// Каталоги-обгортки, чиє ім'я нічого не каже про проєкт — для підпису беремо ще й батька.
const GENERIC_DIR_NAMES: [&str; 6] = ["site", "web", "app", "www", "frontend", "client"];

/// Один зареєстрований Playwright-проєкт.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Project {
    /// Абсолютний шлях до каталогу з `playwright.config.*`.
    pub path: String,
    /// Людиночитний підпис для випадайки, виведений зі шляху.
    pub label: String,
}

/// Список проєктів і вибраний із них — усе, що застосунок пам'ятає між запусками.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default)]
pub struct Settings {
    pub projects: Vec<Project>,
    /// Шлях вибраного проєкту; `None`, якщо список порожній.
    pub selected: Option<String>,
}

/// Будує підпис зі шляху: `…/manager/site` → `manager (site)`, `…/shop-front` → `shop-front`.
pub fn label_for(path: &Path) -> String {
    let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
        return path.display().to_string();
    };
    let parent = path
        .parent()
        .and_then(|p| p.file_name())
        .and_then(|n| n.to_str());
    match parent {
        Some(parent) if GENERIC_DIR_NAMES.contains(&name) => format!("{parent} ({name})"),
        _ => name.to_owned(),
    }
}

impl Settings {
    /// Додає проєкт (ідемпотентно) і робить його вибраним.
    pub fn add(&mut self, path: &Path) {
        let path_str = path.display().to_string();
        if !self.projects.iter().any(|p| p.path == path_str) {
            self.projects.push(Project {
                label: label_for(path),
                path: path_str.clone(),
            });
            self.projects.sort_by(|a, b| a.label.cmp(&b.label));
        }
        self.selected = Some(path_str);
    }

    /// Прибирає проєкт зі списку; якщо він був вибраним — вибір переходить на перший наявний.
    pub fn remove(&mut self, path: &str) {
        self.projects.retain(|p| p.path != path);
        if self.selected.as_deref() == Some(path) {
            self.selected = self.projects.first().map(|p| p.path.clone());
        }
    }

    /// Робить проєкт вибраним; незареєстрований шлях — помилка.
    pub fn select(&mut self, path: &str) -> Result<(), CommandError> {
        if !self.projects.iter().any(|p| p.path == path) {
            return Err(CommandError::new("projectNotRegistered").with("path", path));
        }
        self.selected = Some(path.to_owned());
        Ok(())
    }

    /// Звіряє шлях зі списком — єдиний вхід до ФС для решти команд.
    pub fn resolve(&self, path: &str) -> Result<PathBuf, CommandError> {
        if self.projects.iter().any(|p| p.path == path) {
            Ok(PathBuf::from(path))
        } else {
            Err(CommandError::new("projectNotRegistered").with("path", path))
        }
    }
}

/// Читає список із `<config_dir>/e2e-projects.json`; відсутній чи биткий файл — порожній список.
pub fn load(config_dir: &Path) -> Settings {
    std::fs::read_to_string(config_dir.join(SETTINGS_FILE))
        .ok()
        .and_then(|raw| serde_json::from_str(&raw).ok())
        .unwrap_or_default()
}

/// Записує список у `<config_dir>/e2e-projects.json`, створивши каталог за потреби.
pub fn save(config_dir: &Path, settings: &Settings) -> Result<(), CommandError> {
    std::fs::create_dir_all(config_dir).map_err(|e| {
        CommandError::new("configDirNotCreated")
            .with("path", config_dir.display())
            .with("reason", e)
    })?;
    let raw = serde_json::to_string_pretty(settings)
        .map_err(|e| CommandError::new("settingsNotSaved").with("reason", e))?;
    std::fs::write(config_dir.join(SETTINGS_FILE), raw)
        .map_err(|e| CommandError::new("settingsNotSaved").with("reason", e))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Список із двома проєктами, вибраний — другий.
    fn two_projects() -> Settings {
        let mut s = Settings::default();
        s.add(Path::new("/w/manager/site"));
        s.add(Path::new("/w/shop-front"));
        s
    }

    #[test]
    fn label_uses_parent_for_generic_wrapper_dirs() {
        assert_eq!(
            label_for(Path::new("/w/efes/manager/site")),
            "manager (site)"
        );
        assert_eq!(label_for(Path::new("/w/acme/web")), "acme (web)");
    }

    #[test]
    fn label_is_plain_basename_for_distinctive_dirs() {
        assert_eq!(label_for(Path::new("/w/shop-front")), "shop-front");
    }

    #[test]
    fn add_registers_selects_and_sorts() {
        let s = two_projects();

        assert_eq!(
            s.projects
                .iter()
                .map(|p| p.label.as_str())
                .collect::<Vec<_>>(),
            vec!["manager (site)", "shop-front"]
        );
        assert_eq!(s.selected.as_deref(), Some("/w/shop-front"));
    }

    #[test]
    fn add_is_idempotent_but_selects_again() {
        let mut s = two_projects();

        s.add(Path::new("/w/manager/site"));

        assert_eq!(s.projects.len(), 2);
        assert_eq!(s.selected.as_deref(), Some("/w/manager/site"));
    }

    #[test]
    fn remove_moves_selection_to_first_remaining() {
        let mut s = two_projects();

        s.remove("/w/shop-front");

        assert_eq!(s.projects.len(), 1);
        assert_eq!(s.selected.as_deref(), Some("/w/manager/site"));
    }

    #[test]
    fn remove_last_project_clears_selection() {
        let mut s = Settings::default();
        s.add(Path::new("/w/only"));

        s.remove("/w/only");

        assert_eq!(s.projects, vec![]);
        assert_eq!(s.selected, None);
    }

    #[test]
    fn remove_keeps_selection_when_another_project_goes() {
        let mut s = two_projects();

        s.remove("/w/manager/site");

        assert_eq!(s.selected.as_deref(), Some("/w/shop-front"));
    }

    #[test]
    fn select_rejects_unregistered_path() {
        let mut s = two_projects();

        assert!(s.select("/w/manager/site").is_ok());
        assert_eq!(s.selected.as_deref(), Some("/w/manager/site"));
        assert!(s.select("/etc").is_err());
    }

    #[test]
    fn resolve_is_an_allowlist() {
        let s = two_projects();

        assert_eq!(
            s.resolve("/w/shop-front").unwrap(),
            PathBuf::from("/w/shop-front")
        );
        assert!(s.resolve("/etc/passwd").is_err());
        assert!(s.resolve("/w/shop-front/../../etc").is_err());
    }

    #[test]
    fn load_returns_empty_for_missing_or_corrupt_file() {
        let tmp = tempfile::tempdir().unwrap();

        assert_eq!(load(tmp.path()), Settings::default());

        std::fs::write(tmp.path().join(SETTINGS_FILE), "{ not json").unwrap();
        assert_eq!(load(tmp.path()), Settings::default());
    }

    #[test]
    fn save_then_load_round_trips() {
        let tmp = tempfile::tempdir().unwrap();
        let nested = tmp.path().join("does/not/exist/yet");
        let settings = two_projects();

        save(&nested, &settings).unwrap();

        assert_eq!(load(&nested), settings);
    }
}
