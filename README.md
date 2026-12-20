# Android TV IPTV Curator

Готовые проверенные плейлисты и минимальный набор утилит для Android TV-плееров (Verona / Televizo и совместимых). Без воды: плейлисты, проверка потоков, установка на ТВ.

Репозиторий: https://github.com/visotskiyroman-hue/android-tv-iptv-curator

Быстрая ссылка для плеера (можно вставить сразу в Verona / Televizo):

```
https://raw.githubusercontent.com/visotskiyroman-hue/android-tv-iptv-curator/main/playlists/verona-master.m3u
```

Детский плейлист:

```
https://raw.githubusercontent.com/visotskiyroman-hue/android-tv-iptv-curator/main/playlists/kids.m3u
```

## Файлы

- `playlists/verona-master.m3u` — основной плейлист, 2325 живых каналов из всех источников (без advertising/INFО).
- `playlists/kids.m3u` — исправленный детский плейлист, 18 каналов.
- `playlists/source-*.m3u` — отдельные источники (VeronaTV, IPTV-Org RU, Дельта, Альфа, Эта).
- `playlists/by-category/*.m3u` — тематические подборки: федеральные, кино, дети, спорт, музыка, международные.
- `tools/build-playlists.mjs` — онлайн-сборка: скачать исходники, проверить потоки, собрать плейлисты.
- `tools/build-from-cache.mjs` — офлайн-сборка из уже проверенных снимков (быстро).
- `tools/check-streams.mjs` — проверить произвольный M3U (HTTP 2xx/3xx + валидный HLS).
- `tools/serve.mjs` — раздать плейлисты по LAN для ТВ.
- `sources/*.m3u` — снимки исходных плейлистов.

## Установка IPTV на Android TV с нуля (Verona / Televizo)

1. **Настройки → Безопасность / Приложения** → разрешите **Неизвестные источники** для приложения, через которое ставите APK (браузер, Downloader или файловый менеджер).
2. Установите APK плеера **Verona** или **Televizo**. Через Downloader: введите ссылку на APK → **Download** → **Install**.
3. Откройте плеер → **Плейлисты** (в Televizo: **Мои плейлисты**) → **+ / Добавить**.
4. Укажите источник:
   - **Ссылка**: `http://<IP-ПК-в-сети>:8777/playlists/verona-master.m3u` (предварительно запустите `npm run serve`), либо raw-ссылка на файл в этом репозитории.
   - **Файл**: положите `.m3u` на флешку или через `adb push` в `/sdcard/Download/`, затем выберите **Файл** в плеере.
5. Введите имя (например `IPTV Master`) → **Сохранить**.
6. Снова откройте **Плейлисты** → выберите созданный → **Обновить**. Дождитесь окончания.
7. Выберите канал. Для заблокированных по региону каналов включите VPN/Proxy в настройках плеера, если он это поддерживает.

Для детского ТВ отдельно добавьте `playlists/kids.m3u` или `playlists/by-category/kids.m3u`.

### Другие плееры

Tivimate, OTT Navigator, Perfect Player: **Добавить плейлист → M3U URL/файл → Сохранить → Обновить**. Встроенный IPTV-плеер ТВ подходит только если он умеет M3U.

## Обновление плейлистов

```bat
npm run build
```

Скачивает исходники, убирает рекламные записи, проверяет каждый поток и перезаписывает `playlists/*.m3u`.

Если сеть недоступна или проверка уже сделана:

```bat
node tools/build-from-cache.mjs
```

Скрипт читает снимки из `sources/` и CSV-отчёты локального кэша (переменная `CACHE`, по умолчанию папка Temp с проверками).

## Раздача плейлистов на ТВ

```bat
npm run serve
```

Откройте на ТВ `http://<IP-вашего-ПК>:8777/playlists/verona-master.m3u`. ПК и ТВ должны быть в одной сети, порт 8777 разрешён в файрволе.

Если встроенный файловый менеджер ТВ не работает:

```bat
adb connect 192.168.1.34:5555
adb push playlists\verona-master.m3u /sdcard/Download/verona-master.m3u
adb push playlists\kids.m3u /sdcard/Download/kids.m3u
```

Затем в плеере: **Плейлисты → + → Файл → /sdcard/Download/... → Сохранить → Обновить**.

## Проверка потока вручную

```bat
node tools/check-streams.mjs playlists\verona-master.m3u
```

Результат — `reports/check-results.csv` со статусом `OK`/`FAIL` для каждой строки.

## Источники

- VeronaTV: https://github.com/IPTVSHARED/VeronaTV
- IPTV-Org RU: https://iptv-org.github.io/iptv/countries/ru.m3u
- Дельта (Dimonovich), Альфа (Karnei4), Эта (LoganetX) — ссылки в `tools/build-playlists.mjs`.

Потоки общедоступные; работоспособность зависит от провайдера и региона. Проект не хранит и не распространяет APK.
