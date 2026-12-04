# Развёртывание и подключение сервера

Документ описывает два варианта работы сайта:

1. **Без собственного сервера** — текущая схема: GitHub Pages + Cloudflare Worker + Workers AI.
2. **На сервере заказчика** — статический сайт + Python-сервер `server.py` + Cloudflare AI.

Также ниже описано, что за что отвечает, какие нужны доступы, как проверить работу и что делать при сбоях.

---

## 1. Кратко о схеме

### Вариант A. Без сервера заказчика (текущий)

```text
Пользователь
    │
    ├── https://kartoxaxa.github.io/novgorod-map/   — статический сайт (GitHub Pages)
    │
    └── /api/rag?name=...&lang=ru|en
              │
              └── Cloudflare Worker ──> Workers AI
                        │
                        └── data/ate.json
```

- сайт и карты — статические файлы на GitHub Pages;
- поиск по справочнику и LLM-сводка — Cloudflare Worker;
- API-ключ в браузер не попадает;
- отдельный сервер не нужен.

### Вариант B. На сервере заказчика

```text
Пользователь
    │
    └── https://gis.example.ru
              │
              ├── статические файлы (Nginx)
              │      index.html, map.html, about.html,
              │      css/, js/, data/
              │
              └── /api/rag?name=...&lang=ru|en
                        │
                        └── Python server.py
                                  ├── rag/search.py
                                  ├── rag/summarizer.py
                                  └── Cloudflare AI API
```

Можно и проще — без Nginx для статики: Nginx проксирует **все** запросы на `server.py`, а `server.py` сам отдаёт и файлы, и API. Но для нагрузки лучше разделить: Nginx отдаёт статику, Python — только `/api/rag`.

---

## 2. Что за что отвечает

### Страницы и интерфейс

| Файл / папка | Ответственность |
|---|---|
| `index.html` | Главная страница |
| `map.html` | Карта, поиск, маркеры, таймлайн, сводка |
| `about.html` | Страница «О проекте», вкладки, команда, сканы |
| `admin.html` | Редактор карт |
| `css/style.css` | Общие стили и мобильная адаптация |
| `css/admin.css` | Стили редактора |
| `css/rf-light.css` | Дополнительная светлая тема |
| `js/app.js` | Карта, поиск, маркеры, сводка, переключение языка, переходы |
| `js/geo-index.js` | Поиск по контурам, районам и населённым пунктам |
| `js/reference-search.js` | Локальный поиск по `data/ate.json`, fallback сводки, английский поиск |
| `js/i18n.js` | Переключение RU/EN, словарь интерфейса, транслитерация названий |
| `js/admin.js` | Редактор карт, слои, сохранение карт в браузере |
| `js/admin-nav.js` | Ссылка на редактор в шапке |
| `data/rag-config.js` | Адрес API сводки |

### Данные

| Файл / папка | Ответственность |
|---|---|
| `data/ate.json` | Справочник административно-территориального деления: таблицы и текстовые фрагменты. Основа поиска и сводки |
| `data/settlements.js` / `.json` | Список населённых пунктов для карты |
| `data/districts.js` / `.json` | Современные районы и округа |
| `data/oblast.js` / `.json` | Контур области |
| `data/history.js` / `.json` | Годы, подписи и описания исторических периодов |
| `data/shared-maps.js` | Опубликованные карты для сайта и редактора |
| `data/scan/` | Сканы исторических карт для страницы «О проекте» |
| `data/2a-1845.jpg` | Фон страницы «О проекте» |
| `data/archive-*.json` | Старые архивные данные (используются ограниченно) |

### Серверная часть

| Файл | Ответственность |
|---|---|
| `server.py` | HTTP-сервер: отдаёт сайт и `/api/rag` |
| `rag/search.py` | Поиск по `ate.json` для Python-сервера |
| `rag/summarizer.py` | Формирование промпта и запрос к Cloudflare AI |
| `requirements.txt` | Python-зависимости |
| `.env` | Секреты: `API_KEY`, `ACCOUNT_ID`, `LLM_MODEL` |
| `.env.example` | Пример переменных без секретов |
| `Procfile` / `render.yaml` | Примеры запуска на Render |

### Cloudflare-часть

