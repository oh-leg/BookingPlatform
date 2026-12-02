# BookingPlatform — система бронирования ресурсов

Платформа для онлайн-бронирования ресурсов: переговорные, оборудование, специалисты.
Публичный каталог, услуги с ценой и длительностью, расчёт свободных слотов по расписанию,
бронирование с подтверждением, отмена и история изменений.

Микросервисы на ASP.NET Core (.NET 10), SPA на React + TypeScript (Vite), вход через
Keycloak (OIDC + PKCE), единая точка входа — YARP-шлюз.

## Требования

- .NET SDK **10**;
- Node.js **22+** (образ SPA собирается на `node:22-alpine`);
- Docker Desktop с Compose v2;
- `curl` и `jq` — для проверок из этой документации;
- команды приведены для bash: на Windows используйте Git Bash или WSL.

## Возможности

- публичный каталог ресурсов с поиском и фильтром по типу — без входа в систему;
- карточка ресурса: услуги, цены, длительность, буферы и недельное расписание;
- свободные слоты рассчитываются на лету: расписание услуги, исключения, буферы,
  уже занятые брони и текущее время;
- бронирование со статусами `Pending → Confirmed → Completed` и ветками
  `Cancelled` / `Rejected`, история каждого перехода;
- подтверждение и отклонение броней администратором (роль `booking-admin`);
- «Мои брони»: фильтр по статусу и периоду, отмена с причиной;
- уведомления в браузере через SignalR-хаб;
- тёмная тема интерфейса (по `prefers-color-scheme`), адаптивная вёрстка.

## Стек

| Слой | Технологии |
| :--- | :--- |
| Backend | .NET 10, ASP.NET Core, MediatR, Dapper + Npgsql |
| Данные | PostgreSQL (брони), MongoDB (ресурсы, услуги, расписания) |
| Аутентификация | Keycloak: OIDC, PKCE, роли realm, JWT |
| Шлюз | YARP: маршруты, проверка JWT, WebSocket для SignalR |
| Real-time | ASP.NET Core SignalR |
| Логирование | Serilog (консоль + Seq), структурированные события запросов |
| Frontend | React 19, TypeScript, Vite, CSS-модули, oidc-client-ts |
| Инфраструктура | Docker Compose, Kubernetes (Gateway API + NGINX Gateway Fabric) |
| Тесты | xUnit, NSubstitute |

> `RabbitMQ.Client` подключён к BookingService и NotificationService, но публикация событий
> ещё не реализована. `Redis` и `MinIO` присутствуют в compose как задел и кодом пока не
> используются; gRPC-пакет в ResourceService также не задействован.

## Архитектура

```
браузер ──▶ SPA (Vite dev :8321 │ nginx в кластере)
             │  /api/*            /notificationHub      /auth/*
             ▼
        YARP-шлюз :5000 ─── проверка JWT (Keycloak, JWKS)
             ├── /api/resources      ──▶ ResourceService :5001 ──▶ MongoDB
             ├── /api/bookings       ──▶ BookingService  :5002 ──▶ PostgreSQL
             ├── /api/notifications  ──▶ NotificationService :5003  (REST-заглушка)
             └── /notificationHub    ──▶ NotificationService :5003  (SignalR, WebSocket)
```

BookingService при расчёте слотов и создании брони сам обращается к ResourceService
по внутренней сети и получает снимок ресурса (услуги, расписание, исключения).

### Структура репозитория

```
src/
  BookingPlatform.Gateway/              YARP: маршруты, политики, проверка JWT
  BookingPlatform.Shared/               общие DTO (сообщение уведомления)
  Services/
    BookingPlatform.BookingService/     брони, слоты, история (PostgreSQL, Dapper)
    BookingPlatform.ResourceService/    ресурсы, услуги, расписания (MongoDB)
    BookingPlatform.NotificationService/SignalR-хаб + REST-заглушка /test
    BookingPlatform.FileService/        заглушка, эндпоинтов нет
  Frontend/bookingplatform.web/         SPA (см. README внутри)
tests/                                  xUnit: модульные тесты; интеграционные — каркас
deploy/                                 docker-compose, манифесты k8s, realm.json, тема Keycloak
Docs/manual-testing.md                  ручной сценарий проверки через curl
```

