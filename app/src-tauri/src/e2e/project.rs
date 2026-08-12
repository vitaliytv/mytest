//! Розкладка Playwright-проєкту і валідація входу з UI.
//!
//! Проєкт — каталог із `playwright.config.*`; сценарії лежать під ним у `e2e/<slug>/`
//! (`spec.js` + `<lang>.feature.md`). Сам шлях до проєкту приходить із збереженого
//! списку ([`super::settings`]), а `slug`/`lang` валідуються ДО будь-якого звернення
//! до файлової системи — це і є межа, що не пускає `../` з UI у `fs::read_to_string`.

use std::path::{Path, PathBuf};

/// Мови, якими існують `<lang>.feature.md`-описи сценаріїв.
pub const LANGS: [&str; 3] = ["uk", "en", "tr"];

/// Розширення, з якими Playwright приймає свій конфіг — маркер каталогу проєкту.
const CONFIG_EXTENSIONS: [&str; 4] = ["js", "mjs", "ts", "mts"];

/// Максимальна довжина `slug` — сценарії іменуються коротко, довше значення завжди помилка.
const MAX_SLUG_LEN: usize = 100;

/// Каталог зі сценаріями всередині проєкту (`testDir` за конвенцією репозиторіїв nitra).
pub fn e2e_dir(project: &Path) -> PathBuf {
    project.join("e2e")
}

/// Чи є в каталозі `playwright.config.*` — те, що робить його Playwright-проєктом.
pub fn has_playwright_config(project: &Path) -> bool {
    CONFIG_EXTENSIONS
        .iter()
        .any(|ext| project.join(format!("playwright.config.{ext}")).is_file())
}

/// Пропускає лише каталог, який справді виглядає як Playwright-проєкт.
pub fn validate_project_dir(project: &Path) -> Result<(), String> {
    if !project.is_absolute() {
        return Err(format!(
            "шлях до проєкту має бути абсолютним: {}",
            project.display()
        ));
    }
    if !project.is_dir() {
        return Err(format!("каталог не існує: {}", project.display()));
    }
    if !has_playwright_config(project) {
        return Err(format!(
            "у {} немає playwright.config.* — обери каталог самого Playwright-проєкту (напр. <репо>/site)",
            project.display()
        ));
    }
    Ok(())
}

/// Пропускає лише `slug` вигляду `notify-plan`: без роздільників шляху, `..` і верхнього регістру.
pub fn validate_slug(slug: &str) -> Result<(), String> {
    if slug.is_empty() || slug.len() > MAX_SLUG_LEN {
        return Err(format!("некоректний slug сценарію: {slug:?}"));
    }
    if !slug
        .chars()
        .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-' || c == '_')
    {
        return Err(format!("некоректний slug сценарію: {slug:?}"));
    }
    Ok(())
}

/// Пропускає лише мови зі списку [`LANGS`].
pub fn validate_lang(lang: &str) -> Result<(), String> {
    if LANGS.contains(&lang) {
        Ok(())
    } else {
        Err(format!(
            "непідтримувана мова: {lang:?} (доступні: {})",
            LANGS.join(", ")
        ))
    }
}

/// Шлях до `e2e/<slug>/<lang>.feature.md` після валідації обох сегментів.
pub fn feature_path(project: &Path, slug: &str, lang: &str) -> Result<PathBuf, String> {
    validate_slug(slug)?;
    validate_lang(lang)?;
    Ok(e2e_dir(project)
        .join(slug)
        .join(format!("{lang}.feature.md")))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Каталог із `playwright.config.<ext>` усередині.
    fn project_with_config(ext: &str) -> tempfile::TempDir {
        let tmp = tempfile::tempdir().unwrap();
        std::fs::write(
            tmp.path().join(format!("playwright.config.{ext}")),
            "export default {}",
        )
        .unwrap();
        tmp
    }

    #[test]
    fn e2e_dir_is_nested_under_project() {
        assert_eq!(
            e2e_dir(Path::new("/w/manager/site")),
            PathBuf::from("/w/manager/site/e2e")
        );
    }

    #[test]
    fn config_is_detected_for_every_supported_extension() {
        for ext in CONFIG_EXTENSIONS {
            let tmp = project_with_config(ext);
            assert!(has_playwright_config(tmp.path()), "{ext}");
        }
    }

    #[test]
    fn dir_without_config_is_not_a_project() {
        let tmp = tempfile::tempdir().unwrap();

        assert!(!has_playwright_config(tmp.path()));
        let err = validate_project_dir(tmp.path()).unwrap_err();
        assert!(err.contains("playwright.config"), "{err}");
    }

    #[test]
    fn validate_project_dir_accepts_real_playwright_project() {
        let tmp = project_with_config("js");
        assert!(validate_project_dir(tmp.path()).is_ok());
    }

    #[test]
    fn validate_project_dir_rejects_relative_and_missing() {
        assert!(validate_project_dir(Path::new("relative/site")).is_err());
        assert!(validate_project_dir(Path::new("/nonexistent/site/xyz")).is_err());
    }

    #[test]
    fn validate_slug_accepts_real_scenario_names() {
        for slug in ["notify-plan", "route_leave_filters", "survey", "e2e10"] {
            assert!(validate_slug(slug).is_ok(), "{slug}");
        }
    }

    #[test]
    fn validate_slug_rejects_traversal_and_separators() {
        for slug in [
            "",
            "..",
            "../fixtures",
            "a/b",
            "a\\b",
            "Notify",
            "a b",
            "a.b",
        ] {
            assert!(validate_slug(slug).is_err(), "{slug:?} мав бути відхилений");
        }
    }

    #[test]
    fn validate_slug_rejects_overlong_value() {
        assert!(validate_slug(&"a".repeat(MAX_SLUG_LEN + 1)).is_err());
    }

    #[test]
    fn validate_lang_accepts_only_known_langs() {
        for lang in LANGS {
            assert!(validate_lang(lang).is_ok(), "{lang}");
        }
        assert!(validate_lang("ru").is_err());
        assert!(validate_lang("../uk").is_err());
    }

    #[test]
    fn feature_path_builds_expected_layout() {
        let path = feature_path(Path::new("/w/manager/site"), "notify-plan", "tr").unwrap();
        assert_eq!(
            path,
            PathBuf::from("/w/manager/site/e2e/notify-plan/tr.feature.md")
        );
    }

    #[test]
    fn feature_path_propagates_validation_errors() {
        assert!(feature_path(Path::new("/w/site"), "../etc", "uk").is_err());
        assert!(feature_path(Path::new("/w/site"), "notify-plan", "de").is_err());
    }
}
