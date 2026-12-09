# S.H.R.T.N.

Калькулятор навыков и перков PAYDAY 2 с каталогом билдов. Фронтенд — Vite + React + TS + Tailwind, бэкенд — Go (stdlib, JSON-хранилище), раздача статики тем же сервером.

## Возможности

- 5 деревьев × 3 ветки × 4 тира (1-2-2-1), 90 навыков, 120 очков, точные цены (1/+3, 2/+4, 3/+6, 4/+8) и гейты тиров (0/1/3/16 с Infamy, иначе 18).
- ЛКМ: пусто → базовый → aced; ПКМ: понижение. Блокировка при нарушении зависимостей, сброс ветки/дерева/всего.
- Мгновенный переключатель RU/EN для всех названий и описаний.
- 23 перк-деки по 9 карточек, 7 броней в порядке вики, снаряжение и метательное с перковыми гаджетами, риск обнаружения 3–75; живые HP/броня (Anarchist, Stoic, PiC, Iron Man/Die Hard), Low Blow, уворот, слайдер HP для Berserker.
- Каталог билдов: фильтры (перк, Loud/Stealth, DW/DSOD, поиск), 7 мета-пресетов, публикация через API, лайки/просмотры.
- Компактная ссылка на билд (base64url, ~42 символа).

## Требования

- Node.js 20+ и npm
- Go 1.24+
- Linux/macOS (NixOS: `nix shell nixpkgs#nodejs nixpkgs#go`)

## Разработка

```bash
npm ci
npm run dev          # http://localhost:5173, /api проксируется на :8080
```

Бэкенд отдельно:

```bash
cd server && CGO_ENABLED=0 go run . -addr :8080 -data ../data/builds.json -dist ../dist
```

## Сборка и запуск

```bash
./build.sh           # dist/ + bin/pd2-server
./bin/pd2-server -addr :8080 -data data/builds.json -dist dist
```

Или `make run` (если установлен make). Флаги также читаются из `PD2_ADDR`, `PD2_DATA`, `PD2_DIST`.

## API

| Метод | Путь | Назначение |
| --- | --- | --- |
| GET | `/api/health` | проверка живости |
| GET | `/api/builds` | список билдов |
| POST | `/api/builds` | публикация (валидация, лимит 256 КБ) |
| POST | `/api/builds/{id}/like` | лайк |
| POST | `/api/builds/{id}/view` | просмотр |

Хранилище — `data/builds.json`, запись атомарная (temp + rename). Неизвестные поля в теле запроса отклоняются.

## Деплой

- `deploy/nginx.conf` — reverse proxy на `127.0.0.1:8080`.
- `deploy/pd2-skills.service` — systemd unit (пользователь `pd2`, данные в `/var/lib/pd2-skills`).

## Структура

```
src/data/skills.ts   90 навыков, деревья, цены, гейты
src/data/perks.ts    перки, броня, снаряжение, метательное
src/data/presets.ts  мета-билды
src/lib/build.ts     очки, зависимости, сбросы
src/lib/codec.ts     кодирование билда в ссылку
src/lib/stats.ts     HP/броня/крит/уворот/Berserker
server/              Go API + раздача dist/
```

Иконки — локальный SVG-спрайт (`public/icons.svg`), без внешних CDN.
Шрифт — D-DIN Condensed (SIL OFL 1.1), локально в `public/fonts/d-din/`; ближайший свободный аналог DIN Engschrift из меню PAYDAY 2.