## Быстрый старт

### 1. Инфраструктура (Docker)

Из корня репозитория:

```bash
# PostgreSQL для Keycloak и броней, Keycloak, MongoDB, Seq (логи), Redis, MinIO
docker compose --env-file deploy/.env.dev -f deploy/docker-compose.yml up -d \
  keycloak-db keycloak redis minio minio-init booking-db resource-db seq
```

### 2. Микросервисы (локально, Visual Studio или dotnet run)

Запускаются профилем `http` — порты зашиты в `launchSettings.json`:

```bash
dotnet run --project src/Services/BookingPlatform.ResourceService --launch-profile http        # :5001
dotnet run --project src/Services/BookingPlatform.BookingService  --launch-profile http        # :5002
dotnet run --project src/Services/BookingPlatform.NotificationService --launch-profile http    # :5003
dotnet run --project src/BookingPlatform.Gateway --launch-profile http                         # :5000
```

### 3. SPA

```bash
cd src/Frontend/bookingplatform.web
npm ci
npm run dev        # http://localhost:8321
```

Порты и адреса разработки:

| Что | Адрес |
| :--- | :--- |
| SPA (Vite dev) | `http://localhost:8321` |
| YARP-шлюз | `http://localhost:5000` |
| ResourceService / BookingService / NotificationService / FileService | `5001` / `5002` / `5003` / `5004` |
| Keycloak | `http://localhost:8081` |
| Админ-консоль Keycloak | `http://localhost:8321/auth/admin` (через прокси Vite) или `http://localhost:8081/admin` |
| PostgreSQL (Keycloak / Booking) | `5433` / `5434` |
| MongoDB для ресурсов (`resource-db`) | `mongodb://localhost:27018` |
| Seq (структурированные логи) | `http://localhost:5341` |
| Redis / MinIO | `6379` / `9000` и `9001` |

> Keycloak запускается с `KC_HOSTNAME=http://localhost:8321/auth`, поэтому issuer в токенах
> всегда `http://localhost:8321/auth/realms/booking-platform`, даже если сам Keycloak
> открыт на `8081`. Сервисы проверяют issuer по этому значению, а ключи подписи берут с
> внутреннего `jwks` (`KEYCLOAK_*` в `appsettings.Development.json` и в compose).

> MongoDB для ресурсов — сервис `resource-db`: из контейнеров он доступен как
> `resource-db:27017`, с хоста — как `localhost:27018`. Локальный запуск ResourceService
> ходит туда же, поэтому данные одинаковы и в Docker, и при запуске из Visual Studio.
> Отдельный сервис `mongodb` (root/admin) стеком не используется.

### Учётные записи

| Кто | Логин / пароль | Роль | Где нужен |
| :--- | :--- | :--- | :--- |
| Клиент | `testuser` / `password` | пользователь | бронирование, «мои брони» |
| Администратор | `adminuser` / `password` | `booking-admin` | подтверждение и отклонение броней |
| Keycloak | `admin` / `admin` | admin | админ-консоль Keycloak |

OIDC-клиенты: `booking-spa` (публичный, PKCE, redirect `http://localhost:8321/*`) и
`booking-api` (confidential, secret `your-client-secret`, удобен для curl).

## Проверка работы

Токен для curl:

```bash
TOKEN=$(curl -s -X POST http://localhost:8081/realms/booking-platform/protocol/openid-connect/token \
  -d grant_type=password -d client_id=booking-api -d client_secret=your-client-secret \
  -d username=testuser -d password=password | jq -r .access_token)
```

Каталог читается без токена, запись — только с ним:

```bash
curl -s http://localhost:5000/api/resources | jq                      # 200, список ресурсов
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:5000/api/resources   # 200 (витрина)
curl -s -o /dev/null -w '%{http_code}\n' -X POST http://localhost:5000/api/resources \
  -H 'Content-Type: application/json' -d '{}'                          # 401 (нужен JWT)
```

