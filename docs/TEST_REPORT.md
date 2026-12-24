# Отчёт о тестировании · Lädle Mini Local 0.3.0

## Acceptance on Android · 2026-12-24

**EN:** GitHub run 51582306483, API 35 and 36 emulators, airplane mode: 27 native tests, 24 acceptance steps and 7 steps after a killed process and an app reinstall; all passed on both. `acceptance.js` operates the real screens and checks what SQLite stored after each action. File dialogs were answered by the test; the app's own export, import and photo code ran on real files. With 400 extra orders and 30 photos (4.7 MB) the app started in 1.0–1.4 s and saved in about 1.9 s on the emulator. In addition, `tests/model.test.cjs` compares 150 random workflows with an independent model; a longer run of 3,000 workflows (218,236 actions) also agreed. Current totals: 185 Node, 36 source, 128 desktop browser. Not covered: a real device, the system dialogs themselves, TalkBack, 200 % text, a second device for restore.

**DE:** GitHub-Lauf 51582306483, Emulatoren mit API 35 und 36, Flugmodus: 27 native Tests, 24 Abnahmeschritte und 7 Schritte nach Prozessabbruch und erneuter Installation; auf beiden alle bestanden. `acceptance.js` bedient die echten Ansichten und prüft nach jeder Aktion, was SQLite gespeichert hat. Die Dateidialoge beantwortete der Test; Export, Import und Fotoimport der App liefen mit echten Dateien. Mit 400 weiteren Bestellungen und 30 Fotos (4,7 MB) startete die App auf dem Emulator in 1,0–1,4 s und speicherte in etwa 1,9 s. Zusätzlich vergleicht `tests/model.test.cjs` 150 zufällige Abläufe mit einem unabhängigen Modell; ein längerer Lauf mit 3.000 Abläufen (218.236 Aktionen) stimmte ebenfalls überein. Aktuelle Summen: 185 Node, 36 Source, 128 Desktop-Browser. Nicht abgedeckt: echtes Gerät, die Systemdialoge selbst, TalkBack, 200 % Text, Wiederherstellung auf einem zweiten Gerät.

**RU:** Запуск GitHub 51582306483, эмуляторы API 35 и 36, авиарежим: 27 native-тестов, 24 шага приёмки и 7 шагов после остановки процесса и повторной установки; на обоих всё прошло. `acceptance.js` управляет настоящими экранами и после каждого действия проверяет, что сохранила SQLite. На файловые окна отвечал тест; экспорт, импорт и загрузка фото самого приложения работали с настоящими файлами. С 400 дополнительными заказами и 30 фото (4,7 МБ) приложение на эмуляторе запускалось за 1,0–1,4 с и сохраняло примерно за 1,9 с. Кроме того, `tests/model.test.cjs` сверяет 150 случайных сценариев с независимой моделью; более длинный прогон из 3 000 сценариев (218 236 действий) тоже совпал. Текущие итоги: 185 Node, 36 исходников, 128 desktop-браузерных. Не охвачено: реальный телефон, сами системные окна, TalkBack, текст 200 %, восстановление на втором устройстве.

## Logic review · 2026-12-24

**EN:** After the fixes: `npm test` 184 passed; source checks 36; desktop Chromium 37 regression, 38 catalog, 36 Mini Local, 13 workflow logic, 4 preview. The new tests were first run against the old code, where they reproduced the defects. Separately and outside the repository, the real `AppDatabase.java` ran on desktop SQLite behind a small stand-in for the Android classes with a simulated 2 MB row limit: the old version failed 6 of 15 steps, the new one passed all 16. 12,000 altered records were compared between the JavaScript and Java validators; the 18 remaining differences are names consisting of one non-breaking space, which JavaScript refuses first. GitHub run 51576894292: lint and the test APK build passed, and all 26 native tests passed on API 35 and 36 emulators, including a snapshot above 4 MB. Its device jobs were still marked failed because the script missed the result line; that is corrected. No real device was used. PNG screenshots are from the earlier run. The sections below describe the earlier state.

