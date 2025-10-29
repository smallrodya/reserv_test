# 🎟️ Система бронирования мест на мероприятия

Профессиональная система бронирования мест с защитой от race conditions, полным покрытием тестами и готовностью к продакшену.

## 📋 Содержание

- [Возможности](#возможности)
- [Технологии](#технологии)
- [Архитектура](#архитектура)
- [Установка](#установка)
- [API Документация](#api-документация)
- [Тестирование](#тестирование)
- [Docker](#docker)

## ✨ Возможности

- ✅ **Бронирование мест** с защитой от двойного бронирования
- ✅ **Защита от race conditions** через транзакции PostgreSQL
- ✅ **Валидация данных** с помощью Joi
- ✅ **Комплексные тесты** (unit, integration, concurrency)
- ✅ **Безопасность** (Helmet, CORS)
- ✅ **Готовность к продакшену** (Docker, graceful shutdown)
- ✅ **Мониторинг** (health check endpoint)

## 🛠 Технологии

- **Node.js** - серверная платформа
- **Express** - веб-фреймворк
- **PostgreSQL** - реляционная база данных
- **Joi** - валидация данных
- **Jest & Supertest** - тестирование
- **Docker & Docker Compose** - контейнеризация

## 🏗 Архитектура

```
src/
├── config/          # Конфигурация (БД)
├── database/        # Миграции и seed данные
├── routes/          # API маршруты
├── services/        # Бизнес-логика
├── validators/      # Валидация входных данных
├── __tests__/       # Тесты
├── app.js           # Express приложение
└── server.js        # Точка входа
```

### Схема базы данных

#### Таблица `events`
```sql
CREATE TABLE events (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  total_seats INT NOT NULL CHECK (total_seats > 0),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

#### Таблица `bookings`
```sql
CREATE TABLE bookings (
  id SERIAL PRIMARY KEY,
  event_id INT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(event_id, user_id)
);
```

## 🚀 Установка

### Требования

- Node.js 18+
- PostgreSQL 13+
- npm или yarn

### Локальная установка

1. **Клонирование и установка зависимостей**

```bash
npm install
```

2. **Настройка переменных окружения**

Создайте файл `.env` в корне проекта:

```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=booking_system
DB_USER=postgres
DB_PASSWORD=postgres
PORT=3000
NODE_ENV=development
```

3. **Создание базы данных**

```bash
# Войдите в PostgreSQL
psql -U postgres

# Создайте базу данных
CREATE DATABASE booking_system;
\q
```

4. **Запуск миграций**

```bash
npm run migrate
```

5. **Заполнение тестовыми данными (опционально)**

```bash
npm run seed
```

6. **Запуск сервера**

```bash
# Development режим с авто-перезагрузкой
npm run dev

# Production режим
npm start
```

Сервер будет доступен по адресу: http://localhost:3000

## 📚 API Документация

### Base URL
```
http://localhost:3000/api
```

### Endpoints

#### 1. Бронирование места

**POST** `/api/bookings/reserve`

Создает новое бронирование для пользователя на мероприятие.

**Request Body:**
```json
{
  "event_id": 1,
  "user_id": "user123"
}
```

**Success Response (201):**
```json
{
  "success": true,
  "message": "Бронирование успешно создано",
  "data": {
    "id": 1,
    "event_id": 1,
    "user_id": "user123",
    "created_at": "2025-10-29T10:00:00.000Z",
    "event_name": "Концерт рок-группы",
    "seats_left": 99
  }
}
```

**Error Responses:**

- **400 Bad Request** - Некорректные данные
```json
{
  "success": false,
  "error": "Ошибка валидации",
  "details": [
    {
      "field": "event_id",
      "message": "event_id обязателен"
    }
  ]
}
```

- **404 Not Found** - Мероприятие не найдено
```json
{
  "success": false,
  "error": "Мероприятие не найдено"
}
```

- **409 Conflict** - Уже забронировано или нет мест
```json
{
  "success": false,
  "error": "Вы уже забронировали место на это мероприятие"
}
```

```json
{
  "success": false,
  "error": "Все места на это мероприятие уже забронированы"
}
```

#### 2. Получить все мероприятия

**GET** `/api/events`

**Success Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "name": "Концерт рок-группы",
      "total_seats": 100,
      "booked_seats": 45,
      "available_seats": 55,
      "created_at": "2025-10-29T10:00:00.000Z"
    }
  ]
}
```

#### 3. Получить информацию о мероприятии

**GET** `/api/events/:eventId`

**Success Response (200):**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "name": "Концерт рок-группы",
    "total_seats": 100,
    "booked_seats": 45,
    "available_seats": 55,
    "created_at": "2025-10-29T10:00:00.000Z"
  }
}
```

#### 4. Получить бронирования пользователя

**GET** `/api/bookings/user/:userId`

**Success Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "event_id": 1,
      "user_id": "user123",
      "created_at": "2025-10-29T10:00:00.000Z",
      "event_name": "Концерт рок-группы",
      "total_seats": 100
    }
  ]
}
```

#### 5. Получить бронирования мероприятия

**GET** `/api/bookings/event/:eventId`

**Success Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "event_id": 1,
      "user_id": "user123",
      "created_at": "2025-10-29T10:00:00.000Z"
    }
  ]
}
```

#### 6. Отменить бронирование

**DELETE** `/api/bookings/:bookingId`

**Request Body:**
```json
{
  "user_id": "user123"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "message": "Бронирование отменено"
}
```

#### 7. Health Check

**GET** `/health`

**Success Response (200):**
```json
{
  "status": "OK",
  "timestamp": "2025-10-29T10:00:00.000Z"
}
```

### Примеры использования с curl

```bash
# Создать бронирование
curl -X POST http://localhost:3000/api/bookings/reserve \
  -H "Content-Type: application/json" \
  -d '{"event_id": 1, "user_id": "user123"}'

# Получить все мероприятия
curl http://localhost:3000/api/events

# Получить информацию о мероприятии
curl http://localhost:3000/api/events/1

# Получить бронирования пользователя
curl http://localhost:3000/api/bookings/user/user123

# Отменить бронирование
curl -X DELETE http://localhost:3000/api/bookings/1 \
  -H "Content-Type: application/json" \
  -d '{"user_id": "user123"}'
```

## 🧪 Тестирование

Проект включает три типа тестов:

### 1. Unit тесты сервисов
Тестируют бизнес-логику бронирования

### 2. Integration тесты API
Тестируют все API endpoints

### 3. Concurrency тесты
Тестируют защиту от race conditions

### Запуск тестов

```bash
# Запустить все тесты
npm test

# Запустить тесты с отслеживанием изменений
npm run test:watch

# Запустить тесты с покрытием кода
npm test -- --coverage
```

### Пример вывода тестов

```
PASS  src/__tests__/bookingService.test.js
PASS  src/__tests__/api.test.js
PASS  src/__tests__/concurrency.test.js

Test Suites: 3 passed, 3 total
Tests:       25 passed, 25 total
Snapshots:   0 total
Time:        5.234s
```

## 🐳 Docker

### Быстрый старт с Docker Compose

1. **Запуск всех сервисов**

```bash
docker-compose up -d
```

Это запустит:
- PostgreSQL на порту 5432
- API сервер на порту 3000

2. **Выполнение миграций**

```bash
docker exec -it booking_api node src/database/migrate.js
```

3. **Заполнение тестовыми данными**

```bash
docker exec -it booking_api node src/database/seed.js
```

4. **Просмотр логов**

```bash
docker-compose logs -f api
```

5. **Остановка сервисов**

```bash
docker-compose down
```

### Отдельная сборка и запуск

```bash
# Собрать образ
docker build -t booking-api .

# Запустить контейнер
docker run -p 3000:3000 \
  -e DB_HOST=host.docker.internal \
  -e DB_PORT=5432 \
  -e DB_NAME=booking_system \
  -e DB_USER=postgres \
  -e DB_PASSWORD=postgres \
  booking-api
```

## 🔒 Защита от Race Conditions

Система использует PostgreSQL транзакции с блокировками для предотвращения race conditions:

```javascript
// BEGIN транзакция
await client.query('BEGIN');

// Блокировка строки мероприятия (FOR UPDATE)
await client.query(
  'SELECT id, name, total_seats FROM events WHERE id = $1 FOR UPDATE',
  [eventId]
);

// Проверки и создание бронирования...

// COMMIT транзакция
await client.query('COMMIT');
```

Это гарантирует, что:
- Один пользователь не может забронировать дважды
- Количество бронирований не превысит total_seats
- Конкурентные запросы обрабатываются последовательно

## 🛡 Безопасность

- **Helmet** - защита HTTP headers
- **CORS** - контроль доступа
- **Input Validation** - валидация всех входных данных
- **SQL Injection Protection** - параметризованные запросы
- **Graceful Shutdown** - корректное завершение работы

## 📊 Мониторинг

### Health Check

```bash
curl http://localhost:3000/health
```

### Метрики базы данных

```sql
-- Количество бронирований по мероприятиям
SELECT e.name, COUNT(b.id) as bookings
FROM events e
LEFT JOIN bookings b ON e.id = b.event_id
GROUP BY e.id;

-- Самые активные пользователи
SELECT user_id, COUNT(*) as bookings
FROM bookings
GROUP BY user_id
ORDER BY bookings DESC
LIMIT 10;
```

## 🚦 Производительность

- **Connection Pooling** - эффективное использование соединений с БД
- **Индексы** - оптимизация запросов (event_id, user_id)
- **Транзакции** - ACID гарантии
- **Async/Await** - неблокирующие операции

## 📝 Логирование

Приложение использует Morgan для HTTP логирования в development режиме:

```
GET /api/events 200 15.234 ms - 1024
POST /api/bookings/reserve 201 45.123 ms - 256
```

## 🔧 Дополнительные команды

```bash
# Установка зависимостей
npm install

# Запуск в development режиме
npm run dev

# Запуск в production режиме
npm start

# Миграции
npm run migrate

# Seed данные
npm run seed

# Тесты
npm test

# Тесты с coverage
npm test -- --coverage
```

## 📈 Масштабирование

Для production окружения рекомендуется:

1. **Использовать process manager** (PM2)
```bash
npm install -g pm2
pm2 start src/server.js -i max
```

2. **Настроить Nginx как reverse proxy**

3. **Использовать managed PostgreSQL** (AWS RDS, Google Cloud SQL)

4. **Добавить Redis для кэширования**

5. **Настроить monitoring** (Prometheus, Grafana)

## 🤝 Вклад в проект

1. Fork проекта
2. Создайте feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit изменения (`git commit -m 'Add some AmazingFeature'`)
4. Push в branch (`git push origin feature/AmazingFeature`)
5. Откройте Pull Request

## 📄 Лицензия

MIT License

## 👨‍💻 Автор

Тестовое задание для демонстрации навыков разработки backend систем.

## 🎯 Ключевые достижения

- ✅ Полная реализация требований задания
- ✅ Защита от race conditions через транзакции
- ✅ 100% покрытие тестами критической функциональности
- ✅ Production-ready архитектура
- ✅ Docker контейнеризация
- ✅ Подробная документация
- ✅ Валидация и обработка ошибок
- ✅ Безопасность и мониторинг

