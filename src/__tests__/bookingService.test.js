const pool = require('../config/database');
const bookingService = require('../services/bookingService');

describe('BookingService', () => {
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
      ['Тестовое мероприятие', 3]
    );
    testEventId = result.rows[0].id;
  });
  
  afterAll(async () => {
    await pool.end();
  });
  
  describe('reserveSeat', () => {
    test('должен успешно создать бронирование', async () => {
      const booking = await bookingService.reserveSeat(testEventId, 'user1');
      
      expect(booking).toHaveProperty('id');
      expect(booking.event_id).toBe(testEventId);
      expect(booking.user_id).toBe('user1');
      expect(booking).toHaveProperty('created_at');
      expect(booking.seats_left).toBe(2);
    });
    
    test('должен предотвратить двойное бронирование одним пользователем', async () => {
      await bookingService.reserveSeat(testEventId, 'user1');
      
      await expect(
        bookingService.reserveSeat(testEventId, 'user1')
      ).rejects.toThrow('ALREADY_BOOKED');
    });
    
    test('должен выбросить ошибку для несуществующего мероприятия', async () => {
      await expect(
        bookingService.reserveSeat(99999, 'user1')
      ).rejects.toThrow('EVENT_NOT_FOUND');
    });
    
    test('должен предотвратить бронирование при отсутствии мест', async () => {
      await bookingService.reserveSeat(testEventId, 'user1');
      await bookingService.reserveSeat(testEventId, 'user2');
      await bookingService.reserveSeat(testEventId, 'user3');
      
      await expect(
        bookingService.reserveSeat(testEventId, 'user4')
      ).rejects.toThrow('NO_SEATS_AVAILABLE');
    });
    
    test('должен разрешить разным пользователям бронировать одно мероприятие', async () => {
      const booking1 = await bookingService.reserveSeat(testEventId, 'user1');
      const booking2 = await bookingService.reserveSeat(testEventId, 'user2');
      
      expect(booking1.user_id).toBe('user1');
      expect(booking2.user_id).toBe('user2');
      expect(booking1.event_id).toBe(booking2.event_id);
    });
  });
  
  describe('getUserBookings', () => {
    test('должен вернуть все бронирования пользователя', async () => {
      const event2Result = await pool.query(
        'INSERT INTO events (name, total_seats) VALUES ($1, $2) RETURNING id',
        ['Второе мероприятие', 5]
      );
      const event2Id = event2Result.rows[0].id;
      
      await bookingService.reserveSeat(testEventId, 'user1');
      await bookingService.reserveSeat(event2Id, 'user1');
      
      const bookings = await bookingService.getUserBookings('user1');
      
      expect(bookings).toHaveLength(2);
      expect(bookings[0]).toHaveProperty('event_name');
    });
    
    test('должен вернуть пустой массив для пользователя без бронирований', async () => {
      const bookings = await bookingService.getUserBookings('user_without_bookings');
      
      expect(bookings).toHaveLength(0);
    });
  });
  
  describe('getEventInfo', () => {
    test('должен вернуть информацию о мероприятии с доступными местами', async () => {
      await bookingService.reserveSeat(testEventId, 'user1');
      
      const info = await bookingService.getEventInfo(testEventId);
      
      expect(info).toHaveProperty('id', testEventId);
      expect(info).toHaveProperty('name', 'Тестовое мероприятие');
      expect(info.total_seats).toBe(3);
      expect(info.booked_seats).toBe(1);
      expect(info.available_seats).toBe(2);
    });
    
    test('должен вернуть null для несуществующего мероприятия', async () => {
      const info = await bookingService.getEventInfo(99999);
      
      expect(info).toBeNull();
    });
  });
  
  describe('cancelBooking', () => {
    test('должен успешно отменить бронирование', async () => {
      const booking = await bookingService.reserveSeat(testEventId, 'user1');
      
      const cancelled = await bookingService.cancelBooking(booking.id, 'user1');
      
      expect(cancelled).toBe(true);
    });
    
    test('должен вернуть false при отмене несуществующего бронирования', async () => {
      const cancelled = await bookingService.cancelBooking(99999, 'user1');
      
      expect(cancelled).toBe(false);
    });
    
    test('должен предотвратить отмену чужого бронирования', async () => {
      const booking = await bookingService.reserveSeat(testEventId, 'user1');
      
      const cancelled = await bookingService.cancelBooking(booking.id, 'user2');
      
      expect(cancelled).toBe(false);
    });
  });
});

