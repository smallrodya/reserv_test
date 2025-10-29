# 🚀 Быстрый старт

Пошаговая инструкция для запуска системы бронирования за 5 минут.

## Вариант 1: Docker (Рекомендуется) 🐳

### Предварительные требования
- Docker
- Docker Compose

### Шаги

1. **Клонируйте проект и перейдите в директорию**
```bash
cd /Users/queen/test
```

2. **Запустите все сервисы**
```bash
docker-compose up -d
```

3. **Дождитесь запуска (около 30 секунд)**
```bash
docker-compose logs -f api
# Дождитесь сообщения: "✓ Сервер запущен на порту 3000"
# Нажмите Ctrl+C для выхода
```

4. **Выполните миграции**
```bash
docker exec -it booking_api node src/database/migrate.js
```

5. **Заполните тестовыми данными**
```bash
docker exec -it booking_api node src/database/seed.js
```

6. **Проверьте работу**
```bash
curl http://localhost:3000/health
curl http://localhost:3000/api/events
```

✅ **Готово!** API доступен по адресу http://localhost:3000

---

## Вариант 2: Локальная установка 💻

### Предварительные требования
- Node.js 18+
- PostgreSQL 13+
- npm

### Шаги

1. **Установите зависимости**
```bash
npm install
```

2. **Создайте базу данных**
```bash
# Войдите в PostgreSQL
psql -U postgres

# Выполните команды:
CREATE DATABASE booking_system;
\q
```

3. **Создайте файл .env**
```bash
cat > .env << EOF
DB_HOST=localhost
DB_PORT=5432
DB_NAME=booking_system
DB_USER=postgres
DB_PASSWORD=postgres
PORT=3000
NODE_ENV=development
EOF
```

4. **Выполните миграции**
```bash
npm run migrate
```

5. **Заполните тестовыми данными**
```bash
npm run seed
```

6. **Запустите сервер**
```bash
npm run dev
```

✅ **Готово!** API доступен по адресу http://localhost:3000

---

## Тестирование API

### 1. Health Check
```bash
curl http://localhost:3000/health
```

**Ожидаемый результат:**
```json
{
  "status": "OK",
  "timestamp": "2025-10-29T10:00:00.000Z"
}
```

### 2. Получить список мероприятий
```bash
curl http://localhost:3000/api/events
```

**Ожидаемый результат:**
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "name": "Концерт рок-группы",
      "total_seats": 100,
      "booked_seats": 0,
      "available_seats": 100,
      "created_at": "..."
    },
    ...
  ]
}
```

### 3. Создать бронирование
```bash
curl -X POST http://localhost:3000/api/bookings/reserve \
  -H "Content-Type: application/json" \
  -d '{
    "event_id": 1,
    "user_id": "user123"
  }'
```

**Ожидаемый результат:**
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

### 4. Получить бронирования пользователя
```bash
curl http://localhost:3000/api/bookings/user/user123
```

### 5. Попытка двойного бронирования (должна вернуть ошибку)
```bash
curl -X POST http://localhost:3000/api/bookings/reserve \
  -H "Content-Type: application/json" \
  -d '{
    "event_id": 1,
    "user_id": "user123"
  }'
```

**Ожидаемый результат:**
```json
{
  "success": false,
  "error": "Вы уже забронировали место на это мероприятие"
}
```

---

## Использование Postman

1. **Импортируйте коллекцию**
   - Откройте Postman
   - File → Import
   - Выберите файл `postman_collection.json`

2. **Установите переменную окружения**
   - Создайте новое окружение
   - Добавьте переменную `baseUrl` = `http://localhost:3000`

3. **Выполните запросы**
   - Все endpoints готовы к использованию
   - Можете изменять параметры в теле запроса

---

## Запуск тестов

```bash
npm test
```

**Ожидаемый результат:**
```
PASS  src/__tests__/bookingService.test.js
PASS  src/__tests__/api.test.js
PASS  src/__tests__/concurrency.test.js

Test Suites: 3 passed, 3 total
Tests:       25 passed, 25 total
```

---

## Остановка сервисов

### Docker
```bash
docker-compose down
```

### Локальный запуск
```bash
# Нажмите Ctrl+C в терминале с запущенным сервером
```

---

## Полезные команды

### Просмотр логов (Docker)
```bash
docker-compose logs -f api
```

### Подключение к базе данных (Docker)
```bash
docker exec -it booking_postgres psql -U postgres -d booking_system
```

### Просмотр содержимого таблиц
```sql
-- Все мероприятия
SELECT * FROM events;

-- Все бронирования
SELECT * FROM bookings;

-- Статистика по мероприятиям
SELECT e.name, COUNT(b.id) as bookings, e.total_seats
FROM events e
LEFT JOIN bookings b ON e.id = b.event_id
GROUP BY e.id;
```

### Очистка данных
```bash
docker exec -it booking_api node src/database/seed.js
```

---

## Решение проблем

### Проблема: Порт 3000 занят
```bash
# Измените порт в .env или docker-compose.yml
PORT=3001
```

### Проблема: База данных не доступна
```bash
# Проверьте статус PostgreSQL
docker-compose ps
# или для локальной установки:
pg_isready
```

### Проблема: Ошибка миграций
```bash
# Удалите и создайте базу заново
docker-compose down -v
docker-compose up -d
# Повторите миграции
```

---

## Следующие шаги

1. 📖 Изучите [README.md](README.md) для полной документации
2. 🏗 Ознакомьтесь с [ARCHITECTURE.md](ARCHITECTURE.md) для понимания архитектуры
3. 🧪 Запустите тесты: `npm test`
4. 🔧 Экспериментируйте с API

---

## Поддержка

Если возникли проблемы:
1. Проверьте логи: `docker-compose logs api`
2. Убедитесь, что PostgreSQL запущен
3. Проверьте переменные окружения в `.env`

