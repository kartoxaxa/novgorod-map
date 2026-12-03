# Нейросетевая сводка

## Локально

1. Установите зависимости:

```powershell
py -3 -m pip install -r requirements.txt
```

2. Создайте `.env` рядом с `server.py`:

```text
API_KEY=ваш_ключ_Cloudflare
ACCOUNT_ID=ваш_account_id
LLM_MODEL=@cf/meta/llama-3.3-70b-instruct-fp8-fast
```

3. Запустите:

```powershell
py -3 server.py
```

4. Откройте `http://localhost:8000/map.html` и выполните поиск.

Если ключей нет или сервер не запущен, сайт покажет локальную выборку из
`data/ate.json` — без обращения к LLM.

## Публично

GitHub Pages умеет отдавать только статические файлы и не запускает Python.
Для нейросетевой сводки нужен отдельный Python-сервер, например Render/Railway.

1. Задеплойте репозиторий на Render.
2. Build command: `pip install -r requirements.txt`
3. Start command: `python server.py`
4. Добавьте переменные окружения `API_KEY`, `ACCOUNT_ID`, `LLM_MODEL`.
5. Получите адрес вида `https://novgorod-map-rag.onrender.com`.
6. В `data/rag-config.js` укажите:

```js
window.NOVGOROD_RAG_API = 'https://novgorod-map-rag.onrender.com';
```

7. Запушьте изменения. GitHub Pages будет обращаться к Python-серверу,
   а при его недоступности — к локальному `ate.json`.
