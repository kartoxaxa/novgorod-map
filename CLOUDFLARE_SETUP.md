# Cloudflare Workers + Workers AI

Сайт и нейросетевая сводка работают на одном Cloudflare Worker, без Python и
без API-ключа в браузере.

## Что уже лежит в репозитории

- `src/worker.js` — Worker: отдаёт статику и обрабатывает `/api/rag`;
- `functions/api/rag.js` — логика поиска по `data/ate.json` и вызова LLM;
- `wrangler.toml` — Worker, static assets и binding `AI`;
- `.assetsignore` — не публикует `.env`, `server.py`, `tools/` и другие
  служебные файлы;
- `data/rag-config.js` — адрес API. Для Cloudflare оставьте пустым: сайт и API
  на одном домене.

## Настройки Worker

В Cloudflare у проекта должны быть:

```text
Build command: npx wrangler deploy
Branch: main
```

Именно `main` собирает текущий Worker. Если в настройках указана другая ветка,
переключите её на `main`.

`wrangler.toml` уже содержит:

```toml
main = "src/worker.js"

[assets]
directory = "."
binding = "ASSETS"
run_worker_first = ["/api/*"]

[ai]
binding = "AI"
```

Отдельно добавлять binding через Dashboard не нужно: он создаётся из
`wrangler.toml` при деплое.

## Проверка

После успешного деплоя откройте:

```text
https://novgorod-map.ritusanastasia.workers.dev/api/rag?name=Толочно
```

Должен вернуться JSON с полем `summary`.

Если Workers AI не привязан, вернётся `503`, а сайт автоматически покажет
локальную выборку из `ate.json`.

## Если Cloudflare собирает старую ветку

В логах сборки не должно быть `contacts.html`, `data/archive-*.js`, `tools/` —
это файлы старой ветки `main`. Если они появляются, значит проект собирает не
тот коммит. Переключите ветку на `main` и сделайте redeploy.