Полный сценарий — создание ресурса, услуги и расписания, расчёт слотов, бронирование,
защита от двойной брони, подтверждение администратором, отмена и история — в
[`Docs/manual-testing.md`](Docs/manual-testing.md).

### Основные эндпоинты (через шлюз)

| Метод | Путь | Доступ |
| :--- | :--- | :--- |
| GET | `/api/resources`, `/api/resources/{id}` | анонимно |
| POST/PUT | `/api/resources`, `/api/resources/{id}` | JWT |
| POST | `/api/resources/{id}/activate`, `/deactivate` | JWT |
| POST | `/api/resources/{resourceId}/offers` | JWT |
| POST | `/api/resources/{resourceId}/offers/{offerId}/schedule` | JWT |
| GET | `/api/bookings/slots?resourceId&offerId&from&to` | JWT |
| POST | `/api/bookings` | JWT |
| GET | `/api/bookings` (свои), `/api/bookings/{id}`, `/history` | JWT |
| POST | `/api/bookings/{id}/cancel` | JWT (владелец или админ) |
| POST | `/api/bookings/{id}/confirm`, `/reject` | роль `booking-admin` |
| GET | `/api/bookings/resources/{resourceId}?from&to` | роль `booking-admin` |
| POST | `/api/notifications/test` | JWT |
| WS | `/notificationHub` | JWT (токен в query) |

## Интерфейс (SPA)

Экраны приложения (dev — `http://localhost:8321`, в кластере — статика за шлюзом):

| Маршрут | Доступ | Экран |
| :--- | :--- | :--- |
| `/` | анонимно | каталог ресурсов: поиск, фильтр по типу и активности |
| `/resources/:id` | анонимно | ресурс, услуги, расписание; свободные слоты — после входа |
| `/bookings` | с токеном | мои брони: фильтры, детали, история, отмена |
| `/manage` | с токеном | создание ресурса, услуги и недельного расписания |
| `/admin` | роль `booking-admin` | брони ресурса за период, подтверждение и отклонение |

Dev-сервер проксирует запросы туда же, где их ждёт SPA в кластере:

| Путь | По умолчанию | Переопределение |
| :--- | :--- | :--- |
| `/api/*` | `http://localhost:5000` (YARP) | `VITE_DEV_GATEWAY` |
| `/notificationHub` | `http://localhost:5000` (WebSocket) | `VITE_DEV_GATEWAY` |
| `/auth/*` | `http://localhost:8081` (Keycloak) | `VITE_DEV_KEYCLOAK` |

Если Keycloak доступен по другому адресу (например, через `kubectl port-forward` на другой
порт), укажите его явно:

```bash
VITE_DEV_KEYCLOAK=http://localhost:8081 npm run dev
```

Подробности по структуре SPA, стилям и проверкам — в
[`src/Frontend/bookingplatform.web/README.md`](src/Frontend/bookingplatform.web/README.md).

> Контейнер `frontend` в compose раздаёт только статику (nginx без прокси на `/api`).
> Для разработки используйте `npm run dev`, для интеграции — Kubernetes, где маршрутизацию
> выполняет NGINX Gateway Fabric.

## Ключевые решения

- **Публичный каталог.** Маршрут ресурсов в YARP разделён: `resource-read-route` (только
  `GET`, политика `catalog-read` — анонимно) и `resource-write-route` (`POST/PUT/PATCH/DELETE`,
  политика `default` — нужен JWT). Все остальные маршруты закрыты политикой `default`.
- **Префиксы путей.** Для ресурсов YARP не срезает `/api/resources` (сервис объявляет полный
  путь `/api/resources/...`), для броней и уведомлений — срезает (`/api/bookings`, `/api/notifications`).
- **Слоты.** Считаются динамически: недельное расписание услуги + исключения расписания −
  занятые интервалы с буферами, шаг 15 минут, глубина запроса до 31 дня. Расписание задаётся
  в `Europe/Moscow`, API возвращает UTC-инстанты, SPA показывает время в поясе браузера.
