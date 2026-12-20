# Исходные плейлисты (снимки)

Снимки публичных M3U на момент сборки. Используются `tools/build-from-cache.mjs` для офлайн-пересборки готовых плейлистов без повторной проверки тысяч потоков.

| Файл | Источник |
| --- | --- |
| VeronaTV.m3u | https://raw.githubusercontent.com/IPTVSHARED/VeronaTV/main/VeronaTV.m3u |
| IPTV-Org-RU.m3u | https://iptv-org.github.io/iptv/countries/ru.m3u |
| Delta-Dimonovich.m3u | https://raw.githubusercontent.com/Dimonovich/TV/Dimonovich/FREE/TV |
| Alfa-Karnei4-Zabava.m3u | https://raw.githubusercontent.com/Karnei4/Karnei4.github.io/master/s/Mediacentr/Zabava-FREE-Karnei4.m3u |
| Eta-LoganetX.m3u | https://raw.githubusercontent.com/blackbirdstudiorus/LoganetXIPTV/main/LoganetXAll.m3u |

Свежие версии собирает `npm run build` (он же обновляет готовые плейлисты в `playlists/`).
