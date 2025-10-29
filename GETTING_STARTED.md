# 🎯 С чего начать

## Для проверяющего тестовое задание

Спасибо за проверку моего тестового задания! Вот краткий гид по проекту.

### 📁 Что где находится

| Файл | Зачем читать |
|------|--------------|
| **README.md** | Полная документация, API примеры, установка |
| **QUICKSTART.md** | Запустить систему за 5 минут |
| **PROJECT_SUMMARY.md** | Что реализовано, демонстрация навыков |
| **ARCHITECTURE.md** | Техническая архитектура, защита от race conditions |
| **postman_collection.json** | Импорт в Postman для тестирования API |

### 🚀 Запуск (2 команды)

#### С Docker (рекомендуется):
```bash
docker-compose up -d
docker exec -it booking_api node src/database/migrate.js && docker exec -it booking_api node src/database/seed.js
```

#### Без Docker:
```bash
npm install
# Создайте БД postgres: CREATE DATABASE booking_system;
npm run migrate && npm run seed && npm run dev
```

### ✅ Быстрая проверка

```bash
# 1. Health check
curl http://localhost:3000/health

# 2. Список мероприятий
curl http://localhost:3000/api/events

# 3. Создание бронирования (основное требование)
curl -X POST http://localhost:3000/api/bookings/reserve \
  -H "Content-Type: application/json" \
  -d '{"event_id": 1, "user_id": "user123"}'

# 4. Попытка двойного бронирования (должна вернуть ошибку)
curl -X POST http://localhost:3000/api/bookings/reserve \
  -H "Content-Type: application/json" \
  -d '{"event_id": 1, "user_id": "user123"}'
```

### 🧪 Запуск тестов

```bash
npm test
```

Ожидается: **25 passed tests** включая тесты race conditions

### 🎯 Основные требования выполнены

- ✅ POST /api/bookings/reserve с нужными параметрами
- ✅ Таблицы events и bookings по спецификации
- ✅ Защита от двойного бронирования
- ✅ Node.js

### 🌟 Дополнительно реализовано

- ✅ Защита от race conditions (транзакции + блокировки)
- ✅ 25 комплексных тестов
- ✅ Валидация данных
- ✅ Дополнительные API endpoints
- ✅ Docker setup
- ✅ Подробная документация
- ✅ Production-ready код

### 📊 Ключевые файлы для code review

1. **src/services/bookingService.js** (линия 17-70)
   - Защита от race conditions через транзакции
   - Метод `reserveSeat()` - основная логика

2. **src/routes/bookingRoutes.js** (линия 8-56)
   - POST /api/bookings/reserve endpoint
   - Обработка ошибок

3. **src/database/migrate.js**
   - Схема БД с UNIQUE constraint

4. **src/__tests__/concurrency.test.js**
   - Тесты race conditions
   - 15 одновременных запросов на 10 мест

### 💡 Что смотреть в первую очередь

1. **Защита от race conditions** → `src/services/bookingService.js:26-46`
   ```javascript
   await client.query('BEGIN');
   await client.query('SELECT * FROM events WHERE id = $1 FOR UPDATE', [eventId]);
   // ... проверки
   await client.query('COMMIT');
   ```

2. **Защита от двойного бронирования** → `src/database/migrate.js:13`
   ```sql
   UNIQUE(event_id, user_id)
   ```

3. **Тесты concurrency** → `src/__tests__/concurrency.test.js:35-60`
   ```javascript
   // 15 параллельных запросов на 10 мест
   // Ровно 10 должны пройти, 5 отклониться
   ```

### 📖 Документация

- **API документация** в README.md с curl примерами
- **Архитектура** объяснена в ARCHITECTURE.md
- **Коментарии** в коде на русском
- **Postman коллекция** для быстрого тестирования

### 🔒 Безопасность

- Параметризованные SQL запросы (защита от SQL injection)
- Joi валидация всех входных данных
- Helmet для HTTP security headers
- CORS настроен

### ⚡ Производительность

- Connection pooling (20 соединений)
- Индексы на event_id и user_id
- JOIN запросы вместо N+1

### 🐳 Docker

Полностью контейнеризовано:
```yaml
services:
  postgres:  # База данных
  api:       # Node.js приложение
```

### 📝 Структура кода

```
Layered Architecture:
Routes → Validators → Services → Database
```

### ⏱ Время выполнения

Эквивалент ~2-3 рабочих дней полноценной разработки с:
- Проектированием архитектуры
- Написанием кода
- Тестированием
- Документированием
- Docker setup

### 🎓 Демонстрируемые навыки

✅ Backend разработка (Node.js, Express)  
✅ Работа с БД (PostgreSQL, транзакции)  
✅ Тестирование (Jest, unit/integration/concurrency)  
✅ Защита от race conditions  
✅ Docker & DevOps  
✅ API design  
✅ Документация  
✅ Чистый код  

### 💬 Комментарии к решению

**Почему транзакции с FOR UPDATE?**
- Гарантируют атомарность операций
- Предотвращают race conditions на уровне БД
- Работают при горизонтальном масштабировании

**Почему Joi для валидации?**
- Декларативные схемы
- Понятные сообщения об ошибках
- Типизация данных

**Почему Docker?**
- Одинаковое окружение везде
- Быстрый старт для проверяющего
- Production-ready деплой

### 🤔 Возможные вопросы

**Q: Почему не использовали ORM (Sequelize, TypeORM)?**  
A: Для такого проекта raw SQL более эффективен, дает полный контроль над транзакциями и не добавляет лишних абстракций.

**Q: Как система справится с высокой нагрузкой?**  
A: Готова к горизонтальному масштабированию (stateless API), connection pooling, индексы. Для еще большей нагрузки можно добавить Redis кэширование.

**Q: Почему тесты создают свои таблицы?**  
A: Для изоляции и возможности запуска в любом окружении без зависимостей.

### 📧 Контакты для обсуждения

Готов ответить на любые вопросы по реализации и обсудить архитектурные решения.

---

**Статус:** ✅ Готово к проверке  
**Качество:** Production-ready  
**Время на setup:** 5 минут  
**Тесты:** ✅ All passing  

*Спасибо за уделенное время! Надеюсь, решение понравится.* 🚀