**DE:** Nach den Korrekturen: `npm test` 184 bestanden; Source-Prüfungen 36; Desktop-Chromium 37 Regression, 38 Katalog, 36 Mini Local, 13 Ablauflogik, 4 Vorschau. Die neuen Tests liefen zuerst gegen den alten Code und reproduzierten dort die Fehler. Getrennt davon und außerhalb des Repositorys lief die echte `AppDatabase.java` auf Desktop-SQLite mit kleinen Ersatzklassen für Android und simulierter 2-MB-Zeilengrenze: alte Fassung 6 von 15 Schritten fehlgeschlagen, neue Fassung alle 16 bestanden. 12.000 veränderte Datensätze wurden zwischen JavaScript- und Java-Prüfung verglichen; die 18 verbliebenen Unterschiede sind Namen aus einem geschützten Leerzeichen, die JavaScript vorher ablehnt. GitHub-Lauf 51576894292: Lint und Test-APK erfolgreich, alle 26 nativen Tests auf Emulatoren mit API 35 und 36 bestanden, auch ein Stand über 4 MB. Die Gerätejobs galten dennoch als fehlgeschlagen, weil das Skript die Ergebniszeile nicht fand; das ist korrigiert. Kein echtes Gerät. PNG-Bilder stammen vom früheren Lauf. Die Abschnitte unten beschreiben den früheren Stand.

**RU:** После исправлений: `npm test` — 184 прошли; проверки исходников — 36; desktop Chromium — 37 регрессионных, 38 каталога, 36 Mini Local, 13 логики работы, 4 preview. Новые тесты сначала запущены на старом коде и воспроизвели дефекты. Отдельно, вне репозитория, настоящий `AppDatabase.java` запущен на desktop SQLite с небольшими заменителями классов Android и имитацией предела строки 2 МБ: старая версия не прошла 6 шагов из 15, новая прошла все 16. 12 000 изменённых записей сверены между валидаторами JavaScript и Java; 18 оставшихся расхождений — названия из одного неразрывного пробела, которые JavaScript отклоняет раньше. Запуск GitHub 51576894292: Lint и сборка тестового APK прошли, все 26 native-тестов прошли на эмуляторах API 35 и 36, включая снимок больше 4 МБ. Задания устройств всё же отмечены как неудачные: скрипт не находил итоговую строку; это исправлено. Реальный телефон не использовался. Снимки PNG — от прежнего запуска. Разделы ниже описывают прежнее состояние.

Проверен текущий код 0.3.0, а не просто перенесены результаты 0.2.0. Дата подготовки пакета: 16.10.2026. Сведения о времени конкретного исполнения и окружении — в журналах.

| Набор | Результат | Что реально запускалось |
|---|---:|---|
| `npm test` | **174 passed, 0 failed** | JS core, старые сценарии, Mini Local, storage/crypto в Node |
| `tests/ui_test.py --in-memory` | **37 passed** | Chromium, локальные assets, тестовая память |
| `tests/catalog_ui_test.py` | **38 passed** | Chromium, настоящий hash-CSP preview, тестовая память |
| `tests/mini_ui_test.py` | **36 passed** | Chromium, units/partial/extras/payment/draft/photo, тестовая память |
| `tests/preview_test.py` | **4 passed** | Автономный HTML и его CSP |
| `tools/check.py` | **33 passed** | Исходники, XML, переводы, desktop SQLite и JVM |
| APK / Android Lint | **НЕ ВЫПОЛНЕНЫ** | Загрузка Gradle не удалась; SDK отсутствует |
| Android emulator / native instrumentation | **НЕ ВЫПОЛНЕНЫ** | adb/emulator/SDK отсутствуют |

111 браузерных сценариев — сумма трёх отдельных UI-наборов, не 111 тестов Android. 174 Node-теста включают 118 прежних и 56 Mini Local. 36 JVM-проверок AssetPolicy входят в одну строку source checks, не прибавляются к Android-тестам. Java парсилась синтаксически (6 файлов), но Android API-типы не компилировались.

## Проверенные сценарии

91 шаблон, шесть активных мясных групп/51 карточка, кролик отключён, три языка, 4 скина. Цены не придуманы. Переименование и отключение каталога не портят исторические заказы. Дробные штуки/упаковки блокируются на вводе, в core и подготовленном native валидаторе. Деньги и количество не смешиваются, по весу сортируются только кг.

Полный UI-сценарий: заявка 1,5 кг × 45 € + 2 птицы × 12,50 € = 92,50 €; частичный факт 1,42 кг + 1 птица + дополнительная упаковка за 4 € = 80,40 €; получено 50 €, остаток 30,40 €. Далее накопительный факт 96,50 €, полная оплата, закрытие даты и отдельная корректировка оплаты. Проверено, что повторная запись накопительного факта/оплаты не суммирует их повторно, дополнения не меняют план, невыданное мешает закрыть дату.

