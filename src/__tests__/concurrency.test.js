const pool = require('../config/database');
const bookingService = require('../services/bookingService');

describe('Concurrency and Race Condition Tests', () => {
  let testEventId;
  
  beforeAll(async () => {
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
    await pool.query('DELETE FROM bookings');
    await pool.query('DELETE FROM events');
    
    const result = await pool.query(
      'INSERT INTO events (name, total_seats) VALUES ($1, $2) RETURNING id',
      ['Мероприятие для теста конкурентности', 10]
    );
    testEventId = result.rows[0].id;
  });
  
  afterAll(async () => {
    await pool.end();
  });
  
  test('должен корректно обработать одновременные бронирования', async () => {
    const numConcurrentRequests = 15;
    const promises = [];
    
    for (let i = 1; i <= numConcurrentRequests; i++) {
      promises.push(
        bookingService.reserveSeat(testEventId, `user${i}`)
          .catch(err => ({ error: err.message }))
      );
    }
    
    const results = await Promise.all(promises);
    
    // Должно быть ровно 10 успешных бронирований (total_seats = 10)
    const successful = results.filter(r => !r.error);
    const failed = results.filter(r => r.error === 'NO_SEATS_AVAILABLE');
    
    expect(successful.length).toBe(10);
    expect(failed.length).toBe(5);
    
    // Проверяем, что в базе данных действительно 10 бронирований
    const countResult = await pool.query(
      'SELECT COUNT(*) as count FROM bookings WHERE event_id = $1',
      [testEventId]
    );
    expect(parseInt(countResult.rows[0].count)).toBe(10);
  });
  
  test('должен предотвратить двойное бронирование при параллельных запросах', async () => {
    const promises = [
      bookingService.reserveSeat(testEventId, 'same_user').catch(err => ({ error: err.message })),
      bookingService.reserveSeat(testEventId, 'same_user').catch(err => ({ error: err.message }))
    ];
    
    const results = await Promise.all(promises);
    
    const successful = results.filter(r => !r.error);
    const alreadyBooked = results.filter(r => r.error === 'ALREADY_BOOKED');
    
    // Только одно бронирование должно быть успешным
    expect(successful.length).toBe(1);
    expect(alreadyBooked.length).toBe(1);
  });
  
  test('должен корректно подсчитывать доступные места при массовых бронированиях', async () => {
    // Создаем событие с 3 местами
    const smallEventResult = await pool.query(
      'INSERT INTO events (name, total_seats) VALUES ($1, $2) RETURNING id',
      ['Малое мероприятие', 3]
    );
    const smallEventId = smallEventResult.rows[0].id;
    
    // Пытаемся забронировать 5 мест одновременно
    const promises = Array.from({ length: 5 }, (_, i) => 
      bookingService.reserveSeat(smallEventId, `user${i + 1}`)
        .catch(err => ({ error: err.message }))
    );
    
    const results = await Promise.all(promises);
    
    const successful = results.filter(r => !r.error);
    const noSeats = results.filter(r => r.error === 'NO_SEATS_AVAILABLE');
    
    expect(successful.length).toBe(3);
    expect(noSeats.length).toBe(2);
    
    // Проверяем информацию о мероприятии
    const eventInfo = await bookingService.getEventInfo(smallEventId);
    expect(eventInfo.booked_seats).toBe(3);
    expect(eventInfo.available_seats).toBe(0);
  });
  
  test('должен обработать много пользователей бронирующих разные события', async () => {
    // Создаем 3 мероприятия
    const events = await Promise.all([
      pool.query('INSERT INTO events (name, total_seats) VALUES ($1, $2) RETURNING id', ['Event 1', 5]),
      pool.query('INSERT INTO events (name, total_seats) VALUES ($1, $2) RETURNING id', ['Event 2', 5]),
      pool.query('INSERT INTO events (name, total_seats) VALUES ($1, $2) RETURNING id', ['Event 3', 5])
    ]);
    
    const eventIds = events.map(e => e.rows[0].id);
    
    // Каждый пользователь пытается забронировать все 3 события
    const promises = [];
    for (let userId = 1; userId <= 10; userId++) {
      for (const eventId of eventIds) {
        promises.push(
          bookingService.reserveSeat(eventId, `user${userId}`)
            .catch(err => ({ error: err.message }))
        );
      }
    }
    
    const results = await Promise.all(promises);
    
    // Должно быть 15 успешных бронирований (3 события * 5 мест)
    const successful = results.filter(r => !r.error);
    expect(successful.length).toBe(15);
  });
});