| Файл | Ответственность |
|---|---|
| `src/worker.js` | Worker: `/api/rag` и редирект остального на GitHub Pages |
| `functions/api/rag.js` | Логика поиска и LLM-сводки для Workers/Pages Functions |
| `wrangler.toml` | Конфигурация Worker, assets и binding `AI` |
| `.assetsignore` | Какие файлы не публиковать как статику |
| `CLOUDFLARE_SETUP.md` | Инструкция по Cloudflare |

### Важно про редактор карт

Редактор **не сохраняет карты на сервере**. Он сохраняет их в `localStorage` браузера:

- каждый пользователь работает со своей локальной копией;
- демонстрационные изменения не влияют на сайт и других пользователей;
- чтобы опубликовать карту для всех, нужно:
  1. открыть редактор;
  2. выбрать карту;
  3. нажать «Скачать карты для сайта»;
  4. заменить `data/shared-maps.js`;
  5. сделать commit и push.

Это сделано специально для демонстрации: посетители могут редактировать карту, но их правки остаются только у них.

---

## 3. Что нужно для сервера заказчика

Минимально:

- Linux-сервер (Ubuntu 22.04/24.04 или аналогичный);
- Python 3.10+;
- домен или поддомен, например `gis.example.ru`;
- открытые порты `80` и `443`;
- права `sudo`;
- аккаунт Cloudflare с доступом к Workers AI;
- API-токен Cloudflare и Account ID;
- желательно: Nginx и Certbot.

Проверка:

```bash
python3 --version
nginx -v
```

---

## 4. Подключение домена

1. В DNS у регистратора создайте запись:

```text
A     gis.example.ru     <IP-адрес сервера>
```

Для IPv6:

```text
AAAA  gis.example.ru     <IPv6-адрес сервера>
```

2. Дождитесь обновления DNS:

```bash
ping gis.example.ru
```

3. Если используется Cloudflare DNS, включите проксирование только после проверки, что сервер доступен напрямую.

---

## 5. Установка на сервер

### 5.1. Пользователь и папка

```bash
sudo adduser --disabled-password --gecos "" gis
sudo mkdir -p /var/www/novgorod-map
sudo chown -R gis:gis /var/www/novgorod-map
```

### 5.2. Код

```bash
sudo -u gis git clone <URL-репозитория> /var/www/novgorod-map
cd /var/www/novgorod-map
git checkout карты
```

Если репозиторий приватный, используйте deploy key или токен с доступом только на чтение.

### 5.3. Python-окружение

```bash
sudo -u gis python3 -m venv .venv
sudo -u gis .venv/bin/pip install --upgrade pip
sudo -u gis .venv/bin/pip install -r requirements.txt
```

### 5.4. Секреты

Создайте `.env` в корне проекта:

```text
API_KEY=<Cloudflare API token>
ACCOUNT_ID=<Cloudflare account id>
LLM_MODEL=@cf/meta/llama-3.3-70b-instruct-fp8-fast
PORT=8000

# Только если включаете сохранение карт на сервере (раздел 17)
ADMIN_TOKEN=<длинный случайный токен>
```

Права:

```bash
sudo chown gis:gis .env
sudo chmod 600 .env
```

Никогда не коммитьте `.env` в Git. В репозитории должен быть только `.env.example`.

### 5.5. Проверка запуска

```bash
sudo -u gis .venv/bin/python server.py
```

В другом терминале:

```bash
curl "http://127.0.0.1:8000/api/rag?name=Толочно&lang=ru"
curl "http://127.0.0.1:8000/api/rag?name=Tolochino&lang=en"
```

Ожидается JSON с полем `summary`.

Если вернулся `503`, проверьте:
- заполнены ли `API_KEY` и `ACCOUNT_ID`;
- доступен ли интернет;
- правильный ли Cloudflare-токен.

---

## 6. systemd: автозапуск

Создайте `/etc/systemd/system/novgorod-map.service`:

```ini
[Unit]
Description=Novgorod Map API
After=network.target

[Service]
Type=simple
User=gis
Group=gis
WorkingDirectory=/var/www/novgorod-map
EnvironmentFile=/var/www/novgorod-map/.env
ExecStart=/var/www/novgorod-map/.venv/bin/python /var/www/novgorod-map/server.py
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
```

