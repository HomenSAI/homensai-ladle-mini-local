# Изменения

## Unreleased — logic review / Logikprüfung / проверка логики · 24.12.2026

### English (EN)

Data safety: snapshots above about 2 MB (roughly a dozen own photos) are now read in parts; before, Android could no longer read or save them. Leaving emergency restore returns to the error screen instead of first-run setup, which could have replaced damaged data with an empty shop. The error screen no longer overwrites a stored draft.

Workflow: a renamed date item shows its new name in every language. "Use ordered quantities" keeps entered extra items. A disabled product cannot be added as a new extra sale. The assortment of a closed date can be copied. Unfinished drafts survive a skin or language change, and other actions ask before replacing one. An unfinished setup draft is restored even with a half-typed email. Dates on one day are ordered by time; the sample date is always in the future; partly collected orders no longer carry the cancelled cross; leftover kilogram-only texts were corrected.

Build: CI no longer requests the removed SDK package "tools"; an API 27 style attribute moved to `values-v27`; the activity is kept on further configuration changes. The device test script now finds the result line. The version number is unchanged. Forms now show the app's own translated messages instead of browser bubbles. Lint, the test APK build and 58 native checks on API 35 and 36 emulators pass in CI, including the acceptance scenario on real screens and the real database; no real device was used.

### Deutsch (DE)

Datensicherheit: Stände über etwa 2 MB (rund ein Dutzend eigene Fotos) werden jetzt in Teilen gelesen; vorher konnte Android sie nicht mehr lesen oder speichern. Der Rückweg aus der Notfallwiederherstellung führt zur Fehleranzeige statt zur Ersteinrichtung, die beschädigte Daten durch einen leeren Laden hätte ersetzen können. Die Fehleranzeige überschreibt keinen gespeicherten Entwurf mehr.

Ablauf: Ein umbenannter Artikel eines Termins zeigt den neuen Namen in jeder Sprache. „Bestellte Mengen übernehmen“ behält eingetragene Zusatzartikel. Ein deaktivierter Artikel lässt sich nicht als neuer Zusatzverkauf eintragen. Das Sortiment eines abgeschlossenen Termins kann kopiert werden. Entwürfe überstehen einen Wechsel von Darstellung oder Sprache; andere Aktionen fragen vor dem Ersetzen. Ein unfertiger Einrichtungsentwurf wird auch mit halb eingegebener E-Mail wiederhergestellt. Termine eines Tages sind nach Uhrzeit sortiert; der Beispieltermin liegt immer in der Zukunft; teilweise ausgegebene Bestellungen tragen kein Storno-Kreuz mehr; verbliebene reine Kilogramm-Texte wurden korrigiert.

Build: Die CI fordert das entfernte SDK-Paket „tools“ nicht mehr an; ein Stilattribut ab API 27 liegt jetzt in `values-v27`; die Activity bleibt bei weiteren Konfigurationswechseln erhalten. Das Gerätetest-Skript findet jetzt die Ergebniszeile. Die Versionsnummer ist unverändert. Formulare zeigen jetzt die übersetzten Meldungen der App statt Browserhinweisen. Lint, Test-APK und 58 native Prüfungen auf Emulatoren mit API 35 und 36 laufen in der CI durch, einschließlich des Abnahmeablaufs mit echten Ansichten und echter Datenbank; kein echtes Gerät.

### Русский (RU)

Сохранность: снимки больше примерно 2 МБ (около десятка своих фото) теперь читаются частями; раньше Android не смог бы их ни прочитать, ни сохранить. Выход из аварийного восстановления ведёт на экран ошибки, а не в мастер первого запуска, который мог заменить повреждённые данные пустым магазином. Экран ошибки больше не затирает сохранённый черновик.

Работа: переименованный товар даты показывает новое название на всех языках. «Подставить заказанные количества» сохраняет введённые дополнительные позиции. Отключённый товар нельзя добавить как новую дополнительную продажу. Ассортимент закрытой даты можно скопировать. Черновик переживает смену скина или языка, а другие действия спрашивают перед его заменой. Черновик мастера восстанавливается даже с недописанной почтой. Даты одного дня идут по времени; демонстрационная дата всегда в будущем; частично выданный заказ больше не помечен крестиком отмены; исправлены оставшиеся тексты «только про килограммы».

Сборка: CI больше не запрашивает удалённый пакет SDK «tools»; атрибут стиля API 27 перенесён в `values-v27`; Activity сохраняется при большем числе смен конфигурации. Скрипт тестов на устройстве теперь находит итоговую строку. Номер версии не изменён. Формы показывают переведённые сообщения приложения вместо подсказок браузера. Lint, сборка тестового APK и 58 native-проверок на эмуляторах API 35 и 36 проходят в CI, включая сценарий приёмки на настоящих экранах и базе; реальный телефон не использовался.

## 0.3.0 — 16.10.2026 · Mini Local

### English (EN)

Separate local appId and edition. Catalog profile: 51 active / 91 templates; young beef is separate and rabbit is disabled. Units: kg/piece/pack/litre, cumulative partial collection, extra items at pickup, separate payments, audit log, autosaved draft, five historical snapshots, and emergency restore. Own JPEG/PNG/WebP photos are bounded and re-encoded as JPEG. EN/DE/RU interface with 331 keys and four existing themes.

174 Node tests; 111 browser scenarios; 4 preview CSP checks; 31 source checks. 25 native tests are prepared but not run. No APK: Android SDK is unavailable / Gradle download failed. See `docs/TEST_REPORT.md`.

### Deutsch (DE)

Eigenständige lokale AppId und Variante. Katalogprofil: 51 aktive von 91 Vorlagen; Jungrind ist eine eigene Gruppe, Kaninchen ist deaktiviert. Einheiten: kg/Stück/Packung/Liter, kumulative Teilausgabe, zusätzliche Artikel bei Abholung, getrennte Zahlungen, Änderungsverlauf, automatischer Entwurf, fünf frühere Stände und Notfallwiederherstellung. Eigene JPEG/PNG/WebP-Fotos werden begrenzt und als JPEG neu kodiert. Oberfläche auf EN/DE/RU mit 331 Schlüsseln und vier vorhandenen Darstellungen.

174 Node-Tests; 111 Browser-Szenarien; 4 Preview-CSP-Prüfungen; 31 Quellprüfungen. 25 native Tests sind vorbereitet, aber nicht ausgeführt. Keine APK: Android SDK fehlt / Gradle-Download fehlgeschlagen. Details: `docs/TEST_REPORT.md`.

### Русский (RU)

Отдельный локальный вариант/appId. Профиль ассортимента51 активная / 91 карточка, Jungrind отдельно, кролик отключён. Единицыkg/piece/pack/litre, partial/cumulative issue, дополнительные фактические позиции, отдельные оплаты, аудит, авточерновик, пять исторических снимков и аварийное восстановление. СвоиJPEG/PNG/WebP→boundedJPEG. ЯзыкиDE/RU/EN,331 ключ, четыре существующих скина.

174 Node-теста; 111 браузерных сценариев;4 preview CSP;31 source checks. 25 native-тестов подготовлены, но не запущены. APK по-прежнему отсутствует из-за отсутствия SDK / ошибки загрузки Gradle. Подробности — docs/TEST_REPORT.md.

## 0.2.0 — предыдущая исходная версия

77 шаблонов каталога,15 групп,16 иллюстраций, активация/архив/переводы. Источник Mini Local. APK не был собран.

## 0.1.0 — первоначальная исходная версия

Мастер магазина, даты, заказы, подготовка, фактическая продажа,4 скина / 3 языка, шифрованная резервная копия. APK не был собран.
