//! Валідація каталогу, який користувач додає як Playwright-проєкт.
//!
//! Проєкт — каталог із `playwright.config.*`; де саме в ньому лежать тести, вирішує
//! `testDir` із того ж конфіга ([`super::config`]), а не зашита конвенція. Звідси й межа
//! цього модуля: він відповідає лише на питання «чи це взагалі Playwright-проєкт» і
//! «чи це мова, якою бувають описи», а пошук самих сценаріїв — у [`super::scan`].

use std::path::Path;

use crate::error::CommandError;

/// Мови, якими існують `<lang>.feature.md`-описи сценаріїв.
pub const LANGS: [&str; 3] = ["uk", "en", "tr"];

/// Пропускає лише каталог, який справді виглядає як Playwright-проєкт.
pub fn validate_project_dir(project: &Path) -> Result<(), CommandError> {
    if !project.is_absolute() {
        return Err(CommandError::new("projectPathNotAbsolute").with("path", project.display()));
    }
    if !project.is_dir() {
        return Err(CommandError::new("projectDirMissing").with("path", project.display()));
    }
    if super::config::find(project).is_none() {
        return Err(CommandError::new("notPlaywrightProject").with("path", project.display()));
    }
    Ok(())
}

/// Пропускає лише мови зі списку [`LANGS`].
pub fn validate_lang(lang: &str) -> Result<(), CommandError> {
    if LANGS.contains(&lang) {
        Ok(())
    } else {
        Err(CommandError::new("unsupportedLang")
            .with("lang", lang)
            .with("supported", LANGS.join(", ")))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Каталог із `playwright.config.js` усередині.
    fn project_with_config() -> tempfile::TempDir {
        let tmp = tempfile::tempdir().unwrap();
        std::fs::write(tmp.path().join("playwright.config.js"), "export default {}").unwrap();
        tmp
    }

    #[test]
    fn validate_project_dir_accepts_real_playwright_project() {
        let tmp = project_with_config();
        assert!(validate_project_dir(tmp.path()).is_ok());
    }

    #[test]
    fn dir_without_config_is_not_a_project() {
        let tmp = tempfile::tempdir().unwrap();

        let err = validate_project_dir(tmp.path()).unwrap_err();

        assert_eq!(err.code, "notPlaywrightProject");
        assert_eq!(
            err.param("path"),
            Some(tmp.path().display().to_string().as_str())
        );
    }

    #[test]
    fn validate_project_dir_rejects_relative_and_missing() {
        assert!(validate_project_dir(Path::new("relative/site")).is_err());
        assert!(validate_project_dir(Path::new("/nonexistent/site/xyz")).is_err());
    }

    #[test]
    fn validate_lang_accepts_only_known_langs() {
        for lang in LANGS {
            assert!(validate_lang(lang).is_ok(), "{lang}");
        }
        assert!(validate_lang("ru").is_err());
        assert!(validate_lang("../uk").is_err());
    }
}
