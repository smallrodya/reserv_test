const pool = require('../config/database');

class BookingService {
  /**
   * Резервирование места на мероприятие
   * Использует транзакции с блокировкой для предотвращения race conditions
   * @param {number} eventId - ID мероприятия
   * @param {string} userId - ID пользователя
   * @returns {Promise<Object>} Объект бронирования
   */
  async reserveSeat(eventId, userId) {
    const client = await pool.connect();
    
    try {
      // Начинаем транзакцию
      await client.query('BEGIN');
      
      // Проверяем существование мероприятия и получаем информацию с блокировкой
      const eventResult = await client.query(
        'SELECT id, name, total_seats FROM events WHERE id = $1 FOR UPDATE',
        [eventId]
      );
      
      if (eventResult.rows.length === 0) {
        throw new Error('EVENT_NOT_FOUND');
      }
      
      const event = eventResult.rows[0];
      
      // Проверяем, не забронировал ли пользователь уже место на это мероприятие
      const existingBooking = await client.query(
        'SELECT id FROM bookings WHERE event_id = $1 AND user_id = $2',
        [eventId, userId]
      );
      
      if (existingBooking.rows.length > 0) {
        throw new Error('ALREADY_BOOKED');
      }
      
      // Подсчитываем текущее количество бронирований
      const bookingCountResult = await client.query(
        'SELECT COUNT(*) as count FROM bookings WHERE event_id = $1',
        [eventId]
      );
      
      const currentBookings = parseInt(bookingCountResult.rows[0].count);
      
      // Проверяем наличие свободных мест
      if (currentBookings >= event.total_seats) {
        throw new Error('NO_SEATS_AVAILABLE');
      }
      
      // Создаем бронирование
      const bookingResult = await client.query(
        'INSERT INTO bookings (event_id, user_id) VALUES ($1, $2) RETURNING *',
        [eventId, userId]
      );
      
      // Фиксируем транзакцию
      await client.query('COMMIT');
      
      const booking = bookingResult.rows[0];
      
      return {
        id: booking.id,
        event_id: booking.event_id,
        user_id: booking.user_id,
        created_at: booking.created_at,
        event_name: event.name,
        seats_left: event.total_seats - currentBookings - 1
      };
      
    } catch (error) {
      // Откатываем транзакцию в случае ошибки
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
  
  /**
   * Получение всех бронирований пользователя
   * @param {string} userId - ID пользователя
   * @returns {Promise<Array>} Массив бронирований
   */
  async getUserBookings(userId) {
    const result = await pool.query(
      `SELECT b.id, b.event_id, b.user_id, b.created_at, e.name as event_name, e.total_seats
       FROM bookings b
       JOIN events e ON b.event_id = e.id
       WHERE b.user_id = $1
       ORDER BY b.created_at DESC`,
      [userId]
    );
    
    return result.rows;
  }
  
  /**
   * Получение всех бронирований для мероприятия
   * @param {number} eventId - ID мероприятия
   * @returns {Promise<Array>} Массив бронирований
   */
  async getEventBookings(eventId) {
    const result = await pool.query(
      `SELECT b.id, b.event_id, b.user_id, b.created_at
       FROM bookings b
       WHERE b.event_id = $1
       ORDER BY b.created_at DESC`,
      [eventId]
    );
    
    return result.rows;
  }
  
  /**
   * Получение информации о мероприятии с количеством доступных мест
   * @param {number} eventId - ID мероприятия
   * @returns {Promise<Object>} Информация о мероприятии
   */
  async getEventInfo(eventId) {
    const result = await pool.query(
      `SELECT 
        e.id, 
        e.name, 
        e.total_seats,
        e.created_at,
        COUNT(b.id) as booked_seats,
        e.total_seats - COUNT(b.id) as available_seats
       FROM events e
       LEFT JOIN bookings b ON e.id = b.event_id
       WHERE e.id = $1
       GROUP BY e.id`,
      [eventId]
    );
    
    if (result.rows.length === 0) {
      return null;
    }
    
    const row = result.rows[0];
    return {
      id: row.id,
      name: row.name,
      total_seats: row.total_seats,
      booked_seats: parseInt(row.booked_seats),
      available_seats: parseInt(row.available_seats),
      created_at: row.created_at
    };
  }
  
  /**
   * Отмена бронирования
   * @param {number} bookingId - ID бронирования
   * @param {string} userId - ID пользователя (для проверки прав)
   * @returns {Promise<boolean>} Результат операции
   */
  async cancelBooking(bookingId, userId) {
    const result = await pool.query(
      'DELETE FROM bookings WHERE id = $1 AND user_id = $2 RETURNING id',
      [bookingId, userId]
    );
    
    return result.rows.length > 0;
  }
}

module.exports = new BookingService();

