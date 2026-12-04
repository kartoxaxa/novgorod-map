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

Проще, но статика идёт через Python:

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

## 17. Текущие публичные адреса

- Сайт: `https://kartoxaxa.github.io/novgorod-map/`
- Карта: `https://kartoxaxa.github.io/novgorod-map/map.html`
- API: `https://novgorod-map.ritusanastasia.workers.dev/api/rag`

Если заказчик предоставляет сервер, публичный адрес меняется на его домен, а `data/rag-config.js` остаётся пустым при API на том же домене.