12 сочетаний языка/скина, телефон 360px, узкий320px с150%текстом, планшет800px — без горизонтального переполнения в проверенных состояниях. Полный аудит доступности не проводился.

Синтетическое фото1600 × 1200 действительно декодировано в браузере, уменьшено до 512 px, сохранено как JPEG; проверено удаление EXIF, показ и удаление фото карточки. Это не запуск Android PhotoImporter.

Перезапуск браузерной страницы смоделирован переносом тестового localStorage в новый page: подтверждённые заказы отдельно от черновика, восстановление полей и удаление draft только после успешного сохранения. Это не настоящий Android process death и не проверка постоянного localStorage конкретного телефона.

## Проблемы, выявленные и исправленные при разработке

Изначальная сортировка веса складывала тысячные доли разных единиц; исправлено и добавлен тест. Фильтр товара пропускал дополнительные фактические продажи; исправлено и добавлен тест. При расширении словаря/каталога обновлены фиксированные ожидания331 ключа и38 каталожных сценариев; это изменения тестовых ожиданий, не сокрытие дефектов. Асинхронные действия в UI-тестах ожидают подтверждённый DOM перед чтением сохранённого состояния.

## Свежая попытка Android-сборки

`bash BUILD_APK.sh` → загрузка проверяемого Gradle 8.13 → `Temporary failure in name resolution`, exit 2. `reports/android-build-attempt-current.txt` содержит реальный вывод, `reports/environment-current.txt` — сведения об окружении. Сборка кода Android не началась, APK/подпись не созданы. Не утверждается даже успешная Android-компиляция.

## Подготовлено, но не выполнено

26 `DeviceTests`: SQLite save/CAS/history/reopen, v1/v2/v3 валидация, миграция DB1→2, draft на диске, восстановление испорченного head, discrete units, переплата, запрет закрытой частичной выдачи, JPEG import и лимиты, запуск упакованного WebView. Тестовые базы/пиксели отдельные, реальные заказы не стираются. Матрица API35/36 в GitHub workflow только подготовлена; удалённый запуск не выполнялся.

## Git setup verification · 2026-10-16

**EN:** The isolated Docker checker completed the standard `npm test`: 174 passed. Source/schema/JVM checks: 33 passed. Desktop Chromium suites: 37 regression, 38 catalog, 36 Mini Local, 4 preview checks; all passed without network access. Earlier Windows dependency limitations were resolved through this checker. PowerShell syntax and secret scanning passed. Android build/device tests were not run; GitHub run `38865921724` failed at SDK setup before compilation.

**DE:** Der isolierte Docker-Checker führte den Standardbefehl `npm test` erfolgreich aus: 174 bestanden. Source-/Schema-/JVM-Prüfungen: 33 bestanden. Desktop-Chromium-Suiten: 37 Regression, 38 Katalog, 36 Mini Local, 4 Vorschauprüfungen; alle ohne Netzwerkzugriff bestanden. Frühere Windows-Abhängigkeitsprobleme wurden durch diesen Checker gelöst. PowerShell-Syntax und Geheimnisscan bestanden. Android-Build und Gerätetests wurden nicht ausgeführt; GitHub-Lauf `38865921724` scheiterte bei der SDK-Einrichtung vor der Kompilierung.

**RU:** Изолированный Docker-набор выполнил штатный `npm test`: 174 теста прошли. Проверки исходников/схемы/JVM: 33 прошли. Наборы desktop Chromium: 37 регрессионных, 38 каталога, 36 Mini Local, 4 preview; все прошли без доступа к сети. Прежние ограничения зависимостей Windows устранены этим набором. Синтаксис PowerShell и поиск секретов проверены. Сборка Android и тесты устройства не выполнялись; GitHub-запуск `38865921724` остановился при настройке SDK до компиляции.

## Журналы

`reports/node-tests.txt`, `ui-tests.json/txt`, `catalog-ui-tests.json/txt`, `mini-ui-tests.json/txt`, `preview-tests.json/txt`, `source-checks.json/txt`. Снимки PNG сняты с исполняющегося Chromium; это не нарисованные прототипы и не скриншоты виртуального Android.

**Вердикт:** исходный локальный функционал и браузерные сценарии прошли указанные проверки. Реальная Android-приёмка остаётся обязательной; «всё протестировано на телефоне» не заявляется.
