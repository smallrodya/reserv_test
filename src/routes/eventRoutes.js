const express = require('express');
const router = express.Router();
const bookingService = require('../services/bookingService');
const pool = require('../config/database');

/**
 * GET /api/events
 * Получение списка всех мероприятий
 */
router.get('/', async (req, res) => {
  try {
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
       GROUP BY e.id
       ORDER BY e.id`
    );
    
    const events = result.rows.map(row => ({
      id: row.id,
      name: row.name,
      total_seats: row.total_seats,
      booked_seats: parseInt(row.booked_seats),
      available_seats: parseInt(row.available_seats),
      created_at: row.created_at
    }));
    
    res.json({
      success: true,
      data: events
    });
    
  } catch (error) {
    console.error('Get events error:', error);
    res.status(500).json({
      success: false,
      error: 'Внутренняя ошибка сервера'
    });
  }
});

/**
 * GET /api/events/:eventId
 * Получение информации о конкретном мероприятии
 */
router.get('/:eventId', async (req, res) => {
  try {
    const eventId = parseInt(req.params.eventId);
    
    if (isNaN(eventId)) {
      return res.status(400).json({
        success: false,
        error: 'Неверный ID мероприятия'
      });
    }
    
    const event = await bookingService.getEventInfo(eventId);
    
    if (!event) {
      return res.status(404).json({
        success: false,
        error: 'Мероприятие не найдено'
      });
    }
    
    res.json({
      success: true,
      data: event
    });
    
  } catch (error) {
    console.error('Get event error:', error);
    res.status(500).json({
      success: false,
      error: 'Внутренняя ошибка сервера'
    });
  }
});

module.exports = router;