Включите:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now novgorod-map
sudo systemctl status novgorod-map
```

Логи:

```bash
journalctl -u novgorod-map -f
```

---

## 7. Nginx

### Вариант 1. Nginx отдаёт статику, Python — только API (рекомендуется)

Создайте `/etc/nginx/sites-available/novgorod-map`:

```nginx
server {
    listen 80;
    server_name gis.example.ru;

    root /var/www/novgorod-map;
    index index.html;

    location / {
        try_files $uri $uri/ =404;
    }

    # Не отдаём секреты, серверный код и пользовательские данные
    location ~ /\. {
        deny all;
    }
    location ^~ /server-data/ {
        deny all;
    }
    location ^~ /rag/ {
        deny all;
    }
    location = /server.py {
        deny all;
    }
    location = /requirements.txt {
        deny all;
    }
    location = /Procfile {
        deny all;
    }
    location = /render.yaml {
        deny all;
    }

    location /api/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 120s;
    }

    client_max_body_size 10m;
}
```

Важно: `server.py` должен быть запущен на `127.0.0.1:8000`, а не публично.

Включите сайт:

```bash
sudo ln -s /etc/nginx/sites-available/novgorod-map /etc/nginx/sites-enabled/novgorod-map
sudo nginx -t
sudo systemctl reload nginx
```

### Вариант 2. Nginx проксирует всё на Python

Проще, но статика идёт через Python. **Не используйте этот вариант без блокировки `.env`, `server-data/`, `rag/` и `server.py`:** стандартный `SimpleHTTPRequestHandler` может отдать эти файлы по прямому URL. Для публичного сервера предпочтителен вариант 1.

```nginx
server {
    listen 80;
    server_name gis.example.ru;

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 120s;
    }
}
```

---

## 8. HTTPS

Установите Certbot:

```bash
sudo apt update
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d gis.example.ru
```

Проверьте автопродление:

```bash
sudo certbot renew --dry-run
```

---

## 9. Настройка адреса API

Файл `data/rag-config.js`:

```js
window.NOVGOROD_RAG_API = '';
```

- **Пустая строка** — API на том же домене, запросы идут на `/api/rag`.
- **URL** — если API вынесен на другой домен:

```js
window.NOVGOROD_RAG_API = 'https://api.example.ru';
```

После изменения файла обновите страницу с `Ctrl+F5`.

---

## 10. Проверка после установки

```bash
curl -I https://gis.example.ru/
curl "https://gis.example.ru/api/rag?name=Толочно&lang=ru"
curl "https://gis.example.ru/api/rag?name=Tolochino&lang=en"
```

Проверьте в браузере:

1. главная страница;
2. карта;
3. поиск «Толочно»;
4. переключение RU/EN;
5. редактор карт;
6. страница «О проекте» на телефоне.

---

## 11. Обновление сайта

```bash
cd /var/www/novgorod-map
sudo -u gis git pull origin карты
sudo -u gis .venv/bin/pip install -r requirements.txt
sudo systemctl restart novgorod-map
sudo systemctl reload nginx
```

Если менялись только статические файлы, достаточно `git pull` и очистки кэша браузера.

---

## 12. API: контракт

```http
GET /api/rag?name=<название>&lang=ru|en
```

Пример:

```http
GET /api/rag?name=Tolochino&lang=en
```

Успешный ответ:

```json
{
  "summary": "1987 ...",
  "pages": [331],
  "used": 2,
  "total": 2,
  "lang": "en"
}
```

Если точных совпадений нет:

```json
{
  "summary": null,
  "pages": [],
  "message": "No exact mentions found in the reference book"
}
```

Коды:

| Код | Значение |
|---|---|
| `200` | Успех |
| `400` | Не передано название |
| `503` | Нет доступа к AI или ошибка модели |

API отдаёт `Access-Control-Allow-Origin: *`. Если нужно ограничить доступ, измените заголовок в `server.py` или `functions/api/rag.js`.

---

## 13. Безопасность

- `.env` — только на сервере, права `600`, не в Git.
- Cloudflare API-токен — минимальные права, только Workers AI.
- Не публикуйте `admin.html` без необходимости. Если редактор не нужен посетителям, закройте его в Nginx:

```nginx
location = /admin.html {
    auth_basic "Restricted";
    auth_basic_user_file /etc/nginx/.htpasswd;
}
```

- API сейчас без авторизации. Для публичного сайта рекомендуется rate limiting в Nginx или Cloudflare.
- Не отправляйте в LLM персональные данные. В запрос уходят только фрагменты справочника.
- Регулярно обновляйте Python-зависимости и сервер.

---

## 14. Резервные копии

Что сохранять:

- `data/ate.json`;
- `data/shared-maps.js`;
- `data/settlements.js`, `data/districts.js`, `data/history.js`;
- `data/scan/`;
- `.env` — отдельно, в защищённом месте;
- репозиторий Git.

Правки карт в браузере **не попадают на сервер**. Если пользователь хочет сохранить свою копию, он должен выгрузить `shared-maps.js` через редактор.

---

## 15. Что делать при сбоях

| Симптом | Причина | Решение |
|---|---|---|
| `502 Bad Gateway` | Python не запущен или не тот порт | `systemctl status novgorod-map`, проверить `PORT` |
| `503` от `/api/rag` | Нет `API_KEY`/`ACCOUNT_ID` | Проверить `.env`, перезапустить сервис |
| Сводка пустая | Нет точных совпадений | Проверить `name`, посмотреть локальную выборку |
| Сводка на русском при EN | Старый кэш или API не обновился | `Ctrl+F5`, проверить `lang=en` в запросе |
| Карта не грузится | Ошибка в `shared-maps.js` | Проверить консоль браузера, откатить файл |
| Редактор пустой | Нет карт в `localStorage` | Открыть «Карты» → «Открыть для правки» |
| Не работает английский поиск | Не обновлён `reference-search.js` | Проверить версию скрипта в `map.html` |
| Долгая загрузка | Большой `ate.json` / `shared-maps.js` | Включить gzip в Nginx, проверить кэш |

Полезные команды:

```bash
sudo systemctl status novgorod-map
journalctl -u novgorod-map -n 100 --no-pager
sudo nginx -t
curl -I https://gis.example.ru/
```

---

## 16. Чек-лист приёмки

- [ ] Домен открывается по HTTPS.
- [ ] Главная, карта и «О проекте» открываются на телефоне.
- [ ] Поиск по справочнику работает на русском.
- [ ] Поиск по справочнику работает на английском (`Tolochino`, `Parfino`).
- [ ] Сводка приходит на языке страницы.
- [ ] При недоступном AI показывается локальная сводка, а не пустой экран.
- [ ] Редактор открывается, карты из `shared-maps.js` видны в разделе «Карты».
- [ ] Изменения в редакторе сохраняются только в браузере пользователя.
- [ ] `.env` не попал в Git.
- [ ] Настроены автозапуск, HTTPS и резервные копии.

---

## 17. Как сделать сохранение карт на сервере

Сейчас редактор сохраняет карты только в `localStorage` браузера. На сервере ничего не записывается. Ниже — как это изменить.

### 17.1. Что именно нужно сохранять

Есть два разных сценария:

1. **Рабочие копии редактора** — карты, которые пользователь открыл и правит. Их можно хранить на сервере, чтобы они не пропадали при очистке браузера.
2. **Опубликованные карты** — то, что видят все посетители. Это `data/shared-maps.js`.

Их лучше разделить:

```text
server-data/maps/<id>.json       — рабочие копии
data/shared-maps.js              — опубликованные карты для сайта
server-data/backups/             — резервные копии
```

`server-data/` уже исключён из Git.

### 17.2. Рекомендуемая схема

```text
Редактор в браузере
        │
        ├── GET  /api/maps              — список карт
        ├── GET  /api/maps/<id>         — открыть карту
        ├── POST /api/maps              — сохранить рабочую копию
        ├── DELETE /api/maps/<id>       — удалить копию
        └── POST /api/maps/<id>/publish — опубликовать для всех
                    │
                    ▼
        server-data/maps/*.json
                    │
                    └── publish → data/shared-maps.js
```

Публикация должна быть отдельным действием. Пользователь может сколько угодно править свою копию, но сайт меняется только после публикации.

### 17.3. Вариант с отдельным FastAPI-сервисом

Текущий `server.py` — простой HTTP-сервер без записи файлов. Чтобы не ломать его, можно добавить отдельный сервис `api_server.py` на порту `8001`.

Установка:

```bash
sudo -u gis .venv/bin/pip install fastapi uvicorn
```

Пример `api_server.py`:

```python
import json
import os
import shutil
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel

ROOT = Path(__file__).resolve().parent
MAPS_DIR = ROOT / "server-data" / "maps"
BACKUP_DIR = ROOT / "server-data" / "backups"
PUBLISHED = ROOT / "data" / "shared-maps.js"
TOKEN = os.environ.get("ADMIN_TOKEN", "")

MAPS_DIR.mkdir(parents=True, exist_ok=True)
BACKUP_DIR.mkdir(parents=True, exist_ok=True)

app = FastAPI(title="Novgorod Map API")


class MapPayload(BaseModel):
    id: str | None = None
    name: str
    yearFrom: int
    yearTo: int
    data: dict[str, Any]


def require_token(authorization: str | None) -> None:
    if not TOKEN:
        raise HTTPException(503, "ADMIN_TOKEN is not configured")
    if authorization != f"Bearer {TOKEN}":
        raise HTTPException(401, "Unauthorized")


def map_path(map_id: str) -> Path:
    safe = "".join(ch for ch in map_id if ch.isalnum() or ch in "-_")
    if not safe:
        raise HTTPException(400, "Bad map id")
    return MAPS_DIR / f"{safe}.json"


def read_map(map_id: str) -> dict:
    path = map_path(map_id)
    if not path.exists():
        raise HTTPException(404, "Map not found")
    return json.loads(path.read_text(encoding="utf-8"))


@app.get("/api/maps")
def list_maps(authorization: str | None = Header(default=None)):
    require_token(authorization)
    items = []
    for path in sorted(MAPS_DIR.glob("*.json")):
        item = json.loads(path.read_text(encoding="utf-8"))
        items.append({
            "id": item.get("id", path.stem),
            "name": item.get("name", path.stem),
            "yearFrom": item.get("yearFrom"),
            "yearTo": item.get("yearTo"),
            "updated": item.get("updated"),
        })
    return items


@app.get("/api/maps/{map_id}")
def get_map(map_id: str, authorization: str | None = Header(default=None)):
    require_token(authorization)
    return read_map(map_id)


@app.post("/api/maps")
def save_map(payload: MapPayload, authorization: str | None = Header(default=None)):
    require_token(authorization)
    map_id = payload.id or uuid.uuid4().hex
    item = {
        "id": map_id,
        "name": payload.name,
        "yearFrom": payload.yearFrom,
        "yearTo": payload.yearTo,
        "updated": datetime.now(timezone.utc).isoformat(),
        "data": payload.data,
    }
    text = json.dumps(item, ensure_ascii=False)
    if len(text.encode("utf-8")) > 8 * 1024 * 1024:
        raise HTTPException(413, "Map is too large")
    path = map_path(map_id)
    tmp = path.with_suffix(".json.tmp")
    tmp.write_text(text, encoding="utf-8")
    os.replace(tmp, path)
    return {key: item[key] for key in ("id", "name", "yearFrom", "yearTo", "updated")}


@app.delete("/api/maps/{map_id}")
def delete_map(map_id: str, authorization: str | None = Header(default=None)):
    require_token(authorization)
    path = map_path(map_id)
    if path.exists():
        path.unlink()
    return {"deleted": map_id}


@app.post("/api/maps/{map_id}/publish")
def publish_map(map_id: str, authorization: str | None = Header(default=None)):
    require_token(authorization)
    item = read_map(map_id)
    published = []
    for path in sorted(MAPS_DIR.glob("*.json")):
        saved = json.loads(path.read_text(encoding="utf-8"))
        published.append({
            "name": saved.get("name", path.stem),
            "yearFrom": saved.get("yearFrom"),
            "yearTo": saved.get("yearTo"),
            "updated": saved.get("updated"),
            "data": saved.get("data", {}),
        })

    if PUBLISHED.exists():
        stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
        shutil.copy2(PUBLISHED, BACKUP_DIR / f"shared-maps-{stamp}.js")

    body = "// Файл сгенерирован сервером.\n" + \
           "window.NOVGOROD_SHARED_MAPS = " + \
           json.dumps(published, ensure_ascii=False, separators=(",", ":")) + ";\n"
    tmp = PUBLISHED.with_suffix(".js.tmp")
    tmp.write_text(body, encoding="utf-8")
    os.replace(tmp, PUBLISHED)
    return {"published": item.get("name", map_id), "count": len(published)}
```

Запуск:

```bash
cd /var/www/novgorod-map
sudo -u gis mkdir -p server-data/maps server-data/backups
sudo -u gis chown -R gis:gis server-data
sudo -u gis chmod 700 server-data
sudo -u gis chown gis:gis data/shared-maps.js
sudo -u gis .venv/bin/uvicorn api_server:app --host 127.0.0.1 --port 8001
```

Для автозапуска создайте `/etc/systemd/system/novgorod-map-api.service`:

```ini
[Unit]
Description=Novgorod Map save API
After=network.target

[Service]
Type=simple
User=gis
Group=gis
WorkingDirectory=/var/www/novgorod-map
EnvironmentFile=/var/www/novgorod-map/.env
ExecStart=/var/www/novgorod-map/.venv/bin/uvicorn api_server:app --host 127.0.0.1 --port 8001
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now novgorod-map-api
sudo systemctl status novgorod-map-api
```

Добавьте `ADMIN_TOKEN` в `.env`:

```text
ADMIN_TOKEN=<длинный случайный токен>
```

Пример генерации:

```bash
python3 -c "import secrets; print(secrets.token_urlsafe(32))"
```

### 17.4. Nginx: разделить RAG и сохранение карт

```nginx
location = /api/rag {
    proxy_pass http://127.0.0.1:8000;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_read_timeout 120s;
}

location /api/maps {
    proxy_pass http://127.0.0.1:8001;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_read_timeout 120s;
    client_max_body_size 10m;
}
```

`server-data/` не должен быть доступен как статика. Проверьте, что Nginx не отдаёт эту папку по URL.

### 17.5. Что изменить во фронтенде

Сейчас в `js/admin.js` функции `getSavedMaps()` и `setSavedMaps()` синхронно работают с `localStorage`. Для сервера их нужно заменить на асинхронные запросы.

Пример обёрток:

```js
async function apiMaps(token) {
  const response = await fetch('/api/maps', {
    headers: { Authorization: 'Bearer ' + token }
  });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json();
}

async function apiSaveMap(token, item) {
  const response = await fetch('/api/maps', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + token
    },
    body: JSON.stringify({
      id: item.id || null,
      name: item.name,
      yearFrom: item.yearFrom,
      yearTo: item.yearTo,
      data: item.data
    })
  });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json();
}
```

Что поменять в редакторе:

- при открытии раздела «Карты» — запрашивать список с `/api/maps`;
- «Открыть для правки» — загружать карту с `/api/maps/<id>`;
- «Сохранить» — отправлять `POST /api/maps`;
- «Удалить» — отправлять `DELETE /api/maps/<id>`;
- «Опубликовать» — отправлять `POST /api/maps/<id>/publish`;
- если API недоступен — оставить `localStorage` как аварийный кэш.

Токен нельзя хранить в JS-файле. Для демонстрации можно спросить его через `prompt()` и держать в `sessionStorage`, но для постоянной работы нужен нормальный вход в админку.

### 17.6. Если нужны отдельные карты для каждого пользователя

Тогда одного `ADMIN_TOKEN` мало. Нужны:

- пользователи или хотя бы анонимные сессии;
- поле `owner` у карты;
- проверка, что пользователь видит только свои карты;
- отдельная роль «публикатор» для записи в `shared-maps.js`.

Для небольшой демонстрации проще один общий набор карт и один администратор.

### 17.7. Безопасность и ограничения

- запись карт — только по токену и только по HTTPS;
- ограничение размера тела запроса (например, 8–10 МБ);
- валидация структуры карты;
- атомарная запись через временный файл и `os.replace`;
- резервная копия `shared-maps.js` перед публикацией;
- `server-data/` не отдавать через Nginx;
- права на `data/shared-maps.js` — только у пользователя `gis`;
- при нескольких редакторах добавить блокировки/версии, чтобы не перезаписывать чужие изменения;
- для большого числа карт вместо JSON-файлов лучше SQLite или PostgreSQL.

### 17.8. Чек-лист сохранения на сервере

- [ ] Создан `server-data/maps/`.
- [ ] Настроен `ADMIN_TOKEN`.
- [ ] `api_server.py` запущен через systemd.
- [ ] Nginx проксирует `/api/maps` на `8001`, а `/api/rag` — на `8000`.
- [ ] Редактор сохраняет карту и после перезагрузки страницы она на месте.
- [ ] Публикация обновляет `data/shared-maps.js`.
- [ ] Старая версия `shared-maps.js` лежит в `server-data/backups/`.
- [ ] `server-data/` недоступен по прямому URL.
- [ ] Токен не попал в Git и в клиентский JS.

---

## 18. Текущие публичные адреса

- Сайт: `https://kartoxaxa.github.io/novgorod-map/`
- Карта: `https://kartoxaxa.github.io/novgorod-map/map.html`
- API: `https://novgorod-map.ritusanastasia.workers.dev/api/rag`

Если заказчик предоставляет сервер, публичный адрес меняется на его домен, а `data/rag-config.js` остаётся пустым при API на том же домене.