- **Защита от двойной брони.** Начало брони должно точно совпадать со слотом из
  `/api/bookings/slots`, плюс в PostgreSQL есть exclusion constraint на пересечение интервалов.
- **Токен живёт 5 минут.** SPA продлевает его автоматически (`automaticSilentRenew`), состояние
  сессии следует за событиями oidc-client-ts; при истечении показывается просьба войти заново.

## Kubernetes

Создайте кластер в Docker Desktop и примените манифесты:

```bash
./deploy/k8s/apply-all.sh
```

Приложение доступно на **http://localhost:8080** — `kubectl port-forward` не нужен:
data-plane сервис NGF (`http-gateway-nginx`) объявлен как `LoadBalancer`, и Docker Desktop
сам публикует его на localhost.

```bash
kubectl -n default get svc http-gateway-nginx   # TYPE=LoadBalancer, EXTERNAL-IP заполнен
```

| Что | Адрес |
| :--- | :--- |
| SPA (frontend) | `http://localhost:8080` |
| Keycloak (и админ-консоль `/auth/admin`) | `http://localhost:8080/auth` |
| API через YARP | `http://localhost:8080/api/...` |

Логи в кластере смотрите в Seq (сервис `seq` в namespace `booking`):

```bash
kubectl port-forward -n booking service/seq 5341:5341   # UI: http://localhost:5341
```

Прямой доступ к сервисам мимо шлюза — через `port-forward`:

```bash
kubectl port-forward -n booking service/keycloak 8081:8080        # Keycloak напрямую
kubectl port-forward -n booking service/gateway-service 5000:8080 # YARP напрямую
```

> Порт 8080 на хосте занимает LoadBalancer-сервис Gateway. Если в кластере нет LB-контроллера
> (`EXTERNAL-IP` = `<pending>`), используйте
> `kubectl port-forward -n default service/http-gateway-nginx 8080:8080`.
> Для админ-консоли Keycloak может понадобиться строка `127.0.0.1 keycloak` в
> `C:\Windows\System32\drivers\etc\hosts`.

### Обновление фронтенда в кластере

Кластер раздаёт SPA из собранного образа, поэтому изменения в
`src/Frontend/bookingplatform.web` нужно пересобрать и перекатить:

```bash
# 1. поднимите тег в deploy/k8s/frontend/frontend-deployment.yml (web1 -> web2)
# 2. соберите образ из корня репозитория: Dockerfile ожидает контекст = корень
docker build -f src/Frontend/bookingplatform.web/Dockerfile -t deploy-frontend:web2 .
# 3. примените манифест — поднимется под со свежим образом
kubectl apply -f deploy/k8s/frontend/frontend-deployment.yml
```

> ⚠️ Пересборка с **тем же** тегом не обновит кластер: при `imagePullPolicy: IfNotPresent`
> узел использует закэшированный образ. Всегда поднимайте версию тега.
> Быстрая проверка: `curl -s http://localhost:8080/ | grep assets/index` — имя бандла
> содержит хеш содержимого и меняется при каждой правке.

## Логирование (Serilog + Seq)

