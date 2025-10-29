const express = require('express');
const router = express.Router();
const bookingService = require('../services/bookingService');
const { validateReserveRequest } = require('../validators/bookingValidator');

/**
 * POST /api/bookings/reserve
 * Резервирование места на мероприятие
 */
router.post('/reserve', validateReserveRequest, async (req, res) => {
  try {
    const { event_id, user_id } = req.validatedData;
    
    const booking = await bookingService.reserveSeat(event_id, user_id);
    
    res.status(201).json({
      success: true,
      message: 'Бронирование успешно создано',
      data: booking
    });
    
  } catch (error) {
    console.error('Reserve error:', error);
    
    switch (error.message) {
      case 'EVENT_NOT_FOUND':
        return res.status(404).json({
          success: false,
          error: 'Мероприятие не найдено'
        });
        
      case 'ALREADY_BOOKED':
        return res.status(409).json({
          success: false,
          error: 'Вы уже забронировали место на это мероприятие'
        });
        
      case 'NO_SEATS_AVAILABLE':
        return res.status(409).json({
          success: false,
          error: 'Все места на это мероприятие уже забронированы'
        });
        
      default:
        return res.status(500).json({
          success: false,
          error: 'Внутренняя ошибка сервера'
        });
    }
  }
});

/**
 * GET /api/bookings/user/:userId
 * Получение всех бронирований пользователя
 */
router.get('/user/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const bookings = await bookingService.getUserBookings(userId);
    
    res.json({
      success: true,
      data: bookings
    });
    
  } catch (error) {
    console.error('Get user bookings error:', error);
    res.status(500).json({
      success: false,
      error: 'Внутренняя ошибка сервера'
    });
  }
});

/**
 * GET /api/bookings/event/:eventId
 * Получение всех бронирований для мероприятия
 */
router.get('/event/:eventId', async (req, res) => {
  try {
    const eventId = parseInt(req.params.eventId);
    
    if (isNaN(eventId)) {
      return res.status(400).json({
        success: false,
        error: 'Неверный ID мероприятия'
      });
    }
    
    const bookings = await bookingService.getEventBookings(eventId);
    
    res.json({
      success: true,
      data: bookings
    });
    
  } catch (error) {
    console.error('Get event bookings error:', error);
    res.status(500).json({
      success: false,
      error: 'Внутренняя ошибка сервера'
    });
  }
});

/**
 * DELETE /api/bookings/:bookingId
 * Отмена бронирования
 */
router.delete('/:bookingId', async (req, res) => {
  try {
    const bookingId = parseInt(req.params.bookingId);
    const { user_id } = req.body;
    
    if (isNaN(bookingId)) {
      return res.status(400).json({
        success: false,
        error: 'Неверный ID бронирования'
      });
    }
    
    if (!user_id) {
      return res.status(400).json({
        success: false,
        error: 'user_id обязателен'
      });
    }
    
    const cancelled = await bookingService.cancelBooking(bookingId, user_id);
    
    if (!cancelled) {
      return res.status(404).json({
        success: false,
        error: 'Бронирование не найдено или не принадлежит пользователю'
      });
    }
    
    res.json({
      success: true,
      message: 'Бронирование отменено'
    });
    
  } catch (error) {
    console.error('Cancel booking error:', error);
    res.status(500).json({
      success: false,
      error: 'Внутренняя ошибка сервера'
    });
  }
});

module.exports = router;

