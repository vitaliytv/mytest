/**
 * Türkçe arayüz kataloğu. Anahtarlar `uk.js` ile birebir aynıdır; `errors.*` dalında
 * Rust komutlarının döndürdüğü `CommandError.code` değerleri anahtar olarak kullanılır.
 */
export default {
  lang: {
    label: 'Arayüz dili',
    uk: 'Українська',
    en: 'English',
    tr: 'Türkçe'
  },

  e2e: {
    project: 'Proje',
    addProject: '+ Proje ekle…',
    removeProject: '{path} yolunu listeden çıkar',
    pickerTitle: 'Playwright proje dizini',
    noProject: 'Yukarıdaki açılır listeden bir Playwright projesi ekle',
    noScenarios: 'Senaryo bulunamadı',
    pickScenario: 'Soldaki listeden bir senaryo seç',
    noFeature: 'Açıklama yok — spec dosyasının yanına {file} ekle',
    featureLang: 'Açıklama dili',
    run: 'Çalıştır',
    running: 'Çalışıyor…',
    passed: 'Başarılı',
    failedWithCode: 'Başarısız (çıkış kodu {code})',
    failedBySignal: 'Başarısız (sinyalle sonlandırıldı)',
    runCommand: 'Komut',
    runCwd: 'Dizin',
    screenshots: 'Hata ekran görüntüleri'
  },

  errors: {
    projectPathNotAbsolute: 'Proje yolu mutlak olmalı: {path}',
    projectDirMissing: 'Dizin yok: {path}',
    notPlaywrightProject:
      '{path} içinde playwright.config.* yok — Playwright projesinin kendi dizinini seç (örn. <depo>/site)',
    projectNotRegistered: 'Proje kayıtlı değil: {path}',
    configDirUnknown: 'Uygulamanın yapılandırma dizini belirlenemedi: {reason}',
    configDirNotCreated: '{path} oluşturulamadı: {reason}',
    settingsNotSaved: 'Proje listesi kaydedilemedi: {reason}',
    testDirMissing: '{path} dizini yok — playwright.config.* içindeki testDir değerini kontrol et',
    scenarioNotFound: 'Senaryo bulunamadı: {slug}',
    unsupportedLang: 'Desteklenmeyen dil: {lang} (mevcut: {supported})',
    featurePathUnknown: '{spec} için açıklama dosyası belirlenemedi',
    featureMissing: '{path} yolunda açıklama yok',
    featureUnreadable: '{path} okunamadı: {reason}',
    runTimeout: 'Çalıştırma {seconds} sn içinde bitmedi ve durduruldu',
    bunxNotFound: 'bunx PATH içinde bulunamadı — bun kur ve proje dizininde bun install çalıştır',
    playwrightSpawnFailed: 'playwright başlatılamadı: {reason}',
    openUrlFailed: 'Bağlantı açılamadı: {reason}',
    unknown: 'Bilinmeyen hata: {reason}'
  }
}
