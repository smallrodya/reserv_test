const Joi = require('joi');

const reserveSchema = Joi.object({
  event_id: Joi.number().integer().positive().required()
    .messages({
      'number.base': 'event_id должен быть числом',
      'number.integer': 'event_id должен быть целым числом',
      'number.positive': 'event_id должен быть положительным числом',
      'any.required': 'event_id обязателен'
    }),
  user_id: Joi.string().trim().min(1).max(255).required()
    .messages({
      'string.base': 'user_id должен быть строкой',
      'string.empty': 'user_id не может быть пустым',
      'string.min': 'user_id должен содержать минимум 1 символ',
      'string.max': 'user_id не должен превышать 255 символов',
      'any.required': 'user_id обязателен'
    })
});

const validateReserveRequest = (req, res, next) => {
  const { error, value } = reserveSchema.validate(req.body, {
    abortEarly: false,
    stripUnknown: true
  });
  
  if (error) {
    const errors = error.details.map(detail => ({
      field: detail.path.join('.'),
      message: detail.message
    }));
    
    return res.status(400).json({
      success: false,
      error: 'Ошибка валидации',
      details: errors
    });
  }
  
  req.validatedData = value;
  next();
};

module.exports = {
  validateReserveRequest
};

