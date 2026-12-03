# Cloudflare Worker + Workers AI

Сайт работает на GitHub Pages, а нейросетевая сводка — на Cloudflare Worker.
Так сайт отдаёт большие карты и справочник быстро, а LLM работает без Python
и без API-ключа в браузере.

## Схема

```text
GitHub Pages: https://kartoxaxa.github.io/novgorod-map/
        │
        └── /api/rag?name=... ──> Cloudflare Worker
                                      │
                                      ├── data/ate.json с GitHub Pages
                                      └── Workers AI binding AI
```

## Что лежит в репозитории

- `src/worker.js` — Worker с `/api/rag`;
- `functions/api/rag.js` — поиск по `data/ate.json` и вызов LLM;
- `wrangler.toml` — Worker и binding `AI`;
- `data/rag-config.js` — адрес Cloudflare Worker;
- `data/ate.json` — справочник.

Worker не отдаёт статику: при открытии его домена он перенаправляет на GitHub
Pages. Это сделано специально, потому что большие карты и `ate.json` надёжнее
отдавать напрямую с GitHub Pages.

## Настройки Cloudflare

В проекте Worker должны быть:

```text
Build command: npx wrangler deploy
Branch: main
```

`wrangler.toml` уже содержит `main = "src/worker.js"` и binding `AI`.
Отдельно добавлять binding через Dashboard не нужно.

## Проверка

```text
https://novgorod-map.ritusanastasia.workers.dev/api/rag?name=Толочно
```

Должен вернуться JSON с полем `summary`.

Публичная страница:

```text
https://kartoxaxa.github.io/novgorod-map/map.html
```

При поиске «Толочно» под кнопкой «Показать на карте» должна появиться
нейросетевая сводка.
