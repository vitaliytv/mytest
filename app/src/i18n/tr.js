/**
 * Türkçe arayüz kataloğu. Anahtarlar `uk.js` ile birebir aynıdır; `errors.*` dalında
 * Rust komutlarının döndürdüğü `CommandError.code` değerleri anahtar olarak kullanılır.
 */
export default {
  app: {
    tabs: {
      home: 'Ana sayfa',
      e2e: 'E2E'
    },
    welcome: "mytest'e hoş geldiniz",
    subtitle: 'Tauri v2 + Vue 3 + Quasar başlangıç projesi',
    setTitle: 'Pencere başlığını değiştir',
    windowTitle: 'mytest — merhaba!'
  },

  lang: {
    label: 'Arayüz dili',
    uk: 'Українська',
    en: 'English',
    tr: 'Türkçe'
  },

  e2e: {
    repoUnknown: 'manager deposu yapılandırılmamış',
    noScenarios: 'Senaryo bulunamadı',
    pickScenario: 'Soldaki listeden bir senaryo seç',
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
    repoNotConfigured: '{env} tanımlı değil — manager deposunun mutlak yolunu belirt',
    repoNotAbsolute: '{env} mutlak bir yol olmalı, alınan: {value}',
    invalidSlug: 'Geçersiz senaryo slug değeri: {slug}',
    unsupportedLang: 'Desteklenmeyen dil: {lang} (mevcut: {supported})',
    featureUnreadable: '{path} okunamadı: {reason}',
    scenarioDirUnreadable: '{path} okunamadı: {reason} — manager deposunun yolunu kontrol et',
    siteDirMissing: '{path} dizini yok — manager deposunun yolunu kontrol et',
    runTimeout: 'Çalıştırma {seconds} sn içinde bitmedi ve durduruldu',
    bunxNotFound: 'bunx PATH içinde bulunamadı — bun kur ve manager/site dizininde bun install çalıştır',
    playwrightSpawnFailed: 'playwright başlatılamadı: {reason}',
    openUrlFailed: 'Bağlantı açılamadı: {reason}',
    unknown: 'Bilinmeyen hata: {reason}'
  }
}
