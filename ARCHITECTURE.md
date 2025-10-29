# 🏗 Архитектура системы бронирования

## Обзор

Система реализована с использованием трехслойной архитектуры:

```
┌─────────────────────────────────────────┐
│         API Layer (Routes)              │
│  - Валидация входных данных             │
│  - HTTP обработка                       │
│  - Форматирование ответов               │
└─────────────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────┐
│      Business Logic Layer (Services)    │
│  - Бизнес-правила                       │
│  - Транзакции                           │
│  - Обработка ошибок                     │
└─────────────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────┐
│       Data Layer (PostgreSQL)           │
│  - Хранение данных                      │
│  - ACID гарантии                        │
│  - Индексы и оптимизация                │
└─────────────────────────────────────────┘
```

## Компоненты системы

### 1. API Layer (Routes)

**Ответственность:**
- Обработка HTTP запросов
- Валидация входных данных (Joi)
- Маршрутизация
- Форматирование ответов

**Файлы:**
- `src/routes/bookingRoutes.js` - Endpoints для бронирований
- `src/routes/eventRoutes.js` - Endpoints для мероприятий
- `src/validators/bookingValidator.js` - Схемы валидации

### 2. Business Logic Layer (Services)

**Ответственность:**
- Реализация бизнес-логики
- Управление транзакциями
- Проверка бизнес-правил
- Обработка ошибок

**Файлы:**
- `src/services/bookingService.js` - Логика бронирования

**Ключевые методы:**
- `reserveSeat()` - Создание бронирования с защитой от race conditions
- `getUserBookings()` - Получение бронирований пользователя
- `getEventInfo()` - Информация о мероприятии
- `cancelBooking()` - Отмена бронирования

### 3. Data Layer (Database)

**Ответственность:**
- Хранение данных
- ACID транзакции
- Индексирование
- Ограничения целостности

**Схема:**

```sql
events
├── id (PK)
├── name
├── total_seats
└── created_at

bookings
├── id (PK)
├── event_id (FK -> events.id)
├── user_id
├── created_at
└── UNIQUE(event_id, user_id)
```

## Защита от Race Conditions

### Проблема

При одновременных запросах нескольких пользователей возможны:
1. Двойное бронирование одним пользователем
2. Превышение лимита мест
3. Неконсистентное состояние данных

### Решение

Используются PostgreSQL транзакции с пессимистичными блокировками:

```javascript
// 1. Начало транзакции
await client.query('BEGIN');

// 2. Блокировка строки события (FOR UPDATE)
// Другие транзакции будут ждать освобождения блокировки
const eventResult = await client.query(
  'SELECT * FROM events WHERE id = $1 FOR UPDATE',
  [eventId]
);

// 3. Проверка двойного бронирования
const existingBooking = await client.query(
  'SELECT id FROM bookings WHERE event_id = $1 AND user_id = $2',
  [eventId, userId]
);

if (existingBooking.rows.length > 0) {
  throw new Error('ALREADY_BOOKED');
}

// 4. Проверка доступных мест
const bookingCount = await client.query(
  'SELECT COUNT(*) FROM bookings WHERE event_id = $1',
  [eventId]
);

if (bookingCount.rows[0].count >= event.total_seats) {
  throw new Error('NO_SEATS_AVAILABLE');
}

// 5. Создание бронирования
await client.query(
  'INSERT INTO bookings (event_id, user_id) VALUES ($1, $2)',
  [eventId, userId]
);

// 6. Фиксация транзакции
await client.query('COMMIT');
```

### Гарантии

- **Isolation Level:** READ COMMITTED (по умолчанию в PostgreSQL)
- **Locking:** Row-level pessimistic locking (FOR UPDATE)
- **Atomicity:** Все операции выполняются или откатываются
- **Consistency:** Ограничение UNIQUE гарантирует отсутствие дубликатов

## Потоки данных

### Сценарий: Создание бронирования

