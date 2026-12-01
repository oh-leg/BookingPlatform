# Booking Platform — SPA

Интерфейс системы бронирования: React 19 + TypeScript + Vite, стили — CSS-модули
на токенах из `src/styles/theme.css`.

## Запуск в разработке

```bash
npm ci
npm run dev        # http://localhost:8321
```

Порт `8321` зафиксирован в `deploy/realm.json` (`redirectUris` клиента `booking-spa`),
поэтому менять его без правки realm нельзя.

Dev-сервер проксирует запросы туда же, где их ждёт SPA в кластере:

| Путь | По умолчанию | Переопределение |
| :--- | :--- | :--- |
| `/api/*` | `http://localhost:5000` (YARP) | `VITE_DEV_GATEWAY` |
| `/notificationHub` | `http://localhost:5000` (YARP, WebSocket) | `VITE_DEV_GATEWAY` |
| `/auth/*` | `http://localhost:8081` (Keycloak) | `VITE_DEV_KEYCLOAK` |

Для docker-compose Keycloak слушает `8080`, для k8s port-forward — `8081`:

```bash
VITE_DEV_KEYCLOAK=http://localhost:8080 npm run dev
```

## Маршруты

| Маршрут | Доступ | Что делает |
| :--- | :--- | :--- |
| `/` | анонимно | каталог ресурсов: поиск, фильтр по типу и активности |
| `/resources/:id` | анонимно | ресурс, услуги, расписание; слоты — после входа |
| `/bookings` | с токеном | мои брони, фильтры, детали, история, отмена |
| `/manage` | с токеном | создание ресурса, услуги, недельного расписания |
| `/admin` | роль `booking-admin` | брони ресурса за период, подтверждение и отклонение |

`GET /api/resources` шлюз пропускает без токена (маршрут `resource-read-route`),
все остальные запросы идут под политикой `default` и требуют JWT Keycloak.

## Сессия

Access token Keycloak живёт 5 минут, поэтому включено тихое продление
(`automaticSilentRenew`): продлённый токен сразу попадает в контекст через событие
`userLoaded`. Если продлить не удалось и токен истёк, сессия закрывается и страница
предлагает войти заново — вместо серии 401 от API.

## Проверки

```bash
npm run typecheck   # tsc -b
npm run lint        # eslint
npm run build       # tsc -b && vite build → dist/
```

## Структура

```
src/
  api/        типы DTO сервисов + клиент шлюза (ProblemDetails, 401/403, 409)
  auth/       OIDC/PKCE через oidc-client-ts, контекст сессии, guard маршрутов
  app/        оболочка: шапка, навигация, состояние сессии
  components/ UI-примитивы: кнопки, поля, модальные окна, таблицы, иконки
  pages/      экраны: catalog, resource, bookings, admin, manage
  lib/        форматирование дат и денег, загрузка данных, тема
  realtime/   SignalR-хаб уведомлений
  styles/     токены темы (light/dark) и базовые стили
```

Правила, которые стоит сохранять при доработке:

- цвета, отступы, радиусы и типографика — только через переменные `theme.css`;
- запросы к API — только через `src/api`, без `fetch` в компонентах;
- серверное состояние — через `useAsyncData` (он отменяет устаревшие запросы);
- выбор, производный от загруженных данных, вычисляется в рендере, а не эффектами.
