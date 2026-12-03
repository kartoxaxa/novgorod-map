# Cloudflare Pages + Workers AI

На Cloudflare можно разместить и сам сайт, и нейросетевую сводку — без Python,
Render и без API-ключа в браузере. Для этого используется Pages Function
`functions/api/rag.js` и Workers AI binding `AI`.

## Что уже лежит в репозитории

- `functions/api/rag.js` — серверная функция `/api/rag`;
- `wrangler.toml` — конфигурация Pages и binding `AI`;
- `data/ate.json` — справочник;
- `data/rag-config.js` — адрес API. Для Cloudflare оставьте пустым: сайт и API
  будут на одном домене.

## Подключение

1. Откройте Cloudflare Dashboard → **Workers & Pages**.
2. **Create application → Pages → Connect to Git**.
3. Выберите репозиторий `kartoxaxa/novgorod-map`.
4. Branch: `карты`.
5. Build command: оставить пустым.
6. Build output directory: `/`.
7. Создайте проект.

## Workers AI

1. Откройте созданный Pages-проект.
2. **Settings → Bindings → Add → Workers AI**.
3. Variable name: `AI`.
4. Сохраните и сделайте redeploy.

После этого `/api/rag?name=Толочно` будет работать на домене Pages, а сайт
будет получать нейросетевую сводку без Python-сервера.

## Проверка

Откройте:

```text
https://ваш-проект.pages.dev/api/rag?name=Толочно
```

Должен вернуться JSON с полем `summary`.

Если Workers AI не привязан, функция вернёт `503`, а сайт автоматически
покажет локальную выборку из `ate.json`.
