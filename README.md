# With friendS

Игры для друзей: настоящий Ташкент с миссией, машиной и метро, русские шашки и прогнозы.
React + Vite, Canvas, Web Audio. Без сервера и регистрации.

```bash
npm install
npm run dev     # разработка
npm test        # правила шашек и сила ИИ
npm run build   # готовый сайт в dist/
```

## Где что лежит

- `src/checkers/` — правила, Minimax с альфа-бета-отсечением, Web Worker
- `src/world/` — карта, квесты и диалоги, движок города
- `public/map/` — весь Ташкент: 395 тысяч зданий, 86 тысяч дорог, 50 станций метро
- `tools/map/` — как карта скачана (Overture Maps, выпуск 2026-12-16.0) и собрана
- `src/content.js` — прогнозы и открытки города
- `src/audio.js` — музыка и эффекты, синтезируются в браузере

## Telegram-бот

`bot/worker.js` работает в Cloudflare Workers вместе с сайтом. Ключ бота хранится только в секрете `BOT_TOKEN`.
После добавления ключа нужно один раз открыть `/bot/setup`.

## Данные карты

© участники OpenStreetMap, Overture Maps Foundation (ODbL).