```
Клиент
   │
   │ POST /api/bookings/reserve
   │ { event_id: 1, user_id: "user123" }
   │
   ▼
[Валидация] (Joi)
   │
   │ ✓ Данные корректны
   │
   ▼
[Маршрутизатор] (bookingRoutes.js)
   │
   │ Вызов bookingService.reserveSeat()
   │
   ▼
[Сервис] (bookingService.js)
   │
   │ BEGIN TRANSACTION
   │
   ├─▶ Блокировка события (FOR UPDATE)
   │
   ├─▶ Проверка: событие существует?
   │   └─▶ Нет → Ошибка 404
   │
   ├─▶ Проверка: уже забронировано?
   │   └─▶ Да → Ошибка 409
   │
   ├─▶ Проверка: есть свободные места?
   │   └─▶ Нет → Ошибка 409
   │
   ├─▶ Создание записи в bookings
   │
   │ COMMIT TRANSACTION
   │
   ▼
[Ответ клиенту]
   │
   │ 201 Created
   │ { success: true, data: {...} }
   │
   ▼
Клиент
```

## Оптимизация производительности

### 1. Connection Pooling

```javascript
const pool = new Pool({
  max: 20,                      // Макс. соединений
  idleTimeoutMillis: 30000,     // Таймаут неактивных соединений
  connectionTimeoutMillis: 2000 // Таймаут подключения
});
```

**Преимущества:**
- Переиспользование соединений
- Снижение накладных расходов на создание соединений
- Контроль количества одновременных соединений

### 2. Индексы

```sql
-- Индекс для быстрого поиска по event_id
CREATE INDEX idx_bookings_event_id ON bookings(event_id);

-- Индекс для быстрого поиска по user_id
CREATE INDEX idx_bookings_user_id ON bookings(user_id);

-- Уникальный индекс для предотвращения дубликатов
CREATE UNIQUE INDEX ON bookings(event_id, user_id);
```

**Результаты:**
- O(log n) поиск вместо O(n)
- Быстрые JOIN операции
- Эффективная проверка UNIQUE constraint

### 3. Оптимизация запросов

Использование JOIN вместо множественных запросов:

```sql
-- Вместо N+1 запросов
SELECT * FROM bookings WHERE user_id = 'user123';
-- + N запросов SELECT * FROM events WHERE id = ?

-- Используем JOIN (1 запрос)
SELECT b.*, e.name as event_name, e.total_seats
FROM bookings b
JOIN events e ON b.event_id = e.id
WHERE b.user_id = 'user123';
```

## Обработка ошибок

### Иерархия ошибок

```
Error
├── Business Logic Errors (400, 404, 409)
│   ├── EVENT_NOT_FOUND (404)
│   ├── ALREADY_BOOKED (409)
│   └── NO_SEATS_AVAILABLE (409)
│
├── Validation Errors (400)
│   ├── Missing required fields
│   ├── Invalid data types
│   └── Out of range values
│
└── Server Errors (500)
    ├── Database connection errors
    ├── Transaction errors
    └── Unexpected errors
```

### Обработка на уровне сервиса

```javascript
try {
  await client.query('BEGIN');
  // ... бизнес-логика
  await client.query('COMMIT');
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  client.release();
}
```

### Обработка на уровне API

```javascript
try {
  const booking = await bookingService.reserveSeat(event_id, user_id);
  res.status(201).json({ success: true, data: booking });
} catch (error) {
  switch (error.message) {
    case 'EVENT_NOT_FOUND':
      return res.status(404).json({ error: 'Мероприятие не найдено' });
    case 'ALREADY_BOOKED':
      return res.status(409).json({ error: 'Уже забронировано' });
    default:
      return res.status(500).json({ error: 'Внутренняя ошибка' });
  }
}
```

## Безопасность

### 1. SQL Injection Protection

Используются параметризованные запросы:

