require('dotenv').config();
const app = require('./app');
const pool = require('./config/database');

const PORT = process.env.PORT || 3000;

let server;

// Graceful shutdown
const gracefulShutdown = async () => {
  console.log('\nПолучен сигнал завершения. Корректное завершение работы...');
  
  if (server) {
    server.close(async () => {
      console.log('HTTP сервер закрыт.');
      await pool.end();
      console.log('Пул соединений с БД закрыт.');
      process.exit(0);
    });
  }
  
  // Принудительное завершение через 10 секунд
  setTimeout(() => {
    console.error('Принудительное завершение после таймаута.');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);

// Start server
const startServer = async () => {
  try {
    // Проверка подключения к БД
    await pool.query('SELECT NOW()');
    console.log('✓ Подключение к базе данных установлено');
    
    server = app.listen(PORT, () => {
      console.log(`✓ Сервер запущен на порту ${PORT}`);
      console.log(`  Окружение: ${process.env.NODE_ENV || 'development'}`);
      console.log(`  API доступен по адресу: http://localhost:${PORT}/api`);
      console.log(`  Health check: http://localhost:${PORT}/health`);
    });
    
  } catch (error) {
    console.error('Ошибка запуска сервера:', error);
    process.exit(1);
  }
};

startServer();

module.exports = { server };

