const pool = require('../config/database');

const seedEvents = [
  { name: 'Концерт рок-группы', total_seats: 100 },
  { name: 'Конференция по IT', total_seats: 50 },
  { name: 'Театральная постановка', total_seats: 200 },
  { name: 'Мастер-класс по программированию', total_seats: 30 },
];

async function seedDatabase() {
  const client = await pool.connect();
  
  try {
    console.log('Starting database seeding...');
    
    // Clear existing data
    await client.query('DELETE FROM bookings');
    await client.query('DELETE FROM events');
    await client.query('ALTER SEQUENCE events_id_seq RESTART WITH 1');
    await client.query('ALTER SEQUENCE bookings_id_seq RESTART WITH 1');
    
    // Insert events
    for (const event of seedEvents) {
      await client.query(
        'INSERT INTO events (name, total_seats) VALUES ($1, $2)',
        [event.name, event.total_seats]
      );
    }
    
    console.log(`Seeded ${seedEvents.length} events successfully!`);
    
    // Display created events
    const result = await client.query('SELECT * FROM events ORDER BY id');
    console.log('\nCreated events:');
    result.rows.forEach(event => {
      console.log(`  ID: ${event.id}, Name: ${event.name}, Total Seats: ${event.total_seats}`);
    });
    
  } catch (error) {
    console.error('Seeding failed:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

if (require.main === module) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}

module.exports = { seedDatabase };