```javascript
// ✅ Безопасно
await pool.query('SELECT * FROM events WHERE id = $1', [eventId]);

// ❌ Опасно (НЕ ИСПОЛЬЗУЕТСЯ)
await pool.query(`SELECT * FROM events WHERE id = ${eventId}`);
```

### 2. Input Validation

Joi схемы валидируют все входные данные:

```javascript
const reserveSchema = Joi.object({
  event_id: Joi.number().integer().positive().required(),
  user_id: Joi.string().trim().min(1).max(255).required()
});
```

### 3. HTTP Security Headers

Helmet добавляет защитные заголовки:
- X-Content-Type-Options
- X-Frame-Options
- X-XSS-Protection
- Strict-Transport-Security

### 4. CORS

Контролируемый доступ к API с других доменов.

## Тестирование

### Пирамида тестов

```
       /\
      /  \
     /E2E \         ← 3 теста
    /______\
   /        \
  /Integration\    ← 15 тестов
 /____________\
/              \
/  Unit Tests   \  ← 7 тестов
/________________\
```

### Типы тестов

1. **Unit Tests** - Тестирование отдельных функций сервиса
2. **Integration Tests** - Тестирование API endpoints
3. **Concurrency Tests** - Тестирование race conditions

### Покрытие

- ✅ Создание бронирования
- ✅ Двойное бронирование
- ✅ Превышение лимита мест
- ✅ Несуществующее мероприятие
- ✅ Одновременные запросы
- ✅ Валидация данных
- ✅ Отмена бронирования

## Масштабирование

### Горизонтальное масштабирование

```
           Load Balancer
                 │
     ┌───────────┼───────────┐
     │           │           │
   API 1       API 2       API 3
     │           │           │
     └───────────┼───────────┘
                 │
          PostgreSQL
        (Master-Replica)
```

**Возможности:**
- Запуск нескольких инстансов API
- PostgreSQL replica для чтения
- Nginx/HAProxy для балансировки нагрузки

### Вертикальное масштабирование

- Увеличение CPU/RAM для PostgreSQL
- Оптимизация параметров PostgreSQL
- Использование SSD для базы данных

### Кэширование

Потенциальные точки кэширования:
- Список мероприятий (Redis)
- Информация о доступных местах (TTL 5-10 сек)
- Бронирования пользователя

## Мониторинг

### Метрики для отслеживания

1. **Application Metrics**
   - Request rate (req/sec)
   - Response time (p50, p95, p99)
   - Error rate (%)

2. **Database Metrics**
   - Connection pool usage
   - Query execution time
   - Transaction duration
   - Deadlocks count

3. **Business Metrics**
   - Bookings per hour
   - Most popular events
   - Cancellation rate

### Health Checks

```javascript
// Проверка состояния приложения
GET /health
{
  "status": "OK",
  "timestamp": "2025-10-29T10:00:00Z"
}
```

## Развертывание

### Development

```bash
npm run dev
```

### Production

```bash
# С Docker
docker-compose up -d

# С PM2
pm2 start src/server.js -i max
```

### CI/CD Pipeline

```
Code Push
    │
    ▼
[Tests]
    │
    ▼
[Build Docker Image]
    │
    ▼
[Push to Registry]
    │
    ▼
[Deploy to Server]
    │
    ▼
[Health Check]
```

## Дальнейшее развитие

### Возможные улучшения

1. **Аутентификация и авторизация**
   - JWT tokens
   - OAuth2
   - Role-based access control

2. **Расширенные функции**
   - Выбор конкретного места
   - Временная резервация (hold)
   - Очередь ожидания
   - Email уведомления

3. **Аналитика**
   - Dashboard с метриками
   - A/B тестирование
   - Рекомендации мероприятий

4. **Производительность**
   - Redis для кэширования
   - GraphQL API
   - WebSocket для real-time обновлений

5. **Reliability**
   - Message queue для асинхронных операций
   - Circuit breaker pattern
   - Distributed tracing

---

**Версия:** 1.0.0  
**Дата:** Октябрь 2025