Все сервисы (Gateway, ResourceService, BookingService, NotificationService, FileService) пишут
через Serilog в консоль и в [Seq](https://datalust.co/seq) — журнал со структурированными
событиями и поиском по свойствам. Настройка общая и лежит в
[`src/BookingPlatform.Shared/Logging`](src/BookingPlatform.Shared/Logging): в `Program.cs`
каждого сервиса она подключается одной строкой.

```jsonc
{
  "Serilog": {
    "MinimumLevel": {
      "Default": "Information",
      "Override": { "Microsoft.AspNetCore": "Warning", "Yarp.ReverseProxy": "Debug" }
    }
  },
  "Seq": {
    "ServerUrl": "http://localhost:5341", // пусто — Seq отключён, остаётся только консоль
    "ApiKey": "",                          // нужен, если на сервере включены API-ключи
    "MinimumLevel": "Information"          // минимальный уровень событий для Seq
  }
}
```

- В каждом событии есть `Application` (имя сервиса) и `SourceContext` (категория логгера).
- HTTP-запросы логируются отдельным событием с `RequestMethod`, `RequestPath`, `StatusCode`
  и `Elapsed` — в Seq удобно искать «медленные» и «пятисотые» запросы.
- Бизнес-события размечены идентификаторами: `BookingId`, `ResourceId`, `OfferId`, `UserId`,
  поэтому историю конкретной брони видно одним запросом.
- В Docker/Kubernetes адрес Seq переопределяется переменной `Seq__ServerUrl`
  (`http://seq:5341`), см. `deploy/docker-compose.yml` и `deploy/k8s/*-deployment.yml`.
- Отладочные события (чтение каталога, броней, расчёт слотов) пишутся на уровне `Debug`
  и по умолчанию не видны. Включить: `Serilog__MinimumLevel__Default=Debug` в окружении
  сервиса (или `"Default": "Debug"` в секции `Serilog:MinimumLevel`).
- Пароль администратора Seq для локального стенда — `SEQ_ADMIN_PASSWORD` (по умолчанию `admin123`,
  пользователь `admin`).

Проверка:

```bash
docker compose -f deploy/docker-compose.yml up -d seq
curl -s http://localhost:5341/api                          # Seq API отвечает
curl -s http://localhost:5000/health                       # запрос попадёт в Seq
```

В UI Seq: `Application = 'BookingPlatform.Gateway'`, `@Level = 'Error'`,
`RequestPath like '/api/bookings%'`.

| Что | Адрес |
| :--- | :--- |
| Seq UI и ingestion (Docker) | `http://localhost:5341` |
| Seq в кластере | `kubectl port-forward -n booking service/seq 5341:5341` |

## Диагностика

| Симптом | Причина | Что делать |
| :--- | :--- | :--- |
| Каталог: «Запрос завершился с ошибкой 404» | Шлюз срезает `/api/resources`, а сервис ждёт полный путь | Обновить/пересобрать шлюз: у маршрутов ресурсов не должно быть `PathRemovePrefix` |
| «На текущий момент база данных не доступна» (503) | ResourceService не видит MongoDB | `docker compose up -d resource-db`; локально строка подключения — `mongodb://localhost:27018` |
| 401 на слотах и бронях при «вошедшем» пользователе | BookingService не знает issuer/JWKS Keycloak | Проверить `KEYCLOAK_*` в `appsettings.Development.json` (или в compose), перезапустить сервис, войти заново |
| 401 на создании брони, в токене нет `sub` | База Keycloak создана до правок `realm.json` | Назначить клиентам default client scope `basic` — готовый скрипт в [`Docs/manual-testing.md`](Docs/manual-testing.md) |
| Интерфейс «разлогинился» через несколько минут | Истёк access token (5 мин) | SPA продлевает токен тихо; если браузер блокирует iframe — войти заново |
| `booking-service` в compose отвечает 401 | Не заданы `KEYCLOAK_ISSUER`/`KEYCLOAK_JWKS` (исправлено в `docker-compose.yml`) | Пересобрать образ: `docker compose -f deploy/docker-compose.yml up -d --build booking-service` |

## Тесты

```bash
dotnet test tests/BookingPlatform.Tests.Unit           # домен и обработчики
dotnet test tests/BookingPlatform.Tests.Integration    # пока каркас без тестов
```

## Ограничения текущего этапа

- `FileService` — заглушка: загрузки файлов, аватаров и обложек нет;
- события бронирования ещё не публикуются в NotificationService, поэтому в панели
  уведомлений реально приходит только тестовое сообщение;
- профиля пользователя нет: имя берётся из токена, поля «телефон/email» не сохраняются;
- нельзя править или удалять услуги и интервалы расписания, нет справочника типов ресурсов;
- администратор видит брони по одному ресурсу и периоду — общего «инбокса заявок» нет.

## Документация

- [`Docs/manual-testing.md`](Docs/manual-testing.md) — ручная проверка через curl, пошагово;
- [`src/Frontend/bookingplatform.web/README.md`](src/Frontend/bookingplatform.web/README.md) — SPA: маршруты, структура, проверки;
- `deploy/realm.json` — демо-реalm с пользователями, ролями и клиентами.

