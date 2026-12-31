# With friendS

Игры для друзей: настоящий Ташкент в 3D (машина, автобусы, метро, работа, миссия), русские шашки и прогнозы.
React + Vite, three.js, Web Audio. Без сервера и регистрации.

```bash
npm install
npm run dev     # разработка
npm test        # правила шашек и сила ИИ
npm run build   # готовый сайт в dist/
```

## Где что лежит

- `src/checkers/` — правила, Minimax с альфа-бета-отсечением, Web Worker
- `src/city/` — 3D-город: `mesh.worker.js` строит дома и дороги, `town.js` подгружает карту, `game.js` — ходьба, машины, автобусы, работа, `models.js` и `look.js` — модели, небо, материалы, `quests.js` — задания
- `tools/map/buses.py` — маршруты автобусов по настоящим улицам и остановкам
- `public/map/` — весь Ташкент: 395 тысяч зданий, 86 тысяч дорог, 50 станций метро
- `tools/map/` — как карта скачана (Overture Maps, выпуск 2026-12-16.0) и собрана
- `src/content.js` — прогнозы и открытки города
- `src/audio.js` — музыка и эффекты, синтезируются в браузере

## Telegram-бот

`bot/worker.js` работает в Cloudflare Workers вместе с сайтом. Ключ бота хранится только в секрете `BOT_TOKEN`.
После добавления ключа нужно один раз открыть `/bot/setup`.

## Данные карты

© участники OpenStreetMap, Overture Maps Foundation (ODbL).
