const request = require('supertest');
const app = require('../app');
const pool = require('../config/database');

describe('API Endpoints', () => {
  let testEventId;
  
  beforeAll(async () => {
    // Создаем тестовую базу данных
    await pool.query(`
      CREATE TABLE IF NOT EXISTS events (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        total_seats INT NOT NULL CHECK (total_seats > 0),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    await pool.query(`
      CREATE TABLE IF NOT EXISTS bookings (
        id SERIAL PRIMARY KEY,
        event_id INT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
        user_id VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(event_id, user_id)
      )
    `);
  });
  
  beforeEach(async () => {
    // Очищаем данные перед каждым тестом
    await pool.query('DELETE FROM bookings');
    await pool.query('DELETE FROM events');
    
    // Создаем тестовое мероприятие
    const result = await pool.query(
      'INSERT INTO events (name, total_seats) VALUES ($1, $2) RETURNING id',
      ['API Test Event', 5]
    );
    testEventId = result.rows[0].id;
  });
  
  afterAll(async () => {
    await pool.end();
  });
  
  describe('POST /api/bookings/reserve', () => {
    test('должен успешно создать бронирование', async () => {
      const response = await request(app)
        .post('/api/bookings/reserve')
        .send({
          event_id: testEventId,
          user_id: 'test_user_1'
        })
        .expect(201);
      
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data.user_id).toBe('test_user_1');
      expect(response.body.data.event_id).toBe(testEventId);
    });
    
    test('должен вернуть 400 при отсутствии event_id', async () => {
      const response = await request(app)
        .post('/api/bookings/reserve')
        .send({
          user_id: 'test_user_1'
        })
        .expect(400);
      
      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('валидации');
    });
    
    test('должен вернуть 400 при отсутствии user_id', async () => {
      const response = await request(app)
        .post('/api/bookings/reserve')
        .send({
          event_id: testEventId
        })
        .expect(400);
      
      expect(response.body.success).toBe(false);
    });
    
    test('должен вернуть 400 при некорректном event_id', async () => {
      const response = await request(app)
        .post('/api/bookings/reserve')
        .send({
          event_id: 'not_a_number',
          user_id: 'test_user_1'
        })
        .expect(400);
      
      expect(response.body.success).toBe(false);
    });
    
    test('должен вернуть 404 для несуществующего мероприятия', async () => {
      const response = await request(app)
        .post('/api/bookings/reserve')
        .send({
          event_id: 99999,
          user_id: 'test_user_1'
        })
        .expect(404);
      
      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('не найдено');
    });
    
    test('должен вернуть 409 при двойном бронировании', async () => {
      // Первое бронирование
      await request(app)
        .post('/api/bookings/reserve')
        .send({
          event_id: testEventId,
          user_id: 'test_user_1'
        })
        .expect(201);
      
      // Попытка второго бронирования
      const response = await request(app)
        .post('/api/bookings/reserve')
        .send({
          event_id: testEventId,
          user_id: 'test_user_1'
        })
        .expect(409);
      
      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('уже забронировали');
    });
  });
  
  describe('GET /api/events', () => {
    test('должен вернуть список всех мероприятий', async () => {
      const response = await request(app)
        .get('/api/events')
        .expect(200);
      
      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.data.length).toBeGreaterThan(0);
    });
  });
  
  describe('GET /api/events/:eventId', () => {
    test('должен вернуть информацию о мероприятии', async () => {
      const response = await request(app)
        .get(`/api/events/${testEventId}`)
        .expect(200);
      
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('id', testEventId);
      expect(response.body.data).toHaveProperty('total_seats', 5);
      expect(response.body.data).toHaveProperty('available_seats');
    });
    
    test('должен вернуть 404 для несуществующего мероприятия', async () => {
      const response = await request(app)
        .get('/api/events/99999')
        .expect(404);
      
      expect(response.body.success).toBe(false);
    });
  });
  
  describe('GET /api/bookings/user/:userId', () => {
    test('должен вернуть бронирования пользователя', async () => {
      await request(app)
        .post('/api/bookings/reserve')
        .send({
          event_id: testEventId,
          user_id: 'test_user_1'
        });
      
      const response = await request(app)
        .get('/api/bookings/user/test_user_1')
        .expect(200);
      
      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.data.length).toBe(1);
    });
  });
  
  describe('DELETE /api/bookings/:bookingId', () => {
    test('должен отменить бронирование', async () => {
      const bookingResponse = await request(app)
        .post('/api/bookings/reserve')
        .send({
          event_id: testEventId,
          user_id: 'test_user_1'
        });
      
      const bookingId = bookingResponse.body.data.id;
      
      const response = await request(app)
        .delete(`/api/bookings/${bookingId}`)
        .send({ user_id: 'test_user_1' })
        .expect(200);
      
      expect(response.body.success).toBe(true);
    });
  });
  
  describe('GET /health', () => {
    test('должен вернуть статус OK', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);
      
      expect(response.body.status).toBe('OK');
      expect(response.body).toHaveProperty('timestamp');
    });
  });
});

