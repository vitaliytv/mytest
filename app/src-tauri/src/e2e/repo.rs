//! Резолв кореня зовнішнього репозиторію `manager` та побудова шляхів до e2e-сценаріїв.
//! Шлях приходить лише з конфігурації (env), ніколи не задається жорстко в коді, а `slug`/`lang`
//! валідуються ДО будь-якого звернення до файлової системи — це і є межа, що не пускає
//! `../` та абсолютні шляхи з UI у `fs::read_to_string`.

use std::path::{Path, PathBuf};

/// Змінна оточення з абсолютним шляхом до кореня репозиторію `manager`.
pub const REPO_ENV: &str = "MYTEST_MANAGER_REPO";

/// Мови, якими існують `<lang>.feature.md`-описи сценаріїв.
pub const LANGS: [&str; 3] = ["uk", "en", "tr"];

/// Максимальна довжина `slug` — сценарії іменуються коротко, довше значення завжди помилка.
const MAX_SLUG_LEN: usize = 100;

/// Перетворює сире значення конфігурації на корінь репозиторію: порожнє чи відносне — помилка.
pub fn repo_root_from(raw: Option<&str>) -> Result<PathBuf, String> {
    let value = raw
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .ok_or_else(|| {
            format!("{REPO_ENV} не задано — вкажи абсолютний шлях до репозиторію manager")
        })?;

    let path = PathBuf::from(value);
    if !path.is_absolute() {
        return Err(format!(
            "{REPO_ENV} має бути абсолютним шляхом, отримано: {value}"
        ));
    }
    Ok(path)
}

/// Читає корінь репозиторію `manager` зі змінної оточення [`REPO_ENV`].
pub fn repo_root() -> Result<PathBuf, String> {
    repo_root_from(std::env::var(REPO_ENV).ok().as_deref())
}

/// Каталог `site` всередині репозиторію — cwd для запуску Playwright.
pub fn site_dir(root: &Path) -> PathBuf {
    root.join("site")
}

/// Каталог `site/e2e` — де лежать каталоги сценаріїв.
pub fn e2e_dir(root: &Path) -> PathBuf {
    site_dir(root).join("e2e")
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

/// Шлях до `site/e2e/<slug>/<lang>.feature.md` після валідації обох сегментів.
pub fn feature_path(root: &Path, slug: &str, lang: &str) -> Result<PathBuf, String> {
    validate_slug(slug)?;
    validate_lang(lang)?;
    Ok(e2e_dir(root).join(slug).join(format!("{lang}.feature.md")))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn repo_root_from_rejects_missing_and_blank() {
        assert!(repo_root_from(None).is_err());
        assert!(repo_root_from(Some("")).is_err());
        assert!(repo_root_from(Some("   ")).is_err());
    }

    #[test]
    fn repo_root_from_rejects_relative_path() {
        let err = repo_root_from(Some("../manager")).unwrap_err();
        assert!(err.contains("абсолютним"), "{err}");
    }

    #[test]
    fn repo_root_from_trims_and_accepts_absolute() {
        assert_eq!(
            repo_root_from(Some("  /srv/manager  ")).unwrap(),
            PathBuf::from("/srv/manager")
        );
    }

    #[test]
    fn dirs_are_nested_under_site() {
        let root = PathBuf::from("/srv/manager");
        assert_eq!(site_dir(&root), PathBuf::from("/srv/manager/site"));
        assert_eq!(e2e_dir(&root), PathBuf::from("/srv/manager/site/e2e"));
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
        let path = feature_path(Path::new("/srv/manager"), "notify-plan", "tr").unwrap();
        assert_eq!(
            path,
            PathBuf::from("/srv/manager/site/e2e/notify-plan/tr.feature.md")
        );
    }

    #[test]
    fn feature_path_propagates_validation_errors() {
        assert!(feature_path(Path::new("/srv/manager"), "../etc", "uk").is_err());
        assert!(feature_path(Path::new("/srv/manager"), "notify-plan", "de").is_err());
    }
}
