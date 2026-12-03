# Cloudflare Worker + Workers AI

Сайт работает на GitHub Pages, а нейросетевая сводка — на Cloudflare Worker.
Так большие карты и справочник отдаются напрямую и быстро, а LLM работает без
Python и без API-ключа в браузере.

## Схема

```text
GitHub Pages: https://kartoxaxa.github.io/novgorod-map/
        │
        └── /api/rag?name=... ──> Cloudflare Worker
                                      │
                                      ├── data/ate.json
                                      └── Workers AI binding AI
```

Домен Worker при открытии перенаправляет на GitHub Pages. Сам Worker отдаёт
только `/api/rag`, поэтому большие статические файлы через него не проходят.

## Что лежит в репозитории

- `src/worker.js` — Worker: `/api/rag` и редирект на GitHub Pages;
- `functions/api/rag.js` — поиск по `data/ate.json` и краткая LLM-сводка;
- `wrangler.toml` — Worker, static assets и binding `AI`;
- `data/rag-config.js` — адрес Cloudflare Worker.

## Настройки Cloudflare

```text
Build command: npx wrangler deploy
Branch: main
```

`wrangler.toml` уже содержит `main`, `run_worker_first = true` и binding `AI`.
Отдельно добавлять binding через Dashboard не нужно.

## Проверка

```text
https://novgorod-map.ritusanastasia.workers.dev/api/rag?name=Толочно
```

Должен вернуться JSON с коротким полем `summary`.

Публичная страница:

```text
https://kartoxaxa.github.io/novgorod-map/map.html
```
