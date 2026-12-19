# Student Payments — учебный сервис учета платежей

Учебный fintech-проект для кейс-задачи № 3 (эксплуатационная практика, Университет «Синергия»).
REST API на Node.js (без внешних зависимостей): счета студентов, пополнение, переводы, история операций.

## Возможности
- Создание счета (`POST /accounts`)
- Просмотр счета (`GET /accounts/:id`)
- Пополнение (`POST /accounts/:id/deposit`)
- Перевод между счетами (`POST /transfers`)
- История операций (`GET /accounts/:id/history`)
- Проверка работоспособности (`GET /health`)

## Безопасность и надежность
- Доступ по API-ключу в заголовке `x-api-key`.
- Суммы хранятся целыми числами в копейках (нет ошибок округления).
- Валидация входных данных, ограничение размера тела запроса.
- Запрет ухода баланса в минус и перевода на тот же счет.
- Идемпотентность переводов через заголовок `Idempotency-Key`.

## Запуск
Требуется Node.js 18+.

```bash
npm start
# или с настройками
PORT=3000 API_KEY=my-secret npm start
```

## Тесты
```bash
npm test
```

## Примеры запросов
```bash
curl -X POST http://localhost:3000/accounts -H "x-api-key: dev-key" -H "Content-Type: application/json" -d '{"owner":"Иван Петров"}'
curl -X POST http://localhost:3000/accounts/<id>/deposit -H "x-api-key: dev-key" -H "Content-Type: application/json" -d '{"amount":100000}'
curl -X POST http://localhost:3000/transfers -H "x-api-key: dev-key" -H "Idempotency-Key: t-1" -H "Content-Type: application/json" -d '{"from":"<id1>","to":"<id2>","amount":25000}'
```

## Структура
```
src/server.js     HTTP-сервер и маршруты
src/store.js      хранилище и бизнес-логика
src/validate.js   проверка входных данных
test/api.test.js  автотесты (node:test)
```

## Ограничения
Проект учебный: данные хранятся в `data.json`, нет реальной платежной интеграции, нет пользовательской авторизации. Для production нужны СУБД, HTTPS, аудит и соответствие требованиям ЦБ РФ.
